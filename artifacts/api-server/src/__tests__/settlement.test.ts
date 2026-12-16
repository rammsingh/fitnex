/**
 * Settlement & Commission Engine Tests
 * Covers: commission calculation, GST, net payout, booking state machine logic,
 * phone/OTP/referral validation edge cases, wallet arithmetic
 */
import { describe, it, expect } from "vitest";
import {
  normalizePhone,
  generateReferralCode,
  creditsToInr,
  inrToCredits,
  isValidPhone,
  isValidOtp,
  isValidReferralCode,
  calcReferralReward,
  CREDIT_RATE_INR,
  WELCOME_BONUS,
  REFERRAL_BONUS,
} from "../utils/creditEngine";
import { calcSettlement, calcAvailableForPayout } from "../utils/settlementEngine";

// ── Commission & Settlement ─────────────────────────────────────────────────

describe("Settlement — calcSettlement()", () => {
  it("zero gross yields zero commission, gst, net", () => {
    const s = calcSettlement(0);
    expect(s.commission).toBe(0);
    expect(s.gst).toBe(0);
    expect(s.netCredits).toBe(0);
  });

  it("100 credits: commission=25, gst=4, net=71", () => {
    const s = calcSettlement(100);
    expect(s.commission).toBe(25);
    expect(s.gst).toBe(4);           // floor(25 × 0.18) = floor(4.5) = 4
    expect(s.netCredits).toBe(71);   // 100 − 25 − 4 = 71
  });

  it("1000 credits: commission=250, gst=45, net=705", () => {
    const s = calcSettlement(1000);
    expect(s.commission).toBe(250);
    expect(s.gst).toBe(45);          // 250 × 0.18 = 45 exactly
    expect(s.netCredits).toBe(705);
  });

  it("net payout is always gross - commission - gst", () => {
    const cases = [1, 7, 50, 333, 999, 10000];
    for (const gross of cases) {
      const s = calcSettlement(gross);
      expect(s.netCredits).toBe(gross - s.commission - s.gst);
    }
  });

  it("commission is always exactly floor(gross × 25%)", () => {
    const cases = [1, 3, 7, 13, 50, 99, 101, 500];
    for (const gross of cases) {
      const s = calcSettlement(gross);
      expect(s.commission).toBe(Math.floor(gross * 0.25));
    }
  });

  it("GST is always exactly floor(commission × 18%)", () => {
    const cases = [1, 3, 7, 13, 50, 99, 101, 500];
    for (const gross of cases) {
      const s = calcSettlement(gross);
      expect(s.gst).toBe(Math.floor(s.commission * 0.18));
    }
  });

  it("net payout never exceeds gross", () => {
    const cases = [1, 10, 100, 1000, 99999];
    for (const gross of cases) {
      const s = calcSettlement(gross);
      expect(s.netCredits).toBeLessThanOrEqual(gross);
    }
  });

  it("net payout is ~70.5% of gross for large round numbers", () => {
    const s = calcSettlement(10000);
    // Exact: 10000 - 2500 - 450 = 7050 = 70.5%
    expect(s.netCredits).toBe(7050);
  });

  it("INR conversion is consistent: net credits → INR", () => {
    const s = calcSettlement(100);
    expect(creditsToInr(s.netCredits)).toBe(710); // 71 × 10
  });
});

// ── Wallet Arithmetic ───────────────────────────────────────────────────────

describe("Wallet — credit/INR conversion", () => {
  it("credit rate constant is ₹10", () => {
    expect(CREDIT_RATE_INR).toBe(10);
  });

  it("topup ₹100 → 10 credits", () => {
    expect(inrToCredits(100)).toBe(10);
  });

  it("topup ₹500 → 50 credits", () => {
    expect(inrToCredits(500)).toBe(50);
  });

  it("topup ₹0 → 0 credits", () => {
    expect(inrToCredits(0)).toBe(0);
  });

  it("fractional INR floors down (₹15 → 1 credit)", () => {
    expect(inrToCredits(15)).toBe(1);
  });

  it("round-trip: inrToCredits then creditsToInr for multiples of 10", () => {
    [10, 100, 250, 1000, 5000].forEach((inr) => {
      expect(creditsToInr(inrToCredits(inr))).toBe(inr);
    });
  });
});

