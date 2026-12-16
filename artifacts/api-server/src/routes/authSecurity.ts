import { Router, type IRouter, type Request, type Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  authSecurityEventsTable,
  consentRecordsTable,
  db,
  notificationsTable,
  registeredDevicesTable,
  sessionsTable,
  userAuthIdentitiesTable,
  usersTable,
  walletsTable,
  creditLedgerTable,
} from "@workspace/db";
import { z } from "zod";
import {
  createSession,
  destroySession,
  requireAdmin,
  requireAuth,
  SESSION_COOKIE,
  setSessionCookie,
} from "../middlewares/session";
import {
  DEVICE_COOKIE,
  anonymizeIpPrefix,
  generateServerDeviceToken,
  hashDeviceIdentifier,
  isOtpProviderReady,
  parseUserAgentDevice,
  validateAndConsumeOtpChallenge,
  verifyAppleIdentityToken,
  verifyGoogleIdToken,
  type VerifiedOAuthProfile,
} from "../utils/authSecurityEngine";
import { createRateLimiter } from "../middlewares/security";
import {
  WELCOME_BONUS,
  generateReferralCode,
  normalizePhone,
} from "../utils/creditEngine";

const router: IRouter = Router();
const authSecRateLimiter = createRateLimiter({ windowMs: 60_000, max: 35, keyPrefix: "authsec" });

export function setDeviceTokenCookie(res: Response, token: string) {
  res.cookie(DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24 * 180,
    path: "/",
  });
}

export async function enforceOrRegisterDevice(opts: {
  req: Request;
  res: Response;
  user: { id: string; phone: string; isSuperAdmin: boolean; deviceId?: string | null };
  provider: "PHONE_OTP" | "GOOGLE" | "APPLE";
  clientDeviceHint?: string | null;
  allowTransfer?: boolean;
}): Promise<
  | { allowed: true; deviceRecordId: string; rotated: boolean }
  | { allowed: false; status: number; code: string; message: string; activeDeviceLabel: string }
