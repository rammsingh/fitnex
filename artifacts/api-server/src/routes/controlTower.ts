import { Router, type IRouter } from "express";
import { eq, desc, count, sum } from "drizzle-orm";
import {
  db,
  usersTable,
  facilitiesTable,
  bookingsTable,
  slotsTable,
  creditLedgerTable,
  walletsTable,
} from "@workspace/db";
import { requireAuth, requireAdmin, requireSuperAdmin } from "../middlewares/session";

const router: IRouter = Router();

// ── User Registry (Admin+) ─────────────────────────────────────────────────
router.get("/admin-panel/users", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  try {
    const users = await db
      .select({
        id:           usersTable.id,
        phone:        usersTable.phone,
        fullName:     usersTable.fullName,
        role:         usersTable.role,
        isSuperAdmin: usersTable.isSuperAdmin,
        createdAt:    usersTable.createdAt,
        lastLoginAt:  usersTable.lastLoginAt,
        lastLoginLat: usersTable.lastLoginLat,
        lastLoginLon: usersTable.lastLoginLon,
        balance:      walletsTable.balance,
        bonusBalance: walletsTable.bonusBalance,
      })
      .from(usersTable)
      .leftJoin(walletsTable, eq(walletsTable.userId, usersTable.id))
      .orderBy(desc(usersTable.createdAt));

    res.json(users);
  } catch (err) {
    req.log.error(err, "Failed to fetch user registry");
    res.status(500).json({ error: "Failed to fetch user registry" });
  }
});

// ── Change a user's role (Super Admin only) ────────────────────────────────
router.put(
  "/admin-panel/users/:id/role",
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { role } = req.body as { role?: string };
    const VALID_ROLES = ["USER", "PARTNER", "ADMIN", "MARKETING"];

    if (!role || !VALID_ROLES.includes(role)) {
      res.status(400).json({ error: `role must be one of ${VALID_ROLES.join(", ")}` });
      return;
    }
    // Protect the super admin account from role changes
    const [target] = await db
      .select({ isSuperAdmin: usersTable.isSuperAdmin })
      .from(usersTable)
      .where(eq(usersTable.id, id));
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    if (target.isSuperAdmin) {
      res.status(403).json({ error: "Cannot change Super Admin role" });
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set({ role })
      .where(eq(usersTable.id, id))
      .returning({ id: usersTable.id, role: usersTable.role });

    res.json(updated);
  },
);

// ── Adjust a user's wallet balance (Super Admin only) ──────────────────────
router.post(
  "/admin-panel/users/:id/adjust-balance",
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { amount, note } = req.body as { amount?: number; note?: string };

    if (typeof amount !== "number" || !Number.isInteger(amount) || amount === 0) {
      res.status(400).json({ error: "amount must be a non-zero integer" });
      return;
    }
    if (Math.abs(amount) > 100_000) {
      res.status(400).json({ error: "amount cannot exceed ±1,00,000 credits per adjustment" });
      return;
    }

    try {
      const [target] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, userId));

      if (!target) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      await db.transaction(async (tx) => {
        // Upsert wallet then adjust
        await tx
          .insert(walletsTable)
          .values({ userId, balance: 0, bonusBalance: 0 })
          .onConflictDoNothing();

        const [before] = await tx
          .select({ balance: walletsTable.balance })
          .from(walletsTable)
          .where(eq(walletsTable.userId, userId));

        const currentBalance = before?.balance ?? 0;
        const newBalance = amount > 0
          ? currentBalance + amount
          : Math.max(currentBalance + amount, 0);
        const actualChange = newBalance - currentBalance;

        await tx
          .update(walletsTable)
          .set({ balance: newBalance })
          .where(eq(walletsTable.userId, userId));

        await tx.insert(creditLedgerTable).values({
          userId,
          type: amount > 0 ? "TOPUP" : "REFUND",
          amount: actualChange,
          balanceAfter: newBalance,
          description: note ?? (amount > 0 ? "Admin credit adjustment" : "Admin credit deduction"),
        });
      });

      const [wallet] = await db
        .select({ balance: walletsTable.balance, bonusBalance: walletsTable.bonusBalance })
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId));

      res.json({ ok: true, userId, balance: wallet?.balance ?? 0, bonusBalance: wallet?.bonusBalance ?? 0 });
    } catch (err) {
      req.log.error(err, "Failed to adjust user balance");
      res.status(500).json({ error: "Failed to adjust balance" });
    }
  },
);

