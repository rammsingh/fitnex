import { Router, type IRouter } from "express";
import { eq, and, ne } from "drizzle-orm";
import { db, usersTable, walletsTable, referralsTable } from "@workspace/db";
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

import {
  normalizePhone,
  generateReferralCode,
  MOCK_OTP,
  WELCOME_BONUS,
  REFERRAL_BONUS,
} from "../utils/creditEngine";

const router: IRouter = Router();

async function ensureUniqueReferralCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateReferralCode();
    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.referralCode, code));
    if (!existing) return code;
  }
  throw new Error("Failed to generate unique referral code");
}

// ── Public: look up a referral code ────────────────────────────────────────
router.get("/referral/:code", async (req, res): Promise<void> => {
  const { code } = req.params;
  const [user] = await db
    .select({ fullName: usersTable.fullName, referralCode: usersTable.referralCode })
    .from(usersTable)
    .where(eq(usersTable.referralCode, code.toUpperCase()));

  if (!user) {
    res.status(404).json({ error: "Referral code not found" });
    return;
  }
  res.json({ referralCode: user.referralCode, referrerName: user.fullName });
});

// ── OTP Request ─────────────────────────────────────────────────────────────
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

  // Check if user already exists so the frontend can show login vs registration form
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.phone, phone));

  req.log.info({ phone, isNewUser: !existing }, "OTP requested (mock)");
  res.json({ sent: true, devOtp: MOCK_OTP, isNewUser: !existing });
});

// ── OTP Verify ──────────────────────────────────────────────────────────────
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

  const incomingDeviceId     = parsed.data.deviceId?.trim() || null;
  const incomingReferralCode = parsed.data.referralCode?.trim().toUpperCase() || null;
  const incomingLat          = parsed.data.lat ?? null;
  const incomingLon          = parsed.data.lon ?? null;
  const SUPER_ADMIN_PHONE    = "9654946353";

  let [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));

  if (!user) {
    // ── NEW USER ──────────────────────────────────────────────────────────
    // Device fraud check: block if this device already has an account
    if (incomingDeviceId) {
      const [existingDevice] = await db
        .select({ id: usersTable.id, phone: usersTable.phone })
        .from(usersTable)
        .where(eq(usersTable.deviceId, incomingDeviceId));
      if (existingDevice) {
        res.status(403).json({
          error: "This device already has a FitBharat account. Only one account per device is allowed.",
        });
        return;
      }
    }

    // Resolve referrer
    let referrerId: string | null = null;
    if (incomingReferralCode) {
      const [referrer] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, incomingReferralCode));
      if (referrer) referrerId = referrer.id;
    }

    const fullName = (parsed.data.fullName ?? "").trim() || `User ${phone.slice(-4)}`;
    const isSuperAdmin = phone === SUPER_ADMIN_PHONE;
    const role = isSuperAdmin ? "ADMIN" : "USER";
    const referralCode = await ensureUniqueReferralCode();

    [user] = await db
      .insert(usersTable)
      .values({
        phone,
        fullName,
        isSuperAdmin,
        role,
        deviceId:     incomingDeviceId,
        referralCode,
        referredById: referrerId ?? undefined,
        lastLoginLat: incomingLat,
        lastLoginLon: incomingLon,
        lastLoginAt:  new Date(),
      })
      .returning();

    // Welcome bonus wallet
    const { creditLedgerTable } = await import("@workspace/db");
    await db.insert(walletsTable).values({ userId: user.id, balance: 0, bonusBalance: WELCOME_BONUS });
    await db.insert(creditLedgerTable).values({
      userId: user.id,
      amount: WELCOME_BONUS,
      type: "BONUS",
      balanceAfter: WELCOME_BONUS,
      description: "Welcome bonus",
      counterparty: "SYSTEM_MARKETING",
    });

    // Referral bonus: REFERRAL_BONUS credits to both new user and referrer
    if (referrerId) {
      const [newUserWallet] = await db
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, user.id));
      const newBonus = (newUserWallet?.bonusBalance ?? 100) + REFERRAL_BONUS;
      await db
        .update(walletsTable)
        .set({ bonusBalance: newBonus })
        .where(eq(walletsTable.userId, user.id));
      await db.insert(creditLedgerTable).values({
        userId: user.id,
        amount: REFERRAL_BONUS,
        type: "REFERRAL_BONUS",
        balanceAfter: (newUserWallet?.balance ?? 0) + newBonus,
        description: `Referral bonus for joining via invite`,
        counterparty: "SYSTEM_MARKETING",
      });

      // Grant 10 credits bonus to referrer
      const [referrerWallet] = await db
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, referrerId));
      if (referrerWallet) {
        const referrerNewBonus = referrerWallet.bonusBalance + REFERRAL_BONUS;
        await db
          .update(walletsTable)
          .set({ bonusBalance: referrerNewBonus })
          .where(eq(walletsTable.userId, referrerId));
        await db.insert(creditLedgerTable).values({
          userId: referrerId,
          amount: REFERRAL_BONUS,
          type: "REFERRAL_BONUS",
          balanceAfter: referrerWallet.balance + referrerNewBonus,
          description: `Referral bonus: ${fullName} joined using your code`,
          counterparty: "SYSTEM_MARKETING",
        });
      }

      // Record referral
      await db.insert(referralsTable).values({
        referrerId,
        newUserId: user.id,
        rewardStatus: "AWARDED",
      });
    }
  } else {
    // ── EXISTING USER ─────────────────────────────────────────────────────
    // Device lock check (super admin is exempt — can log in from any device)
    if (phone !== SUPER_ADMIN_PHONE && incomingDeviceId && user.deviceId && user.deviceId !== incomingDeviceId) {
      res.status(403).json({
        error: "Login blocked: this account is registered to a different device. Please contact support if you changed your phone.",
      });
      return;
    }

    // First login on new device: bind device ID (skip for super admin)
    if (phone !== SUPER_ADMIN_PHONE && incomingDeviceId && !user.deviceId) {
      [user] = await db
        .update(usersTable)
        .set({ deviceId: incomingDeviceId })
        .where(eq(usersTable.id, user.id))
        .returning();
    }

    // Ensure referral code exists
    if (!user.referralCode) {
      const referralCode = await ensureUniqueReferralCode();
      [user] = await db
        .update(usersTable)
        .set({ referralCode })
        .where(eq(usersTable.id, user.id))
        .returning();
    }

    // Retroactively grant super admin
    if (phone === SUPER_ADMIN_PHONE && !user.isSuperAdmin) {
      [user] = await db
        .update(usersTable)
        .set({ isSuperAdmin: true, role: "ADMIN" })
        .where(eq(usersTable.id, user.id))
        .returning();
    }

    // Always update last-login location + timestamp for returning users
    const locationUpdate: Partial<typeof usersTable.$inferInsert> = {
      lastLoginAt: new Date(),
    };
    if (incomingLat !== null) locationUpdate.lastLoginLat = incomingLat;
    if (incomingLon !== null) locationUpdate.lastLoginLon = incomingLon;

    [user] = await db
      .update(usersTable)
      .set(locationUpdate)
      .where(eq(usersTable.id, user.id))
      .returning();
  }

  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  res.json({
    user: {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
    },
  });
});

