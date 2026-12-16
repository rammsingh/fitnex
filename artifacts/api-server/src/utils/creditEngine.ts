export const CREDIT_RATE_INR = 10;
export const WELCOME_BONUS = 100;
export const REFERRAL_BONUS = 10;
export const MOCK_OTP = "802216";

export function normalizePhone(input: string): string {
  return input.replace(/\D+/g, "").slice(-10);
}

export function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function creditsToInr(credits: number): number {
  return credits * CREDIT_RATE_INR;
}

export function inrToCredits(inr: number): number {
  return Math.floor(inr / CREDIT_RATE_INR);
}

export function isValidPhone(phone: string): boolean {
  const normalized = normalizePhone(phone);
  return normalized.length === 10;
}

export function isValidOtp(otp: string, expectedOtp: string = MOCK_OTP): boolean {
  return otp === expectedOtp;
}

export function calcReferralReward(rewardStatus: string): { referrer: number; newUser: number } {
  if (rewardStatus === "AWARDED") {
    return { referrer: REFERRAL_BONUS, newUser: REFERRAL_BONUS };
  }
  return { referrer: 0, newUser: 0 };
}

export function isValidReferralCode(code: string): boolean {
  return /^[A-Z2-9]{8}$/.test(code);
}

export interface WalletDeductionResult {
  newBalance: number;
  newBonusBalance: number;
  paidCreditsUsed: number;
  bonusCreditsUsed: number;
}

/**
 * Deduct slot cost from bonusBalance first, then paid balance.
 */
export function deductWalletBuckets(
  balance: number,
  bonusBalance: number,
  cost: number,
): WalletDeductionResult {
  const available = balance + bonusBalance;
  if (cost < 0) throw new Error("Cost cannot be negative");
  if (available < cost) throw new Error("Insufficient Bharat Credits");

  const bonusCreditsUsed = Math.min(bonusBalance, cost);
  const paidCreditsUsed = cost - bonusCreditsUsed;
  return {
    newBalance: balance - paidCreditsUsed,
    newBonusBalance: bonusBalance - bonusCreditsUsed,
    paidCreditsUsed,
    bonusCreditsUsed,
  };
}

export interface WalletRefundResult {
  newBalance: number;
  newBonusBalance: number;
  paidRefunded: number;
  bonusRefunded: number;
}

/**
 * Refund a cancelled booking back to its original paid/bonus wallet buckets.
 * For legacy rows created before bucket tracking (paidCreditsUsed + bonusCreditsUsed === 0),
 * falls back to crediting paid balance.
 */
export function refundWalletBuckets(
  balance: number,
  bonusBalance: number,
  creditsCharged: number,
  paidCreditsUsed: number,
  bonusCreditsUsed: number,
): WalletRefundResult {
  const trackedTotal = paidCreditsUsed + bonusCreditsUsed;
  if (trackedTotal === creditsCharged && creditsCharged > 0) {
    return {
      newBalance: balance + paidCreditsUsed,
      newBonusBalance: bonusBalance + bonusCreditsUsed,
      paidRefunded: paidCreditsUsed,
      bonusRefunded: bonusCreditsUsed,
    };
  }
  return {
    newBalance: balance + creditsCharged,
    newBonusBalance: bonusBalance,
    paidRefunded: creditsCharged,
    bonusRefunded: 0,
  };
}
