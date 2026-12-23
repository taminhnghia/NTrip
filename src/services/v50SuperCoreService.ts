/**
 * NTrip V5.0.0 — Super Experience Platform Core Engine
 * Implements:
 * - Domain-derived mandatory Quote & Hold enforcement (08B)
 * - BigInt exact integer authoritative pricing engine (08C)
 * - Atomic hold replacement & expiry helpers (08B/08D)
 * - Flexible Stay 3.0 with 24-hour visual timeline (08E)
 * - NTrip Move 3.0 with route durations, dual operating hours & split round-trip legs (08F)
 * - 4 Universal Commerce Modes (08G)
 * - 21 Industry Storefront section matrices (08H)
 * - Advanced Menu & Service Configurator validator (08I)
 * - Multi-Guest parallel experience scheduler (08J)
 * - 12 Smart Experience Package templates (08K)
 * - Local City Discovery 11 modes (08L)
 * - Navi Personal Concierge 5.0 3-tier planner (08M)
 * - NTrip Together exact BigInt split (08N)
 * - Gift & Experience Pass issuer/redeemer (08O)
 */

import { halfOpenOverlapsMs } from './resourceAvailabilityService';
import { validateMultiResourceBooking } from './unifiedBookingEngine';
import { checkMaintenanceConflict } from './v45OneCoreService';
import type { Locale } from '@/types';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { ResourceRequirement } from '@/types/v3';
import type { CatalogServiceCategoryV40, UnifiedCatalogService } from '@/types/v40';
import type {
  AuthoritativeHoldRecordV45,
  AuthoritativeQuoteRecordV45,
  DiscountFundingSourceV45,
  MaintenanceBlockV45,
} from '@/types/v45';
import type {
  AuthoritativePricingBreakdownV50,
  CommerceModeV50,
  ConfiguredOrderItemV50,
  DiscoveryModeV50,
  DomainCheckoutPolicyV50,
  GiftPassKindV50,
  GiftPassRecordV50,
  IndustryKindV50,
  MobilityAddonOptionV50,
  MobilityLegV50,
  MobilityModeV50,
  MobilityPackageV50,
  MobilityPlanResultV50,
  MobilityRouteV50,
  ModifierGroupV50,
  ModifierSelectionV50,
  MultiGuestScheduleInputV50,
  MultiGuestScheduleResultV50,
  NaviPlanOptionV50,
  NaviTierV50,
  PricingModifierInputV50,
  PricingPolicyV50,
  QuoteHoldBindingCheckInputV50,
  SeasonTagV50,
  SmartPackageTemplateV50,
  StayModeV50,
  StayOccupancyResultV50,
  StayPolicyV50,
  StayTimelineSlotV50,
  StorefrontConfigV50,
  StorefrontSectionKeyV50,
  TogetherAllocationInputV50,
} from '@/types/v50';

export const V50_SCHEMA_VERSION = 3;

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

// ==================================================
// 08B. DOMAIN-DERIVED MANDATORY QUOTE & HOLD POLICY
// ==================================================

export function deriveCommerceModeV50(svc: UnifiedCatalogService): CommerceModeV50 {
  if (svc.confirmationMode === 'REQUEST_ONLY') return 'REQUEST_QUOTE';
  if (svc.requiredResources.length === 0) return 'PURCHASE_ONLY';
  if (svc.category === 'cafe' || svc.category === 'restaurant' || svc.category === 'workshop') {
    return svc.priceVnd > 0 ? 'RESERVE_AND_PURCHASE' : 'RESERVE_ONLY';
  }
  return 'RESERVE_AND_PURCHASE';
}

export function deriveCheckoutPolicyV50(svc: UnifiedCatalogService): DomainCheckoutPolicyV50 {
  const isInventoryDependent = svc.requiredResources.length > 0 && svc.confirmationMode !== 'WALK_IN_ONLY';
  const commerceMode = deriveCommerceModeV50(svc);
  return {
    isInventoryDependent,
    requiresQuote: svc.confirmationMode !== 'WALK_IN_ONLY',
    requiresHold: isInventoryDependent,
    requiresCapacityReservation: isInventoryDependent,
    requiresProviderApproval: svc.confirmationMode === 'PROVIDER_APPROVAL' || svc.confirmationMode === 'REQUEST_ONLY',
    instantConfirmation: svc.confirmationMode === 'INSTANT',
    commerceMode,
    confirmationMode: svc.confirmationMode,
  };
}

function resourceReqSignature(list: ResourceRequirement[]): string {
  const merged = new Map<string, number>();
  for (const r of list) {
    merged.set(`${r.resourceKind}:${r.resourceId}`, (merged.get(`${r.resourceKind}:${r.resourceId}`) ?? 0) + r.quantity);
  }
  return Array.from(merged.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, q]) => `${k}x${q}`)
    .join(',');
}

/**
 * Validates complete order-to-quote-and-hold binding WITHOUT any optional caller flags.
 */
export function validateQuoteHoldBindingV50(
  input: QuoteHoldBindingCheckInputV50 & {
    quoteIntentId?: string;
  }
): { ok: boolean; reason?: string } {
  const nowMs = input.nowMs ?? Date.now();
  if (!input.sessionId || !input.sessionId.trim()) return { ok: false, reason: 'MISSING_SESSION_ID' };
  if (!input.checkoutIntentId || !input.checkoutIntentId.trim()) {
    return { ok: false, reason: 'MISSING_CHECKOUT_INTENT' };
  }
  if (!Number.isInteger(input.guestCount) || input.guestCount <= 0) {
    return { ok: false, reason: 'INVALID_GUEST_COUNT' };
  }
  if (input.items.length === 0) return { ok: false, reason: 'EMPTY_BUNDLE' };

  const catalogById = new Map(input.catalog.map((c) => [c.serviceId, c]));
  let anyInventoryDependent = false;
  for (const item of input.items) {
    const svc = catalogById.get(item.serviceId);
    if (!svc) return { ok: false, reason: `SERVICE_NOT_FOUND:${item.serviceId}` };
    if (svc.isArchived || svc.publicationStatus !== 'PUBLISHED') {
      return { ok: false, reason: `SERVICE_UNPUBLISHED:${item.serviceId}` };
    }
    const policy = deriveCheckoutPolicyV50(svc);
    if (!policy.requiresQuote) return { ok: false, reason: 'WALK_IN_ONLY_NO_ADVANCE_BOOKING' };
    if (policy.isInventoryDependent) anyInventoryDependent = true;

    // Validate guestIndex strictly within guestCount
    if (!Number.isInteger(item.guestIndex) || item.guestIndex < 0 || item.guestIndex >= input.guestCount) {
      return { ok: false, reason: `GUEST_INDEX_OUT_OF_RANGE:${item.serviceId}` };
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return { ok: false, reason: `INVALID_QUANTITY:${item.serviceId}` };
    }

    // Validate EVERY required resource group (reject partial mandatory resource assignment)
    for (const reqGroup of svc.requiredResources) {
      const assigned = item.selectedResources
        .filter((s) => s.resourceId === reqGroup.resourceId && s.resourceKind === reqGroup.resourceKind)
        .reduce((sum, s) => sum + s.quantity, 0);
      if (assigned < reqGroup.quantity) {
        return { ok: false, reason: `MISSING_MANDATORY_RESOURCE_GROUP:${item.serviceId}:${reqGroup.resourceId}` };
      }
    }
  }

  // Quote is ALWAYS mandatory for all advance bookable orders
  const quote = input.quote;
  if (!quote) return { ok: false, reason: 'MISSING_QUOTE' };
  if (quote.sessionId !== input.sessionId) return { ok: false, reason: 'QUOTE_SESSION_MISMATCH' };
  if (input.quoteIntentId && input.quoteIntentId !== input.checkoutIntentId) {
    return { ok: false, reason: 'QUOTE_INTENT_MISMATCH' };
  }
  if (quote.status === 'EXPIRED' || quote.expiresAtMs <= nowMs) return { ok: false, reason: 'QUOTE_EXPIRED' };
  if (quote.status === 'CONVERTED') return { ok: false, reason: 'QUOTE_ALREADY_CONVERTED' };
  if (quote.status === 'SUPERSEDED') return { ok: false, reason: 'QUOTE_SUPERSEDED' };
  if (quote.guestCount !== input.guestCount) return { ok: false, reason: 'QUOTE_GUEST_COUNT_MISMATCH' };
  if ((quote.promoCode || '') !== (input.promoCode || '').trim().toUpperCase()) {
    return { ok: false, reason: 'QUOTE_PROMO_MISMATCH' };
  }
  if (quote.items.length !== input.items.length) return { ok: false, reason: 'QUOTE_ITEM_COUNT_MISMATCH' };

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i];
    const qi = quote.items[i];
    const svc = catalogById.get(item.serviceId)!;
    if (qi.serviceId !== item.serviceId) return { ok: false, reason: `QUOTE_ITEM_MISMATCH:${item.serviceId}` };
    if (qi.variantId !== item.variantId) return { ok: false, reason: `QUOTE_VARIANT_MISMATCH:${item.serviceId}` };
    if (qi.providerId !== item.providerId) return { ok: false, reason: `QUOTE_PROVIDER_MISMATCH:${item.serviceId}` };
    if (qi.branchId !== item.branchId) return { ok: false, reason: `QUOTE_BRANCH_MISMATCH:${item.serviceId}` };
    if (qi.quantity !== item.quantity) return { ok: false, reason: `QUOTE_QUANTITY_MISMATCH:${item.serviceId}` };
    if (qi.guestIndex !== item.guestIndex) return { ok: false, reason: `QUOTE_GUEST_INDEX_MISMATCH:${item.serviceId}` };
    if (qi.startMs !== item.startMs || qi.endMs !== item.endMs) {
      return { ok: false, reason: `QUOTE_INTERVAL_MISMATCH:${item.serviceId}` };
    }
    if (qi.cancellationPolicy !== item.cancellationPolicy) {
      return { ok: false, reason: `QUOTE_POLICY_MISMATCH:${item.serviceId}` };
    }
    if (resourceReqSignature(qi.selectedResources) !== resourceReqSignature(item.selectedResources)) {
      return { ok: false, reason: `QUOTE_RESOURCE_MISMATCH:${item.serviceId}` };
    }
    if ((svc.catalogRevision ?? 1) !== qi.catalogRevision) {
      return { ok: false, reason: `STALE_CATALOG_REVISION:${item.serviceId}` };
    }
  }

  // Hold is ALWAYS mandatory for inventory-dependent orders
  if (anyInventoryDependent) {
    const hold = input.hold;
    if (!hold) return { ok: false, reason: 'MISSING_HOLD' };
    if (hold.sessionId !== input.sessionId) return { ok: false, reason: 'HOLD_SESSION_MISMATCH' };
    if (hold.quoteId !== quote.quoteId) return { ok: false, reason: 'HOLD_QUOTE_MISMATCH' };
    if (hold.status === 'EXPIRED' || hold.expiresAtMs <= nowMs) return { ok: false, reason: 'HOLD_EXPIRED' };
    if (hold.status !== 'ACTIVE') return { ok: false, reason: 'HOLD_NOT_ACTIVE' };
  }

  return { ok: true };
}

