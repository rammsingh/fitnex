import { Router, type IRouter } from "express";
import { eq, and, ne, inArray, sum, count, desc, asc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  db,
  creditLedgerTable,
  bookingsTable,
  facilitiesTable,
  slotsTable,
  usersTable,
  payoutsTable,
  referralsTable,
  walletsTable,
} from "@workspace/db";
import { requireSuperAdmin, requireAuth } from "../middlewares/session";

const router: IRouter = Router();

const COMMISSION_RATE = 0.25;
const GST_RATE        = 0.18;
const INR_PER_CREDIT  = 10;

function commissionBreakdown(grossCredits: number) {
  const commission    = Math.floor(grossCredits * COMMISSION_RATE);
  const gst           = Math.floor(commission * GST_RATE);
  const netCredits    = grossCredits - commission - gst;
  const netInr        = netCredits * INR_PER_CREDIT;
  const commissionInr = commission * INR_PER_CREDIT;
  const gstInr        = gst * INR_PER_CREDIT;
  return { grossCredits, commission, gst, netCredits, netInr, commissionInr, gstInr };
}

// ── Unified Financial Audit Summary ─────────────────────────────────────────
router.get("/audit/summary", requireSuperAdmin, async (_req, res): Promise<void> => {
  try {
    const [ledgerAgg, walletAgg, payoutAgg] = await Promise.all([
      db
        .select({ type: creditLedgerTable.type, total: sum(creditLedgerTable.amount) })
        .from(creditLedgerTable)
        .groupBy(creditLedgerTable.type),
      db.select({ balance: sum(walletsTable.balance), bonus: sum(walletsTable.bonusBalance) }).from(walletsTable),
      db
        .select({ status: payoutsTable.status, total: sum(payoutsTable.amountCredits) })
        .from(payoutsTable)
        .groupBy(payoutsTable.status),
    ]);

    const byType: Record<string, number> = {};
    for (const r of ledgerAgg) {
      byType[r.type] = Math.abs(Number(r.total ?? 0));
    }

    const totalTopupCredits       = byType["TOPUP"]          ?? 0;
    const totalBookingCredits     = byType["BOOKING"]         ?? 0;
    const totalRefundCredits      = byType["REFUND"]          ?? 0;
    const totalBonusCredits       = byType["BONUS"]           ?? 0;
    const totalReferralCredits    = byType["REFERRAL_BONUS"]  ?? 0;

    const totalTopupInr           = totalTopupCredits * INR_PER_CREDIT;
    const netRealizedCredits      = totalBookingCredits - totalRefundCredits;

    const userFloat               = Number(walletAgg[0]?.balance ?? 0) + Number(walletAgg[0]?.bonus ?? 0);

    const byPayout: Record<string, number> = {};
    for (const r of payoutAgg) {
      byPayout[r.status] = Number(r.total ?? 0);
    }
    const pendingPayoutsCredits   = byPayout["PENDING"] ?? 0;
    const paidOutCredits          = byPayout["PAID"]    ?? 0;

    const bk           = commissionBreakdown(netRealizedCredits);
    const platformNetRevenue      = bk.commission - bk.gst;

    res.json({
      totalTopupCredits,
      totalTopupInr,
      totalBookingCredits,
      totalRefundCredits,
      totalBonusCredits,
      totalReferralCredits,
      netRealizedCredits,
      netRealizedInr: netRealizedCredits * INR_PER_CREDIT,
      userFloat,
      userFloatInr: userFloat * INR_PER_CREDIT,
      pendingPayoutsCredits,
      pendingPayoutsInr: pendingPayoutsCredits * INR_PER_CREDIT,
      paidOutCredits,
      paidOutInr: paidOutCredits * INR_PER_CREDIT,
      platformCommissionCredits:  bk.commission,
      platformCommissionInr:      bk.commissionInr,
      platformGstCredits:         bk.gst,
      platformGstInr:             bk.gstInr,
      platformNetRevenueCredits:  platformNetRevenue,
      platformNetRevenueInr:      platformNetRevenue * INR_PER_CREDIT,
      commissionRate:             COMMISSION_RATE,
      gstRate:                    GST_RATE,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load audit summary" });
  }
});

// ── Partner Settlement Breakdown ─────────────────────────────────────────────
router.get("/audit/partner-settlements", requireSuperAdmin, async (_req, res): Promise<void> => {
  try {
    const partners = await db
      .select({
        userId: usersTable.id,
        fullName: usersTable.fullName,
        phone: usersTable.phone,
      })
      .from(usersTable)
      .where(eq(usersTable.role, "PARTNER"));

    const rows = await Promise.all(
      partners.map(async (p) => {
        const facilities = await db
          .select({ id: facilitiesTable.id, name: facilitiesTable.name, type: facilitiesTable.type, city: facilitiesTable.city })
          .from(facilitiesTable)
          .where(eq(facilitiesTable.ownerId, p.userId));

        const facilityIds = facilities.map((f) => f.id);
        let grossCredits = 0;
        let bookingCount = 0;

        if (facilityIds.length > 0) {
          const bkRows = await db
            .select({ creditsCharged: bookingsTable.creditsCharged })
            .from(bookingsTable)
            .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
            .where(
              and(
                inArray(slotsTable.facilityId, facilityIds),
                ne(bookingsTable.status, "CANCELLED"),
              ),
            );
          grossCredits = bkRows.reduce((s, b) => s + b.creditsCharged, 0);
          bookingCount = bkRows.length;
        }

        const payouts = await db
          .select({ status: payoutsTable.status, amountCredits: payoutsTable.amountCredits })
          .from(payoutsTable)
          .where(eq(payoutsTable.ownerId, p.userId));

        const paidOutCredits    = payouts.filter((x) => x.status === "PAID").reduce((s, x) => s + x.amountCredits, 0);
        const pendingCredits    = payouts.filter((x) => x.status === "PENDING").reduce((s, x) => s + x.amountCredits, 0);
        const bk = commissionBreakdown(grossCredits);

        return {
          userId:              p.userId,
          fullName:            p.fullName,
          phone:               p.phone,
          facilityCount:       facilities.length,
          facilities:          facilities.map((f) => ({ id: f.id, name: f.name, type: f.type, city: f.city })),
          bookingCount,
          grossCredits:        bk.grossCredits,
          grossInr:            bk.grossCredits * INR_PER_CREDIT,
          commissionCredits:   bk.commission,
          commissionInr:       bk.commissionInr,
          gstCredits:          bk.gst,
          gstInr:              bk.gstInr,
          netPayableCredits:   bk.netCredits,
          netPayableInr:       bk.netInr,
          paidOutCredits,
          paidOutInr:          paidOutCredits * INR_PER_CREDIT,
          pendingCredits,
          pendingInr:          pendingCredits * INR_PER_CREDIT,
          availableForPayout:  Math.max(0, bk.netCredits - paidOutCredits - pendingCredits),
        };
      }),
    );

    res.json(rows.sort((a, b) => b.grossCredits - a.grossCredits));
  } catch (err) {
    res.status(500).json({ error: "Failed to load partner settlements" });
  }
});

// ── Full Double-Entry Ledger ─────────────────────────────────────────────────
router.get("/audit/ledger", requireSuperAdmin, async (req, res): Promise<void> => {
  try {
    const page  = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(200, Math.max(10, Number(req.query.limit ?? 50)));
    const offset = (page - 1) * limit;

    const [rows, totalRow] = await Promise.all([
      db
        .select({
          id:           creditLedgerTable.id,
          userId:       creditLedgerTable.userId,
          userName:     usersTable.fullName,
          userPhone:    usersTable.phone,
          amount:       creditLedgerTable.amount,
          type:         creditLedgerTable.type,
          balanceAfter: creditLedgerTable.balanceAfter,
          description:  creditLedgerTable.description,
          refId:        creditLedgerTable.refId,
          counterparty: creditLedgerTable.counterparty,
          createdAt:    creditLedgerTable.createdAt,
        })
        .from(creditLedgerTable)
        .innerJoin(usersTable, eq(usersTable.id, creditLedgerTable.userId))
        .orderBy(desc(creditLedgerTable.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(creditLedgerTable),
    ]);

    const entries = rows.map((r) => {
      const abs = Math.abs(r.amount);
      const isDebit = r.amount < 0;
      let debitAccount  = isDebit ? "USER_WALLET"   : (r.counterparty ?? "SYSTEM_MARKETING");
      let creditAccount = isDebit ? (r.counterparty ?? "PARTNER_ESCROW") : "USER_WALLET";

      return {
        id:            r.id,
        createdAt:     r.createdAt?.toISOString() ?? "",
        type:          r.type,
        description:   r.description,
        amount:        abs,
        amountInr:     abs * INR_PER_CREDIT,
        debitAccount,
        creditAccount,
        refId:         r.refId ?? null,
        userId:        r.userId,
        userName:      r.userName,
        userPhone:     r.userPhone,
        balanceAfter:  r.balanceAfter,
      };
    });

    res.json({
      total:  Number(totalRow[0]?.value ?? 0),
      page,
      limit,
      entries,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load ledger" });
  }
});

// ── Referral Breakdown by Code ───────────────────────────────────────────────
router.get("/audit/referral-breakdown", requireSuperAdmin, async (_req, res): Promise<void> => {
  try {
    const referrerAlias = alias(usersTable, "referrer");
    const newUserAlias  = alias(usersTable, "new_user");

    const rows = await db
      .select({
        id:            referralsTable.id,
        referrerId:    referralsTable.referrerId,
        referrerName:  referrerAlias.fullName,
        referrerPhone: referrerAlias.phone,
        referralCode:  referrerAlias.referralCode,
        newUserId:     referralsTable.newUserId,
        newUserName:   newUserAlias.fullName,
        newUserPhone:  newUserAlias.phone,
        rewardStatus:  referralsTable.rewardStatus,
        createdAt:     referralsTable.createdAt,
      })
      .from(referralsTable)
      .innerJoin(referrerAlias, eq(referralsTable.referrerId, referrerAlias.id))
      .innerJoin(newUserAlias, eq(referralsTable.newUserId, newUserAlias.id))
      .orderBy(desc(referralsTable.createdAt));

    const byReferrer = new Map<string, {
      referrerId: string; referrerName: string; referrerPhone: string; referralCode: string | null;
      referreeCount: number; awardedCount: number; creditsIssued: number;
      referrees: { name: string; phone: string; status: string; date: string }[];
    }>();

    for (const r of rows) {
      const existing = byReferrer.get(r.referrerId);
      const awarded = r.rewardStatus === "AWARDED";
      if (existing) {
        existing.referreeCount++;
        if (awarded) { existing.awardedCount++; existing.creditsIssued += 10; }
        existing.referrees.push({ name: r.newUserName, phone: r.newUserPhone, status: r.rewardStatus, date: r.createdAt?.toISOString() ?? "" });
      } else {
        byReferrer.set(r.referrerId, {
          referrerId:   r.referrerId,
          referrerName: r.referrerName,
          referrerPhone:r.referrerPhone,
          referralCode: r.referralCode ?? null,
          referreeCount: 1,
          awardedCount: awarded ? 1 : 0,
          creditsIssued: awarded ? 10 : 0,
          referrees: [{ name: r.newUserName, phone: r.newUserPhone, status: r.rewardStatus, date: r.createdAt?.toISOString() ?? "" }],
        });
      }
    }

    const result = Array.from(byReferrer.values())
      .sort((a, b) => b.referreeCount - a.referreeCount);

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to load referral breakdown" });
  }
});

// ── Partner Self-View (commission-aware earnings) ────────────────────────────
router.get("/audit/my-settlement", requireAuth, async (req, res): Promise<void> => {
  try {
    const userId = req.user!.id;
    const facilities = await db
      .select({ id: facilitiesTable.id, name: facilitiesTable.name, type: facilitiesTable.type })
      .from(facilitiesTable)
      .where(eq(facilitiesTable.ownerId, userId));

    const facilityIds = facilities.map((f) => f.id);
    let grossCredits = 0;

    if (facilityIds.length > 0) {
      const bkRows = await db
        .select({ creditsCharged: bookingsTable.creditsCharged })
        .from(bookingsTable)
        .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
        .where(
          and(
            inArray(slotsTable.facilityId, facilityIds),
            ne(bookingsTable.status, "CANCELLED"),
          ),
        );
      grossCredits = bkRows.reduce((s, b) => s + b.creditsCharged, 0);
    }

    const payouts = await db.select().from(payoutsTable).where(eq(payoutsTable.ownerId, userId));
    const paidOutCredits  = payouts.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountCredits, 0);
    const pendingCredits  = payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amountCredits, 0);

    const bk = commissionBreakdown(grossCredits);

    res.json({
      grossCredits:       bk.grossCredits,
      grossInr:           bk.grossCredits * INR_PER_CREDIT,
      commissionCredits:  bk.commission,
      commissionInr:      bk.commissionInr,
      commissionRate:     COMMISSION_RATE,
      gstCredits:         bk.gst,
      gstInr:             bk.gstInr,
      gstRate:            GST_RATE,
      netPayableCredits:  bk.netCredits,
      netPayableInr:      bk.netInr,
      paidOutCredits,
      paidOutInr:         paidOutCredits * INR_PER_CREDIT,
      pendingCredits,
      pendingInr:         pendingCredits * INR_PER_CREDIT,
      availableForPayout: Math.max(0, bk.netCredits - paidOutCredits - pendingCredits),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load settlement" });
  }
});

// ── CSV Export ───────────────────────────────────────────────────────────────
router.get("/audit/export.csv", requireSuperAdmin, async (_req, res): Promise<void> => {
  try {
    const [ledgerRows, partnerRows] = await Promise.all([
      db
        .select({
          id:           creditLedgerTable.id,
          createdAt:    creditLedgerTable.createdAt,
          type:         creditLedgerTable.type,
          amount:       creditLedgerTable.amount,
          balanceAfter: creditLedgerTable.balanceAfter,
          description:  creditLedgerTable.description,
          refId:        creditLedgerTable.refId,
          counterparty: creditLedgerTable.counterparty,
          userName:     usersTable.fullName,
          userPhone:    usersTable.phone,
        })
        .from(creditLedgerTable)
        .innerJoin(usersTable, eq(usersTable.id, creditLedgerTable.userId))
        .orderBy(asc(creditLedgerTable.createdAt)),
      db
        .select({
          id:        usersTable.id,
          fullName:  usersTable.fullName,
          phone:     usersTable.phone,
        })
        .from(usersTable)
        .where(eq(usersTable.role, "PARTNER")),
    ]);

    const lines: string[] = [];

    lines.push("=== FITBHARAT FINANCIAL AUDIT EXPORT ===");
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push("");

    lines.push("=== CREDIT LEDGER (DOUBLE-ENTRY) ===");
    lines.push(["Date", "Type", "Description", "User", "Phone", "Amount (Credits)", "Amount (INR)", "Debit Account", "Credit Account", "Ref ID", "Balance After"].join(","));

    for (const r of ledgerRows) {
      const abs = Math.abs(r.amount);
      const isDebit = r.amount < 0;
      const debitAccount  = isDebit ? "USER_WALLET"   : (r.counterparty ?? "SYSTEM_MARKETING");
      const creditAccount = isDebit ? (r.counterparty ?? "PARTNER_ESCROW") : "USER_WALLET";
      lines.push([
        r.createdAt?.toISOString() ?? "",
        r.type,
        `"${(r.description ?? "").replace(/"/g, "'")}"`,
        `"${r.userName}"`,
        r.userPhone,
        abs,
        abs * INR_PER_CREDIT,
        debitAccount,
        creditAccount,
        r.refId ?? "",
        r.balanceAfter,
      ].join(","));
    }

    lines.push("");
    lines.push("=== PARTNER SETTLEMENT SUMMARY ===");
    lines.push(["Partner", "Phone", "Facilities", "Bookings", "Gross (Credits)", "Gross (INR)", "Commission 25% (INR)", "GST 18% on Commission (INR)", "Net Payable (Credits)", "Net Payable (INR)"].join(","));

    for (const p of partnerRows) {
      const facilities = await db
        .select({ id: facilitiesTable.id })
        .from(facilitiesTable)
        .where(eq(facilitiesTable.ownerId, p.id));
      const facilityIds = facilities.map((f) => f.id);
      let gross = 0;
      let bkCount = 0;
      if (facilityIds.length > 0) {
        const bkRows = await db
          .select({ creditsCharged: bookingsTable.creditsCharged })
          .from(bookingsTable)
          .innerJoin(slotsTable, eq(slotsTable.id, bookingsTable.slotId))
          .where(and(inArray(slotsTable.facilityId, facilityIds), ne(bookingsTable.status, "CANCELLED")));
        gross = bkRows.reduce((s, b) => s + b.creditsCharged, 0);
        bkCount = bkRows.length;
      }
      const bk = commissionBreakdown(gross);
      lines.push([
        `"${p.fullName}"`, p.phone, facilityIds.length, bkCount,
        bk.grossCredits, bk.grossCredits * INR_PER_CREDIT,
        bk.commissionInr, bk.gstInr,
        bk.netCredits, bk.netInr,
      ].join(","));
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="fitbharat-audit-${Date.now()}.csv"`);
    res.send(lines.join("\n"));
  } catch (err) {
    res.status(500).json({ error: "Failed to generate CSV" });
  }
});

// ── Super-Admin: Settle a partner payout (deducts from admin wallet) ─────────
router.post("/audit/settle-partner", requireSuperAdmin, async (req, res): Promise<void> => {
  const { partnerUserId, amountCredits } = req.body as {
    partnerUserId?: string;
    amountCredits?: number;
  };

  if (!partnerUserId || typeof partnerUserId !== "string") {
    res.status(400).json({ error: "partnerUserId is required" });
    return;
  }
  if (!amountCredits || typeof amountCredits !== "number" || amountCredits < 1) {
    res.status(400).json({ error: "amountCredits must be a positive integer" });
    return;
  }

  const adminUserId = req.user!.id;

  try {
    // Verify the partner exists
    const [partner] = await db
      .select({ id: usersTable.id, fullName: usersTable.fullName })
      .from(usersTable)
      .where(eq(usersTable.id, partnerUserId));
    if (!partner) {
      res.status(404).json({ error: "Partner not found" });
      return;
    }

    const reference = `UTR${Date.now().toString().slice(-10)}`;

    await db.transaction(async (tx) => {
      // Lock admin wallet for update
      const [adminWallet] = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, adminUserId))
        .for("update");

      const currentBalance = adminWallet?.balance ?? 0;
      if (currentBalance < amountCredits) {
        throw new Error(`Insufficient admin credits. Have ${currentBalance}, need ${amountCredits}.`);
      }

      const newAdminBalance = currentBalance - amountCredits;

      // Deduct from admin wallet
      if (adminWallet) {
        await tx
          .update(walletsTable)
          .set({ balance: newAdminBalance })
          .where(eq(walletsTable.userId, adminUserId));
      } else {
        await tx.insert(walletsTable).values({ userId: adminUserId, balance: 0, bonusBalance: 0 });
      }

      // Record ledger entry for the admin (debit)
      await tx.insert(creditLedgerTable).values({
        userId: adminUserId,
        amount: -amountCredits,
        type: "PARTNER_PAYOUT",
        balanceAfter: newAdminBalance + (adminWallet?.bonusBalance ?? 0),
        description: `Partner payout to ${partner.fullName} (ref: ${reference})`,
        refId: partnerUserId,
        counterparty: "PARTNER_WALLET",
      });

      // Create a PAID payout record for the partner
      await tx.insert(payoutsTable).values({
        ownerId: partnerUserId,
        amountCredits,
        status: "PAID",
        reference,
        paidAt: new Date(),
      });
    });

    // Notify the partner (fire-and-forget)
    const { createNotification } = await import("../lib/notify");
    createNotification({
      userId: partnerUserId,
      type: "PAYOUT_PAID",
      title: "Payout settled",
      body: `₹${(amountCredits * INR_PER_CREDIT).toLocaleString("en-IN")} has been credited to your account (ref: ${reference}).`,
      metadata: { amountCredits, reference },
    }).catch(() => {});

    res.json({ ok: true, reference, amountCredits });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to settle payout";
    res.status(400).json({ error: msg });
  }
});

export default router;
