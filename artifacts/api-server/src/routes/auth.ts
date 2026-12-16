import { Router, type IRouter } from "express";
import { eq, and, ne } from "drizzle-orm";
import { db, usersTable, walletsTable, referralsTable, consentRecordsTable, userAuthIdentitiesTable, sessionsTable } from "@workspace/db";
import { createRateLimiter } from "../middlewares/security";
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
import { enforceOrRegisterDevice } from "./authSecurity";
import {
  isOtpProviderReady,
  issueOtpChallenge,
  markOtpTransferPending,
  validateAndConsumeOtpChallenge,
} from "../utils/authSecurityEngine";

import {
  normalizePhone,
  generateReferralCode,
  MOCK_OTP,
  WELCOME_BONUS,
  REFERRAL_BONUS,
} from "../utils/creditEngine";

const router: IRouter = Router();
const authRateLimiter = createRateLimiter({ windowMs: 60_000, max: 35, keyPrefix: "auth" });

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
router.post("/auth/otp/request", authRateLimiter, async (req, res): Promise<void> => {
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

  issueOtpChallenge(phone, MOCK_OTP);
  req.log.info({ phone, isNewUser: !existing }, "OTP requested (mock)");
  res.json({
    sent: true,
    devOtp: process.env.NODE_ENV === "production" ? undefined : MOCK_OTP,
    isNewUser: !existing,
  });
});

// ── OTP Verify ──────────────────────────────────────────────────────────────
router.post("/auth/otp/verify", authRateLimiter, async (req, res): Promise<void> => {
  const envCheck = isOtpProviderReady();
  if (!envCheck.allowed) {
    res.status(envCheck.status).json({ error: envCheck.error });
    return;
  }
  const parsed = VerifyOtpBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  const otpCheck = validateAndConsumeOtpChallenge(phone, parsed.data.otp, "login");
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({ error: otpCheck.error });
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
          error: "This device already has a Fitnex account. Only one account per device is allowed.",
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

    const marketingOptIn = req.body?.marketingOptIn === true;
    const isAgeEligible = req.body?.isAdultConfirmed === true;

    [user] = await db
      .insert(usersTable)
      .values({
        phone,
        fullName,
        isSuperAdmin,
        role,
        deviceId:       incomingDeviceId,
        referralCode,
        referredById:   referrerId ?? undefined,
        lastLoginLat:   incomingLat,
        lastLoginLon:   incomingLon,
        lastLoginAt:    new Date(),
        marketingOptIn,
      })
      .returning();

    // Record DPDP consent baseline without pre-selecting optional marketing
    await db.insert(consentRecordsTable).values([
      {
        userId: user.id,
        purpose: "ESSENTIAL_SERVICE",
        consentGranted: true,
        noticeVersion: "v1.0-draft",
        source: "registration",
      },
      {
        userId: user.id,
        purpose: "MARKETING_OPTIONAL",
        consentGranted: marketingOptIn,
        noticeVersion: "v1.0-draft",
        source: "registration",
      },
      ...(isAgeEligible
        ? [
            {
              userId: user.id,
              purpose: "AGE_ELIGIBILITY_DECLARATION",
              consentGranted: true,
              noticeVersion: "v1.0-draft",
              source: "registration",
            },
          ]
        : []),
    ]);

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

  // Record PHONE_OTP identity & cryptographic device binding on signup
  await db
    .insert(userAuthIdentitiesTable)
    .values({ userId: user.id, provider: "PHONE_OTP", providerSubject: phone })
    .onConflictDoNothing();

  const existingCookieSid = (req as typeof req & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (existingCookieSid) await destroySession(existingCookieSid);

  const devCheck = await enforceOrRegisterDevice({
    req,
    res,
    user,
    provider: "PHONE_OTP",
    clientDeviceHint: incomingDeviceId,
    allowTransfer: req.body?.confirmDeviceTransfer === true,
  });
  if (!devCheck.allowed) {
    markOtpTransferPending(phone);
    res.status(devCheck.status).json({
      error: devCheck.message,
      code: devCheck.code,
      activeDeviceLabel: devCheck.activeDeviceLabel,
      requiresOtpVerification: true,
    });
    return;
  }

  const sid = await createSession(user.id);
  await db
    .update(sessionsTable)
    .set({ deviceRecordId: devCheck.deviceRecordId, rotatedAt: new Date() })
    .where(eq(sessionsTable.id, sid));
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
router.post("/auth/device-login", authRateLimiter, async (req, res): Promise<void> => {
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

  // Record PHONE_OTP identity & cryptographic device binding on signup
  await db
    .insert(userAuthIdentitiesTable)
    .values({ userId: user.id, provider: "PHONE_OTP", providerSubject: phone })
    .onConflictDoNothing();

  const existingCookieSid = (req as typeof req & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (existingCookieSid) await destroySession(existingCookieSid);

  const devCheck = await enforceOrRegisterDevice({
    req,
    res,
    user,
    provider: "PHONE_OTP",
    clientDeviceHint: deviceId.trim(),
    allowTransfer: false,
  });
  if (!devCheck.allowed) {
    markOtpTransferPending(phone);
    res.status(devCheck.status).json({
      error: devCheck.message,
      code: devCheck.code,
      activeDeviceLabel: devCheck.activeDeviceLabel,
      requiresOtpVerification: true,
    });
    return;
  }

  const sid = await createSession(user.id);
  await db
    .update(sessionsTable)
    .set({ deviceRecordId: devCheck.deviceRecordId, rotatedAt: new Date() })
    .where(eq(sessionsTable.id, sid));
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