export function expireStaleHoldsV50(input: {
  holds: AuthoritativeHoldRecordV45[];
  blocks: ResourceBlock[];
  nowMs?: number;
}): {
  holds: AuthoritativeHoldRecordV45[];
  blocks: ResourceBlock[];
  expiredHoldIds: string[];
} {
  const nowMs = input.nowMs ?? Date.now();
  const expiredHoldIds: string[] = [];
  const nextHolds = input.holds.map((h) => {
    if (h.status === 'ACTIVE' && h.expiresAtMs <= nowMs) {
      expiredHoldIds.push(h.holdId);
      return { ...h, status: 'EXPIRED' as const };
    }
    return h;
  });
  const expiredSet = new Set(expiredHoldIds);
  const nextBlocks = input.blocks.filter(
    (b) => !(b.status === 'HOLD' && (expiredSet.has(b.refId) || (b.expiresAtMs !== undefined && b.expiresAtMs <= nowMs)))
  );
  return { holds: nextHolds, blocks: nextBlocks, expiredHoldIds };
}

// ==================================================
// 08C. AUTHORITATIVE PRICING ENGINE (BigInt safe)
// ==================================================

export function assertSafeNonNegIntV50(value: unknown, fieldName: string): { ok: true; value: number } | { ok: false; reason: string } {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || !Number.isSafeInteger(value) || value < 0) {
    return { ok: false, reason: `INVALID_FINANCIAL_INPUT:${fieldName}` };
  }
  return { ok: true, value };
}

/**
 * Exact BigInt proportional allocation guaranteeing zero overflow and exact integer sum.
 */
export function allocateExactBigIntV50(weights: number[], totalAmountVnd: number): { ok: true; allocations: number[] } | { ok: false; reason: string } {
  const tCheck = assertSafeNonNegIntV50(totalAmountVnd, 'totalAmountVnd');
  if (!tCheck.ok) return tCheck;
  if (weights.length === 0) {
    if (tCheck.value > 0) {
      return { ok: false, reason: 'EMPTY_ALLOCATION_WEIGHTS' };
    }
    return { ok: true, allocations: [] };
  }
  for (let i = 0; i < weights.length; i += 1) {
    const wCheck = assertSafeNonNegIntV50(weights[i], `weights[${i}]`);
    if (!wCheck.ok) return wCheck;
  }

  const totalBig = BigInt(tCheck.value);
  const weightSumBig = weights.reduce((s, w) => s + BigInt(w), 0n);
  if (totalBig === 0n) {
    return { ok: true, allocations: weights.map(() => 0) };
  }
  if (weightSumBig === 0n) {
    return { ok: false, reason: 'ZERO_TOTAL_WEIGHT_FOR_POSITIVE_AMOUNT' };
  }

  const floors: bigint[] = [];
  const remainders: Array<{ idx: number; rem: bigint }> = [];
  let sumFloor = 0n;
  for (let i = 0; i < weights.length; i += 1) {
    const num = totalBig * BigInt(weights[i]);
    const q = num / weightSumBig;
    const rem = num % weightSumBig;
    floors.push(q);
    remainders.push({ idx: i, rem });
    sumFloor += q;
  }

  const leftBig = totalBig - sumFloor;
  if (leftBig < 0n || leftBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: 'ALLOCATION_REMAINDER_OUT_OF_SAFE_RANGE' };
  }
  let left = Number(leftBig);
  remainders.sort((a, b) => (a.rem !== b.rem ? (b.rem > a.rem ? 1 : -1) : a.idx - b.idx));
  for (const r of remainders) {
    if (left <= 0) break;
    floors[r.idx] += 1n;
    left -= 1;
  }

  const allocations: number[] = [];
  let checkSum = 0n;
  for (const f of floors) {
    if (f < 0n || f > BigInt(Number.MAX_SAFE_INTEGER)) {
      return { ok: false, reason: 'ALLOCATION_SAFE_INTEGER_OVERFLOW' };
    }
    allocations.push(Number(f));
    checkSum += f;
  }
  if (checkSum !== totalBig) {
    return { ok: false, reason: 'ALLOCATION_SUM_MISMATCH' };
  }
  return { ok: true, allocations };
}

function mulBpsBigInt(amountVnd: number, bps: number): number {
  const num = BigInt(amountVnd) * BigInt(bps);
  // Half-up integer rounding
  return Number((num + 5000n) / 10000n);
}

