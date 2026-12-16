export const COMMISSION_RATE = 0.25;
export const GST_RATE = 0.18;
export const INR_PER_CREDIT = 10;

export interface SettlementBreakdown {
  grossCredits: number;
  commission: number;
  gst: number;
  netCredits: number;
  commissionInr: number;
  gstInr: number;
  netInr: number;
}

/**
 * Compute platform commission (25%), GST on commission (18%), and partner net payable credits.
 */
export function calcSettlement(grossCredits: number): SettlementBreakdown {
  const safeGross = Math.max(0, Math.floor(grossCredits));
  const commission = Math.floor(safeGross * COMMISSION_RATE);
  const gst = Math.floor(commission * GST_RATE);
  const netCredits = safeGross - commission - gst;
  return {
    grossCredits: safeGross,
    commission,
    gst,
    netCredits,
    commissionInr: commission * INR_PER_CREDIT,
    gstInr: gst * INR_PER_CREDIT,
    netInr: netCredits * INR_PER_CREDIT,
  };
}

/**
 * Compute partner credits currently eligible for payout from ATTENDED gross earnings.
 * Deducts platform commission (25%), GST (18% of commission), paid payouts, and pending payouts.
 */
export function calcAvailableForPayout(
  attendedGrossCredits: number,
  paidOutCredits: number,
  pendingPayoutCredits: number,
): number {
  const { netCredits } = calcSettlement(attendedGrossCredits);
  return Math.max(0, netCredits - Math.max(0, paidOutCredits) - Math.max(0, pendingPayoutCredits));
}