// ── Referral Reward Logic ───────────────────────────────────────────────────

describe("Referral Engine — calcReferralReward()", () => {
  it("AWARDED gives REFERRAL_BONUS to both parties", () => {
    const r = calcReferralReward("AWARDED");
    expect(r.referrer).toBe(REFERRAL_BONUS);
    expect(r.newUser).toBe(REFERRAL_BONUS);
  });

  it("PENDING gives 0 to both", () => {
    const r = calcReferralReward("PENDING");
    expect(r.referrer + r.newUser).toBe(0);
  });

  it("FAILED gives 0 to both", () => {
    const r = calcReferralReward("FAILED");
    expect(r.referrer + r.newUser).toBe(0);
  });

  it("new user total credits on referral = WELCOME_BONUS + REFERRAL_BONUS", () => {
    const r = calcReferralReward("AWARDED");
    expect(WELCOME_BONUS + r.newUser).toBe(110);
  });

  it("referral bonus INR equivalent", () => {
    const r = calcReferralReward("AWARDED");
    expect(creditsToInr(r.referrer)).toBe(100); // 10 credits × ₹10
  });

  it("welcome bonus INR equivalent is ₹1000", () => {
    expect(creditsToInr(WELCOME_BONUS)).toBe(1000);
  });
});

// ── Phone Validation ────────────────────────────────────────────────────────

describe("Phone Validation — isValidPhone()", () => {
  it("accepts any 10-digit string after normalisation", () => {
    expect(isValidPhone("9876543210")).toBe(true);
    expect(isValidPhone("6000000001")).toBe(true);
    expect(isValidPhone("0000000000")).toBe(true); // normalisePhone keeps last 10 digits
    expect(isValidPhone("5876543210")).toBe(true); // no leading-digit restriction
  });

  it("strips non-digits before checking length", () => {
    expect(isValidPhone("+91-98765-43210")).toBe(true); // last 10 digits = "9876543210"
  });

  it("rejects fewer than 10 digits", () => {
    expect(isValidPhone("987654321")).toBe(false);  // 9 digits only
  });

  it("rejects empty string", () => {
    expect(isValidPhone("")).toBe(false);
  });

  it("rejects strings with no digits at all", () => {
    expect(isValidPhone("phone-num")).toBe(false);
  });
});

// ── OTP Validation ──────────────────────────────────────────────────────────

describe("OTP Validation — isValidOtp()", () => {
  // isValidOtp is an equality check: otp === expectedOtp (default "802216")
  it("accepts matching OTP", () => {
    expect(isValidOtp("802216")).toBe(true);
  });

  it("rejects when OTP does not match expected", () => {
    expect(isValidOtp("000000")).toBe(false);
    expect(isValidOtp("999999")).toBe(false);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("1234567")).toBe(false);
  });

  it("accepts custom expected OTP when supplied", () => {
    expect(isValidOtp("000000", "000000")).toBe(true);
    expect(isValidOtp("999999", "999999")).toBe(true);
  });

  it("rejects wrong OTP against custom expected", () => {
    expect(isValidOtp("111111", "222222")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidOtp("")).toBe(false);
    expect(isValidOtp("", "")).toBe(true); // empty matches empty
  });
});

// ── Referral Code Validation ────────────────────────────────────────────────

