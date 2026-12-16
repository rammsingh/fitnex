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
  deductWalletBuckets,
  refundWalletBuckets,
  CREDIT_RATE_INR,
  WELCOME_BONUS,
  REFERRAL_BONUS,
  MOCK_OTP,
} from "../utils/creditEngine";

// ── Constants ──────────────────────────────────────────────────────────────

describe("Credit Engine — Constants", () => {
  it("credit rate is ₹10 per credit", () => {
    expect(CREDIT_RATE_INR).toBe(10);
  });

  it("welcome bonus is 100 credits", () => {
    expect(WELCOME_BONUS).toBe(100);
  });

  it("referral bonus is 10 credits per party", () => {
    expect(REFERRAL_BONUS).toBe(10);
  });

  it("mock OTP is 802216", () => {
    expect(MOCK_OTP).toBe("802216");
  });
});

// ── normalizePhone ──────────────────────────────────────────────────────────

describe("normalizePhone", () => {
  it("strips non-digit chars and keeps last 10 digits", () => {
    expect(normalizePhone("9876543210")).toBe("9876543210");
  });

  it("strips country code prefix +91", () => {
    expect(normalizePhone("+919876543210")).toBe("9876543210");
  });

  it("strips spaces and dashes", () => {
    expect(normalizePhone("98765 43210")).toBe("9876543210");
    expect(normalizePhone("9876-543-210")).toBe("9876543210");
  });

  it("handles leading 91 with 12 digits", () => {
    expect(normalizePhone("919876543210")).toBe("9876543210");
  });

  it("returns empty string for no digits", () => {
    expect(normalizePhone("abc")).toBe("");
  });

  it("returns last 10 when given more than 10 digits", () => {
    expect(normalizePhone("00919876543210")).toBe("9876543210");
  });
});

// ── isValidPhone ───────────────────────────────────────────────────────────

describe("isValidPhone", () => {
  it("returns true for a 10-digit phone", () => {
    expect(isValidPhone("9876543210")).toBe(true);
  });

  it("returns true for phone with country code", () => {
    expect(isValidPhone("+919876543210")).toBe(true);
  });

  it("returns false for fewer than 10 digits", () => {
    expect(isValidPhone("98765")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isValidPhone("")).toBe(false);
  });
});

// ── isValidOtp ─────────────────────────────────────────────────────────────

describe("isValidOtp", () => {
  it("accepts the default mock OTP 802216", () => {
    expect(isValidOtp("802216")).toBe(true);
  });

  it("rejects wrong OTP", () => {
    expect(isValidOtp("000000")).toBe(false);
    expect(isValidOtp("654321")).toBe(false);
  });

  it("accepts a custom expected OTP", () => {
    expect(isValidOtp("999999", "999999")).toBe(true);
  });

  it("rejects when OTP does not match custom expected", () => {
    expect(isValidOtp("123456", "999999")).toBe(false);
  });
});

// ── generateReferralCode ────────────────────────────────────────────────────

describe("generateReferralCode", () => {
  it("generates an 8-character code", () => {
    const code = generateReferralCode();
    expect(code).toHaveLength(8);
  });

  it("uses only allowed characters (no 0, 1, I, O)", () => {
    for (let i = 0; i < 100; i++) {
      const code = generateReferralCode();
      expect(code).toMatch(/^[A-Z2-9]+$/);
      expect(code).not.toMatch(/[01IO]/);
    }
  });

  it("generates unique codes on repeated calls", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateReferralCode()));
    expect(codes.size).toBeGreaterThan(40);
  });
});

// ── isValidReferralCode ─────────────────────────────────────────────────────

describe("isValidReferralCode", () => {
  it("accepts a valid 8-char code", () => {
    expect(isValidReferralCode("U9TG4REK")).toBe(true);
  });

  it("rejects code shorter than 8 chars", () => {
    expect(isValidReferralCode("U9TG4RE")).toBe(false);
  });

  it("rejects code with lowercase letters", () => {
    expect(isValidReferralCode("u9tg4rek")).toBe(false);
  });

  it("rejects code with disallowed chars (0, 1, I, O)", () => {
    expect(isValidReferralCode("U9TG0REK")).toBe(false);
    expect(isValidReferralCode("U9TGIRE K")).toBe(false);
  });

  it("rejects code longer than 8 chars", () => {
    expect(isValidReferralCode("U9TG4REKX")).toBe(false);
  });
});

// ── creditsToInr / inrToCredits ─────────────────────────────────────────────

describe("creditsToInr", () => {
  it("converts 1 credit → ₹10", () => {
    expect(creditsToInr(1)).toBe(10);
  });

  it("converts 100 credits → ₹1000", () => {
    expect(creditsToInr(100)).toBe(1000);
  });

  it("converts 0 credits → ₹0", () => {
    expect(creditsToInr(0)).toBe(0);
  });

  it("converts WELCOME_BONUS to ₹1000", () => {
    expect(creditsToInr(WELCOME_BONUS)).toBe(1000);
  });
});