// ── Device Login (skip OTP if same remembered device) ───────────────────────
router.post("/auth/device-login", async (req, res): Promise<void> => {
  const { phone: rawPhone, deviceId } = req.body as { phone?: string; deviceId?: string };

  if (!rawPhone || !deviceId) {
    res.status(400).json({ error: "phone and deviceId are required" });
    return;
  }
  const phone = normalizePhone(rawPhone);

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.phone, phone));

  if (!user) {
    res.status(404).json({ error: "No account found for this phone number." });
    return;
  }

  if (!user.deviceId || user.deviceId !== deviceId.trim()) {
    res.status(401).json({ error: "Device not recognised. Please log in with OTP." });
    return;
  }

  // Device matches — create a fresh session
  await db
    .update(usersTable)
    .set({ lastLoginAt: new Date() })
    .where(eq(usersTable.id, user.id));

  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  req.log.info({ userId: user.id, phone }, "device-login: session created");
  res.json({
    user: {
      id:          user.id,
      phone:       user.phone,
      fullName:    user.fullName,
      role:        user.role,
      isSuperAdmin: user.isSuperAdmin,
    },
  });
});

// ── Logout ──────────────────────────────────────────────────────────────────
router.post("/auth/logout", async (req, res): Promise<void> => {
  const sid = (req as typeof req & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (sid) await destroySession(sid);
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ── Update Profile ───────────────────────────────────────────────────────────
router.patch("/me", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const { fullName } = req.body as { fullName?: string };
  if (!fullName || typeof fullName !== "string" || fullName.trim().length < 2) {
    res.status(400).json({ error: "fullName must be at least 2 characters" });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({ fullName: fullName.trim() })
    .where(eq(usersTable.id, userId))
    .returning();
  res.json({ ok: true, fullName: updated.fullName });
});

// ── Get Me ──────────────────────────────────────────────────────────────────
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