// ── Reset a user's wallet balance to zero (Super Admin only) ───────────────
router.post(
  "/admin-panel/users/:id/reset-balance",
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { note } = req.body as { note?: string };

    try {
      const [target] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, userId));

      if (!target) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .insert(walletsTable)
          .values({ userId, balance: 0, bonusBalance: 0 })
          .onConflictDoNothing();

        const [before] = await tx
          .select({ balance: walletsTable.balance, bonusBalance: walletsTable.bonusBalance })
          .from(walletsTable)
          .where(eq(walletsTable.userId, userId));

        const currentBalance = before?.balance ?? 0;
        const currentBonus = before?.bonusBalance ?? 0;
        if (currentBalance === 0 && currentBonus === 0) return;

        await tx
          .update(walletsTable)
          .set({ balance: 0, bonusBalance: 0 })
          .where(eq(walletsTable.userId, userId));

        if (currentBalance !== 0) {
          await tx.insert(creditLedgerTable).values({
            userId,
            type: "REFUND",
            amount: -currentBalance,
            balanceAfter: 0,
            description: note ?? "Admin: balance reset to zero",
          });
        }
        if (currentBonus !== 0) {
          await tx.insert(creditLedgerTable).values({
            userId,
            type: "REFUND",
            amount: -currentBonus,
            balanceAfter: 0,
            description: note ?? "Admin: bonus reset to zero",
          });
        }
      });

      const [wallet] = await db
        .select({ balance: walletsTable.balance, bonusBalance: walletsTable.bonusBalance })
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId));

      res.json({ ok: true, userId, balance: wallet?.balance ?? 0, bonusBalance: wallet?.bonusBalance ?? 0 });
    } catch (err) {
      req.log.error(err, "Failed to reset user balance");
      res.status(500).json({ error: "Failed to reset balance" });
    }
  },
);

// ── Reset ALL wallets to zero (Super Admin only) ────────────────────────────
router.post(
  "/admin-panel/reset-all-wallets",
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    const { note } = req.body as { note?: string };
    try {
      const wallets = await db
        .select({ userId: walletsTable.userId, balance: walletsTable.balance, bonusBalance: walletsTable.bonusBalance })
        .from(walletsTable);

      let usersReset = 0;

      for (const w of wallets) {
        if (w.balance === 0 && w.bonusBalance === 0) continue;
        await db.transaction(async (tx) => {
          await tx.update(walletsTable).set({ balance: 0, bonusBalance: 0 }).where(eq(walletsTable.userId, w.userId));
          if (w.balance !== 0) {
            await tx.insert(creditLedgerTable).values({
              userId: w.userId, type: "REFUND", amount: -w.balance, balanceAfter: 0,
              description: note ?? "Admin: bulk wallet reset to zero",
            });
          }
          if (w.bonusBalance !== 0) {
            await tx.insert(creditLedgerTable).values({
              userId: w.userId, type: "REFUND", amount: -w.bonusBalance, balanceAfter: 0,
              description: note ?? "Admin: bulk bonus reset to zero",
            });
          }
        });
        usersReset++;
      }

      res.json({ ok: true, usersReset });
    } catch (err) {
      req.log.error(err, "Failed to reset all wallets");
      res.status(500).json({ error: "Failed to reset all wallets" });
    }
  },
);

// ── Full financial reset: wipe ledger + zero all wallets (Super Admin only) ─
router.post(
  "/admin-panel/full-reset",
  requireAuth,
  requireSuperAdmin,
  async (req, res): Promise<void> => {
    try {
      await db.transaction(async (tx) => {
        await tx.delete(creditLedgerTable);
        await tx.update(walletsTable).set({ balance: 0, bonusBalance: 0 });
      });
      res.json({ ok: true });
    } catch (err) {
      req.log.error(err, "Failed to perform full reset");
      res.status(500).json({ error: "Full reset failed" });
    }
  },
);

// ── Facility Registry (Admin+) ─────────────────────────────────────────────
router.get(
  "/admin-panel/facilities-registry",
  requireAuth,
  requireAdmin,
  async (_req, res): Promise<void> => {
    const facilities = await db
      .select({
        id:              facilitiesTable.id,
        name:            facilitiesTable.name,
        type:            facilitiesTable.type,
        city:            facilitiesTable.city,
        address:         facilitiesTable.address,
        baseCreditCost:  facilitiesTable.baseCreditCost,
        ownerId:         facilitiesTable.ownerId,
        ownerPhone:      usersTable.phone,
        latitude:        facilitiesTable.latitude,
        longitude:       facilitiesTable.longitude,
      })
      .from(facilitiesTable)
      .leftJoin(usersTable, eq(usersTable.id, facilitiesTable.ownerId))
      .orderBy(facilitiesTable.name);

    res.json(facilities);
  },
);