> {
  const { req, res, user, provider, clientDeviceHint, allowTransfer = false } = opts;
  const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.[DEVICE_COOKIE];
  const ipPrefix = anonymizeIpPrefix(req.ip);
  const parsedUa = parseUserAgentDevice(req.headers["user-agent"], req.body?.deviceType);

  const activeDevices = await db
    .select()
    .from(registeredDevicesTable)
    .where(and(eq(registeredDevicesTable.userId, user.id), eq(registeredDevicesTable.isActive, true)));

  const incomingCookieHash = cookieToken ? hashDeviceIdentifier(cookieToken) : null;
  const incomingHintHash = clientDeviceHint ? hashDeviceIdentifier(clientDeviceHint) : null;

  const matched = activeDevices.find(
    (d) =>
      (incomingCookieHash && d.deviceKeyHash === incomingCookieHash) ||
      (incomingHintHash && d.deviceKeyHash === incomingHintHash),
  );

  // If no registered_devices yet or matches active device: update/issue device token cleanly
  if (matched) {
    await db
      .update(registeredDevicesTable)
      .set({
        lastLoginAt: new Date(),
        lastIpPrefix: ipPrefix,
        userAgentSummary: parsedUa.userAgentSummary,
      })
      .where(eq(registeredDevicesTable.id, matched.id));

    if (!cookieToken) {
      // Upgrade legacy client deviceId to cryptographic cookie token
      const newToken = generateServerDeviceToken();
      await db
        .update(registeredDevicesTable)
        .set({ deviceKeyHash: hashDeviceIdentifier(newToken) })
        .where(eq(registeredDevicesTable.id, matched.id));
      setDeviceTokenCookie(res, newToken);
    }

    return { allowed: true, deviceRecordId: matched.id, rotated: false };
  }

  // Legacy compatibility check: if user has legacy deviceId string and a DIFFERENT string arrives
  const conflictLegacy =
    !user.isSuperAdmin &&
    activeDevices.length === 0 &&
    Boolean(user.deviceId) &&
    Boolean(clientDeviceHint) &&
    user.deviceId !== clientDeviceHint;

  if (!user.isSuperAdmin && (activeDevices.length > 0 || conflictLegacy) && !allowTransfer) {
    const activeLabel = activeDevices[0]?.deviceLabel ?? "Previously registered device";
    await db.insert(authSecurityEventsTable).values({
      userId: user.id,
      eventType: "BLOCKED_CONCURRENT_DEVICE",
      provider,
      deviceId: activeDevices[0]?.id ?? null,
      ipPrefix,
      userAgent: parsedUa.userAgentSummary,
      status: "BLOCKED",
      reason: `Blocked login from ${parsedUa.deviceLabel}; active device is ${activeLabel}`,
    });

    await db.insert(notificationsTable).values({
      userId: user.id,
      type: "BOOKING_REMINDER",
      title: "Security Alert: Blocked New Device Login",
      body: `A login attempt from ${parsedUa.deviceLabel} was blocked because ${activeLabel} is your active device.`,
      metadata: { event: "BLOCKED_CONCURRENT_DEVICE" },
    });

    return {
      allowed: false,
      status: 409,
      code: "DEVICE_CONFLICT",
      activeDeviceLabel: activeLabel,
      message: `Account already active on "${activeLabel}". Confirm device switch with OTP verification to deactivate old device.`,
    };
  }

  // Deactivate previous devices & terminate concurrent sessions if transferring or switching
  const now = new Date();
  const transferOccurred = activeDevices.length > 0;
  if (transferOccurred) {
    await db
      .update(registeredDevicesTable)
      .set({
        isActive: false,
        revokedAt: now,
        revokedReason: "OTP-verified device transfer",
      })
      .where(and(eq(registeredDevicesTable.userId, user.id), eq(registeredDevicesTable.isActive, true)));

    await db.delete(sessionsTable).where(eq(sessionsTable.userId, user.id));
  }

  const freshToken = generateServerDeviceToken();
  const keyHash = hashDeviceIdentifier(freshToken);
  setDeviceTokenCookie(res, freshToken);

  const [createdDevice] = await db
    .insert(registeredDevicesTable)
    .values({
      userId: user.id,
      deviceKeyHash: keyHash,
      deviceLabel: parsedUa.deviceLabel,
      deviceType: parsedUa.deviceType,
      osName: parsedUa.osName,
      browserApp: parsedUa.browserApp,
      userAgentSummary: parsedUa.userAgentSummary,
      isActive: true,
      lastIpPrefix: ipPrefix,
      lastLoginAt: now,
      registeredAt: now,
    })
    .returning();

  // Keep legacy users.deviceId column synchronized cleanly
  if (clientDeviceHint && !user.isSuperAdmin) {
    await db.update(usersTable).set({ deviceId: clientDeviceHint }).where(eq(usersTable.id, user.id));
  }

  await db.insert(authSecurityEventsTable).values({
    userId: user.id,
    eventType: transferOccurred ? "DEVICE_CHANGED" : "DEVICE_REGISTERED",
    provider,
    deviceId: createdDevice.id,
    ipPrefix,
    userAgent: parsedUa.userAgentSummary,
    status: "ALLOW",
    reason: transferOccurred
      ? `Transferred active device to ${parsedUa.deviceLabel}`
      : `Registered initial device ${parsedUa.deviceLabel}`,
  });

  await db.insert(notificationsTable).values({
    userId: user.id,
    type: "BOOKING_REMINDER",
    title: transferOccurred ? "Active Device Switched" : "New Device Registered",
    body: `${parsedUa.deviceLabel} is now registered as your active FitNex device.`,
    metadata: { deviceId: createdDevice.id },
  });

  return { allowed: true, deviceRecordId: createdDevice.id, rotated: transferOccurred };
}

