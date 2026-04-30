import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, walletsTable } from "@workspace/db";
import {
  RequestOtpBody,
  VerifyOtpBody,
  GetMeResponse,
  GetWalletResponse,
} from "@workspace/api-zod";
import {
  createSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  SESSION_COOKIE,
} from "../middlewares/session";

const router: IRouter = Router();

const MOCK_OTP = "123456";

function normalizePhone(input: string): string {
  return input.replace(/\D+/g, "").slice(-10);
}

router.post("/auth/otp/request", async (req, res): Promise<void> => {
  const parsed = RequestOtpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  if (phone.length !== 10) {
    res.status(400).json({ error: "Phone must be a 10-digit number" });
    return;
  }
  req.log.info({ phone }, "OTP requested (mock)");
  res.json({ sent: true, devOtp: MOCK_OTP });
});

router.post("/auth/otp/verify", async (req, res): Promise<void> => {
  const parsed = VerifyOtpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  if (parsed.data.otp !== MOCK_OTP) {
    res.status(401).json({ error: "Invalid OTP" });
    return;
  }

  let [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (!user) {
    const fullName = (parsed.data.fullName ?? "").trim() || `User ${phone.slice(-4)}`;
    [user] = await db.insert(usersTable).values({ phone, fullName }).returning();
    await db.insert(walletsTable).values({ userId: user.id, balance: 0, bonusBalance: 100 });
    // Seed bonus ledger entry
    const { creditLedgerTable } = await import("@workspace/db");
    await db.insert(creditLedgerTable).values({
      userId: user.id,
      amount: 100,
      type: "BONUS",
      balanceAfter: 100,
      description: "Welcome bonus",
    });
  }

  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  res.json({ user: { id: user.id, phone: user.phone, fullName: user.fullName } });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const sid = (req as typeof req & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (sid) await destroySession(sid);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  const walletPayload = wallet
    ? {
        userId: wallet.userId,
        balance: wallet.balance,
        bonusBalance: wallet.bonusBalance,
        totalBalance: wallet.balance + wallet.bonusBalance,
      }
    : { userId, balance: 0, bonusBalance: 0, totalBalance: 0 };

  res.json(
    GetMeResponse.parse({
      user: req.user!,
      wallet: GetWalletResponse.parse(walletPayload),
    }),
  );
});

export default router;
