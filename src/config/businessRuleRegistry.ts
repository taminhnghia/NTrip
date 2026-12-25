/**
 * NTrip V6.2.0 Universal Business Rule Registry
 * Deterministic rule inheritance:
 *   industry -> provider -> branch -> service -> variant -> dateOverride
 * All monetary amounts are strictly integer VND.
 */

export type BusinessIndustryKey =
  | 'stay'
  | 'coffee'
  | 'restaurant'
  | 'wellness'
  | 'tour'
  | 'mobility'
  | 'workshop'
  | 'ticket'
  | 'local_retail'
  | 'package';

export type PricingUnitKind =
  | 'per_item'
  | 'per_person'
  | 'per_group'
  | 'per_table'
  | 'per_session'
  | 'per_hour'
  | 'per_night'
  | 'per_room'
  | 'per_vehicle'
  | 'per_distance_km'
  | 'per_package'
  | 'per_quantity';

export type ConfirmationModeRule = 'INSTANT' | 'SUPPLIER_CONFIRM' | 'WAITLIST_ELIGIBLE';

export type FulfillmentModeRule =
  | 'dine_in'
  | 'pickup'
  | 'local_delivery'
  | 'on_site'
  | 'e_ticket'
  | 'hotel_delivery'
  | 'check_in'
  | 'bundle_voucher';

export interface BusinessRuleSet {
  ruleVersion: string;
  industry: BusinessIndustryKey;
  pricingUnit: PricingUnitKind;
  bookingWindowMinMinutes: number;
  bookingWindowMaxDays: number;
  openingHoursDefault: { open: string; close: string; timezone: string };
  capacityUnit: 'room' | 'table' | 'seat' | 'staff_room_equipment' | 'vehicle' | 'stock' | 'quota' | 'bundle';
  minParticipants: number;
  maxParticipants: number;
  prepBufferMinutes: number;
  cleanupBufferMinutes: number;
  depositRateBps: number; // basis points: 2000 = 20%
  depositFixedVnd: number;
  serviceFeeRateBps: number; // basis points: 400 = 4%, 0 = waived
  serviceFeeCapVnd: number; // 0 = uncapped
  taxRateBps: number; // VAT basis points (informational / included or added)
  taxInclusive: boolean;
  maxDiscountRateBps: number;
  cancellationFreeHours: number;
  refundRateBeforeCutoffBps: number;
  refundRateAfterCutoffBps: number;
  noShowPenaltyBps: number;
  rescheduleAllowedHours: number;
  maxRescheduleCount: number;
  confirmationMode: ConfirmationModeRule;
  voucherValidityDays: number;
  supportedFulfillment: FulfillmentModeRule[];
  settlementCycleDays: number;
  platformCommissionBps: number;
}

export type PartialBusinessRuleOverride = Partial<Omit<BusinessRuleSet, 'ruleVersion' | 'industry'>>;

export const BUSINESS_RULE_VERSION = '2026.06.20-v620';

