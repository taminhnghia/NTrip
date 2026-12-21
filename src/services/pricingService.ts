import type {
  DealItem,
  InventoryDate,
  NightlyQuoteItem,
  PriceQuote,
  Property,
  RoomAllocation,
  RoomInventory,
  RoomType,
  VoucherEvaluation,
} from '@/types';
import { formatIsoDate, getNightsList, isWeekendNight, validateDateRange } from '@/utils/date';

export const QUOTE_TTL_MS = 15 * 60 * 1000;

export interface CalculateQuoteInput {
  property: Property;
  allocations: RoomAllocation[];
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges?: number[];
  voucher?: DealItem | null;
  loyaltyPointsAvailable?: number;
  applyLoyaltyDiscount?: boolean;
  inventoryMap?: Record<string, RoomInventory>;
  nowMs?: number;
}

export function roundVnd(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.round(amount));
}

export function isPriceQuoteExpired(quote: Pick<PriceQuote, 'quoteExpiresAt'> | null | undefined, nowMs: number = Date.now()): boolean {
  if (!quote?.quoteExpiresAt) return true;
  const expiresMs = new Date(quote.quoteExpiresAt).getTime();
  return !Number.isFinite(expiresMs) || expiresMs <= nowMs;
}

function makeInvalidQuote(checkIn: string, checkOut: string, errorCode: string, nowMs: number): PriceQuote {
  return {
    valid: false,
    errorCode,
    currency: 'VND',
    checkIn,
    checkOut,
    nights: 0,
    rooms: 0,
    adults: 0,
    children: 0,
    nightlyBreakdown: [],
    nightlyBaseSumVnd: 0,
    includedCapacity: 0,
    extraAdults: 0,
    extraChildren: 0,
    extraAdultChargesVnd: 0,
    extraChildChargesVnd: 0,
    extraBedsCount: 0,
    extraBedChargesVnd: 0,
    cleaningFeeVnd: 0,
    serviceFeeVnd: 0,
    promoDiscountVnd: 0,
    voucherDiscountVnd: 0,
    loyaltyDiscountVnd: 0,
    stackingPolicyNote: '',
    subtotalAfterDiscountsVnd: 0,
    taxVnd: 0,
    totalPayableVnd: 0,
    depositAmountVnd: 0,
    remainingBalanceVnd: 0,
    refundableSecurityDepositVnd: 0,
    averageNightlyPriceVnd: 0,
    averagePricePerTravellerVnd: 0,
    quoteCreatedAt: new Date(nowMs).toISOString(),
    quoteExpiresAt: new Date(nowMs + QUOTE_TTL_MS).toISOString(),
    extraGuests: 0,
    extraGuestFeeVnd: 0,
    totalVnd: 0,
    depositVnd: 0,
  };
}

/**
 * Single authoritative voucher evaluator used by BOTH quote pricing and checkout UI.
 * Never reports a voucher as applied when actual appliedVoucherDiscountVnd === 0.
 */