export function calculateAuthoritativePricingV50(input: {
  policy: PricingPolicyV50;
  quantity: number;
  guestCount: number;
  season?: SeasonTagV50;
  isWeekend?: boolean;
  isHoliday?: boolean;
  modifiers?: PricingModifierInputV50[];
  promoDiscountVnd?: number; // resolved strictly by promotion engine, NEVER raw caller override
  discountFundingSource?: DiscountFundingSourceV45;
}): { ok: true; breakdown: AuthoritativePricingBreakdownV50 } | { ok: false; reason: string } {
  const unitRaw = input.policy.variantPriceVnd ?? input.policy.basePriceVnd;
  const unitCheck = assertSafeNonNegIntV50(unitRaw, 'unitPriceVnd');
  if (!unitCheck.ok) return unitCheck;
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    return { ok: false, reason: 'INVALID_QUANTITY' };
  }
  if (!Number.isInteger(input.guestCount) || input.guestCount <= 0) {
    return { ok: false, reason: 'INVALID_GUEST_COUNT' };
  }

  const includedGuests = input.policy.includedGuests ?? input.guestCount;
  const extraGuests = Math.max(0, input.guestCount - includedGuests);
  const extraGuestUnit = input.policy.extraGuestPriceVnd ?? 0;
  const egCheck = assertSafeNonNegIntV50(extraGuestUnit, 'extraGuestPriceVnd');
  if (!egCheck.ok) return egCheck;

  const extraGuestFeeVnd = Number(BigInt(extraGuests) * BigInt(egCheck.value));
  const baseSubtotalBig = BigInt(unitCheck.value) * BigInt(input.quantity) + BigInt(extraGuestFeeVnd);
  if (baseSubtotalBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: 'ARITHMETIC_OVERFLOW:baseSubtotalVnd' };
  }
  const baseSubtotalVnd = Number(baseSubtotalBig);

  const weekendBps = input.isWeekend ? (input.policy.weekendMultiplierBps ?? 10000) : 10000;
  const seasonBps = input.season && input.policy.seasonalMultiplierBps ? (input.policy.seasonalMultiplierBps[input.season] ?? 10000) : 10000;
  const holidayBps = input.isHoliday ? (input.policy.holidayMultiplierBps ?? 10000) : 10000;
  const timeSlotBps = input.policy.timeSlotMultiplierBps ?? 10000;

  let adjustedSubtotalVnd = mulBpsBigInt(baseSubtotalVnd, weekendBps);
  adjustedSubtotalVnd = mulBpsBigInt(adjustedSubtotalVnd, seasonBps);
  adjustedSubtotalVnd = mulBpsBigInt(adjustedSubtotalVnd, holidayBps);
  adjustedSubtotalVnd = mulBpsBigInt(adjustedSubtotalVnd, timeSlotBps);

  let modifiersTotalVnd = 0;
  for (const mod of input.modifiers ?? []) {
    const mc = assertSafeNonNegIntV50(mod.priceDeltaVnd, `modifier:${mod.id}`);
    if (!mc.ok) return mc;
    if (!Number.isInteger(mod.quantity) || mod.quantity <= 0) {
      return { ok: false, reason: `INVALID_MODIFIER_QUANTITY:${mod.id}` };
    }
    modifiersTotalVnd += Number(BigInt(mc.value) * BigInt(mod.quantity));
  }

  const grossBeforeFees = adjustedSubtotalVnd + modifiersTotalVnd;
  const serviceFeeBps = input.policy.serviceFeeRateBps ?? 0;
  const taxBps = input.policy.taxRateBps ?? 0;
  const serviceFeeVnd = mulBpsBigInt(grossBeforeFees, serviceFeeBps);
  const taxVnd = mulBpsBigInt(grossBeforeFees + serviceFeeVnd, taxBps);
  const grossWithFeesTax = grossBeforeFees + serviceFeeVnd + taxVnd;

  const promoCheck = assertSafeNonNegIntV50(input.promoDiscountVnd ?? 0, 'promoDiscountVnd');
  if (!promoCheck.ok) return promoCheck;
  const discountVnd = Math.min(grossWithFeesTax, promoCheck.value);

  const secCheck = assertSafeNonNegIntV50(input.policy.securityDepositVnd ?? 0, 'securityDepositVnd');
  if (!secCheck.ok) return secCheck;
  const finalPayableVnd = Math.max(0, grossWithFeesTax - discountVnd);
  const cancelRateBps = input.policy.cancellationFeeRateBps ?? 0;
  const cancellationFeePreviewVnd = mulBpsBigInt(finalPayableVnd, cancelRateBps);

  return {
    ok: true,
    breakdown: {
      currency: 'VND',
      unitPriceVnd: unitCheck.value,
      quantity: input.quantity,
      guestCount: input.guestCount,
      extraGuestFeeVnd,
      baseSubtotalVnd,
      adjustedSubtotalVnd,
      modifiersTotalVnd,
      serviceFeeVnd,
      taxVnd,
      discountVnd,
      discountFundingSource: discountVnd > 0 ? (input.discountFundingSource ?? 'voucher') : undefined,
      securityDepositVnd: secCheck.value,
      cancellationFeePreviewVnd,
      finalPayableVnd,
      appliedMultipliersBps: { weekendBps, seasonBps, holidayBps, timeSlotBps },
    },
  };
}

// ==================================================
// 08E. FLEXIBLE STAY 3.0 + 24-HOUR VISUAL TIMELINE
// ==================================================

export function buildStayTimeline24hV50(input: {
  dayStartUtcMs: number;
  timezoneOffsetMinutes: number;
  prepStartMs: number;
  startMs: number;
  endMs: number;
  cleanupEndMs: number;
}): StayTimelineSlotV50[] {
  const slots: StayTimelineSlotV50[] = [];
  const tzMs = input.timezoneOffsetMinutes * 60000;
  const localAnchor = new Date(input.dayStartUtcMs + tzMs);
  const localMidnightUtcMs =
    Date.UTC(localAnchor.getUTCFullYear(), localAnchor.getUTCMonth(), localAnchor.getUTCDate()) - tzMs;

  for (let h = 0; h < 24; h += 1) {
    const hs = localMidnightUtcMs + h * 3600000;
    const he = hs + 3600000;
    let state: StayTimelineSlotV50['state'] = 'available';
    if (halfOpenOverlapsMs(hs, he, input.startMs, input.endMs)) state = 'occupied';
    else if (halfOpenOverlapsMs(hs, he, input.prepStartMs, input.startMs)) state = 'prep';
    else if (halfOpenOverlapsMs(hs, he, input.endMs, input.cleanupEndMs)) state = 'cleanup';
    slots.push({ hour: h, label: `${String(h).padStart(2, '0')}:00`, state });
  }
  return slots;
}