const DEFAULT_INDUSTRY_RULES: Record<BusinessIndustryKey, BusinessRuleSet> = {
  stay: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'stay',
    pricingUnit: 'per_night',
    bookingWindowMinMinutes: 60,
    bookingWindowMaxDays: 365,
    openingHoursDefault: { open: '14:00', close: '12:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'room',
    minParticipants: 1,
    maxParticipants: 12,
    prepBufferMinutes: 60,
    cleanupBufferMinutes: 120,
    depositRateBps: 3000,
    depositFixedVnd: 0,
    serviceFeeRateBps: 500,
    serviceFeeCapVnd: 500000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 4000,
    cancellationFreeHours: 48,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 48,
    maxRescheduleCount: 2,
    confirmationMode: 'INSTANT',
    voucherValidityDays: 90,
    supportedFulfillment: ['check_in'],
    settlementCycleDays: 7,
    platformCommissionBps: 1200,
  },
  coffee: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'coffee',
    pricingUnit: 'per_item',
    bookingWindowMinMinutes: 15,
    bookingWindowMaxDays: 30,
    openingHoursDefault: { open: '07:00', close: '22:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'seat',
    minParticipants: 1,
    maxParticipants: 20,
    prepBufferMinutes: 5,
    cleanupBufferMinutes: 5,
    depositRateBps: 0,
    depositFixedVnd: 0,
    serviceFeeRateBps: 0, // Transparent: pickup/dine-in coffee menu orders carry 0% platform markup
    serviceFeeCapVnd: 0,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 3000,
    cancellationFreeHours: 1,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 2,
    maxRescheduleCount: 1,
    confirmationMode: 'INSTANT',
    voucherValidityDays: 30,
    supportedFulfillment: ['dine_in', 'pickup', 'local_delivery'],
    settlementCycleDays: 3,
    platformCommissionBps: 800,
  },
  restaurant: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'restaurant',
    pricingUnit: 'per_table',
    bookingWindowMinMinutes: 30,
    bookingWindowMaxDays: 60,
    openingHoursDefault: { open: '10:30', close: '22:30', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'table',
    minParticipants: 1,
    maxParticipants: 16,
    prepBufferMinutes: 15,
    cleanupBufferMinutes: 15,
    depositRateBps: 0,
    depositFixedVnd: 100000, // Applied only when deposit is enabled for paid reservations
    serviceFeeRateBps: 300,
    serviceFeeCapVnd: 150000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 3000,
    cancellationFreeHours: 4,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 4,
    maxRescheduleCount: 2,
    confirmationMode: 'SUPPLIER_CONFIRM',
    voucherValidityDays: 30,
    supportedFulfillment: ['dine_in', 'pickup', 'local_delivery'],
    settlementCycleDays: 5,
    platformCommissionBps: 1000,
  },
  wellness: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'wellness',
    pricingUnit: 'per_session',
    bookingWindowMinMinutes: 60,
    bookingWindowMaxDays: 90,
    openingHoursDefault: { open: '09:00', close: '21:30', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'staff_room_equipment',
    minParticipants: 1,
    maxParticipants: 4,
    prepBufferMinutes: 10,
    cleanupBufferMinutes: 15,
    depositRateBps: 2000,
    depositFixedVnd: 0,
    serviceFeeRateBps: 350,
    serviceFeeCapVnd: 200000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 2500,
    cancellationFreeHours: 24,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 5000,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 12,
    maxRescheduleCount: 2,
    confirmationMode: 'SUPPLIER_CONFIRM',
    voucherValidityDays: 60,
    supportedFulfillment: ['on_site'],
    settlementCycleDays: 7,
    platformCommissionBps: 1200,
  },
  tour: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'tour',
    pricingUnit: 'per_person',
    bookingWindowMinMinutes: 120,
    bookingWindowMaxDays: 180,
    openingHoursDefault: { open: '06:00', close: '20:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'seat',
    minParticipants: 1,
    maxParticipants: 25,
    prepBufferMinutes: 30,
    cleanupBufferMinutes: 30,
    depositRateBps: 2500,
    depositFixedVnd: 0,
    serviceFeeRateBps: 400,
    serviceFeeCapVnd: 250000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 3500,
    cancellationFreeHours: 48,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 5000,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 24,
    maxRescheduleCount: 2,
    confirmationMode: 'INSTANT',
    voucherValidityDays: 90,
    supportedFulfillment: ['on_site', 'e_ticket'],
    settlementCycleDays: 7,
    platformCommissionBps: 1500,
  },
  mobility: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'mobility',
    pricingUnit: 'per_vehicle',
    bookingWindowMinMinutes: 60,
    bookingWindowMaxDays: 180,
    openingHoursDefault: { open: '06:00', close: '22:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'vehicle',
    minParticipants: 1,
    maxParticipants: 16,
    prepBufferMinutes: 30,
    cleanupBufferMinutes: 60,
    depositRateBps: 3000,
    depositFixedVnd: 0,
    serviceFeeRateBps: 350,
    serviceFeeCapVnd: 300000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 2500,
    cancellationFreeHours: 24,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 5000,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 12,
    maxRescheduleCount: 2,
    confirmationMode: 'SUPPLIER_CONFIRM',
    voucherValidityDays: 60,
    supportedFulfillment: ['on_site', 'hotel_delivery'],
    settlementCycleDays: 7,
    platformCommissionBps: 1200,
  },
  workshop: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'workshop',
    pricingUnit: 'per_person',
    bookingWindowMinMinutes: 120,
    bookingWindowMaxDays: 120,
    openingHoursDefault: { open: '08:30', close: '21:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'seat',
    minParticipants: 1,
    maxParticipants: 16,
    prepBufferMinutes: 15,
    cleanupBufferMinutes: 20,
    depositRateBps: 5000,
    depositFixedVnd: 0,
    serviceFeeRateBps: 300,
    serviceFeeCapVnd: 150000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 2500,
    cancellationFreeHours: 24,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 24,
    maxRescheduleCount: 1,
    confirmationMode: 'WAITLIST_ELIGIBLE',
    voucherValidityDays: 60,
    supportedFulfillment: ['on_site'],
    settlementCycleDays: 7,
    platformCommissionBps: 1200,
  },
  ticket: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'ticket',
    pricingUnit: 'per_person',
    bookingWindowMinMinutes: 0,
    bookingWindowMaxDays: 180,
    openingHoursDefault: { open: '08:00', close: '21:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'quota',
    minParticipants: 1,
    maxParticipants: 20,
    prepBufferMinutes: 0,
    cleanupBufferMinutes: 0,
    depositRateBps: 0,
    depositFixedVnd: 0,
    serviceFeeRateBps: 250,
    serviceFeeCapVnd: 100000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 3000,
    cancellationFreeHours: 24,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 24,
    maxRescheduleCount: 1,
    confirmationMode: 'INSTANT',
    voucherValidityDays: 30,
    supportedFulfillment: ['e_ticket'],
    settlementCycleDays: 7,
    platformCommissionBps: 1000,
  },
  local_retail: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'local_retail',
    pricingUnit: 'per_quantity',
    bookingWindowMinMinutes: 0,
    bookingWindowMaxDays: 30,
    openingHoursDefault: { open: '08:00', close: '21:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'stock',
    minParticipants: 1,
    maxParticipants: 50,
    prepBufferMinutes: 15,
    cleanupBufferMinutes: 0,
    depositRateBps: 0,
    depositFixedVnd: 0,
    serviceFeeRateBps: 200,
    serviceFeeCapVnd: 80000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 3000,
    cancellationFreeHours: 24,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 0,
    noShowPenaltyBps: 0,
    rescheduleAllowedHours: 12,
    maxRescheduleCount: 1,
    confirmationMode: 'INSTANT',
    voucherValidityDays: 30,
    supportedFulfillment: ['pickup', 'local_delivery'],
    settlementCycleDays: 7,
    platformCommissionBps: 1000,
  },
  package: {
    ruleVersion: BUSINESS_RULE_VERSION,
    industry: 'package',
    pricingUnit: 'per_package',
    bookingWindowMinMinutes: 1440,
    bookingWindowMaxDays: 365,
    openingHoursDefault: { open: '08:00', close: '20:00', timezone: 'Asia/Ho_Chi_Minh' },
    capacityUnit: 'bundle',
    minParticipants: 1,
    maxParticipants: 20,
    prepBufferMinutes: 60,
    cleanupBufferMinutes: 60,
    depositRateBps: 3000,
    depositFixedVnd: 0,
    serviceFeeRateBps: 300,
    serviceFeeCapVnd: 400000,
    taxRateBps: 800,
    taxInclusive: true,
    maxDiscountRateBps: 4000,
    cancellationFreeHours: 72,
    refundRateBeforeCutoffBps: 10000,
    refundRateAfterCutoffBps: 5000,
    noShowPenaltyBps: 10000,
    rescheduleAllowedHours: 48,
    maxRescheduleCount: 2,
    confirmationMode: 'SUPPLIER_CONFIRM',
    voucherValidityDays: 120,
    supportedFulfillment: ['bundle_voucher'],
    settlementCycleDays: 14,
    platformCommissionBps: 1400,
  },
};

