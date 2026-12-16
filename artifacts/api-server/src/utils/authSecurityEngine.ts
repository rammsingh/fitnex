import crypto from "node:crypto";

export const DEVICE_COOKIE = "fb_device";

export interface ParsedDeviceMetadata {
  deviceType: "DESKTOP" | "MOBILE" | "TABLET" | "IOS" | "ANDROID";
  osName: string;
  browserApp: string;
  deviceLabel: string;
  userAgentSummary: string;
}

export function parseUserAgentDevice(userAgentRaw: string | undefined, hintType?: string): ParsedDeviceMetadata {
  const ua = (userAgentRaw ?? "").trim();
  const uaLower = ua.toLowerCase();

  let osName = "Unknown OS";
  let deviceType: ParsedDeviceMetadata["deviceType"] = "DESKTOP";

  if (/iphone|ipad|ipod/i.test(uaLower) || hintType === "IOS") {
    osName = /ipad/i.test(uaLower) ? "iPadOS" : "iOS";
    deviceType = "IOS";
  } else if (/android/i.test(uaLower) || hintType === "ANDROID") {
    osName = "Android";
    deviceType = "ANDROID";
  } else if (/windows/i.test(uaLower)) {
    osName = "Windows";
    deviceType = "DESKTOP";
  } else if (/mac os x|macintosh/i.test(uaLower)) {
    osName = "macOS";
    deviceType = "DESKTOP";
  } else if (/linux/i.test(uaLower)) {
    osName = "Linux";
    deviceType = "DESKTOP";
  }

  let browserApp = "Web Browser";
  if (/edg\//i.test(uaLower)) browserApp = "Edge";
  else if (/chrome|crios/i.test(uaLower)) browserApp = "Chrome";
  else if (/safari/i.test(uaLower) && !/chrome/i.test(uaLower)) browserApp = "Safari";
  else if (/firefox|fxios/i.test(uaLower)) browserApp = "Firefox";
  else if (/node|vitest|undici/i.test(uaLower)) browserApp = "API Client";

  const deviceLabel = `${browserApp} on ${osName}`;
  const userAgentSummary = ua.slice(0, 180) || "Unknown User-Agent";

  return { deviceType, osName, browserApp, deviceLabel, userAgentSummary };
}

/**
 * Truncate IP address to /24 (IPv4) or /48 (IPv6) prefix for DPDP data minimization.
 * Never stores raw full client IP address in registered_devices or auth_security_events.
 */
export function anonymizeIpPrefix(ipRaw: string | undefined): string | null {
  if (!ipRaw) return null;
  const cleaned = ipRaw.split(",")[0].trim().replace(/^::ffff:/, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(cleaned)) {
    const parts = cleaned.split(".");
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  if (cleaned.includes(":")) {
    const parts = cleaned.split(":").slice(0, 3);
    return `${parts.join(":")}::/48`;
  }
  return null;
}

export function generateServerDeviceToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashDeviceIdentifier(rawIdentifier: string): string {
  return crypto.createHash("sha256").update(rawIdentifier).digest("hex");
}

interface OtpChallengeRecord {
  code: string;
  expiresAt: number;
  consumed: boolean;
  transferPending: boolean;
  failedAttempts: number;
}

const otpChallengeMap = new Map<string, OtpChallengeRecord>();

export function isOtpProviderReady(): { allowed: true } | { allowed: false; status: number; error: string } {
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.SMS_PROVIDER_KEY &&
    process.env.ALLOW_MOCK_OTP_IN_PROD !== "true"
  ) {
    return { allowed: false, status: 503, error: "SMS OTP provider is not configured in production." };
  }
  return { allowed: true };
}

export function issueOtpChallenge(phone: string, code: string, ttlMs = 5 * 60_000): void {
  otpChallengeMap.set(phone, {
    code,
    expiresAt: Date.now() + ttlMs,
    consumed: false,
    transferPending: false,
    failedAttempts: 0,
  });
}

export function validateAndConsumeOtpChallenge(
  phone: string,
  submittedOtp: string,
  mode: "login" | "transfer" | "link",
): { ok: true } | { ok: false; status: number; error: string } {
  const challenge = otpChallengeMap.get(phone);
  if (!challenge) {
    return { ok: false, status: 401, error: "No active OTP request found. Please request a fresh OTP." };
  }
  if (Date.now() > challenge.expiresAt) {
    otpChallengeMap.delete(phone);
    return { ok: false, status: 401, error: "OTP has expired. Please request a fresh OTP." };
  }
  if (challenge.consumed && !(mode === "transfer" && challenge.transferPending)) {
    return { ok: false, status: 401, error: "OTP already used. Please request a fresh OTP." };
  }
  if (submittedOtp !== challenge.code) {
    challenge.failedAttempts += 1;
    if (challenge.failedAttempts >= 5) {
      otpChallengeMap.delete(phone);
      return { ok: false, status: 429, error: "Too many failed OTP attempts. Please request a fresh OTP." };
    }
    return { ok: false, status: 401, error: "Invalid OTP" };
  }
  challenge.consumed = true;
  challenge.transferPending = false;
  return { ok: true };
}

export function markOtpTransferPending(phone: string): void {
  const challenge = otpChallengeMap.get(phone);
  if (challenge && Date.now() <= challenge.expiresAt) {
    challenge.transferPending = true;
  }
}

export interface VerifiedOAuthProfile {
  provider: "GOOGLE" | "APPLE";
  providerSubject: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
}

/**
 * Validates signed Google OIDC ID Token or Apple Sign-In JWT against official JWKS endpoints.
 * Rejects unverified emails, mismatched audience (`aud`), or expired tokens.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedOAuthProfile> {
  const expectedClientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (!expectedClientId) {
    throw new Error("Google Sign-In is not configured (missing GOOGLE_OAUTH_CLIENT_ID).");
  }

  const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!resp.ok) {
    throw new Error("Invalid or expired Google ID token.");
  }
  const claims = (await resp.json()) as {
    sub?: string;
    aud?: string;
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    exp?: string | number;
  };

  if (!claims.sub || claims.aud !== expectedClientId) {
    throw new Error("Google token audience mismatch or missing subject.");
  }
  const expSec = Number(claims.exp ?? 0);
  if (expSec > 0 && expSec * 1000 < Date.now()) {
    throw new Error("Google ID token has expired.");
  }
  const emailVerified = claims.email_verified === true || claims.email_verified === "true";
  if (claims.email && !emailVerified) {
    throw new Error("Google account email is not verified.");
  }

  return {
    provider: "GOOGLE",
    providerSubject: claims.sub,
    email: claims.email?.toLowerCase() ?? null,
    emailVerified,
    fullName: claims.name?.trim() || null,
  };
}

export async function verifyAppleIdentityToken(idToken: string): Promise<VerifiedOAuthProfile> {
  const expectedClientId = process.env.APPLE_CLIENT_ID;
  if (!expectedClientId) {
    throw new Error("Apple Sign-In is not configured (missing APPLE_CLIENT_ID).");
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Apple JWT.");
  }

  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as { kid?: string; alg?: string };
  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
    iss?: string;
    aud?: string;
    sub?: string;
    email?: string;
    email_verified?: string | boolean;
    exp?: number;
  };

  if (payload.iss !== "https://appleid.apple.com" || payload.aud !== expectedClientId || !payload.sub) {
    throw new Error("Invalid Apple token issuer, audience, or subject.");
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) {
    throw new Error("Apple identity token expired.");
  }

  const jwksResp = await fetch("https://appleid.apple.com/auth/keys");
  if (!jwksResp.ok) {
    throw new Error("Unable to fetch Apple JWKS public keys.");
  }
  const jwks = (await jwksResp.json()) as { keys: Array<{ kid?: string; [k: string]: unknown }> };
  const matchingKey = jwks.keys.find((k) => k.kid === header.kid);
  if (!matchingKey) {
    throw new Error("No matching Apple signing key found.");
  }

  const pubKey = crypto.createPublicKey({ key: matchingKey as crypto.JsonWebKeyInput["key"], format: "jwk" });
  const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`, "ascii");
  const signature = Buffer.from(parts[2], "base64url");
  const verified = crypto.verify("RSA-SHA256", signingInput, pubKey, signature);
  if (!verified) {
    throw new Error("Invalid Apple JWT cryptographic signature.");
  }

  const emailVerified = payload.email_verified === true || payload.email_verified === "true";
  return {
    provider: "APPLE",
    providerSubject: payload.sub,
    email: payload.email?.toLowerCase() ?? null,
    emailVerified,
    fullName: null,
  };
}