export function evaluateVoucher(input: {
  codeOrDeal: string | DealItem | null | undefined;
  deals: DealItem[];
  property: Property;
  nightlyBaseSumVnd: number;
  extraChargesVnd: number;
  cleaningFeeVnd: number;
  serviceFeeVnd: number;
  loyaltyDiscountVnd?: number;
  nowMs?: number;
}): VoucherEvaluation {
  const {
    codeOrDeal,
    deals,
    property,
    nightlyBaseSumVnd,
    extraChargesVnd,
    cleaningFeeVnd,
    serviceFeeVnd,
    loyaltyDiscountVnd = 0,
    nowMs = Date.now(),
  } = input;

  const propertyPromoBeforeVnd = roundVnd((nightlyBaseSumVnd * property.discountPercent) / 100);
  // Consistent eligible subtotal used everywhere (never raw nightlyBaseSumVnd mismatch)
  const eligibleSubtotalVnd = Math.max(
    0,
    nightlyBaseSumVnd + extraChargesVnd + cleaningFeeVnd - propertyPromoBeforeVnd
  );
  const grossBeforeDiscounts =
    nightlyBaseSumVnd + extraChargesVnd + cleaningFeeVnd + serviceFeeVnd;

  const computeFinal = (promo: number, voucherDisc: number) => {
    const subtotal = Math.max(0, grossBeforeDiscounts - (promo + voucherDisc + loyaltyDiscountVnd));
    const tax = roundVnd((subtotal * property.taxRatePercent) / 100);
    return roundVnd(subtotal + tax);
  };

  const normalizedCode = typeof codeOrDeal === 'string'
    ? codeOrDeal.trim().toUpperCase()
    : codeOrDeal?.code?.trim().toUpperCase() ?? '';

  if (!normalizedCode) {
    return {
      code: '',
      eligible: false,
      applied: false,
      reason: 'empty',
      eligibleSubtotalVnd,
      minSpendVnd: 0,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  const deal = typeof codeOrDeal === 'object' && codeOrDeal !== null
    ? codeOrDeal
    : deals.find((d) => d.code.toUpperCase() === normalizedCode);

  if (!deal) {
    return {
      code: normalizedCode,
      eligible: false,
      applied: false,
      reason: 'not_found',
      eligibleSubtotalVnd,
      minSpendVnd: 0,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  if (new Date(deal.expiresAt).getTime() < nowMs) {
    return {
      code: deal.code,
      eligible: false,
      applied: false,
      reason: 'expired',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  if (deal.remainingDemoCount <= 0) {
    return {
      code: deal.code,
      eligible: false,
      applied: false,
      reason: 'exhausted',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  if (deal.destinationSlug && deal.destinationSlug !== property.destinationSlug) {
    return {
      code: deal.code,
      eligible: false,
      applied: false,
      reason: 'destination_mismatch',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  if (eligibleSubtotalVnd < deal.minSpendVnd) {
    return {
      code: deal.code,
      eligible: false,
      applied: false,
      reason: 'min_spend',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd: 0,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: 0,
      stackingDecision: 'none',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
    };
  }

  const rawDiscountVnd =
    deal.discountType === 'percent'
      ? Math.min(deal.maxDiscountVnd, roundVnd((nightlyBaseSumVnd * deal.discountValue) / 100))
      : Math.min(deal.maxDiscountVnd, deal.discountValue);

  const canStack =
    (deal.allowStackWithPropertyPromo ?? true) &&
    (property.allowPromotionStacking ?? true);

  if (canStack) {
    const applied = rawDiscountVnd > 0;
    return {
      code: deal.code,
      eligible: true,
      applied,
      reason: applied ? 'applied_stacked' : 'outperformed_by_property_promo',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: propertyPromoBeforeVnd,
      appliedVoucherDiscountVnd: rawDiscountVnd,
      stackingDecision: 'stacked_with_property_promo',
      finalPayableVnd: computeFinal(propertyPromoBeforeVnd, rawDiscountVnd),
    };
  }

  // Non-stackable: choose strictly whichever single discount saves the traveller more
  if (rawDiscountVnd > propertyPromoBeforeVnd || (rawDiscountVnd === propertyPromoBeforeVnd && rawDiscountVnd > 0 && propertyPromoBeforeVnd === 0)) {
    return {
      code: deal.code,
      eligible: true,
      applied: rawDiscountVnd > 0,
      reason: rawDiscountVnd > 0 ? 'applied_replaced_promo' : 'outperformed_by_property_promo',
      deal,
      eligibleSubtotalVnd,
      minSpendVnd: deal.minSpendVnd,
      rawDiscountVnd,
      propertyPromoBeforeVnd,
      propertyPromoAfterVnd: 0,
      appliedVoucherDiscountVnd: rawDiscountVnd,
      stackingDecision: 'voucher_replaced_property_promo',
      finalPayableVnd: computeFinal(0, rawDiscountVnd),
    };
  }

  return {
    code: deal.code,
    eligible: true,
    applied: false,
    reason: 'outperformed_by_property_promo',
    deal,
    eligibleSubtotalVnd,
    minSpendVnd: deal.minSpendVnd,
    rawDiscountVnd,
    propertyPromoBeforeVnd,
    propertyPromoAfterVnd: propertyPromoBeforeVnd,
    appliedVoucherDiscountVnd: 0,
    stackingDecision: 'property_promo_kept_best_discount',
    finalPayableVnd: computeFinal(propertyPromoBeforeVnd, 0),
  };
}

/**
 * Single authoritative quote calculation engine for search cards, room comparisons,
 * property detail, booking sidebar, checkout, confirmation, Navi AI, and planner.
 */
export function calculatePriceQuote(input: CalculateQuoteInput): PriceQuote {
  const {
    property,
    allocations,
    checkIn,
    checkOut,
    adults,
    children,
    childAges = [],
    voucher,
    loyaltyPointsAvailable = 0,
    applyLoyaltyDiscount = false,
    inventoryMap,
    nowMs = Date.now(),
  } = input;

  // Strictly reject invalid date ranges — never convert into a 1-night stay
  const dateCheck = validateDateRange(checkIn, checkOut);
  if (!dateCheck.valid) {
    return makeInvalidQuote(checkIn, checkOut, dateCheck.error || 'invalid_date', nowMs);
  }

  if (!allocations || allocations.length === 0) {
    return makeInvalidQuote(checkIn, checkOut, 'missing_rooms', nowMs);
  }

  const nightsList = getNightsList(checkIn, checkOut);
  const nights = nightsList.length;
  if (nights <= 0) {
    return makeInvalidQuote(checkIn, checkOut, 'invalid_date', nowMs);
  }

  const nightlyBreakdown: NightlyQuoteItem[] = [];
  let nightlyBaseSumVnd = 0;
  let totalRooms = 0;
  let includedCapacity = 0;
  let maxExtraBedsAllowed = 0;
  let extraBedUnitFee = 0;
  let extraAdultUnitFee = property.extraGuestFeeVnd;
  let extraChildUnitFee = Math.round(property.extraGuestFeeVnd * 0.5);
  let freeChildMaxAge = 5;

  for (const alloc of allocations) {
    if (!Number.isInteger(alloc.quantity) || alloc.quantity <= 0) {
      return makeInvalidQuote(checkIn, checkOut, 'invalid_room_quantity', nowMs);
    }
    const room = property.roomTypes.find((r) => r.id === alloc.roomId);
    if (!room) {
      return makeInvalidQuote(checkIn, checkOut, 'room_not_found', nowMs);
    }

    totalRooms += alloc.quantity;
    includedCapacity += room.baseGuests * alloc.quantity;
    if (room.occupancyPolicy) {
      maxExtraBedsAllowed += room.occupancyPolicy.maxExtraBeds * alloc.quantity;
      extraBedUnitFee = Math.max(extraBedUnitFee, room.occupancyPolicy.extraBedFeeVnd);
      extraAdultUnitFee = room.occupancyPolicy.extraAdultFeeVnd;
      extraChildUnitFee = room.occupancyPolicy.extraChildFeeVnd;
      freeChildMaxAge = Math.min(freeChildMaxAge, room.occupancyPolicy.freeChildMaxAge);
    }

    const invKey = `${property.id}::${room.id}`;
    const inv = inventoryMap?.[invKey];

    for (const dateObj of nightsList) {
      const iso = formatIsoDate(dateObj);
      const weekend = isWeekendNight(dateObj);
      const dateEntry: Partial<InventoryDate> | undefined = inv?.dates[iso];
      const baseRateVnd = dateEntry?.rateOverrideVnd ?? (weekend ? room.weekendPriceVnd : room.basePriceVnd);
      const seasonalMultiplier = dateEntry?.seasonalMultiplier ?? property.seasonalMultiplier;
      const effectiveRateVnd = roundVnd(baseRateVnd * seasonalMultiplier);

      nightlyBaseSumVnd += effectiveRateVnd * alloc.quantity;
      nightlyBreakdown.push({
        date: iso,
        roomId: room.id,
        quantity: alloc.quantity,
        baseRateVnd,
        weekendApplied: weekend,
        seasonalMultiplier,
        specialOverrideApplied: Boolean(dateEntry?.rateOverrideVnd),
        effectiveRateVnd,
      });
    }
  }

  // Child age-aware extra guest math (never drop valid 0-children count)
  const safeAdults = Math.max(0, adults);
  const safeChildren = Math.max(0, children);
  const freeChildren = safeChildren > 0
    ? childAges.slice(0, safeChildren).filter((age) => age <= freeChildMaxAge).length
    : 0;
  const chargeableChildren = Math.max(0, safeChildren - freeChildren);

  const extraAdults = Math.max(0, safeAdults - includedCapacity);
  const remainingIncludedAfterAdults = Math.max(0, includedCapacity - safeAdults);
  const extraChildren = Math.max(0, chargeableChildren - remainingIncludedAfterAdults);

  const extraBedsCount = Math.min(maxExtraBedsAllowed, extraAdults);
  const remainingExtraAdults = Math.max(0, extraAdults - extraBedsCount);

  const extraAdultChargesVnd = roundVnd(remainingExtraAdults * extraAdultUnitFee * nights);
  const extraChildChargesVnd = roundVnd(extraChildren * extraChildUnitFee * nights);
  const extraBedChargesVnd = roundVnd(extraBedsCount * extraBedUnitFee * nights);
  const extraChargesVnd = extraAdultChargesVnd + extraChildChargesVnd + extraBedChargesVnd;

  const cleaningFeeVnd = roundVnd(property.cleaningFeeVnd * totalRooms);
  const serviceFeeRate = property.serviceFeeRatePercent ?? 0;
  const serviceFeeVnd = roundVnd((nightlyBaseSumVnd * serviceFeeRate) / 100);

  const loyaltyDiscountVnd = applyLoyaltyDiscount
    ? Math.min(roundVnd(nightlyBaseSumVnd * 0.05), roundVnd(loyaltyPointsAvailable * 100))
    : 0;

  // Authoritative single-path voucher evaluation
  const evalRes = evaluateVoucher({
    codeOrDeal: voucher,
    deals: voucher ? [voucher] : [],
    property,
    nightlyBaseSumVnd,
    extraChargesVnd,
    cleaningFeeVnd,
    serviceFeeVnd,
    loyaltyDiscountVnd,
    nowMs,
  });

  const promoDiscountVnd = evalRes.propertyPromoAfterVnd;
  const voucherDiscountVnd = evalRes.appliedVoucherDiscountVnd;
  const stackingPolicyNote = evalRes.stackingDecision === 'none' ? 'standard' : evalRes.stackingDecision;

  const grossBeforeDiscounts =
    nightlyBaseSumVnd +
    extraChargesVnd +
    cleaningFeeVnd +
    serviceFeeVnd;

  const totalDiscounts = promoDiscountVnd + voucherDiscountVnd + loyaltyDiscountVnd;
  const subtotalAfterDiscountsVnd = Math.max(0, grossBeforeDiscounts - totalDiscounts);
  const taxVnd = roundVnd((subtotalAfterDiscountsVnd * property.taxRatePercent) / 100);
  const totalPayableVnd = roundVnd(subtotalAfterDiscountsVnd + taxVnd);
  const depositAmountVnd = roundVnd(totalPayableVnd * 0.3);
  const remainingBalanceVnd = Math.max(0, totalPayableVnd - depositAmountVnd);
  const refundableSecurityDepositVnd = roundVnd(property.securityDepositVnd ?? (property.category === 'villa' ? 2000000 : 0));

  const totalTravellers = Math.max(1, safeAdults + safeChildren);
  const averageNightlyPriceVnd = roundVnd(totalPayableVnd / nights);
  const averagePricePerTravellerVnd = roundVnd(totalPayableVnd / totalTravellers);

  return {
    valid: true,
    currency: 'VND',
    checkIn,
    checkOut,
    nights,
    rooms: totalRooms,
    adults: safeAdults,
    children: safeChildren,
    nightlyBreakdown,
    nightlyBaseSumVnd,
    includedCapacity,
    extraAdults,
    extraChildren,
    extraAdultChargesVnd,
    extraChildChargesVnd,
    extraBedsCount,
    extraBedChargesVnd,
    cleaningFeeVnd,
    serviceFeeVnd,
    promoDiscountVnd,
    voucherDiscountVnd,
    loyaltyDiscountVnd,
    stackingPolicyNote,
    subtotalAfterDiscountsVnd,
    taxVnd,
    totalPayableVnd,
    depositAmountVnd,
    remainingBalanceVnd,
    refundableSecurityDepositVnd,
    averageNightlyPriceVnd,
    averagePricePerTravellerVnd,
    quoteCreatedAt: new Date(nowMs).toISOString(),
    quoteExpiresAt: new Date(nowMs + QUOTE_TTL_MS).toISOString(),
    extraGuests: extraAdults + extraChildren,
    extraGuestFeeVnd: extraChargesVnd,
    totalVnd: totalPayableVnd,
    depositVnd: depositAmountVnd,
  };
}

/**
 * Backward-compatible wrapper used by existing v1.0 callers.
 */
export function calculateBookingPrice(input: {
  property: Property;
  room: RoomType;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
  voucher?: DealItem | null;
}): PriceQuote {
  return calculatePriceQuote({
    property: input.property,
    allocations: [{ roomId: input.room.id, quantity: input.rooms }],
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    adults: input.adults,
    children: input.children,
    voucher: input.voucher,
  });
}

export function getDiscountedNightlyPrice(basePriceVnd: number, discountPercent: number): number {
  if (discountPercent <= 0) return roundVnd(basePriceVnd);
  return roundVnd(basePriceVnd * (1 - Math.min(100, discountPercent) / 100));
}

/**
 * Backward-compatible helper delegating validation rules consistently.
 */
export function validateVoucher(
  code: string,
  deals: DealItem[],
  subtotalVnd: number,
  destinationSlug?: string,
  now: Date = new Date()
): { valid: boolean; deal?: DealItem; reason?: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, reason: 'empty' };
  const deal = deals.find((d) => d.code.toUpperCase() === normalized);
  if (!deal) return { valid: false, reason: 'not_found' };
  if (new Date(deal.expiresAt).getTime() < now.getTime()) return { valid: false, reason: 'expired' };
  if (deal.remainingDemoCount <= 0) return { valid: false, reason: 'exhausted' };
  if (deal.destinationSlug && destinationSlug && deal.destinationSlug !== destinationSlug) {
    return { valid: false, reason: 'destination_mismatch' };
  }
  if (subtotalVnd < deal.minSpendVnd) return { valid: false, reason: 'min_spend' };
  return { valid: true, deal };
}

