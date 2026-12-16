import crypto from "crypto";

const TOTP_STEP_SECONDS = 30;
const DEV_FALLBACK_SECRET = "fitnex-dev-secret-DO-NOT-USE-IN-PROD";

function getTotpSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production");
  }
  return secret || DEV_FALLBACK_SECRET;
}

/**
 * Compute the 6-digit HMAC-SHA1 TOTP code for a booking and time-step counter.
 */
export function computeCheckinCodeForCounter(bookingId: string, counter: number): string {
  const hmac = crypto
    .createHmac("sha1", getTotpSecret())
    .update(`${bookingId}:${counter}`)
    .digest("hex");
  return (parseInt(hmac.slice(0, 6), 16) % 1_000_000).toString().padStart(6, "0");
}

/**
 * Generate the current rotating 30-second check-in code and expiry metadata for a booking.
 */
export function generateCheckinTotp(bookingId: string, nowMs: number = Date.now()) {
  const nowSec = Math.floor(nowMs / 1000);
  const counter = Math.floor(nowSec / TOTP_STEP_SECONDS);
  const code = computeCheckinCodeForCounter(bookingId, counter);
  const rotatesInSeconds = TOTP_STEP_SECONDS - (nowSec % TOTP_STEP_SECONDS);
  const expiresAt = new Date((nowSec + rotatesInSeconds) * 1000);
  return {
    code,
    expiresAt,
    rotatesInSeconds,
    usingFallbackSecret: !process.env.SESSION_SECRET,
  };
}

/**
 * Validate a 6-digit check-in code against the current ±1 TOTP step window (max 90s grace).
 */
export function verifyCheckinTotp(bookingId: string, code: string, nowMs: number = Date.now()): boolean {
  const counter = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  const validCodes = [
    computeCheckinCodeForCounter(bookingId, counter - 1),
    computeCheckinCodeForCounter(bookingId, counter),
    computeCheckinCodeForCounter(bookingId, counter + 1),
  ];
  return validCodes.includes(code);
}