describe("inrToCredits", () => {
  it("converts ₹10 → 1 credit", () => {
    expect(inrToCredits(10)).toBe(1);
  });

  it("converts ₹100 → 10 credits", () => {
    expect(inrToCredits(100)).toBe(10);
  });

  it("floors partial credits (₹15 → 1 credit)", () => {
    expect(inrToCredits(15)).toBe(1);
  });

  it("converts ₹0 → 0 credits", () => {
    expect(inrToCredits(0)).toBe(0);
  });

  it("inrToCredits and creditsToInr are inverse for whole amounts", () => {
    const amounts = [10, 50, 100, 500, 1000];
    for (const inr of amounts) {
      expect(creditsToInr(inrToCredits(inr))).toBe(inr);
    }
  });
});

// ── calcReferralReward ──────────────────────────────────────────────────────

describe("calcReferralReward", () => {
  it("returns REFERRAL_BONUS for both parties when AWARDED", () => {
    const reward = calcReferralReward("AWARDED");
    expect(reward.referrer).toBe(REFERRAL_BONUS);
    expect(reward.newUser).toBe(REFERRAL_BONUS);
  });

  it("returns 0 for both parties when PENDING", () => {
    const reward = calcReferralReward("PENDING");
    expect(reward.referrer).toBe(0);
    expect(reward.newUser).toBe(0);
  });

  it("returns 0 for both parties when FAILED", () => {
    const reward = calcReferralReward("FAILED");
    expect(reward.referrer).toBe(0);
    expect(reward.newUser).toBe(0);
  });

  it("returns 0 for unknown status", () => {
    const reward = calcReferralReward("UNKNOWN");
    expect(reward.referrer).toBe(0);
    expect(reward.newUser).toBe(0);
  });

  it("new user total after signup = WELCOME_BONUS + REFERRAL_BONUS when referred", () => {
    const reward = calcReferralReward("AWARDED");
    expect(WELCOME_BONUS + reward.newUser).toBe(110);
  });
});

// ── Wallet Bucket Deduction & Cancellation Refund ───────────────────────────

describe("Wallet Buckets — deductWalletBuckets & refundWalletBuckets", () => {
  it("deducts bonusBalance first and paid balance second for mixed-balance booking", () => {
    const res = deductWalletBuckets(50, 30, 60);
    expect(res.bonusCreditsUsed).toBe(30);
    expect(res.paidCreditsUsed).toBe(30);
    expect(res.newBonusBalance).toBe(0);
    expect(res.newBalance).toBe(20);
  });

  it("deducts only bonusBalance when bonus covers full cost", () => {
    const res = deductWalletBuckets(50, 100, 40);
    expect(res.bonusCreditsUsed).toBe(40);
    expect(res.paidCreditsUsed).toBe(0);
    expect(res.newBonusBalance).toBe(60);
    expect(res.newBalance).toBe(50);
  });

  it("deducts only paid balance when bonusBalance is 0", () => {
    const res = deductWalletBuckets(80, 0, 25);
    expect(res.bonusCreditsUsed).toBe(0);
    expect(res.paidCreditsUsed).toBe(25);
    expect(res.newBonusBalance).toBe(0);
    expect(res.newBalance).toBe(55);
  });

  it("throws on insufficient combined credits", () => {
    expect(() => deductWalletBuckets(20, 30, 51)).toThrow("Insufficient Bharat Credits");
  });

  it("refunds mixed-balance booking back to exact original paid and bonus buckets", () => {
    const deducted = deductWalletBuckets(50, 30, 60); // paidUsed=30, bonusUsed=30 -> left 20 paid, 0 bonus
    const refunded = refundWalletBuckets(
      deducted.newBalance,
      deducted.newBonusBalance,
      60,
      deducted.paidCreditsUsed,
      deducted.bonusCreditsUsed,
    );
    expect(refunded.newBalance).toBe(50);
    expect(refunded.newBonusBalance).toBe(30);
    expect(refunded.paidRefunded).toBe(30);
    expect(refunded.bonusRefunded).toBe(30);
  });

  it("refunds pure-bonus booking back into bonusBalance only (not main balance)", () => {
    const deducted = deductWalletBuckets(10, 100, 25); // 10 paid, 75 bonus
    const refunded = refundWalletBuckets(
      deducted.newBalance,
      deducted.newBonusBalance,
      25,
      deducted.paidCreditsUsed,
      deducted.bonusCreditsUsed,
    );
    expect(refunded.newBalance).toBe(10);
    expect(refunded.newBonusBalance).toBe(100);
  });

  it("falls back to paid balance for legacy rows with 0/0 tracked buckets", () => {
    const refunded = refundWalletBuckets(10, 20, 40, 0, 0);
    expect(refunded.newBalance).toBe(50);
    expect(refunded.newBonusBalance).toBe(20);
  });
});
