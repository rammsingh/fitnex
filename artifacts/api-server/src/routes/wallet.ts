import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, walletsTable, creditLedgerTable } from "@workspace/db";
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

  if (credits < 1) {
    res.status(400).json({ error: "Minimum top-up is ₹10 (= 1 Credit)" });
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

export default router;