// ── Gym-wise Booking Analytics (Admin+) ────────────────────────────────────
router.get(
  "/admin-panel/booking-analytics",
  requireAuth,
  requireAdmin,
  async (_req, res): Promise<void> => {
    const facilities = await db
      .select({
        id:   facilitiesTable.id,
        name: facilitiesTable.name,
        type: facilitiesTable.type,
        city: facilitiesTable.city,
      })
      .from(facilitiesTable)
      .orderBy(facilitiesTable.name);

    const slotCounts = await db
      .select({ facilityId: slotsTable.facilityId, total: count() })
      .from(slotsTable)
      .groupBy(slotsTable.facilityId);

    const bookingStats = await db
      .select({
        facilityId: slotsTable.facilityId,
        status:     bookingsTable.status,
        cnt:        count(),
      })
      .from(bookingsTable)
      .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
      .groupBy(slotsTable.facilityId, bookingsTable.status);

    // Index
    const slotMap: Record<string, number> = {};
    for (const r of slotCounts) slotMap[r.facilityId] = Number(r.total);

    const bookingMap: Record<string, Record<string, number>> = {};
    for (const r of bookingStats) {
      bookingMap[r.facilityId] ??= {};
      bookingMap[r.facilityId][r.status] = Number(r.cnt);
    }

    const result = facilities.map((f) => {
      const b = bookingMap[f.id] ?? {};
      const totalBooked    = (b["BOOKED"]   ?? 0) + (b["ATTENDED"] ?? 0);
      const totalAttended  = b["ATTENDED"]  ?? 0;
      const totalCancelled = b["CANCELLED"] ?? 0;
      const totalSlots     = slotMap[f.id]  ?? 0;
      const occupancyRate  = totalSlots > 0
        ? Math.round((totalBooked / totalSlots) * 100) / 100
        : 0;
      return {
        facilityId:    f.id,
        facilityName:  f.name,
        facilityType:  f.type,
        city:          f.city,
        totalSlots,
        totalBooked,
        totalAttended,
        totalCancelled,
        occupancyRate,
      };
    });

    res.json(result);
  },
);

// ── Global Financial Report (Admin+) ───────────────────────────────────────
router.get(
  "/admin-panel/financial-report",
  requireAuth,
  requireAdmin,
  async (_req, res): Promise<void> => {
    const [ledger, userCount] = await Promise.all([
      db.select({ type: creditLedgerTable.type, total: sum(creditLedgerTable.amount) })
        .from(creditLedgerTable)
        .groupBy(creditLedgerTable.type),
      db.select({ c: count() }).from(usersTable),
    ]);

    const byType = Object.fromEntries(
      ledger.map((r) => [r.type, Math.abs(Number(r.total ?? 0))]),
    );

    const creditsSold = byType["TOPUP"] ?? 0;
    res.json({
      creditsSold,
      creditsRealized: byType["BOOKING"]  ?? 0,
      creditsRefunded: byType["REFUND"]   ?? 0,
      creditsBonus:    byType["BONUS"]    ?? 0,
      totalUsers:      Number(userCount[0]?.c ?? 0),
      totalRevenue:    creditsSold * 10,  // ₹10 = 1 Credit
    });
  },
);

