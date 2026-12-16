import { describe, it, expect, afterEach } from "vitest";
import {
  generateCheckinTotp,
  verifyCheckinTotp,
} from "../lib/checkinTotp";

describe("Check-in TOTP Engine", () => {
  const origEnv = process.env.NODE_ENV;
  const origSecret = process.env.SESSION_SECRET;

  afterEach(() => {
    process.env.NODE_ENV = origEnv;
    if (origSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = origSecret;
  });

  it("generates a 6-digit code and verifies within the ±30s grace window", () => {
    process.env.SESSION_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
    const now = 1_700_000_010_000;
    const generated = generateCheckinTotp("booking-uuid-1", now);

    expect(generated.code).toMatch(/^\d{6}$/);
    expect(generated.usingFallbackSecret).toBe(false);
    expect(verifyCheckinTotp("booking-uuid-1", generated.code, now)).toBe(true);
    // Still valid 30s later (previous step grace window)
    expect(verifyCheckinTotp("booking-uuid-1", generated.code, now + 30_000)).toBe(true);
  });

  it("rejects codes outside the ±1 step expiry window and wrong booking IDs", () => {
    process.env.SESSION_SECRET = "test-secret-0123456789abcdef0123456789abcdef";
    const now = 1_700_000_010_000;
    const generated = generateCheckinTotp("booking-uuid-1", now);

    // Expired 90 seconds later
    expect(verifyCheckinTotp("booking-uuid-1", generated.code, now + 90_000)).toBe(false);
    // Wrong booking ID
    expect(verifyCheckinTotp("booking-uuid-2", generated.code, now)).toBe(false);
  });

  it("refuses fallback secret when NODE_ENV=production and SESSION_SECRET is unset", () => {
    process.env.NODE_ENV = "production";
    delete process.env.SESSION_SECRET;

    expect(() => generateCheckinTotp("booking-uuid-1")).toThrow(
      "SESSION_SECRET must be set in production",
    );
  });
});
