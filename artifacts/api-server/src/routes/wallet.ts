import { Router, type IRouter } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { db, walletsTable, creditLedgerTable, usersTable, referralsTable } from "@workspace/db";
import {
  TopupWalletBody,
  GetWalletResponse,
  GetLedgerResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/session";

const router: IRouter = Router();

function walletPayload(w: { userId: string; balance: number; bonusBalance: number }) {
  return {
    userId: w.userId,
    balance: w.balance,
    bonusBalance: w.bonusBalance,
    totalBalance: w.balance + w.bonusBalance,
  };
}

router.get("/wallet", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  const payload = wallet
    ? walletPayload(wallet)
    : walletPayload({ userId, balance: 0, bonusBalance: 0 });
  res.json(GetWalletResponse.parse(payload));
});

router.post("/wallet/topup", requireAuth, async (req, res): Promise<void> => {
  const parsed = TopupWalletBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const userId = req.user!.id;
  const amountInr = parsed.data.amountInr;
  const credits = Math.floor(amountInr / 10); // ₹10 = 1 Bharat Credit

  if (amountInr < 0) {
    res.status(400).json({ error: "Amount cannot be negative" });
    return;
  }
  if (credits < 1) {
    res.status(400).json({ error: "Minimum top-up is ₹10 (= 1 Credit)" });
    return;
  }
  if (amountInr > 40_000) {
    res.status(400).json({ error: "Maximum top-up is ₹40,000 per transaction" });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [wallet] = await tx
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, userId))
      .for("update");

    const newBalance = (wallet?.balance ?? 0) + credits;
    if (wallet) {
      await tx.update(walletsTable).set({ balance: newBalance }).where(eq(walletsTable.userId, userId));
    } else {
      await tx.insert(walletsTable).values({ userId, balance: credits, bonusBalance: 0 });
    }
    const totalAfter = newBalance + (wallet?.bonusBalance ?? 0);
    await tx.insert(creditLedgerTable).values({
      userId,
      amount: credits,
      type: "TOPUP",
      balanceAfter: totalAfter,
      description: `Top-up of ₹${amountInr} = ${credits} Credits`,
      counterparty: "EXTERNAL_PAYMENT",
    });
    return { balance: newBalance, bonusBalance: wallet?.bonusBalance ?? 0 };
  });

  res.json(
    GetWalletResponse.parse(walletPayload({ userId, balance: result.balance, bonusBalance: result.bonusBalance })),
  );
});

router.get("/wallet/ledger", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const rows = await db
    .select()
    .from(creditLedgerTable)
    .where(eq(creditLedgerTable.userId, userId))
    .orderBy(desc(creditLedgerTable.createdAt))
    .limit(100);

  res.json(
    GetLedgerResponse.parse(
      rows.map((r) => ({
        id: r.id,
        amount: r.amount,
        type: r.type,
        balanceAfter: r.balanceAfter,
        description: r.description,
        createdAt: r.createdAt,
      })),
    ),
  );
});

// ── My Referral Stats ────────────────────────────────────────────────────────
router.get("/wallet/referrals", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;

  // Get the current user's referral code
  const [me] = await db
    .select({ referralCode: usersTable.referralCode })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  const referralCode = me?.referralCode ?? "";

  // Get all referrals made by this user
  const newUserAlias = db
    .select({ id: usersTable.id, fullName: usersTable.fullName })
    .from(usersTable)
    .as("new_users");

  const rows = await db
    .select({
      newUserName: newUserAlias.fullName,
      createdAt: referralsTable.createdAt,
    })
    .from(referralsTable)
    .innerJoin(newUserAlias, eq(referralsTable.newUserId, newUserAlias.id))
    .where(eq(referralsTable.referrerId, userId))
    .orderBy(desc(referralsTable.createdAt));

  // Count credits earned via referral bonuses
  const [creditResult] = await db
    .select({ total: sql<number>`coalesce(sum(amount),0)` })
    .from(creditLedgerTable)
    .where(
      sql`${creditLedgerTable.userId} = ${userId} AND ${creditLedgerTable.type} = 'REFERRAL_BONUS'`,
    );

  res.json({
    referralCode,
    totalReferrals: rows.length,
    creditsEarned: Number(creditResult?.total ?? 0),
    referrals: rows.map((r) => ({
      newUserName: r.newUserName,
      createdAt: r.createdAt?.toISOString() ?? "",
    })),
  });
});

export default router;