export interface RuleInheritanceInput {
  industry: BusinessIndustryKey;
  providerOverride?: PartialBusinessRuleOverride;
  branchOverride?: PartialBusinessRuleOverride;
  serviceOverride?: PartialBusinessRuleOverride;
  variantOverride?: PartialBusinessRuleOverride;
  dateOverride?: PartialBusinessRuleOverride;
}

/**
 * Resolves effective business rules deterministically in strict precedence order:
 *   industry -> provider -> branch -> service -> variant -> dateOverride
 */
export function resolveBusinessRules(input: RuleInheritanceInput): BusinessRuleSet {
  const base = DEFAULT_INDUSTRY_RULES[input.industry];
  const merged: BusinessRuleSet = {
    ...base,
    openingHoursDefault: { ...base.openingHoursDefault },
    supportedFulfillment: [...base.supportedFulfillment],
  };

  const layers: Array<PartialBusinessRuleOverride | undefined> = [
    input.providerOverride,
    input.branchOverride,
    input.serviceOverride,
    input.variantOverride,
    input.dateOverride,
  ];

  for (const layer of layers) {
    if (!layer) continue;
    for (const [k, v] of Object.entries(layer)) {
      if (v === undefined) continue;
      if (k === 'openingHoursDefault' && typeof v === 'object' && v !== null) {
        merged.openingHoursDefault = { ...merged.openingHoursDefault, ...(v as BusinessRuleSet['openingHoursDefault']) };
      } else if (k === 'supportedFulfillment' && Array.isArray(v)) {
        merged.supportedFulfillment = [...v];
      } else {
        (merged as unknown as Record<string, unknown>)[k] = v;
      }
    }
  }

  return merged;
}