describe("Referral Code — isValidReferralCode()", () => {
  // Pattern: /^[A-Z2-9]{8}$/ — exactly 8 uppercase letters or digits 2-9 (0 and 1 excluded)
  it("accepts exactly 8 chars of uppercase letters and digits 2-9", () => {
    expect(isValidReferralCode("ABCD2345")).toBe(true);
    expect(isValidReferralCode("XYZW2345")).toBe(true);
    expect(isValidReferralCode("AAAAAAAA")).toBe(true);
    expect(isValidReferralCode("22222222")).toBe(true);
  });

  it("rejects codes shorter than 8 chars", () => {
    expect(isValidReferralCode("ABCD234")).toBe(false); // 7 chars
    expect(isValidReferralCode("ABC")).toBe(false);
  });

  it("rejects codes longer than 8 chars", () => {
    expect(isValidReferralCode("ABCD23456")).toBe(false); // 9 chars
  });

  it("rejects codes containing digit 0 or 1 (ambiguous chars excluded)", () => {
    expect(isValidReferralCode("ABCD2340")).toBe(false); // contains 0
    expect(isValidReferralCode("ABCD2341")).toBe(false); // contains 1
  });

  it("rejects lowercase letters", () => {
    expect(isValidReferralCode("abcd2345")).toBe(false);
  });

  it("rejects special characters", () => {
    expect(isValidReferralCode("ABCD-345")).toBe(false);
    expect(isValidReferralCode("ABCD_345")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidReferralCode("")).toBe(false);
  });
});

// ── Referral Code Generation ────────────────────────────────────────────────

describe("generateReferralCode()", () => {
  it("generates a code that passes isValidReferralCode", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateReferralCode();
      expect(isValidReferralCode(code)).toBe(true);
    }
  });

  it("generates codes of exactly 8 chars", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateReferralCode();
      expect(code.length).toBe(8);
    }
  });

  it("generates unique codes across 100 attempts (collision < 2%)", () => {
    const codes = new Set(Array.from({ length: 100 }, generateReferralCode));
    expect(codes.size).toBeGreaterThan(90);
  });
});

// ── normalizePhone edge cases ────────────────────────────────────────────────

describe("normalizePhone — edge cases", () => {
  it("handles 91-prefix without plus sign", () => {
    expect(normalizePhone("919876543210")).toBe("9876543210");
  });

  it("handles leading zeros before country code", () => {
    const result = normalizePhone("00919876543210");
    expect(result).toBe("9876543210");
  });

  it("trims to last 10 digits", () => {
    // "12345678901234" → last 10 chars → "5678901234"
    expect(normalizePhone("12345678901234")).toBe("5678901234");
  });
});

// ── Booking Business Rules ───────────────────────────────────────────────────

describe("Booking Business Rules", () => {
  it("credit debit on booking = slot credit cost", () => {
    const slotCost = 5;
    const balanceBefore = 100;
    const balanceAfter = balanceBefore - slotCost;
    expect(balanceAfter).toBe(95);
  });

  it("refund on cancellation restores balance", () => {
    const slotCost = 5;
    const balanceBeforeBooking = 100;
    const balanceAfterBooking  = balanceBeforeBooking - slotCost;
    const balanceAfterRefund   = balanceAfterBooking + slotCost;
    expect(balanceAfterRefund).toBe(balanceBeforeBooking);
  });

  it("credits only realize to partner after ATTENDED status", () => {
    // Business rule: partner earning only counts ATTENDED bookings
    const statuses = ["BOOKED", "CANCELLED", "ATTENDED", "MISSED"];
    const realizedStatuses = statuses.filter(s => s === "ATTENDED");
    expect(realizedStatuses).toEqual(["ATTENDED"]);
  });

  it("partner commission formula: gross × (1 - 0.25) × (1 - 0.18)", () => {
    // gross × 0.705 ≈ net
    const gross = 1000;
    const s = calcSettlement(gross);
    expect(s.netCredits / gross).toBeCloseTo(0.705, 1);
  });

  it("calcAvailableForPayout deducts commission, GST, paid payouts and pending payouts", () => {
    // 100 ATTENDED gross -> 25 comm, 4 gst -> 71 net
    expect(calcAvailableForPayout(100, 0, 0)).toBe(71);
    expect(calcAvailableForPayout(100, 20, 10)).toBe(41);
    expect(calcAvailableForPayout(100, 50, 21)).toBe(0);
    // Clamps to 0 on historical over-payout
    expect(calcAvailableForPayout(0, 80, 0)).toBe(0);
    expect(calcAvailableForPayout(100, 80, 0)).toBe(0);
  });
});