export function calculateStayOccupancyV50(input: {
  mode: StayModeV50;
  checkInUtcMs: number;
  checkOutUtcMs?: number;
  hours?: number;
  nights?: number;
  weeks?: number;
  months?: number;
  earlyCheckInHours?: number;
  lateCheckOutHours?: number;
  policy: StayPolicyV50;
}): StayOccupancyResultV50 {
  const p = input.policy;
  const earlyMs = Math.max(0, Math.round((input.earlyCheckInHours ?? 0) * 60)) * 60000;
  const lateMs = Math.max(0, Math.round((input.lateCheckOutHours ?? 0) * 60)) * 60000;
  const startMs = input.checkInUtcMs - (p.allowEarlyCheckIn ? earlyMs : 0);
  let endMs: number;
  let blocksGuest = false;

  if (input.checkOutUtcMs && input.checkOutUtcMs > input.checkInUtcMs) {
    endMs = input.checkOutUtcMs + (p.allowLateCheckOut ? lateMs : 0);
    blocksGuest = input.mode === 'hourly' || input.mode === 'day_use';
  } else {
    switch (input.mode) {
      case 'hourly':
        endMs = input.checkInUtcMs + Math.max(1, Math.round(input.hours ?? 3)) * 3600000;
        blocksGuest = true;
        break;
      case 'day_use':
        endMs = input.checkInUtcMs + Math.max(1, Math.round(input.hours ?? p.dayUseDefaultHours)) * 3600000;
        blocksGuest = true;
        break;
      case 'overnight': {
        const span = p.defaultCheckOutHour <= p.defaultCheckInHour
          ? 24 - p.defaultCheckInHour + p.defaultCheckOutHour
          : p.defaultCheckOutHour - p.defaultCheckInHour;
        endMs = input.checkInUtcMs + span * 3600000;
        break;
      }
      case 'daily':
        endMs = input.checkInUtcMs + 24 * 3600000;
        break;
      case 'multi_night': {
        const nights = Math.max(1, Math.round(input.nights ?? 2));
        const totalHours = nights * 24 - (p.defaultCheckInHour - p.defaultCheckOutHour);
        endMs = input.checkInUtcMs + totalHours * 3600000;
        break;
      }
      case 'multi_week': {
        const weeks = Math.max(1, Math.round(input.weeks ?? 1));
        const totalHours = weeks * 7 * 24 - (p.defaultCheckInHour - p.defaultCheckOutHour);
        endMs = input.checkInUtcMs + totalHours * 3600000;
        break;
      }
      case 'multi_month': {
        const months = Math.max(1, Math.round(input.months ?? 1));
        const d = new Date(input.checkInUtcMs);
        const origDay = d.getUTCDate();
        d.setUTCMonth(d.getUTCMonth() + months, 1);
        const maxDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
        d.setUTCDate(Math.min(origDay, maxDay));
        endMs = d.getTime();
        break;
      }
    }
    endMs += p.allowLateCheckOut ? lateMs : 0;
  }

  let weekendNights = 0;
  let weekdayNights = 0;
  const cursor = new Date(startMs + p.timezoneOffsetMinutes * 60000);
  const nightSteps = Math.max(1, Math.round((endMs - startMs) / 86400000));
  if (input.mode !== 'hourly' && input.mode !== 'day_use') {
    for (let i = 0; i < nightSteps; i += 1) {
      const dow = new Date(cursor.getTime() + i * 86400000).getUTCDay();
      if (dow === 5 || dow === 6) weekendNights += 1;
      else weekdayNights += 1;
    }
  }

  const prepStartMs = startMs - p.prepMinutes * 60000;
  const cleanupEndMs = endMs + p.cleanupMinutes * 60000;

  return {
    mode: input.mode,
    prepStartMs,
    startMs,
    endMs,
    cleanupEndMs,
    occupancyMinutes: Math.max(1, Math.round((endMs - startMs) / 60000)),
    blocksGuest,
    weekendNights,
    weekdayNights,
    timeline24h: buildStayTimeline24hV50({
      dayStartUtcMs: startMs,
      timezoneOffsetMinutes: p.timezoneOffsetMinutes,
      prepStartMs,
      startMs,
      endMs,
      cleanupEndMs,
    }),
  };
}

// ==================================================
// 08F. NTRIP MOVE 3.0 (routes, dual hours, round-trip legs)
// ==================================================

export const MOBILITY_ROUTES_V50: MobilityRouteV50[] = [
  {
    routeId: 'dl-lien-khuong-center',
    label: { vi: 'Sân bay Liên Khương ↔ Trung tâm Đà Lạt', en: 'Lien Khuong Airport ↔ Da Lat Center', zh: '连姜机场 ↔ 大叻市中心', ja: 'リエンクオン空港 ↔ ダラット中心部' },
    originBranchId: 'br-lienkhuong',
    destinationBranchId: 'br-dalat-center',
    estimatedMinutes: 40,
    distanceKm: 30,
    basePriceVnd: 260_000,
  },
  {
    routeId: 'sgn-tsn-district1',
    label: { vi: 'Sân bay Tân Sơn Nhất ↔ Quận 1', en: 'Tan Son Nhat Airport ↔ District 1', zh: '新山一机场 ↔ 第一郡', ja: 'タンソンニャット空港 ↔ 1区' },
    originBranchId: 'br-tsn',
    destinationBranchId: 'br-hcm-d1',
    estimatedMinutes: 35,
    distanceKm: 8,
    basePriceVnd: 220_000,
  },
  {
    routeId: 'danang-hoian-intercity',
    label: { vi: 'Đà Nẵng ↔ Hội An (Liên tỉnh)', en: 'Da Nang ↔ Hoi An (Intercity)', zh: '岘港 ↔ 会安（城际）', ja: 'ダナン ↔ ホイアン（都市間）' },
    originBranchId: 'br-danang',
    destinationBranchId: 'br-hoian',
    estimatedMinutes: 55,
    distanceKm: 32,
    basePriceVnd: 380_000,
  },
];

export const MOBILITY_ADDONS_V50: MobilityAddonOptionV50[] = [
  { id: 'helmet', label: { vi: 'Mũ bảo hiểm phụ', en: 'Extra helmet', zh: '备用头盔', ja: '予備ヘルメット' }, priceVnd: 20_000, isDemoSimulation: true },
  { id: 'child_seat', label: { vi: 'Ghế em bé', en: 'Child seat', zh: '儿童座椅', ja: 'チャイルドシート' }, priceVnd: 80_000, isDemoSimulation: true },
  { id: 'insurance_demo', label: { vi: 'Gói bảo vệ mô phỏng (Demo)', en: 'Protection plan (Demo)', zh: '模拟保障计划（演示）', ja: 'デモ補償プラン' }, priceVnd: 60_000, isDemoSimulation: true },
  { id: 'delivery', label: { vi: 'Giao/nhận xe tận nơi', en: 'Doorstep delivery/pickup', zh: '上门取还车', ja: '配車・引き取り' }, priceVnd: 50_000, isDemoSimulation: true },
];

function isLocalHourOpen(utcMs: number, openHour: number, closeHour: number, tzOffsetMin = 420): boolean {
  const local = new Date(utcMs + tzOffsetMin * 60000);
  const h = local.getUTCHours() + local.getUTCMinutes() / 60;
  return h >= openHour && h <= closeHour;
}

