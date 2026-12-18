export type LashCashTier = 'Studio Member' | 'Pro Artist' | 'Master Salon VIP';

export interface LashCashSummary {
  points: number;
  tier: LashCashTier;
  nextTier: LashCashTier | null;
  pointsToNextTier: number;
  progressPercent: number;
  redeemableUsdCents: number;
  paidOrderCount: number;
  lifetimeSpendUsdCents: number;
}

const PRO_THRESHOLD = 1000;
const VIP_THRESHOLD = 5000;

/** 10 points per $1 USD on paid orders; 100 pts = $1.00 credit. */
export function calculateLashCashSummary(
  orders: Array<{ paymentStatus: string; totalCents: number }>,
): LashCashSummary {
  const paid = orders.filter((o) => o.paymentStatus === 'paid');
  const lifetimeSpendUsdCents = paid.reduce((sum, o) => sum + Math.max(0, o.totalCents), 0);
  const points = Math.floor(lifetimeSpendUsdCents / 10);

  let tier: LashCashTier = 'Studio Member';
  let nextTier: LashCashTier | null = 'Pro Artist';
  let floor = 0;
  let ceiling: number | null = PRO_THRESHOLD;
  if (points >= VIP_THRESHOLD) {
    tier = 'Master Salon VIP';
    nextTier = null;
    floor = VIP_THRESHOLD;
    ceiling = null;
  } else if (points >= PRO_THRESHOLD) {
    tier = 'Pro Artist';
    nextTier = 'Master Salon VIP';
    floor = PRO_THRESHOLD;
    ceiling = VIP_THRESHOLD;
  }

  const pointsToNextTier = ceiling === null ? 0 : ceiling - points;
  const progressPercent =
    ceiling === null ? 100 : Math.min(100, Math.floor(((points - floor) / (ceiling - floor)) * 100));

  return {
    points,
    tier,
    nextTier,
    pointsToNextTier,
    progressPercent,
    redeemableUsdCents: Math.floor(points / 100) * 100,
    paidOrderCount: paid.length,
    lifetimeSpendUsdCents,
  };
}
