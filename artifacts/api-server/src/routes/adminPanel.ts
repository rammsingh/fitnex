import { Router, type IRouter } from "express";
import { eq, sum, count, desc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, creditLedgerTable, bookingsTable, facilitiesTable, usersTable, referralsTable } from "@workspace/db";
import { requireAuth, requireAdmin, requireSuperAdmin } from "../middlewares/session";

const router: IRouter = Router();

router.get("/admin-panel/platform-stats", requireAuth, requireAdmin, async (_req, res): Promise<void> => {
  const [ledger, bookingCount, facilityCount, userCount] = await Promise.all([
    db.select({ type: creditLedgerTable.type, total: sum(creditLedgerTable.amount) })
      .from(creditLedgerTable)
      .groupBy(creditLedgerTable.type),
    db.select({ value: count() }).from(bookingsTable),
    db.select({ value: count() }).from(facilitiesTable),
    db.select({ value: count() }).from(usersTable),
  ]);

  const byType = Object.fromEntries(
    ledger.map((r) => [r.type, Math.abs(Number(r.total ?? 0))]),
  );

  const creditsSold = byType["TOPUP"] ?? 0;
  const creditsRealized = byType["BOOKING"] ?? 0;
  const creditsRefunded = byType["REFUND"] ?? 0;
  const creditsBonus = byType["BONUS"] ?? 0;

  res.json({
    creditsSold,
    creditsRealized,
    creditsRefunded,
    creditsBonus,
    activeUsers: Number(userCount[0]?.value ?? 0),
    totalBookings: Number(bookingCount[0]?.value ?? 0),
    totalFacilities: Number(facilityCount[0]?.value ?? 0),
    conversionRate: creditsSold > 0 ? Math.round((creditsRealized / creditsSold) * 100) / 100 : 0,
    grossGmvInr: creditsSold * 10, // ₹10 = 1 Credit
  });
});

// ── Admin Referrals List ─────────────────────────────────────────────────────
router.get("/admin-panel/referrals", requireSuperAdmin, async (_req, res): Promise<void> => {
  const referrerUsers = alias(usersTable, "referrer_users");
  const newUsers      = alias(usersTable, "new_users");

  const rows = await db
    .select({
      id:          referralsTable.id,
      referrerName: referrerUsers.fullName,
      referrerPhone: referrerUsers.phone,
      newUserName:  newUsers.fullName,
      newUserPhone:  newUsers.phone,
      rewardStatus: referralsTable.rewardStatus,
      createdAt:    referralsTable.createdAt,
    })
    .from(referralsTable)
    .innerJoin(referrerUsers, eq(referralsTable.referrerId, referrerUsers.id))
    .innerJoin(newUsers,      eq(referralsTable.newUserId,  newUsers.id))
    .orderBy(desc(referralsTable.createdAt));

  res.json(
    rows.map((r) => ({
      id: r.id,
      referrerName: r.referrerName,
      referrerPhone: r.referrerPhone,
      newUserName: r.newUserName,
      newUserPhone: r.newUserPhone,
      rewardStatus: r.rewardStatus,
      createdAt: r.createdAt?.toISOString() ?? "",
    })),
  );
});

// ── Admin: Reset Device Lock ─────────────────────────────────────────────────
router.post("/admin-panel/users/:id/reset-device", requireSuperAdmin, async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const [user] = await db
    .update(usersTable)
    .set({ deviceId: null })
    .where(eq(usersTable.id, id))
    .returning({ id: usersTable.id, phone: usersTable.phone });

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ ok: true });
});

export default router;