export function calculateMobilityPlanV50(input: {
  mode: MobilityModeV50;
  packageType?: MobilityPackageV50;
  pickupUtcMs: number;
  returnUtcMs?: number;
  pickupOpeningHour?: number;
  pickupClosingHour?: number;
  returnOpeningHour?: number;
  returnClosingHour?: number;
  pickupBranchId: string;
  returnBranchId?: string;
  allowCrossBranchReturn?: boolean;
  routeId?: string;
  baseRentalPriceVnd?: number;
  addonIds?: Array<MobilityAddonOptionV50['id']>;
  refundableDepositVnd?: number;
}): MobilityPlanResultV50 {
  const pOpen = input.pickupOpeningHour ?? 6;
  const pClose = input.pickupClosingHour ?? 22;
  const rOpen = input.returnOpeningHour ?? 6;
  const rClose = input.returnClosingHour ?? 22;
  const returnBranch = input.returnBranchId ?? input.pickupBranchId;

  if (!isLocalHourOpen(input.pickupUtcMs, pOpen, pClose)) {
    return { ok: false, reason: 'PICKUP_OUTSIDE_OPERATING_HOURS', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: input.pickupUtcMs, occupancyMinutes: 0, blocksGuest: false, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
  }
  if (returnBranch !== input.pickupBranchId && !input.allowCrossBranchReturn) {
    return { ok: false, reason: 'CROSS_BRANCH_NOT_ALLOWED', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: input.pickupUtcMs, occupancyMinutes: 0, blocksGuest: false, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
  }

  const addonsTotalVnd = (input.addonIds ?? []).reduce(
    (s, id) => s + (MOBILITY_ADDONS_V50.find((a) => a.id === id)?.priceVnd ?? 0),
    0
  );
  const deposit = Math.max(0, Math.round(input.refundableDepositVnd ?? 0));

  const isTransfer =
    input.mode === 'airport_transfer' ||
    input.mode === 'hotel_pickup' ||
    input.mode === 'one_way_transfer' ||
    input.mode === 'round_trip_transfer' ||
    input.mode === 'intercity_transfer';

  if (isTransfer) {
    const route = MOBILITY_ROUTES_V50.find((r) => r.routeId === input.routeId);
    if (!route) {
      return { ok: false, reason: 'UNKNOWN_ROUTE', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: input.pickupUtcMs, occupancyMinutes: 0, blocksGuest: true, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
    }
    const leg1: MobilityLegV50 = {
      legIndex: 0,
      direction: 'outbound',
      fromBranchId: route.originBranchId,
      toBranchId: route.destinationBranchId,
      pickupUtcMs: input.pickupUtcMs,
      arrivalUtcMs: input.pickupUtcMs + route.estimatedMinutes * 60000,
      durationMinutes: route.estimatedMinutes,
    };
    const legs: MobilityLegV50[] = [leg1];
    let total = route.basePriceVnd + addonsTotalVnd;

    if (input.mode === 'round_trip_transfer') {
      const retStart = input.returnUtcMs ?? input.pickupUtcMs + 24 * 3600000;
      if (retStart <= leg1.arrivalUtcMs) {
        return { ok: false, reason: 'INVALID_RETURN_BEFORE_PICKUP', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: input.pickupUtcMs, occupancyMinutes: 0, blocksGuest: true, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
      }
      if (!isLocalHourOpen(retStart, rOpen, rClose)) {
        return { ok: false, reason: 'RETURN_OUTSIDE_OPERATING_HOURS', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: input.pickupUtcMs, occupancyMinutes: 0, blocksGuest: true, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
      }
      legs.push({
        legIndex: 1,
        direction: 'return',
        fromBranchId: route.destinationBranchId,
        toBranchId: route.originBranchId,
        pickupUtcMs: retStart,
        arrivalUtcMs: retStart + route.estimatedMinutes * 60000,
        durationMinutes: route.estimatedMinutes,
      });
      total = route.basePriceVnd * 2 + addonsTotalVnd;
    }

    return {
      ok: true,
      mode: input.mode,
      legs,
      occupancyStartMs: leg1.pickupUtcMs,
      occupancyEndMs: legs[legs.length - 1].arrivalUtcMs,
      occupancyMinutes: legs.reduce((s, l) => s + l.durationMinutes, 0),
      blocksGuest: true,
      addonsTotalVnd,
      refundableDepositVnd: deposit,
      estimatedTotalVnd: total,
    };
  }

  const pkgHours: Record<MobilityPackageV50, number> = {
    hourly: 2,
    half_day: 12,
    daily: 24,
    weekly: 7 * 24,
    monthly: 30 * 24,
  };
  const endMs = input.returnUtcMs ?? input.pickupUtcMs + pkgHours[input.packageType ?? 'daily'] * 3600000;
  if (endMs <= input.pickupUtcMs) {
    return { ok: false, reason: 'INVALID_RETURN_BEFORE_PICKUP', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: endMs, occupancyMinutes: 0, blocksGuest: false, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
  }
  if (!isLocalHourOpen(endMs, rOpen, rClose)) {
    return { ok: false, reason: 'RETURN_OUTSIDE_OPERATING_HOURS', mode: input.mode, legs: [], occupancyStartMs: input.pickupUtcMs, occupancyEndMs: endMs, occupancyMinutes: 0, blocksGuest: false, addonsTotalVnd: 0, refundableDepositVnd: 0, estimatedTotalVnd: 0 };
  }

  return {
    ok: true,
    mode: input.mode,
    legs: [{ legIndex: 0, direction: 'outbound', fromBranchId: input.pickupBranchId, toBranchId: returnBranch, pickupUtcMs: input.pickupUtcMs, arrivalUtcMs: endMs, durationMinutes: Math.round((endMs - input.pickupUtcMs) / 60000) }],
    occupancyStartMs: input.pickupUtcMs,
    occupancyEndMs: endMs,
    occupancyMinutes: Math.max(1, Math.round((endMs - input.pickupUtcMs) / 60000)),
    blocksGuest: input.mode === 'car_with_driver',
    addonsTotalVnd,
    refundableDepositVnd: deposit,
    estimatedTotalVnd: Math.max(0, Math.round(input.baseRentalPriceVnd ?? 180_000)) + addonsTotalVnd,
  };
}

// ==================================================
// 08H. 21 INDUSTRY STOREFRONT CONFIGURATIONS
// ==================================================

const BASE_SECTIONS: StorefrontSectionKeyV50[] = [
  'hero',
  'gallery',
  'overview',
  'policies',
  'location',
  'opening_hours',
  'reviews',
  'local_recommendations',
  'related_experiences',
];

export const INDUSTRY_STOREFRONTS_V50: StorefrontConfigV50[] = [
  { industry: 'accommodation', title: { vi: 'Lưu trú', en: 'Accommodation', zh: '住宿', ja: '宿泊' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'hotel', title: { vi: 'Khách sạn', en: 'Hotel', zh: '酒店', ja: 'ホテル' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'homestay', title: { vi: 'Homestay', en: 'Homestay', zh: '民宿', ja: 'ホームステイ' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'availability', 'facilities'] },
  { industry: 'resort', title: { vi: 'Resort', en: 'Resort', zh: '度假村', ja: 'リゾート' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'cafe', title: { vi: 'Cà phê', en: 'Cafe', zh: '咖啡馆', ja: 'カフェ' }, commerceModes: ['RESERVE_ONLY', 'PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'menu', 'availability'] },
  { industry: 'restaurant', title: { vi: 'Nhà hàng', en: 'Restaurant', zh: '餐厅', ja: 'レストラン' }, commerceModes: ['RESERVE_ONLY', 'PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'menu', 'packages', 'availability'] },
  { industry: 'bakery', title: { vi: 'Tiệm bánh', en: 'Bakery', zh: '烘焙店', ja: 'ベーカリー' }, commerceModes: ['PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'menu'] },
  { industry: 'spa', title: { vi: 'Spa', en: 'Spa', zh: '水疗', ja: 'スパ' }, commerceModes: ['RESERVE_ONLY', 'PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'salon', title: { vi: 'Salon tóc', en: 'Salon', zh: '沙龙', ja: 'サロン' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'availability'] },
  { industry: 'nail_studio', title: { vi: 'Nail Studio', en: 'Nail Studio', zh: '美甲工作室', ja: 'ネイルスタジオ' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'availability'] },
  { industry: 'wellness_center', title: { vi: 'Trung tâm wellness', en: 'Wellness Center', zh: '健康中心', ja: 'ウェルネスセンター' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'fitness_studio', title: { vi: 'Phòng tập', en: 'Fitness Studio', zh: '健身房', ja: 'フィットネス' }, commerceModes: ['RESERVE_ONLY', 'PURCHASE_ONLY'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'workshop', title: { vi: 'Workshop', en: 'Workshop', zh: '工作坊', ja: 'ワークショップ' }, commerceModes: ['RESERVE_AND_PURCHASE', 'REQUEST_QUOTE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability'] },
  { industry: 'coworking', title: { vi: 'Coworking', en: 'Coworking', zh: '联合办公', ja: 'コワーキング' }, commerceModes: ['RESERVE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability', 'facilities'] },
  { industry: 'meeting_room', title: { vi: 'Phòng họp', en: 'Meeting Room', zh: '会议室', ja: '会議室' }, commerceModes: ['RESERVE_ONLY', 'REQUEST_QUOTE'], sections: [...BASE_SECTIONS, 'services', 'availability', 'facilities'] },
  { industry: 'vehicle_rental', title: { vi: 'Thuê xe', en: 'Vehicle Rental', zh: '租车', ja: 'レンタカー・バイク' }, commerceModes: ['RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability'] },
  { industry: 'tour_operator', title: { vi: 'Đơn vị tour', en: 'Tour Operator', zh: '旅行社', ja: 'ツアー運営' }, commerceModes: ['RESERVE_AND_PURCHASE', 'REQUEST_QUOTE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability'] },
  { industry: 'ticket_provider', title: { vi: 'Vé tham quan', en: 'Ticket Provider', zh: '票务', ja: 'チケット' }, commerceModes: ['PURCHASE_ONLY'], sections: [...BASE_SECTIONS, 'services', 'packages'] },
  { industry: 'event_organizer', title: { vi: 'Sự kiện', en: 'Event Organizer', zh: '活动主办', ja: 'イベント' }, commerceModes: ['PURCHASE_ONLY', 'REQUEST_QUOTE'], sections: [...BASE_SECTIONS, 'services', 'packages', 'availability'] },
  { industry: 'local_retail', title: { vi: 'Đặc sản địa phương', en: 'Local Retail', zh: '本地特产', ja: 'ローカル小売' }, commerceModes: ['PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'menu'] },
  { industry: 'gift_shop', title: { vi: 'Cửa hàng quà tặng', en: 'Gift Shop', zh: '礼品店', ja: 'ギフトショップ' }, commerceModes: ['PURCHASE_ONLY', 'RESERVE_AND_PURCHASE'], sections: [...BASE_SECTIONS, 'menu'] },
];

export function getStorefrontConfigV50(industry: IndustryKindV50): StorefrontConfigV50 {
  return INDUSTRY_STOREFRONTS_V50.find((s) => s.industry === industry) ?? INDUSTRY_STOREFRONTS_V50[0];
}

// ==================================================
// 08I. ADVANCED MENU & SERVICE CONFIGURATOR
// ==================================================

export const DEMO_CAFE_MODIFIER_GROUPS_V50: ModifierGroupV50[] = [
  {
    groupId: 'size',
    kind: 'size',
    label: { vi: 'Kích cỡ', en: 'Size', zh: '杯型', ja: 'サイズ' },
    required: true,
    minSelect: 1,
    maxSelect: 1,
    options: [
      { optionId: 's', label: { vi: 'Vừa (M)', en: 'Medium', zh: '中杯', ja: 'M' }, priceDeltaVnd: 0, available: true },
      { optionId: 'l', label: { vi: 'Lớn (L)', en: 'Large', zh: '大杯', ja: 'L' }, priceDeltaVnd: 15_000, available: true },
    ],
  },
  {
    groupId: 'sugar',
    kind: 'sugar',
    label: { vi: 'Mức đường', en: 'Sugar level', zh: '甜度', ja: '甘さ' },
    required: true,
    minSelect: 1,
    maxSelect: 1,
    options: [
      { optionId: 's0', label: { vi: '0%', en: '0%', zh: '无糖', ja: '0%' }, priceDeltaVnd: 0, available: true },
      { optionId: 's50', label: { vi: '50%', en: '50%', zh: '半糖', ja: '50%' }, priceDeltaVnd: 0, available: true },
      { optionId: 's100', label: { vi: '100%', en: '100%', zh: '全糖', ja: '100%' }, priceDeltaVnd: 0, available: true },
    ],
  },
  {
    groupId: 'ice',
    kind: 'ice',
    label: { vi: 'Mức đá', en: 'Ice level', zh: '冰量', ja: '氷の量' },
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [
      { optionId: 'less', label: { vi: 'Ít đá', en: 'Less ice', zh: '少冰', ja: '氷少なめ' }, priceDeltaVnd: 0, available: true },
      { optionId: 'normal', label: { vi: 'Bình thường', en: 'Normal ice', zh: '正常冰', ja: '通常' }, priceDeltaVnd: 0, available: true },
    ],
  },
  {
    groupId: 'topping',
    kind: 'topping',
    label: { vi: 'Topping', en: 'Toppings', zh: '加料', ja: 'トッピング' },
    required: false,
    minSelect: 0,
    maxSelect: 2,
    options: [
      { optionId: 'foam', label: { vi: 'Kem muối', en: 'Salted cream', zh: '海盐奶盖', ja: '塩クリーム' }, priceDeltaVnd: 12_000, available: true },
      { optionId: 'pearl', label: { vi: 'Trân châu', en: 'Boba', zh: '珍珠', ja: 'タピオカ' }, priceDeltaVnd: 10_000, available: true },
      { optionId: 'shot', label: { vi: 'Thêm espresso', en: 'Extra espresso shot', zh: '加浓缩', ja: 'ショット追加' }, priceDeltaVnd: 18_000, available: true },
    ],
  },
];

export function validateConfiguredMenuItemV50(input: {
  serviceId: string;
  quantity: number;
  maxQuantity?: number;
  fulfillmentMode: 'on_site' | 'pickup';
  commerceMode: CommerceModeV50;
  scheduledPrepMinutes?: number;
  groups: ModifierGroupV50[];
  selections: ModifierSelectionV50[];
}): { ok: true; item: ConfiguredOrderItemV50 } | { ok: false; reason: string } {
  const maxQ = input.maxQuantity ?? 20;
  if (!Number.isInteger(input.quantity) || input.quantity <= 0 || input.quantity > maxQ) {
    return { ok: false, reason: 'INVALID_ITEM_QUANTITY' };
  }
  let perUnitDelta = 0;
  const selMap = new Map(input.selections.map((s) => [s.groupId, s.optionIds]));

  for (const grp of input.groups) {
    const picked = selMap.get(grp.groupId) ?? [];
    const unique = Array.from(new Set(picked));
    if ((grp.required && unique.length < Math.max(1, grp.minSelect)) || unique.length < grp.minSelect) {
      return { ok: false, reason: `MODIFIER_MIN_NOT_MET:${grp.groupId}` };
    }
    if (unique.length > grp.maxSelect) {
      return { ok: false, reason: `MODIFIER_MAX_EXCEEDED:${grp.groupId}` };
    }
    for (const oid of unique) {
      const opt = grp.options.find((o) => o.optionId === oid);
      if (!opt || !opt.available) {
        return { ok: false, reason: `MODIFIER_UNAVAILABLE:${grp.groupId}:${oid}` };
      }
      perUnitDelta += opt.priceDeltaVnd;
    }
  }

  return {
    ok: true,
    item: {
      serviceId: input.serviceId,
      quantity: input.quantity,
      fulfillmentMode: input.fulfillmentMode,
      commerceMode: input.commerceMode,
      scheduledPrepMinutes: Math.max(0, Math.round(input.scheduledPrepMinutes ?? 10)),
      selections: input.selections,
      modifiersTotalVnd: perUnitDelta * input.quantity,
    },
  };
}

// ==================================================
// 08J. MULTI-GUEST EXPERIENCE SCHEDULER
// ==================================================

export function scheduleMultiGuestExperienceV50(input: MultiGuestScheduleInputV50): MultiGuestScheduleResultV50 {
  const conflicts: MultiGuestScheduleResultV50['conflicts'] = [];
  const byGuest: MultiGuestScheduleResultV50['byGuest'] = {};
  for (let g = 0; g < input.guestCount; g += 1) byGuest[g] = [];

  const tempBlocks = [...input.existingBlocks.filter((b) => b.status !== 'CANCELLED')];
  const guestWindows = new Map<number, Array<{ startMs: number; endMs: number }>>();

  for (const it of input.items) {
    const endMs = it.startMs + it.durationMinutes * 60000;
    const prepStartMs = it.startMs - it.prepMinutes * 60000;
    const cleanupEndMs = endMs + it.cleanupMinutes * 60000;

    let itemHasConflict = false;
    for (const g of it.guestIndices) {
      if (!Number.isInteger(g) || g < 0 || g >= input.guestCount) {
        conflicts.push({ itemId: it.itemId, reason: 'GUEST_INDEX_OUT_OF_RANGE' });
        itemHasConflict = true;
        break;
      }
      if (it.blocksGuest) {
        const wins = guestWindows.get(g) ?? [];
        if (wins.some((w) => halfOpenOverlapsMs(it.startMs, endMs, w.startMs, w.endMs))) {
          const latestEnd = Math.max(...wins.map((w) => w.endMs));
          conflicts.push({ itemId: it.itemId, reason: `GUEST_CONFLICT:${g}`, suggestedStartMs: latestEnd });
          itemHasConflict = true;
          break;
        }
      }
    }

    if (!itemHasConflict && it.requiredResources.length > 0) {
      for (const req of it.requiredResources) {
        if (checkMaintenanceConflict({ resourceId: req.resourceId, startMs: prepStartMs, endMs: cleanupEndMs, maintenanceBlocks: input.maintenanceBlocks })) {
          conflicts.push({ itemId: it.itemId, reason: `MAINTENANCE_CONFLICT:${req.resourceId}`, suggestedStartMs: endMs + 3600000 });
          itemHasConflict = true;
          break;
        }
      }
      if (!itemHasConflict) {
        const check = validateMultiResourceBooking({
          requirements: it.requiredResources,
          resourcesById: input.resourcesById,
          existingBlocks: tempBlocks,
          startMs: it.startMs,
          durationMinutes: it.durationMinutes,
          prepMinutes: it.prepMinutes,
          cleanupMinutes: it.cleanupMinutes,
          expectedSupplierId: it.providerId,
        });
        if (!check.available) {
          conflicts.push({
            itemId: it.itemId,
            reason: `RESOURCE_CONFLICT:${check.failedRequirements[0]?.requirement.resourceId ?? 'unknown'}`,
            suggestedStartMs: endMs + 30 * 60000,
          });
          itemHasConflict = true;
        }
      }
    }

    if (!itemHasConflict) {
      for (const g of it.guestIndices) {
        if (it.blocksGuest) {
          guestWindows.set(g, [...(guestWindows.get(g) ?? []), { startMs: it.startMs, endMs }]);
        }
        byGuest[g].push({ itemId: it.itemId, title: it.title, startMs: it.startMs, endMs });
      }
      for (const req of it.requiredResources) {
        tempBlocks.push({
          id: `v5-sim-${it.itemId}-${req.resourceId}`,
          resourceId: req.resourceId,
          resourceKind: req.resourceKind,
          startMs: prepStartMs,
          endMs,
          bufferMinutes: it.cleanupMinutes,
          capacityUsed: req.quantity,
          refId: it.itemId,
          status: 'HOLD',
        });
      }
    }
  }

  return { ok: conflicts.length === 0, conflicts, byGuest };
}

// ==================================================
// 08K. 12 SMART EXPERIENCE PACKAGES
// ==================================================

export const SMART_PACKAGES_V50: SmartPackageTemplateV50[] = [
  { id: 'pkg-coffee-workshop', kind: 'coffee_workshop', title: { vi: 'Cà phê & Workshop', en: 'Coffee & Workshop', zh: '咖啡与工作坊', ja: 'カフェ＆ワークショップ' }, bundleMode: 'customizable', componentServiceIds: ['svc-cafe-drinks', 'svc-wk-pottery'], replaceableCategories: ['cafe', 'workshop'], bundleDiscountBps: 800, allowPartialCancellation: true },
  { id: 'pkg-spa-tea', kind: 'spa_afternoon_tea', title: { vi: 'Spa & Trà chiều', en: 'Spa & Afternoon Tea', zh: '水疗与下午茶', ja: 'スパ＆アフタヌーンティー' }, bundleMode: 'customizable', componentServiceIds: ['svc-spa-facial', 'svc-cafe-cake'], replaceableCategories: ['spa', 'cafe'], bundleDiscountBps: 1000, allowPartialCancellation: true },
  { id: 'pkg-dinner-ent', kind: 'dinner_entertainment', title: { vi: 'Bữa tối & Giải trí', en: 'Dinner & Entertainment', zh: '晚餐与娱乐', ja: 'ディナー＆エンタメ' }, bundleMode: 'customizable', componentServiceIds: ['svc-res-setmenu', 'svc-res-vip'], replaceableCategories: ['restaurant', 'entertainment'], bundleDiscountBps: 700, allowPartialCancellation: true },
  { id: 'pkg-hotel-bike', kind: 'hotel_motorbike', title: { vi: 'Lưu trú & Thuê xe', en: 'Stay & Motorbike', zh: '住宿与租摩托', ja: '宿泊＆バイクレンタル' }, bundleMode: 'fixed', componentServiceIds: ['svc-veh-vision'], replaceableCategories: ['mobility'], bundleDiscountBps: 900, allowPartialCancellation: true },
  { id: 'pkg-hotel-transfer', kind: 'hotel_airport_transfer', title: { vi: 'Lưu trú & Đưa đón sân bay', en: 'Stay & Airport Transfer', zh: '住宿与接送机', ja: '宿泊＆空港送迎' }, bundleMode: 'fixed', componentServiceIds: ['svc-trf-airport'], replaceableCategories: ['mobility'], bundleDiscountBps: 600, allowPartialCancellation: true },
  { id: 'pkg-weekend', kind: 'weekend_escape', title: { vi: 'Cuối tuần trốn phố', en: 'Weekend Escape', zh: '周末微度假', ja: '週末エスケープ' }, bundleMode: 'customizable', componentServiceIds: ['svc-cafe-table', 'svc-spa-facial', 'svc-wk-pottery'], replaceableCategories: ['cafe', 'spa', 'workshop'], bundleDiscountBps: 1000, allowPartialCancellation: true },
  { id: 'pkg-family', kind: 'family_experience', title: { vi: 'Trải nghiệm gia đình', en: 'Family Experience', zh: '家庭体验', ja: 'ファミリー体験' }, bundleMode: 'customizable', componentServiceIds: ['svc-res-vip', 'svc-wk-pottery'], replaceableCategories: ['restaurant', 'workshop'], bundleDiscountBps: 800, allowPartialCancellation: true },
  { id: 'pkg-birthday', kind: 'birthday_celebration', title: { vi: 'Tiệc sinh nhật', en: 'Birthday Celebration', zh: '生日派对', ja: '誕生日セレブレーション' }, bundleMode: 'customizable', componentServiceIds: ['svc-res-vip', 'svc-res-decor', 'svc-cafe-cake'], replaceableCategories: ['restaurant', 'event', 'cafe'], bundleDiscountBps: 1200, allowPartialCancellation: false },
  { id: 'pkg-anniversary', kind: 'anniversary', title: { vi: 'Kỷ niệm lãng mạn', en: 'Anniversary', zh: '纪念日', ja: 'アニバーサリー' }, bundleMode: 'customizable', componentServiceIds: ['svc-res-vip', 'svc-res-decor', 'svc-spa-facial'], replaceableCategories: ['restaurant', 'spa'], bundleDiscountBps: 1200, allowPartialCancellation: true },
  { id: 'pkg-business', kind: 'business_meeting', title: { vi: 'Họp công tác', en: 'Business Meeting', zh: '商务会议', ja: 'ビジネスミーティング' }, bundleMode: 'fixed', componentServiceIds: ['svc-cafe-table', 'svc-cafe-drinks'], replaceableCategories: ['cafe', 'restaurant'], bundleDiscountBps: 500, allowPartialCancellation: true },
  { id: 'pkg-workation', kind: 'workation', title: { vi: 'Workation', en: 'Workation', zh: '旅居办公', ja: 'ワーケーション' }, bundleMode: 'customizable', componentServiceIds: ['svc-cafe-table', 'svc-cafe-drinks', 'svc-veh-vision'], replaceableCategories: ['cafe', 'mobility'], bundleDiscountBps: 900, allowPartialCancellation: true },
  { id: 'pkg-corp', kind: 'corporate_outing', title: { vi: 'Team outing doanh nghiệp', en: 'Corporate Team Outing', zh: '企业团建', ja: '企業チームアウティング' }, bundleMode: 'customizable', componentServiceIds: ['svc-res-setmenu', 'svc-wk-pottery', 'svc-trf-airport'], replaceableCategories: ['restaurant', 'workshop', 'mobility'], bundleDiscountBps: 1500, allowPartialCancellation: true },
];

// ==================================================
// 08L. LOCAL CITY DISCOVERY (11 modes, zero fabricated data)
// ==================================================

export function filterLocalDiscoveryV50(input: {
  catalog: UnifiedCatalogService[];
  destinationSlug?: string;
  mode?: DiscoveryModeV50;
  query?: string;
}): UnifiedCatalogService[] {
  const q = normalizeText(input.query ?? '');
  return input.catalog.filter((s) => {
    if (s.isArchived || s.publicationStatus !== 'PUBLISHED') return false;
    if (input.destinationSlug && input.destinationSlug !== 'all' && s.destinationSlug !== input.destinationSlug) {
      return false;
    }
    if (q) {
      const hay = normalizeText(`${s.name.vi} ${s.name.en} ${s.category} ${s.destinationSlug}`);
      if (!hay.includes(q)) return false;
    }
    switch (input.mode) {
      case 'budget_friendly':
        return s.priceVnd <= 300_000;
      case 'premium':
        return s.priceVnd >= 500_000;
      case 'indoor':
        return ['cafe', 'restaurant', 'spa', 'salon', 'workshop', 'accommodation'].includes(s.category);
      case 'outdoor':
        return ['mobility', 'tour', 'attraction', 'event'].includes(s.category);
      case 'romantic':
        return ['spa', 'restaurant', 'cafe', 'accommodation'].includes(s.category);
      case 'family_friendly':
        return ['restaurant', 'workshop', 'cafe', 'attraction', 'accommodation'].includes(s.category);
      case 'tonight':
        return s.openingHourEnd >= 20;
      default:
        return true;
    }
  });
}

// ==================================================
// 08M. NAVI PERSONAL CONCIERGE 5.0 (3 deterministic tiers)
// ==================================================

export function buildNaviPlansV50(input: {
  catalog: UnifiedCatalogService[];
  destinationSlug?: string;
  budgetMaxVnd?: number;
  guestCount?: number;
}): NaviPlanOptionV50[] {
  const pool = input.catalog
    .filter((s) => !s.isArchived && s.publicationStatus === 'PUBLISHED' && s.confirmationMode !== 'WALK_IN_ONLY')
    .filter((s) => !input.destinationSlug || s.destinationSlug === input.destinationSlug);
  const sorted = [...pool].sort((a, b) => a.priceVnd - b.priceVnd);
  const budgetItems = sorted.slice(0, 3);
  const balancedItems = sorted.slice(Math.max(0, Math.floor(sorted.length / 3)), Math.max(0, Math.floor(sorted.length / 3)) + 3);
  const premiumItems = [...sorted].reverse().slice(0, 3);

  const makeTier = (tier: NaviTierV50, title: Record<Locale, string>, list: UnifiedCatalogService[]): NaviPlanOptionV50 => {
    const filtered = input.budgetMaxVnd
      ? list.filter((x) => x.priceVnd <= input.budgetMaxVnd!)
      : list;
    const useList = filtered.length > 0 ? filtered : list.slice(0, 2);
    return {
      tier,
      title,
      estimatedTotalVnd: useList.reduce((s, x) => s + x.priceVnd * Math.max(1, input.guestCount ?? 1), 0),
      totalDurationMinutes: useList.reduce((s, x) => s + x.activityDurationMinutes, 0),
      items: useList.map((x) => ({
        serviceId: x.serviceId,
        title: x.name,
        category: x.category,
        priceVnd: x.priceVnd,
        durationMinutes: x.activityDurationMinutes,
        estimatedTravelMinutes: 15,
      })),
      requiresUserApproval: true,
      autoPurchased: false,
      provider: 'local_rule_based',
    };
  };

  return [
    makeTier('budget', { vi: 'Tiết kiệm', en: 'Budget', zh: '经济实惠', ja: 'バジェット' }, budgetItems),
    makeTier('balanced', { vi: 'Cân bằng', en: 'Balanced', zh: '均衡推荐', ja: 'バランス' }, balancedItems),
    makeTier('premium', { vi: 'Cao cấp', en: 'Premium', zh: '臻选体验', ja: 'プレミアム' }, premiumItems),
  ];
}

// ==================================================
// 08N. NTRIP TOGETHER EXACT SPLIT (equal / percent / custom)
// ==================================================

export function allocateTogetherExpenseV50(input: TogetherAllocationInputV50): {
  ok: true;
  allocations: Record<string, number>;
} | { ok: false; reason: string } {
  const amtCheck = assertSafeNonNegIntV50(input.totalAmountVnd, 'totalAmountVnd');
  if (!amtCheck.ok) return amtCheck;
  if (input.participantIds.length === 0) return { ok: false, reason: 'NO_PARTICIPANTS' };

  if (input.mode === 'equal') {
    const eq = allocateExactBigIntV50(input.participantIds.map(() => 1), amtCheck.value);
    if (!eq.ok) return eq;
    return {
      ok: true,
      allocations: Object.fromEntries(input.participantIds.map((id, i) => [id, eq.allocations[i]])),
    };
  }

  if (input.mode === 'percent') {
    const bpsList = input.participantIds.map((id) => input.percentagesBps?.[id] ?? 0);
    const sumBps = bpsList.reduce((s, b) => s + b, 0);
    if (sumBps !== 10000) return { ok: false, reason: 'PERCENTAGES_MUST_SUM_TO_10000_BPS' };
    const res = allocateExactBigIntV50(bpsList, amtCheck.value);
    if (!res.ok) return res;
    return {
      ok: true,
      allocations: Object.fromEntries(input.participantIds.map((id, i) => [id, res.allocations[i]])),
    };
  }

  const out: Record<string, number> = {};
  let sum = 0;
  for (const id of input.participantIds) {
    const c = assertSafeNonNegIntV50(input.customAmountsVnd?.[id] ?? -1, `custom:${id}`);
    if (!c.ok) return c;
    out[id] = c.value;
    sum += c.value;
  }
  if (sum !== amtCheck.value) return { ok: false, reason: 'CUSTOM_SUM_MISMATCH' };
  return { ok: true, allocations: out };
}

// ==================================================
// 08O. GIFT & EXPERIENCE PASS (no real liability)
// ==================================================

export function issueGiftPassV50(input: {
  kind: GiftPassKindV50;
  title: Record<Locale, string>;
  recipientName: string;
  senderName: string;
  message: string;
  scheduledDateIso: string;
  validUntilIso: string;
  eligibleCategories: CatalogServiceCategoryV40[];
  totalEntitlement: number;
  faceValueVnd: number;
  nowMs?: number;
}): GiftPassRecordV50 {
  const nowMs = input.nowMs ?? Date.now();
  const code = `NTRIP-GIFT-${nowMs.toString(36).toUpperCase().slice(-5)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  return {
    giftPassId: `gp-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
    kind: input.kind,
    code,
    title: input.title,
    recipientName: input.recipientName.trim() || 'Guest',
    senderName: input.senderName.trim() || 'NTrip Demo',
    message: input.message.trim(),
    scheduledDateIso: input.scheduledDateIso,
    validUntilIso: input.validUntilIso,
    eligibleCategories: input.eligibleCategories,
    totalEntitlement: Math.max(1, Math.round(input.totalEntitlement)),
    remainingEntitlement: Math.max(1, Math.round(input.totalEntitlement)),
    faceValueVnd: Math.max(0, Math.round(input.faceValueVnd)),
    redemptionKeys: [],
    history: [],
    createdAtIso: new Date(nowMs).toISOString(),
    isDemo: true,
  };
}

export function redeemGiftPassV50(input: {
  pass: GiftPassRecordV50;
  idempotencyKey: string;
  category?: CatalogServiceCategoryV40;
  serviceId?: string;
  nowMs?: number;
}): { ok: boolean; reason?: 'DUPLICATE_REDEMPTION' | 'EXPIRED' | 'NO_ENTITLEMENT' | 'CATEGORY_INELIGIBLE'; updated?: GiftPassRecordV50 } {
  const nowMs = input.nowMs ?? Date.now();
  const key = input.idempotencyKey.trim();
  if (!key || input.pass.redemptionKeys.includes(key)) {
    return { ok: false, reason: 'DUPLICATE_REDEMPTION' };
  }
  if (nowMs > new Date(`${input.pass.validUntilIso}T23:59:59Z`).getTime()) {
    return { ok: false, reason: 'EXPIRED' };
  }
  if (input.pass.remainingEntitlement <= 0) {
    return { ok: false, reason: 'NO_ENTITLEMENT' };
  }
  if (
    input.category &&
    input.pass.eligibleCategories.length > 0 &&
    !input.pass.eligibleCategories.includes(input.category)
  ) {
    return { ok: false, reason: 'CATEGORY_INELIGIBLE' };
  }
  return {
    ok: true,
    updated: {
      ...input.pass,
      remainingEntitlement: input.pass.remainingEntitlement - 1,
      redemptionKeys: [...input.pass.redemptionKeys, key],
      history: [
        {
          key,
          serviceId: input.serviceId,
          redeemedAtIso: new Date(nowMs).toISOString(),
          note: 'Demo redemption (no real stored-value liability)',
        },
        ...input.pass.history,
      ],
    },
  };
}