// ── Providers Configuration Status ───────────────────────────────────────────
router.get("/auth/providers", async (_req, res): Promise<void> => {
  res.json({
    phoneOtpEnabled: true,
    googleConfigured: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID),
    googleClientId: process.env.GOOGLE_OAUTH_CLIENT_ID || null,
    appleConfigured: Boolean(process.env.APPLE_CLIENT_ID),
    appleClientId: process.env.APPLE_CLIENT_ID || null,
  });
});

// ── Unified OAuth Resolution & Account Linking Helper ────────────────────────
async function resolveOAuthSignInOrRegister(opts: {
  req: Request;
  res: Response;
  verified: VerifiedOAuthProfile;
  fallbackName?: string;
  marketingOptIn?: boolean;
}) {
  const { req, res, verified, fallbackName, marketingOptIn = false } = opts;

  // 1. If user is already logged in -> link this OAuth identity to existing account cleanly
  let user = req.user
    ? (await db.select().from(usersTable).where(eq(usersTable.id, req.user.id)))[0]
    : undefined;

  if (!user) {
    // 2. Lookup existing OAuth link
    const [existingLink] = await db
      .select()
      .from(userAuthIdentitiesTable)
      .where(
        and(
          eq(userAuthIdentitiesTable.provider, verified.provider),
          eq(userAuthIdentitiesTable.providerSubject, verified.providerSubject),
        ),
      );
    if (existingLink) {
      [user] = await db.select().from(usersTable).where(eq(usersTable.id, existingLink.userId));
    }
  }

  // 3. Verified email matching prevents duplicate accounts across Google/Apple/Phone!
  if (!user && verified.email && verified.emailVerified) {
    [user] = await db.select().from(usersTable).where(eq(usersTable.email, verified.email));
  }

  // 4. Create new account if no verified match exists
  if (!user) {
    const syntheticPhone = `OAUTH_${verified.provider.slice(0, 1)}_${verified.providerSubject.slice(-10)}`;
    const referralCode = generateReferralCode();
    [user] = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(usersTable)
        .values({
          phone: syntheticPhone,
          fullName: verified.fullName || fallbackName || `${verified.provider} Member`,
          email: verified.email,
          role: "USER",
          isSuperAdmin: false,
          referralCode,
          marketingOptIn: Boolean(marketingOptIn),
          lastLoginAt: new Date(),
        })
        .returning();

      await tx.insert(walletsTable).values({ userId: u.id, balance: 0, bonusBalance: WELCOME_BONUS });
      await tx.insert(creditLedgerTable).values({
        userId: u.id,
        amount: WELCOME_BONUS,
        type: "BONUS",
        balanceAfter: WELCOME_BONUS,
        description: "Welcome bonus",
        counterparty: "SYSTEM_MARKETING",
      });

      await tx.insert(consentRecordsTable).values([
        { userId: u.id, purpose: "ESSENTIAL_SERVICE", consentGranted: true, source: "oauth_signup" },
        { userId: u.id, purpose: "MARKETING_OPTIONAL", consentGranted: Boolean(marketingOptIn), source: "oauth_signup" },
      ]);

      return [u];
    });
  }

  // Ensure identity row exists cleanly
  await db
    .insert(userAuthIdentitiesTable)
    .values({
      userId: user.id,
      provider: verified.provider,
      providerSubject: verified.providerSubject,
      email: verified.email,
    })
    .onConflictDoNothing();

  const devCheck = await enforceOrRegisterDevice({
    req,
    res,
    user,
    provider: verified.provider,
    clientDeviceHint: req.body?.deviceId ?? null,
    allowTransfer: false,
  });

  if (!devCheck.allowed) {
    res.status(devCheck.status).json({
      error: devCheck.message,
      code: devCheck.code,
      activeDeviceLabel: devCheck.activeDeviceLabel,
      requiresOtpVerification: true,
    });
    return;
  }

  // Rotate existing session cleanly
  const oldSid = (req as Request & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (oldSid) await destroySession(oldSid);
  const newSid = await createSession(user.id);
  await db
    .update(sessionsTable)
    .set({ deviceRecordId: devCheck.deviceRecordId, rotatedAt: new Date() })
    .where(eq(sessionsTable.id, newSid));
  setSessionCookie(res, newSid);

  await db.insert(authSecurityEventsTable).values({
    userId: user.id,
    eventType: "OAUTH_LOGIN",
    provider: verified.provider,
    deviceId: devCheck.deviceRecordId,
    ipPrefix: anonymizeIpPrefix(req.ip),
    userAgent: (req.headers["user-agent"] ?? "").slice(0, 180),
    status: "ALLOW",
    reason: `Authenticated via ${verified.provider}`,
  });

  res.json({
    user: {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
    },
  });
}