// ── Facility Drill-Down (Admin+) ────────────────────────────────────────────
router.get(
  "/admin-panel/facility-drill/:facilityId",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const facilityId = String(req.params.facilityId);

    const [facilityRows] = await db
      .select({
        id:             facilitiesTable.id,
        name:           facilitiesTable.name,
        type:           facilitiesTable.type,
        city:           facilitiesTable.city,
        address:        facilitiesTable.address,
        baseCreditCost: facilitiesTable.baseCreditCost,
        ownerPhone:     usersTable.phone,
      })
      .from(facilitiesTable)
      .leftJoin(usersTable, eq(usersTable.id, facilitiesTable.ownerId))
      .where(eq(facilitiesTable.id, facilityId));

    if (!facilityRows) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    const slots = await db
      .select({
        id:            slotsTable.id,
        startTime:     slotsTable.startTime,
        endTime:       slotsTable.endTime,
        totalCapacity: slotsTable.totalCapacity,
        creditCost:    slotsTable.creditCost,
      })
      .from(slotsTable)
      .where(eq(slotsTable.facilityId, facilityId))
      .orderBy(slotsTable.startTime);

    const bookingRows = await db
      .select({
        slotId: bookingsTable.slotId,
        status: bookingsTable.status,
        cnt:    count(),
      })
      .from(bookingsTable)
      .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
      .where(eq(slotsTable.facilityId, facilityId))
      .groupBy(bookingsTable.slotId, bookingsTable.status);

    const bMap: Record<string, Record<string, number>> = {};
    for (const r of bookingRows) {
      bMap[r.slotId] ??= {};
      bMap[r.slotId][r.status] = Number(r.cnt);
    }

    let totalCreditsEarned = 0;
    let totalBooked = 0;
    let totalAttended = 0;
    let totalCancelled = 0;

    const slotDetails = slots.map((s) => {
      const b = bMap[s.id] ?? {};
      const booked     = (b["BOOKED"]   ?? 0) + (b["ATTENDED"] ?? 0);
      const attended   = b["ATTENDED"]  ?? 0;
      const cancelled  = b["CANCELLED"] ?? 0;
      const creditsEarned = attended * s.creditCost;
      totalCreditsEarned += creditsEarned;
      totalBooked    += booked;
      totalAttended  += attended;
      totalCancelled += cancelled;
      return {
        slotId:        s.id,
        startTime:     s.startTime,
        endTime:       s.endTime,
        totalCapacity: s.totalCapacity,
        creditCost:    s.creditCost,
        booked,
        attended,
        cancelled,
        creditsEarned,
      };
    });

    res.json({
      facilityId:         facilityRows.id,
      facilityName:       facilityRows.name,
      facilityType:       facilityRows.type,
      city:               facilityRows.city,
      address:            facilityRows.address,
      baseCreditCost:     facilityRows.baseCreditCost,
      ownerPhone:         facilityRows.ownerPhone,
      totalSlots:         slots.length,
      totalBooked,
      totalAttended,
      totalCancelled,
      totalCreditsEarned,
      slots:              slotDetails,
    });
  },
);

// ── Ledger Entries Drill-Down (Admin+) ─────────────────────────────────────
// GET /admin-panel/ledger-entries?type=TOPUP|BOOKING|REFUND|BONUS&limit=50
router.get(
  "/admin-panel/ledger-entries",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const type  = String(req.query.type ?? "TOPUP").toUpperCase();
    const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10) || 50, 200);
    const VALID = ["TOPUP", "BOOKING", "REFUND", "BONUS"];
    if (!VALID.includes(type)) {
      res.status(400).json({ error: `type must be one of ${VALID.join(", ")}` });
      return;
    }
    try {
      const entries = await db
        .select({
          id:           creditLedgerTable.id,
          userId:       creditLedgerTable.userId,
          amount:       creditLedgerTable.amount,
          type:         creditLedgerTable.type,
          balanceAfter: creditLedgerTable.balanceAfter,
          description:  creditLedgerTable.description,
          createdAt:    creditLedgerTable.createdAt,
          userName:     usersTable.fullName,
          userPhone:    usersTable.phone,
        })
        .from(creditLedgerTable)
        .leftJoin(usersTable, eq(usersTable.id, creditLedgerTable.userId))
        .where(eq(creditLedgerTable.type, type))
        .orderBy(desc(creditLedgerTable.createdAt))
        .limit(limit);

      res.json(entries);
    } catch (err) {
      req.log.error(err, "Failed to fetch ledger entries");
      res.status(500).json({ error: "Failed to fetch ledger entries" });
    }
  },
);

// ── Top Wallets (Unrealized Float drill-down) ───────────────────────────────
router.get(
  "/admin-panel/top-wallets",
  requireAuth,
  requireAdmin,
  async (req, res): Promise<void> => {
    const limit = Math.min(parseInt(String(req.query.limit ?? "20"), 10) || 20, 100);
    try {
      const wallets = await db
        .select({
          userId:       walletsTable.userId,
          balance:      walletsTable.balance,
          bonusBalance: walletsTable.bonusBalance,
          userName:     usersTable.fullName,
          userPhone:    usersTable.phone,
          updatedAt:    walletsTable.updatedAt,
        })
        .from(walletsTable)
        .leftJoin(usersTable, eq(usersTable.id, walletsTable.userId))
        .orderBy(desc(walletsTable.balance))
        .limit(limit);

      res.json(wallets);
    } catch (err) {
      req.log.error(err, "Failed to fetch top wallets");
      res.status(500).json({ error: "Failed to fetch top wallets" });
    }
  },
);

export default router;
