/**
 * NTrip Affiliate, Attribution, Commission, Rewards & Voucher Wallet Engine (Phase 06 — V2.0)
 * Illustrative DEMO configuration only — never hardcoded as commercial agreements.
 */

import type {
  AttributionClickRecord,
  CommissionRecord,
  CommissionStatus,
  PointsLedgerEntry,
  RewardTierName,
  WalletVoucher,
} from '@/types/v2';

export const DEMO_COMMISSION_RATES_PERCENT: Record<string, number> = {
  accommodation: 5,
  motorbike_rental: 7,
  car_rental: 5,
  spa: 10,
  cafe: 5,
  restaurant: 5,
  workshop: 10,
  tour: 8,
  tickets: 4,
  local_products: 8,
};

export const DEMO_ATTRIBUTION_WINDOW_DAYS = 30;

/** Validates that a referral destination path is strictly an internal safe path (blocks open redirects!) */
export function validateReferralDestination(path: string): { valid: boolean; normalizedPath: string; reason?: string } {
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /^https?:/i.test(trimmed) || trimmed.includes('javascript:')) {
    return { valid: false, normalizedPath: '/', reason: 'external_redirect_blocked' };
  }
  return { valid: true, normalizedPath: trimmed };
}

export function buildReferralUrl(params: {
  destinationPath: string;
  referralCode: string;
  campaignId?: string;
  source?: string;
  medium?: string;
}): string | null {
  const check = validateReferralDestination(params.destinationPath);
  if (!check.valid) return null;
  const [base, existingQs] = check.normalizedPath.split('?');
  const qs = new URLSearchParams(existingQs ?? '');
  qs.set('ref', params.referralCode.trim().toUpperCase());
  if (params.campaignId) qs.set('campaign', params.campaignId.trim().toUpperCase());
  if (params.source) qs.set('source', params.source.trim().toLowerCase());
  if (params.medium) qs.set('medium', params.medium.trim().toLowerCase());
  return `${base}?${qs.toString()}`;
}

/** Resolves eligible attribution click blocking self-referral and expired clicks */
export function resolveAttributionClick(input: {
  clicks: AttributionClickRecord[];
  customerReferralCode?: string;
  rule: 'first_click' | 'last_click';
  nowMs?: number;
}): AttributionClickRecord | null {
  const nowMs = input.nowMs ?? Date.now();
  const selfCode = input.customerReferralCode?.trim().toUpperCase();
  const eligible = input.clicks
    .filter((c) => new Date(c.expiresAtIso).getTime() > nowMs)
    .filter((c) => !selfCode || c.referralCode.toUpperCase() !== selfCode)
    .sort((a, b) => new Date(a.clickedAtIso).getTime() - new Date(b.clickedAtIso).getTime());
  if (eligible.length === 0) return null;
  return input.rule === 'first_click' ? eligible[0] : eligible[eligible.length - 1];
}

/**
 * Calculates child-reservation commission excluding refundable deposits, refunded amounts,
 * taxes, and non-commissionable fees. Always starts as ESTIMATED/PENDING (never PAYABLE on submit!).
 */
export function calculateChildCommission(input: {
  orderId: string;
  childReservationId: string;
  affiliateCode: string;
  category: string;
  netEligibleBaseVnd: number; // excludes deposit, tax, service fee, refunded amounts
  attributionRule: CommissionRecord['attributionRule'];
  isCompleted: boolean;
  rateOverridePercent?: number;
}): CommissionRecord {
  const key = input.category.toLowerCase();
  const ratePercent = input.rateOverridePercent ?? DEMO_COMMISSION_RATES_PERCENT[key] ?? 5;
  const eligibleSaleVnd = Math.max(0, Math.round(input.netEligibleBaseVnd));
  const commissionAmountVnd = Math.round((eligibleSaleVnd * ratePercent) / 100);
  const nowIso = new Date().toISOString();
  return {
    id: `com-${input.childReservationId}`,
    idempotencyKey: `com-idem-${input.orderId}-${input.childReservationId}`,
    orderId: input.orderId,
    childReservationId: input.childReservationId,
    affiliateCode: input.affiliateCode.toUpperCase(),
    category: key,
    eligibleSaleVnd,
    ratePercent,
    commissionAmountVnd,
    status: input.isCompleted ? 'ELIGIBLE' : 'ESTIMATED',
    attributionRule: input.attributionRule,
    createdAt: nowIso,
    updatedAt: nowIso,
    isDemo: true,
  };
}