// ── Google Sign-In (OIDC ID Token Validation) ────────────────────────────────
router.post("/auth/google", authSecRateLimiter, async (req, res): Promise<void> => {
  const schema = z.object({ idToken: z.string().min(20), marketingOptIn: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid Google idToken is required." });
    return;
  }
  try {
    const verified = await verifyGoogleIdToken(parsed.data.idToken);
    await resolveOAuthSignInOrRegister({ req, res, verified, marketingOptIn: parsed.data.marketingOptIn });
  } catch (err) {
    res.status(err instanceof Error && err.message.includes("not configured") ? 503 : 401).json({
      error: err instanceof Error ? err.message : "Google authentication failed",
    });
  }
});

// ── Apple Sign-In (JWKS RS256 Validation) ────────────────────────────────────
router.post("/auth/apple", authSecRateLimiter, async (req, res): Promise<void> => {
  const schema = z.object({
    idToken: z.string().min(20),
    fullName: z.string().optional(),
    marketingOptIn: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid Apple idToken is required." });
    return;
  }
  try {
    const verified = await verifyAppleIdentityToken(parsed.data.idToken);
    await resolveOAuthSignInOrRegister({
      req,
      res,
      verified,
      fallbackName: parsed.data.fullName,
      marketingOptIn: parsed.data.marketingOptIn,
    });
  } catch (err) {
    res.status(err instanceof Error && err.message.includes("not configured") ? 503 : 401).json({
      error: err instanceof Error ? err.message : "Apple authentication failed",
    });
  }
});

// ── OTP-Verified Device Change / Re-Registration ─────────────────────────────
const DeviceTransferSchema = z.object({
  phone: z.string().min(10),
  otp: z.string().length(6),
  deviceId: z.string().optional(),
});

router.post("/auth/device/transfer", authSecRateLimiter, async (req, res): Promise<void> => {
  const envCheck = isOtpProviderReady();
  if (!envCheck.allowed) {
    res.status(envCheck.status).json({ error: envCheck.error });
    return;
  }
  const parsed = DeviceTransferSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  const otpCheck = validateAndConsumeOtpChallenge(phone, parsed.data.otp, "transfer");
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({ error: otpCheck.error });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (!user) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  const transfer = await enforceOrRegisterDevice({
    req,
    res,
    user,
    provider: "PHONE_OTP",
    clientDeviceHint: parsed.data.deviceId ?? null,
    allowTransfer: true,
  });

  if (!transfer.allowed) {
    res.status(403).json({ error: transfer.message });
    return;
  }

  const newSid = await createSession(user.id);
  await db
    .update(sessionsTable)
    .set({ deviceRecordId: transfer.deviceRecordId, rotatedAt: new Date() })
    .where(eq(sessionsTable.id, newSid));
  setSessionCookie(res, newSid);

  res.json({
    transferred: true,
    deviceRecordId: transfer.deviceRecordId,
    user: {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
    },
  });
});

// ── User Account Recovery / Link Phone + View Active Device & Linked Auth ────
router.get("/auth/security/overview", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const [identities, devices, events] = await Promise.all([
    db.select().from(userAuthIdentitiesTable).where(eq(userAuthIdentitiesTable.userId, userId)),
    db
      .select({
        id: registeredDevicesTable.id,
        deviceLabel: registeredDevicesTable.deviceLabel,
        deviceType: registeredDevicesTable.deviceType,
        osName: registeredDevicesTable.osName,
        browserApp: registeredDevicesTable.browserApp,
        isActive: registeredDevicesTable.isActive,
        lastIpPrefix: registeredDevicesTable.lastIpPrefix,
        lastLoginAt: registeredDevicesTable.lastLoginAt,
        registeredAt: registeredDevicesTable.registeredAt,
        revokedAt: registeredDevicesTable.revokedAt,
      })
      .from(registeredDevicesTable)
      .where(eq(registeredDevicesTable.userId, userId))
      .orderBy(desc(registeredDevicesTable.registeredAt)),
    db
      .select()
      .from(authSecurityEventsTable)
      .where(eq(authSecurityEventsTable.userId, userId))
      .orderBy(desc(authSecurityEventsTable.createdAt))
      .limit(20),
  ]);

  res.json({ identities, devices, events });
});

router.post("/auth/link/phone", requireAuth, authSecRateLimiter, async (req, res): Promise<void> => {
  const envCheck = isOtpProviderReady();
  if (!envCheck.allowed) {
    res.status(envCheck.status).json({ error: envCheck.error });
    return;
  }
  const parsed = z.object({ phone: z.string().min(10), otp: z.string().length(6) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid 10-digit phone and OTP required." });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  const otpCheck = validateAndConsumeOtpChallenge(phone, parsed.data.otp, "link");
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({ error: otpCheck.error });
    return;
  }
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.phone, phone));
  if (existing && existing.id !== req.user!.id) {
    res.status(409).json({ error: "This phone number is already linked to another FitNex account." });
    return;
  }

  await db.transaction(async (tx) => {
    await tx.update(usersTable).set({ phone }).where(eq(usersTable.id, req.user!.id));
    await tx
      .insert(userAuthIdentitiesTable)
      .values({ userId: req.user!.id, provider: "PHONE_OTP", providerSubject: phone })
      .onConflictDoNothing();
    await tx.insert(authSecurityEventsTable).values({
      userId: req.user!.id,
      eventType: "OAUTH_LINKED",
      provider: "PHONE_OTP",
      ipPrefix: anonymizeIpPrefix(req.ip),
      status: "ALLOW",
      reason: "Linked phone number to existing account",
    });
  });

  res.json({ linked: true, phone });
});

