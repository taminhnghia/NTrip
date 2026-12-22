/**
 * NTrip V4.0.0 Promotion & Eligibility Engine
 * Covers all 10 promotion kinds with strict validity, spend, cap, limit,
 * stackability, and duplicate redemption guards. Never permits negative totals.
 */

import type {
  CatalogServiceCategoryV40,
  PromotionEvaluationResult,
  PromotionRuleV40,
} from '@/types/v40';

export const DEMO_PROMOTIONS_V40: PromotionRuleV40[] = [
  {
    code: 'WELCOME10',
    kind: 'first_booking',
    title: { vi: 'Giảm 10% đơn đầu tiên', en: '10% off first booking', zh: '首单立减10%', ja: '初回予約10%オフ' },
    discountType: 'percent',
    discountValue: 10,
    minSpendVnd: 200000,
    maxDiscountVnd: 150000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: [],
    eligibleProviderIds: [],
    redemptionLimit: 1,
    stackable: false,
    requiresFirstBooking: true,
    active: true,
  },
  {
    code: 'COMBO8',
    kind: 'combo',
    title: { vi: 'Ưu đãi đặt combo từ 2 dịch vụ', en: '8% off 2+ service combo', zh: '2项以上组合立减8%', ja: '2件以上セットで8%オフ' },
    discountType: 'percent',
    discountValue: 8,
    minSpendVnd: 300000,
    maxDiscountVnd: 250000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: [],
    eligibleProviderIds: [],
    redemptionLimit: 5,
    stackable: false,
    minItems: 2,
    active: true,
  },
  {
    code: 'SPA50K',
    kind: 'partner',
    title: { vi: 'Giảm 50.000đ cho Spa & Salon', en: '50,000 VND off Spa & Salon', zh: '水疗美发立减50,000盾', ja: 'スパ・サロン50,000 VND割引' },
    discountType: 'fixed_vnd',
    discountValue: 50000,
    minSpendVnd: 250000,
    maxDiscountVnd: 50000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: ['spa', 'salon'],
    eligibleProviderIds: ['sup-serene-spa'],
    redemptionLimit: 3,
    stackable: true,
    active: true,
  },
  {
    code: 'GROUP100K',
    kind: 'group',
    title: { vi: 'Giảm 100.000đ nhóm từ 4 khách', en: '100,000 VND off groups of 4+', zh: '4人及以上团体减100,000盾', ja: '4名以上のグループで100,000 VND割引' },
    discountType: 'fixed_vnd',
    discountValue: 100000,
    minSpendVnd: 800000,
    maxDiscountVnd: 100000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: [],
    eligibleProviderIds: [],
    redemptionLimit: 2,
    stackable: false,
    minGuests: 4,
    active: true,
  },
  {
    code: 'OFFPEAK12',
    kind: 'off_peak',
    title: { vi: 'Khung giờ thấp điểm giảm 12%', en: '12% off-peak deal', zh: '错峰立减12%', ja: 'オフピーク12%オフ' },
    discountType: 'percent',
    discountValue: 12,
    minSpendVnd: 150000,
    maxDiscountVnd: 120000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: ['cafe', 'spa', 'workshop'],
    eligibleProviderIds: [],
    redemptionLimit: 3,
    stackable: false,
    active: true,
  },
  {
    code: 'RETURN5',
    kind: 'returning',
    title: { vi: 'Khách quay lại giảm 5%', en: '5% returning guest perk', zh: '老客复购减5%', ja: 'リピーター5%オフ' },
    discountType: 'percent',
    discountValue: 5,
    minSpendVnd: 200000,
    maxDiscountVnd: 100000,
    validFromIso: '2026-01-01T00:00:00Z',
    validUntilIso: '2028-12-31T23:59:59Z',
    eligibleCategories: [],
    eligibleProviderIds: [],
    redemptionLimit: 10,
    stackable: true,
    requiresReturningCustomer: true,
    active: true,
  },
  {
    code: 'EXPIRED2025',
    kind: 'last_minute',
    title: { vi: 'Mã hết hạn (test)', en: 'Expired promo (test)', zh: '已过期券（测试）', ja: '期限切れ（テスト）' },
    discountType: 'fixed_vnd',
    discountValue: 100000,
    minSpendVnd: 100000,
    maxDiscountVnd: 100000,
    validFromIso: '2025-01-01T00:00:00Z',
    validUntilIso: '2025-12-31T23:59:59Z',
    eligibleCategories: [],
    eligibleProviderIds: [],
    redemptionLimit: 1,
    stackable: false,
    active: true,
  },
];