export interface PricingCalculationInput {
  rules: BusinessRuleSet;
  pricingUnitOverride?: PricingUnitKind;
  unitPriceVnd: number;
  quantity?: number;
  participants?: number;
  nights?: number;
  hours?: number;
  distanceKm?: number;
  discountVnd?: number;
  requireDeposit?: boolean;
  deliveryFeeVnd?: number;
}

export interface PricingCalculationResult {
  pricingUnit: PricingUnitKind;
  multiplierLabel: string;
  baseSubtotalVnd: number;
  discountVnd: number;
  taxableSubtotalVnd: number;
  serviceFeeVnd: number;
  deliveryFeeVnd: number;
  taxAmountVnd: number;
  taxInclusive: boolean;
  totalPayableVnd: number;
  depositRequiredVnd: number;
  payableLaterVnd: number;
  appliedRuleVersion: string;
}

function clampNonNegativeInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function applyBps(amountVnd: number, bps: number): number {
  return Math.round((amountVnd * Math.max(0, bps)) / 10000);
}

/**
 * Computes transparent integer-VND pricing for any industry & pricing unit.
 * Replaces hardcoded 4%/3% flat percentages in storefront detail pages.
 */
export function calculateRuleBasedPrice(input: PricingCalculationInput): PricingCalculationResult {
  const unit = input.pricingUnitOverride ?? input.rules.pricingUnit;
  const safeUnitPrice = clampNonNegativeInt(input.unitPriceVnd);
  const qty = Math.max(1, Math.trunc(input.quantity ?? 1));
  const pax = Math.max(1, Math.trunc(input.participants ?? 1));
  const nights = Math.max(1, Math.trunc(input.nights ?? 1));
  const hours = Math.max(1, Math.trunc(input.hours ?? 1));
  const km = Math.max(0, input.distanceKm ?? 0);

  let baseSubtotalVnd = 0;
  let multiplierLabel = `${qty}×`;

  switch (unit) {
    case 'per_person':
      baseSubtotalVnd = safeUnitPrice * pax * qty;
      multiplierLabel = qty > 1 ? `${pax} pax × ${qty}` : `${pax} pax`;
      break;
    case 'per_package':
      baseSubtotalVnd = safeUnitPrice * pax;
      multiplierLabel = `${pax} pax bundle`;
      break;
    case 'per_night':
    case 'per_room':
      baseSubtotalVnd = safeUnitPrice * nights * qty;
      multiplierLabel = `${nights}n × ${qty}`;
      break;
    case 'per_hour':
      baseSubtotalVnd = safeUnitPrice * hours * qty;
      multiplierLabel = `${hours}h × ${qty}`;
      break;
    case 'per_distance_km':
      baseSubtotalVnd = clampNonNegativeInt(safeUnitPrice * km);
      multiplierLabel = `${km.toFixed(1)} km`;
      break;
    case 'per_table':
    case 'per_group':
    case 'per_session':
    case 'per_vehicle':
      baseSubtotalVnd = safeUnitPrice * qty;
      multiplierLabel = `${qty} ${unit.replace('per_', '')}`;
      break;
    case 'per_item':
    case 'per_quantity':
    default:
      baseSubtotalVnd = safeUnitPrice * qty;
      multiplierLabel = `${qty}×`;
      break;
  }

  const maxAllowedDiscount = applyBps(baseSubtotalVnd, input.rules.maxDiscountRateBps);
  const requestedDiscount = clampNonNegativeInt(input.discountVnd ?? 0);
  const discountVnd = Math.min(requestedDiscount, maxAllowedDiscount, baseSubtotalVnd);
  const taxableSubtotalVnd = Math.max(0, baseSubtotalVnd - discountVnd);

  let serviceFeeVnd =
    taxableSubtotalVnd > 0 ? applyBps(taxableSubtotalVnd, input.rules.serviceFeeRateBps) : 0;
  if (input.rules.serviceFeeCapVnd > 0) {
    serviceFeeVnd = Math.min(serviceFeeVnd, input.rules.serviceFeeCapVnd);
  }

  const deliveryFeeVnd = clampNonNegativeInt(input.deliveryFeeVnd ?? 0);

  const taxAmountVnd = input.rules.taxInclusive
    ? Math.round((taxableSubtotalVnd * input.rules.taxRateBps) / (10000 + input.rules.taxRateBps))
    : applyBps(taxableSubtotalVnd, input.rules.taxRateBps);

  const addedTax = input.rules.taxInclusive ? 0 : taxAmountVnd;
  const totalPayableVnd = taxableSubtotalVnd + serviceFeeVnd + deliveryFeeVnd + addedTax;

  let depositRequiredVnd = 0;
  if (input.requireDeposit && totalPayableVnd > 0) {
    const pctDeposit = applyBps(totalPayableVnd, input.rules.depositRateBps);
    const fixedDeposit = clampNonNegativeInt(input.rules.depositFixedVnd);
    depositRequiredVnd = Math.min(totalPayableVnd, Math.max(pctDeposit, fixedDeposit));
  } else if (input.requireDeposit && input.rules.depositFixedVnd > 0) {
    depositRequiredVnd = clampNonNegativeInt(input.rules.depositFixedVnd);
  }

  const payableLaterVnd = Math.max(0, totalPayableVnd - depositRequiredVnd);

  return {
    pricingUnit: unit,
    multiplierLabel,
    baseSubtotalVnd,
    discountVnd,
    taxableSubtotalVnd,
    serviceFeeVnd,
    deliveryFeeVnd,
    taxAmountVnd,
    taxInclusive: input.rules.taxInclusive,
    totalPayableVnd,
    depositRequiredVnd,
    payableLaterVnd,
    appliedRuleVersion: input.rules.ruleVersion,
  };
}