router.post("/auth/logout-all", requireAuth, async (req, res): Promise<void> => {
  await db.delete(sessionsTable).where(eq(sessionsTable.userId, req.user!.id));
  await db.insert(authSecurityEventsTable).values({
    userId: req.user!.id,
    eventType: "LOGOUT",
    provider: "PHONE_OTP",
    ipPrefix: anonymizeIpPrefix(req.ip),
    status: "ALLOW",
    reason: "Signed out of all active sessions",
  });
  res.json({ ok: true });
});

// ── Admin Security Activity Review ───────────────────────────────────────────
router.get("/admin-panel/security-events", requireAdmin, async (_req, res): Promise<void> => {
  const [events, devices] = await Promise.all([
    db.select().from(authSecurityEventsTable).orderBy(desc(authSecurityEventsTable.createdAt)).limit(60),
    db
      .select({
        id: registeredDevicesTable.id,
        userId: registeredDevicesTable.userId,
        deviceLabel: registeredDevicesTable.deviceLabel,
        deviceType: registeredDevicesTable.deviceType,
        osName: registeredDevicesTable.osName,
        isActive: registeredDevicesTable.isActive,
        lastIpPrefix: registeredDevicesTable.lastIpPrefix,
        lastLoginAt: registeredDevicesTable.lastLoginAt,
      })
      .from(registeredDevicesTable)
      .orderBy(desc(registeredDevicesTable.lastLoginAt))
      .limit(50),
  ]);
  res.json({ events, devices });
});

export default router;
