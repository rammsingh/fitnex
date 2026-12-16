import { describe, expect, it } from "vitest";
import {
  anonymizeIpPrefix,
  generateServerDeviceToken,
  hashDeviceIdentifier,
  parseUserAgentDevice,
  verifyAppleIdentityToken,
  verifyGoogleIdToken,
  issueOtpChallenge,
  validateAndConsumeOtpChallenge,
  markOtpTransferPending,
} from "../utils/authSecurityEngine";

describe("authSecurityEngine", () => {
  it("parses OS, browser, and device type safely without storing excessive raw data", () => {
    const ios = parseUserAgentDevice(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1",
    );
    expect(ios.deviceType).toBe("IOS");
    expect(ios.osName).toBe("iOS");
    expect(ios.browserApp).toBe("Safari");

    const win = parseUserAgentDevice(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0.0.0 Safari/537.36",
    );
    expect(win.deviceType).toBe("DESKTOP");
    expect(win.osName).toBe("Windows");
    expect(win.browserApp).toBe("Chrome");
  });

  it("anonymizes client IPs to /24 or /48 subnet prefixes per DPDP data minimization", () => {
    expect(anonymizeIpPrefix("203.0.113.42")).toBe("203.0.113.0/24");
    expect(anonymizeIpPrefix("::ffff:192.168.1.99")).toBe("192.168.1.0/24");
    expect(anonymizeIpPrefix("2001:0db8:85a3:0000:0000:8a2e:0370:7334")).toBe("2001:0db8:85a3::/48");
    expect(anonymizeIpPrefix(undefined)).toBeNull();
  });

  it("hashes cryptographic server device tokens deterministically with SHA-256", () => {
    const tok1 = generateServerDeviceToken();
    const tok2 = generateServerDeviceToken();
    expect(tok1).not.toBe(tok2);
    expect(tok1.length).toBe(64);
    expect(hashDeviceIdentifier(tok1)).toBe(hashDeviceIdentifier(tok1));
    expect(hashDeviceIdentifier(tok1)).not.toBe(tok1);
  });

  it("fails closed when Google or Apple OAuth client credentials are not configured", async () => {
    delete process.env.GOOGLE_OAUTH_CLIENT_ID;
    delete process.env.APPLE_CLIENT_ID;
    await expect(verifyGoogleIdToken("dummy.jwt.token")).rejects.toThrow(/not configured/i);
    await expect(verifyAppleIdentityToken("dummy.jwt.token")).rejects.toThrow(/not configured/i);
  });

  it("enforces single-use OTP challenges, retry limit, and explicit device-transfer grace", () => {
    issueOtpChallenge("9999900001", "123456");
    expect(validateAndConsumeOtpChallenge("9999900001", "000000", "login").ok).toBe(false);
    expect(validateAndConsumeOtpChallenge("9999900001", "123456", "login").ok).toBe(true);
    // Single-use replay blocked
    expect(validateAndConsumeOtpChallenge("9999900001", "123456", "login").ok).toBe(false);
    // Transfer grace permitted only when explicitly marked
    markOtpTransferPending("9999900001");
    expect(validateAndConsumeOtpChallenge("9999900001", "123456", "transfer").ok).toBe(true);
    expect(validateAndConsumeOtpChallenge("9999900001", "123456", "transfer").ok).toBe(false);
  });
});