/** Applies full or proportional reversal on refund without allowing negative commission */
export function reverseCommissionProportional(
  commission: CommissionRecord,
  refundedBaseVnd: number
): CommissionRecord {
  if (commission.status === 'REVERSED' || commission.eligibleSaleVnd <= 0) {
    return { ...commission, status: 'REVERSED', commissionAmountVnd: 0, updatedAt: new Date().toISOString() };
  }
  const ratio = Math.min(1, Math.max(0, refundedBaseVnd / commission.eligibleSaleVnd));
  const nextEligible = Math.max(0, Math.round(commission.eligibleSaleVnd - refundedBaseVnd));
  const nextCommission = Math.max(0, Math.round(commission.commissionAmountVnd * (1 - ratio)));
  const nextStatus: CommissionStatus = nextCommission === 0 ? 'REVERSED' : commission.status;
  return {
    ...commission,
    eligibleSaleVnd: nextEligible,
    commissionAmountVnd: nextCommission,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function computeRewardSummary(ledger: PointsLedgerEntry[]): {
  availablePoints: number;
  pendingPoints: number;
  lifetimeEarned: number;
  tier: RewardTierName;
} {
  let earned = 0;
  let pending = 0;
  let deducted = 0;
  for (const e of ledger) {
    if (e.kind === 'EARN' || e.kind === 'BONUS') earned += Math.max(0, Math.round(e.points));
    else if (e.kind === 'PENDING') pending += Math.max(0, Math.round(e.points));
    else if (e.kind === 'REDEEM' || e.kind === 'REVERSE' || e.kind === 'EXPIRE') deducted += Math.max(0, Math.round(e.points));
  }
  const availablePoints = Math.max(0, earned - deducted);
  const tier: RewardTierName =
    earned >= 50000
      ? 'Diamond'
      : earned >= 20000
        ? 'Platinum'
        : earned >= 8000
          ? 'Gold'
          : earned >= 2000
            ? 'Silver'
            : 'Explorer';
  return { availablePoints, pendingPoints: pending, lifetimeEarned: earned, tier };
}

export const TIER_RANK: Record<RewardTierName, number> = {
  Explorer: 0,
  Silver: 1,
  Gold: 2,
  Platinum: 3,
  Diamond: 4,
};

/** Evaluates a WalletVoucher strictly against eligible lines, expiry, usage limit, and tier */
export function evaluateWalletVoucher(input: {
  voucher: WalletVoucher | undefined;
  eligibleSubtotalVnd: number;
  userTier: RewardTierName;
  alreadyRedeemedByUser?: boolean;
  nowMs?: number;
}): { valid: boolean; discountVnd: number; reason?: string } {
  const { voucher } = input;
  const nowMs = input.nowMs ?? Date.now();
  if (!voucher) return { valid: false, discountVnd: 0, reason: 'voucher_not_found' };
  if (new Date(voucher.expiresAtIso).getTime() <= nowMs) return { valid: false, discountVnd: 0, reason: 'voucher_expired' };
  if (voucher.usedCount >= voucher.usageLimit) return { valid: false, discountVnd: 0, reason: 'usage_limit_reached' };
  if (input.alreadyRedeemedByUser) return { valid: false, discountVnd: 0, reason: 'already_redeemed' };
  if (voucher.minTier && TIER_RANK[input.userTier] < TIER_RANK[voucher.minTier]) {
    return { valid: false, discountVnd: 0, reason: `requires_tier_${voucher.minTier}` };
  }
  if (input.eligibleSubtotalVnd < voucher.minSpendVnd) {
    return { valid: false, discountVnd: 0, reason: 'min_spend_not_met' };
  }
  const raw =
    voucher.discountType === 'percent'
      ? Math.round((input.eligibleSubtotalVnd * voucher.discountValue) / 100)
      : voucher.discountValue;
  const discountVnd = Math.min(input.eligibleSubtotalVnd, voucher.maxDiscountVnd > 0 ? Math.min(raw, voucher.maxDiscountVnd) : raw);
  return { valid: discountVnd > 0, discountVnd };
}