export interface OrderRuleSnapshot {
  ruleVersion: string;
  capturedAtIso: string;
  industry: BusinessIndustryKey;
  rules: BusinessRuleSet;
  pricingSummary: PricingCalculationResult;
}

/**
 * Produces a deeply frozen immutable rule snapshot stored with an order/booking
 * so later catalog or rule edits never retroactively alter historical orders.
 */
export function snapshotRulesForOrder(
  rules: BusinessRuleSet,
  pricingSummary: PricingCalculationResult,
  capturedAtIso: string = new Date().toISOString()
): OrderRuleSnapshot {
  const clone: OrderRuleSnapshot = {
    ruleVersion: rules.ruleVersion,
    capturedAtIso,
    industry: rules.industry,
    rules: {
      ...rules,
      openingHoursDefault: { ...rules.openingHoursDefault },
      supportedFulfillment: [...rules.supportedFulfillment],
    },
    pricingSummary: { ...pricingSummary },
  };
  Object.freeze(clone.rules.openingHoursDefault);
  Object.freeze(clone.rules.supportedFulfillment);
  Object.freeze(clone.rules);
  Object.freeze(clone.pricingSummary);
  return Object.freeze(clone);
}

/** Helper to map VenueOption.type to universal PricingUnitKind */
export function mapVenueOptionTypeToPricingUnit(optionType: string): PricingUnitKind {
  switch (optionType) {
    case 'per_person':
    case 'buffet':
    case 'set_menu':
      return 'per_person';
    case 'table':
    case 'private_room':
      return 'per_table';
    case 'session':
    case 'treatment':
    case 'day_pass':
      return 'per_session';
    case 'package':
      return 'per_package';
    case 'voucher':
    case 'item':
    default:
      return 'per_item';
  }
}

/** Single-use ticket redemption guard (prevents double redemption) */
export function evaluateTicketRedemption(ticket: {
  ticketId: string;
  status: 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED';
  expiresAtIso: string;
  nowIso?: string;
}): { allowed: boolean; reason?: 'already_used' | 'expired' | 'cancelled' } {
  if (ticket.status === 'USED') return { allowed: false, reason: 'already_used' };
  if (ticket.status === 'CANCELLED') return { allowed: false, reason: 'cancelled' };
  if (ticket.status === 'EXPIRED') return { allowed: false, reason: 'expired' };
  const nowMs = new Date(ticket.nowIso ?? new Date().toISOString()).getTime();
  const expMs = new Date(ticket.expiresAtIso).getTime();
  if (Number.isFinite(expMs) && nowMs > expMs) {
    return { allowed: false, reason: 'expired' };
  }
  return { allowed: true };
}

/** Returns all default rule sets for registry inspection & documentation parity */
export function listAllIndustryRules(): BusinessRuleSet[] {
  return Object.values(DEFAULT_INDUSTRY_RULES).map((r) => ({
    ...r,
    openingHoursDefault: { ...r.openingHoursDefault },
    supportedFulfillment: [...r.supportedFulfillment],
  }));
}