export function evaluatePromotion(input: {
  code: string;
  subtotalVnd: number;
  categories: CatalogServiceCategoryV40[];
  providerIds: string[];
  guestCount: number;
  itemCount: number;
  isFirstBooking: boolean;
  alreadyRedeemedCodes: string[];
  hasOtherAppliedPromo?: boolean;
  nowMs?: number;
  rules?: PromotionRuleV40[];
}): PromotionEvaluationResult {
  const normalized = input.code.trim().toUpperCase();
  const safeSubtotal = Number.isFinite(input.subtotalVnd) ? Math.max(0, Math.round(input.subtotalVnd)) : 0;
  const rules = input.rules ?? DEMO_PROMOTIONS_V40;
  const rule = rules.find((r) => r.code.toUpperCase() === normalized);

  if (!rule) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'NOT_FOUND' };
  }
  if (!rule.active) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'INACTIVE' };
  }
  const nowMs = input.nowMs ?? Date.now();
  if (nowMs < new Date(rule.validFromIso).getTime()) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'NOT_STARTED' };
  }
  if (nowMs > new Date(rule.validUntilIso).getTime()) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'EXPIRED' };
  }
  const usedCount = input.alreadyRedeemedCodes.filter((c) => c.toUpperCase() === normalized).length;
  if (usedCount >= rule.redemptionLimit) {
    return {
      eligible: false,
      code: normalized,
      discountVnd: 0,
      finalTotalVnd: safeSubtotal,
      reason: usedCount > 0 ? 'ALREADY_REDEEMED' : 'REDEMPTION_LIMIT_REACHED',
    };
  }
  if (input.hasOtherAppliedPromo && !rule.stackable) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'NOT_STACKABLE' };
  }
  if (rule.requiresFirstBooking && !input.isFirstBooking) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'FIRST_BOOKING_ONLY' };
  }
  if (rule.requiresReturningCustomer && input.isFirstBooking) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'RETURNING_CUSTOMER_ONLY' };
  }
  if (rule.minGuests && input.guestCount < rule.minGuests) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'MIN_GUESTS_NOT_MET' };
  }
  if (rule.minItems && input.itemCount < rule.minItems) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'MIN_ITEMS_NOT_MET' };
  }
  if (safeSubtotal < rule.minSpendVnd) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'MIN_SPEND_NOT_MET' };
  }
  if (
    rule.eligibleCategories.length > 0 &&
    !input.categories.some((c) => rule.eligibleCategories.includes(c))
  ) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'CATEGORY_NOT_ELIGIBLE' };
  }
  if (
    rule.eligibleProviderIds.length > 0 &&
    !input.providerIds.some((p) => rule.eligibleProviderIds.includes(p))
  ) {
    return { eligible: false, code: normalized, discountVnd: 0, finalTotalVnd: safeSubtotal, reason: 'PROVIDER_NOT_ELIGIBLE' };
  }

  const rawDiscount =
    rule.discountType === 'percent'
      ? Math.round((safeSubtotal * rule.discountValue) / 100)
      : Math.round(rule.discountValue);
  const capped = Math.min(safeSubtotal, rule.maxDiscountVnd, Math.max(0, rawDiscount));

  return {
    eligible: true,
    code: normalized,
    discountVnd: capped,
    finalTotalVnd: Math.max(0, safeSubtotal - capped),
  };
}
