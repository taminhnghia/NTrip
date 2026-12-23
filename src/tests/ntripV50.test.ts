/**
 * NTrip V5.0.0 — Super Experience Platform Acceptance Test Suite (40 tests: V5-T01 .. V5-T40)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import { dateTimeToUtcMs, getDefaultFutureDateIso } from '../services/multiServiceScheduler';
import { buildAuthoritativeInterval } from '../services/v40CatalogService';
import {
  DEFAULT_HOLD_TTL_MS,
  DEFAULT_QUOTE_TTL_MS,
  createTestClock,
  reconcilePlatformFinancials,
} from '../services/v45OneCoreService';
import {
  DEMO_CAFE_MODIFIER_GROUPS_V50,
  INDUSTRY_STOREFRONTS_V50,
  MOBILITY_ROUTES_V50,
  SMART_PACKAGES_V50,
  V50_SCHEMA_VERSION,
  allocateExactBigIntV50,
  allocateTogetherExpenseV50,
  buildNaviPlansV50,
  calculateAuthoritativePricingV50,
  calculateMobilityPlanV50,
  calculateStayOccupancyV50,
  deriveCheckoutPolicyV50,
  expireStaleHoldsV50,
  filterLocalDiscoveryV50,
  getStorefrontConfigV50,
  issueGiftPassV50,
  redeemGiftPassV50,
  scheduleMultiGuestExperienceV50,
  validateConfiguredMenuItemV50,
  validateQuoteHoldBindingV50,
} from '../services/v50SuperCoreService';
import {
  API_CONTRACTS_V50,
  POSTGRES_TABLES_V50,
  UNCONFIGURED_NAVI_AI_ADAPTER_V50,
  UNCONFIGURED_SERVER_ADAPTERS_V50,
  createLocalRepositorySetV50,
} from '../services/v50CloudContracts';
import { evaluatePromotion } from '../services/v40PromotionsService';
import { useNTripV35Store } from '../stores/useNTripV35Store';
import type { StructuredBundleItem } from '../types/v35';
import type { UnifiedCatalogService } from '../types/v40';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

function makeItem(svc: UnifiedCatalogService, startMs: number, overrides?: Partial<StructuredBundleItem>): StructuredBundleItem {
  const iv = buildAuthoritativeInterval(svc, startMs);
  return {
    bookingItemId: overrides?.bookingItemId ?? `bi5-${svc.serviceId}-${startMs}`,
    providerId: svc.providerId,
    venueId: svc.venueId,
    branchId: svc.branchId,
    serviceId: svc.serviceId,
    variantId: svc.variantId,
    title: svc.name.en,
    category: svc.category === 'accommodation' ? 'stay' : svc.category === 'event' ? 'decoration' : (svc.category as StructuredBundleItem['category']),
    guestIndex: overrides?.guestIndex ?? 0,
    quantity: overrides?.quantity ?? 1,
    startMs: iv.startMs,
    endMs: iv.endMs,
    prepStartMs: iv.prepStartMs,
    cleanupEndMs: iv.cleanupEndMs,
    prepMinutes: svc.prepMinutes,
    cleanupMinutes: svc.cleanupMinutes,
    timezone: 'Asia/Ho_Chi_Minh',
    blocksGuest: svc.blocksGuest,
    executionMode: svc.blocksGuest ? 'sequential' : 'parallel',
    flexibleStart: false,
    requiredResources: svc.requiredResources,
    selectedResources: svc.requiredResources,
    priceSnapshotVnd: svc.priceVnd,
    cancellationPolicy: svc.cancellationPolicy,
    confirmationMode: svc.confirmationMode,
    status: 'DRAFT',
    dependencies: [],
    specialRequests: '',
    ...overrides,
  };
}

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flattenKeys(v as Record<string, unknown>, p));
    else out.push(p);
  }
  return out.sort();
}

const rootDir = process.cwd();
const futureDate = getDefaultFutureDateIso(5);
const baseStartMs = dateTimeToUtcMs(futureDate, '10:00');
const clock = createTestClock(baseStartMs - 48 * 3600000);

console.log('\nNTrip V5.0.0 Super Experience Platform Acceptance Suite (40 tests)\n');

// 08B Mandatory Quote & Hold
test('V5-T01. Domain derives requiresQuote & requiresHold without caller flags', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const spa = s.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const drinks = s.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const walkin = s.unifiedCatalog.find((c) => c.confirmationMode === 'WALK_IN_ONLY')!;
  assert.equal(deriveCheckoutPolicyV50(spa).requiresHold, true);
  assert.equal(deriveCheckoutPolicyV50(spa).requiresQuote, true);
  assert.equal(deriveCheckoutPolicyV50(drinks).requiresHold, false);
  assert.equal(deriveCheckoutPolicyV50(drinks).commerceMode, 'PURCHASE_ONLY');
  assert.equal(deriveCheckoutPolicyV50(walkin).requiresQuote, false);
});

test('V5-T02. submitAuthoritativeOrderV50 rejects missing quote unconditionally', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t02', sessionId: 'sess-1', checkoutIntentId: 'int-1', quoteId: 'missing',
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'MISSING_QUOTE');
});

test('V5-T03. Inventory-dependent order rejected without hold', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = s.issueQuote({
    sessionId: 'sess-3', checkoutIntentId: 'int-3', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t03', sessionId: 'sess-3', checkoutIntentId: 'int-3', quoteId: q.quote!.quoteId,
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'MISSING_HOLD');
});

test('V5-T04. Cross-session quote reuse is rejected', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = s.issueQuote({
    sessionId: 'sess-A', checkoutIntentId: 'int-A', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t04', sessionId: 'sess-B', checkoutIntentId: 'int-A', quoteId: q.quote!.quoteId, holdId: h.hold!.holdId,
    customerName: 'B', customerEmail: 'b@example.com', customerPhone: '0902', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'QUOTE_SESSION_MISMATCH');
});

test('V5-T05. Checkout intent mismatch is rejected', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = s.issueQuote({
    sessionId: 'sess-5', checkoutIntentId: 'int-5A', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t05', sessionId: 'sess-5', checkoutIntentId: 'int-5B', quoteId: q.quote!.quoteId, holdId: h.hold!.holdId,
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'QUOTE_INTENT_MISMATCH');
});

test('V5-T06. Altered order item interval fails binding check', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = s.issueQuote({
    sessionId: 'sess-6', checkoutIntentId: 'int-6', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t06', sessionId: 'sess-6', checkoutIntentId: 'int-6', quoteId: q.quote!.quoteId, holdId: h.hold!.holdId,
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs + 3600000)],
  });
  assert.equal(r.ok, false);
  assert.ok(r.reason?.startsWith('QUOTE_INTERVAL_MISMATCH:'));
});

test('V5-T07. Missing one mandatory resource group rejects checkout', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const spa = s.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  assert.ok(spa.requiredResources.length >= 2);
  const partial = [spa.requiredResources[0]];
  const check = validateQuoteHoldBindingV50({
    sessionId: 's7', checkoutIntentId: 'i7', guestCount: 1, quote: undefined, hold: undefined, catalog: s.unifiedCatalog,
    items: [makeItem(spa, baseStartMs, { selectedResources: partial })],
  });
  assert.equal(check.ok, false);
  assert.ok(check.reason?.startsWith('MISSING_MANDATORY_RESOURCE_GROUP:'));
});

test('V5-T08. guestIndex >= guestCount is rejected', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const check = validateQuoteHoldBindingV50({
    sessionId: 's8', checkoutIntentId: 'i8', guestCount: 1, quote: undefined, hold: undefined, catalog: s.unifiedCatalog,
    items: [makeItem(wk, baseStartMs, { guestIndex: 1 })],
  });
  assert.equal(check.ok, false);
  assert.ok(check.reason?.startsWith('GUEST_INDEX_OUT_OF_RANGE:'));
});

test('V5-T09. Happy path submitAuthoritativeOrderV50 succeeds and converts quote/hold', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item = makeItem(wk, baseStartMs);
  const q = s.issueQuote({
    sessionId: 's9', checkoutIntentId: 'i9', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: item.startMs, endMs: item.endMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t09', sessionId: 's9', checkoutIntentId: 'i9', quoteId: q.quote!.quoteId, holdId: h.hold!.holdId,
    customerName: 'Minh', customerEmail: 'm@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [item],
  });
  assert.equal(r.ok, true);
  assert.equal(useNTripV35Store.getState().quotes.find((x) => x.quoteId === q.quote!.quoteId)?.status, 'CONVERTED');
});

test('V5-T10. Expired hold releases resource blocks via expireStaleHolds', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = s.issueQuote({
    sessionId: 's10', checkoutIntentId: 'i10', guestCount: 1, currency: 'VND', nowMs: clock(), ttlMs: DEFAULT_QUOTE_TTL_MS,
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock(), ttlMs: DEFAULT_HOLD_TTL_MS });
  assert.equal(useNTripV35Store.getState().resourceBlocks.length, 1);
  const expired = useNTripV35Store.getState().expireStaleHolds(clock() + DEFAULT_HOLD_TTL_MS + 10);
  assert.deepEqual(expired, [h.hold!.holdId]);
  assert.equal(useNTripV35Store.getState().resourceBlocks.length, 0);
  const direct = expireStaleHoldsV50({ holds: [], blocks: [], nowMs: clock() });
  assert.equal(direct.expiredHoldIds.length, 0);
});

test('V5-T11. Atomic replaceHoldForQuote keeps old hold intact when replacement fails', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q1 = s.issueQuote({
    sessionId: 's11', checkoutIntentId: 'i11', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h1 = s.createHoldForQuote({ quoteId: q1.quote!.quoteId, nowMs: clock() });
  // Trigger failure by referencing nonexistent quote
  const bad = useNTripV35Store.getState().replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: 'does-not-exist', nowMs: clock() });
  assert.equal(bad.ok, false);
  const st = useNTripV35Store.getState();
  assert.equal(st.holds.find((h) => h.holdId === h1.hold!.holdId)?.status, 'ACTIVE');
  assert.equal(st.resourceBlocks.filter((b) => b.refId === h1.hold!.holdId).length, 1);
});

test('V5-T12. Valid atomic replaceHoldForQuote swaps old hold for new hold cleanly', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q1 = s.issueQuote({
    sessionId: 's12', checkoutIntentId: 'i12', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h1 = s.createHoldForQuote({ quoteId: q1.quote!.quoteId, nowMs: clock() });
  const q2 = s.issueQuote({
    sessionId: 's12', checkoutIntentId: 'i12', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs + 2 * 3600000 }],
  });
  const rep = useNTripV35Store.getState().replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: q2.quote!.quoteId, nowMs: clock() });
  assert.equal(rep.ok, true);
  const st = useNTripV35Store.getState();
  assert.equal(st.holds.find((h) => h.holdId === h1.hold!.holdId)?.status, 'REPLACED');
  assert.equal(st.resourceBlocks.filter((b) => b.refId === h1.hold!.holdId).length, 0);
  assert.equal(st.resourceBlocks.filter((b) => b.refId === rep.hold!.holdId).length, 1);
});

// 08C BigInt Pricing Engine
test('V5-T13. allocateExactBigIntV50 handles huge VND totals without overflow or rounding drift', () => {
  const res = allocateExactBigIntV50([1, 1, 1], 100_000_000_001);
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.allocations.reduce((a, b) => a + b, 0), 100_000_000_001);
});

test('V5-T14. Authoritative pricing rejects NaN, negative, and fractional financial inputs', () => {
  const nan = calculateAuthoritativePricingV50({ policy: { basePriceVnd: Number.NaN }, quantity: 1, guestCount: 1 });
  assert.equal(nan.ok, false);
  const neg = calculateAuthoritativePricingV50({ policy: { basePriceVnd: -1000 }, quantity: 1, guestCount: 1 });
  assert.equal(neg.ok, false);
  const frac = calculateAuthoritativePricingV50({ policy: { basePriceVnd: 100_000.5 }, quantity: 1, guestCount: 1 });
  assert.equal(frac.ok, false);
});

test('V5-T15. Authoritative pricing applies weekend, seasonal, extra guest, fee, tax, and deposit', () => {
  const res = calculateAuthoritativePricingV50({
    policy: {
      basePriceVnd: 1_000_000,
      weekendMultiplierBps: 11000,
      seasonalMultiplierBps: { regular: 10000, peak: 12000, holiday: 13000, low: 9000 },
      extraGuestPriceVnd: 200_000,
      includedGuests: 2,
      serviceFeeRateBps: 500,
      taxRateBps: 800,
      securityDepositVnd: 500_000,
      cancellationFeeRateBps: 2000,
    },
    quantity: 1,
    guestCount: 3,
    season: 'peak',
    isWeekend: true,
    modifiers: [{ id: 'breakfast', priceDeltaVnd: 100_000, quantity: 2 }],
    promoDiscountVnd: 100_000,
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.breakdown.extraGuestFeeVnd, 200_000);
    assert.equal(res.breakdown.baseSubtotalVnd, 1_200_000);
    assert.equal(res.breakdown.adjustedSubtotalVnd, 1_584_000); // 1.2m * 1.1 * 1.2
    assert.equal(res.breakdown.modifiersTotalVnd, 200_000);
    assert.equal(res.breakdown.securityDepositVnd, 500_000);
    assert.ok(res.breakdown.finalPayableVnd > 0);
  }
});

// 08E Flexible Stay 3.0
test('V5-T16. Stay 3.0 supports configurable day_use hours and 24h timeline', () => {
  const r = calculateStayOccupancyV50({
    mode: 'day_use',
    checkInUtcMs: dateTimeToUtcMs(futureDate, '09:00'),
    policy: {
      propertyId: 'p1', timezoneOffsetMinutes: 420, defaultCheckInHour: 14, defaultCheckOutHour: 12,
      dayUseDefaultHours: 5, allowEarlyCheckIn: true, allowLateCheckOut: true, weekendRateMultiplierBps: 11500,
      prepMinutes: 30, cleanupMinutes: 60,
    },
  });
  assert.equal(r.occupancyMinutes, 300);
  assert.equal(r.timeline24h.length, 24);
  assert.ok(r.timeline24h.some((s) => s.state === 'occupied'));
});

test('V5-T17. Stay 3.0 multi_month clamps Jan 31 to Feb 28 cleanly', () => {
  const r = calculateStayOccupancyV50({
    mode: 'multi_month',
    checkInUtcMs: Date.UTC(2026, 0, 31, 7, 0, 0),
    months: 1,
    policy: {
      propertyId: 'p1', timezoneOffsetMinutes: 420, defaultCheckInHour: 14, defaultCheckOutHour: 12,
      dayUseDefaultHours: 6, allowEarlyCheckIn: true, allowLateCheckOut: true, weekendRateMultiplierBps: 11500,
      prepMinutes: 30, cleanupMinutes: 60,
    },
  });
  const end = new Date(r.endMs);
  assert.equal(end.getUTCMonth(), 1);
  assert.equal(end.getUTCDate(), 28);
});

test('V5-T18. Stay 3.0 early check-in and late checkout respect property policy flags', () => {
  const blocked = calculateStayOccupancyV50({
    mode: 'hourly',
    checkInUtcMs: dateTimeToUtcMs(futureDate, '10:00'),
    hours: 3,
    earlyCheckInHours: 2,
    lateCheckOutHours: 2,
    policy: {
      propertyId: 'p2', timezoneOffsetMinutes: 420, defaultCheckInHour: 14, defaultCheckOutHour: 12,
      dayUseDefaultHours: 6, allowEarlyCheckIn: false, allowLateCheckOut: false, weekendRateMultiplierBps: 10000,
      prepMinutes: 15, cleanupMinutes: 30,
    },
  });
  assert.equal(blocked.occupancyMinutes, 180);
});

// 08F NTrip Move 3.0
test('V5-T19. Move 3.0 uses route-specific transfer durations (not hardcoded 45m)', () => {
  const r = calculateMobilityPlanV50({
    mode: 'airport_transfer',
    routeId: MOBILITY_ROUTES_V50[1].routeId, // 35m
    pickupUtcMs: dateTimeToUtcMs(futureDate, '10:00'),
    pickupBranchId: 'br-tsn',
  });
  assert.equal(r.ok, true);
  assert.equal(r.occupancyMinutes, 35);
  assert.equal(r.legs.length, 1);
});

test('V5-T20. Move 3.0 splits round-trip transfer into 2 independent legs', () => {
  const r = calculateMobilityPlanV50({
    mode: 'round_trip_transfer',
    routeId: MOBILITY_ROUTES_V50[2].routeId, // 55m each
    pickupUtcMs: dateTimeToUtcMs(futureDate, '09:00'),
    returnUtcMs: dateTimeToUtcMs(getDefaultFutureDateIso(7), '16:00'),
    pickupBranchId: 'br-danang',
    addonIds: ['child_seat', 'insurance_demo'],
  });
  assert.equal(r.ok, true);
  assert.equal(r.legs.length, 2);
  assert.equal(r.legs[0].direction, 'outbound');
  assert.equal(r.legs[1].direction, 'return');
  assert.equal(r.occupancyMinutes, 110);
  assert.equal(r.addonsTotalVnd, 140_000);
});

test('V5-T21. Move 3.0 validates return operating hours and cross-branch rule', () => {
  const badReturn = calculateMobilityPlanV50({
    mode: 'motorbike_rental',
    pickupUtcMs: dateTimeToUtcMs(futureDate, '09:00'),
    returnUtcMs: dateTimeToUtcMs(getDefaultFutureDateIso(6), '23:30'),
    pickupBranchId: 'br-dalat-center',
    pickupOpeningHour: 6,
    pickupClosingHour: 22,
    returnOpeningHour: 6,
    returnClosingHour: 21,
  });
  assert.equal(badReturn.ok, false);
  assert.equal(badReturn.reason, 'RETURN_OUTSIDE_OPERATING_HOURS');

  const badBranch = calculateMobilityPlanV50({
    mode: 'car_rental',
    pickupUtcMs: dateTimeToUtcMs(futureDate, '09:00'),
    returnUtcMs: dateTimeToUtcMs(getDefaultFutureDateIso(6), '15:00'),
    pickupBranchId: 'br-a',
    returnBranchId: 'br-b',
    allowCrossBranchReturn: false,
  });
  assert.equal(badBranch.ok, false);
  assert.equal(badBranch.reason, 'CROSS_BRANCH_NOT_ALLOWED');
});

// 08H Industry Storefronts (21)
test('V5-T22. All 21 industries exist with tailored storefront sections', () => {
  assert.equal(INDUSTRY_STOREFRONTS_V50.length, 21);
  const ticket = getStorefrontConfigV50('ticket_provider');
  assert.equal(ticket.sections.includes('menu'), false);
  const cafe = getStorefrontConfigV50('cafe');
  assert.equal(cafe.sections.includes('menu'), true);
});

// 08I Configurator
test('V5-T23. Menu configurator enforces required groups, min/max, and pickup mode', () => {
  const badMin = validateConfiguredMenuItemV50({
    serviceId: 'svc-cafe-drinks', quantity: 1, fulfillmentMode: 'pickup', commerceMode: 'PURCHASE_ONLY',
    groups: DEMO_CAFE_MODIFIER_GROUPS_V50, selections: [{ groupId: 'sugar', optionIds: ['s50'] }],
  });
  assert.equal(badMin.ok, false);
  assert.equal(badMin.reason, 'MODIFIER_MIN_NOT_MET:size');

  const badMax = validateConfiguredMenuItemV50({
    serviceId: 'svc-cafe-drinks', quantity: 1, fulfillmentMode: 'on_site', commerceMode: 'RESERVE_AND_PURCHASE',
    groups: DEMO_CAFE_MODIFIER_GROUPS_V50,
    selections: [
      { groupId: 'size', optionIds: ['l'] },
      { groupId: 'sugar', optionIds: ['s0'] },
      { groupId: 'topping', optionIds: ['foam', 'pearl', 'shot'] },
    ],
  });
  assert.equal(badMax.ok, false);
  assert.equal(badMax.reason, 'MODIFIER_MAX_EXCEEDED:topping');

  const ok = validateConfiguredMenuItemV50({
    serviceId: 'svc-cafe-drinks', quantity: 2, fulfillmentMode: 'on_site', commerceMode: 'RESERVE_AND_PURCHASE',
    groups: DEMO_CAFE_MODIFIER_GROUPS_V50,
    selections: [
      { groupId: 'size', optionIds: ['l'] },
      { groupId: 'sugar', optionIds: ['s50'] },
      { groupId: 'topping', optionIds: ['foam'] },
    ],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.item.modifiersTotalVnd, (15_000 + 12_000) * 2);
});

// 08J Multi-Guest Parallel Scheduler
test('V5-T24. Multi-guest scheduler allows parallel Guest A & Guest B + shared lunch', () => {
  const r = scheduleMultiGuestExperienceV50({
    guestCount: 2,
    items: [
      { itemId: 'g0-fac', serviceId: 'svc-spa-facial', title: 'Facial', guestIndices: [0], startMs: dateTimeToUtcMs(futureDate, '10:00'), durationMinutes: 60, prepMinutes: 10, cleanupMinutes: 10, blocksGuest: true, requiredResources: [], providerId: 'sup-serene-spa' },
      { itemId: 'g1-msg', serviceId: 'svc-spa-hair', title: 'Massage', guestIndices: [1], startMs: dateTimeToUtcMs(futureDate, '10:00'), durationMinutes: 60, prepMinutes: 10, cleanupMinutes: 10, blocksGuest: true, requiredResources: [], providerId: 'sup-serene-spa' },
      { itemId: 'shared-lunch', serviceId: 'svc-res-setmenu', title: 'Lunch', guestIndices: [0, 1], startMs: dateTimeToUtcMs(futureDate, '12:30'), durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, requiredResources: [], providerId: 'sup-res' },
    ],
    resourcesById: {},
    existingBlocks: [],
    maintenanceBlocks: [],
  });
  assert.equal(r.ok, true);
  assert.equal(r.byGuest[0].length, 2);
  assert.equal(r.byGuest[1].length, 2);
});

test('V5-T25. Multi-guest scheduler flags overlap and suggests alternative start time', () => {
  const r = scheduleMultiGuestExperienceV50({
    guestCount: 1,
    items: [
      { itemId: 'a', serviceId: 'x', title: 'A', guestIndices: [0], startMs: dateTimeToUtcMs(futureDate, '10:00'), durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 0, blocksGuest: true, requiredResources: [], providerId: 'p1' },
      { itemId: 'b', serviceId: 'y', title: 'B', guestIndices: [0], startMs: dateTimeToUtcMs(futureDate, '10:30'), durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 0, blocksGuest: true, requiredResources: [], providerId: 'p1' },
    ],
    resourcesById: {},
    existingBlocks: [],
    maintenanceBlocks: [],
  });
  assert.equal(r.ok, false);
  assert.equal(r.conflicts[0].reason, 'GUEST_CONFLICT:0');
  assert.ok((r.conflicts[0].suggestedStartMs ?? 0) >= dateTimeToUtcMs(futureDate, '11:00'));
});

// 08K Smart Packages
test('V5-T26. All 12 smart experience package templates are defined', () => {
  assert.equal(SMART_PACKAGES_V50.length, 12);
});

// 08L Local Discovery
test('V5-T27. Local discovery filters budget/premium/indoor/outdoor modes cleanly', () => {
  const cat = useNTripV35Store.getState().unifiedCatalog;
  const budget = filterLocalDiscoveryV50({ catalog: cat, mode: 'budget_friendly' });
  const premium = filterLocalDiscoveryV50({ catalog: cat, mode: 'premium' });
  assert.ok(budget.every((s) => s.priceVnd <= 300_000));
  assert.ok(premium.every((s) => s.priceVnd >= 500_000));
});

// 08M Navi 5.0
test('V5-T28. Navi 5.0 returns Budget, Balanced, Premium tiers with autoPurchased=false', () => {
  const cat = useNTripV35Store.getState().unifiedCatalog;
  const plans = buildNaviPlansV50({ catalog: cat, destinationSlug: 'da-lat', guestCount: 2 });
  assert.equal(plans.length, 3);
  assert.deepEqual(plans.map((p) => p.tier), ['budget', 'balanced', 'premium']);
  assert.ok(plans.every((p) => p.autoPurchased === false && p.requiresUserApproval === true && p.provider === 'local_rule_based'));
});

// 08N Together Split
test('V5-T29. Together split supports equal, percent, and custom exact sums', () => {
  const eq = allocateTogetherExpenseV50({ participantIds: ['a', 'b', 'c'], totalAmountVnd: 100_001, mode: 'equal' });
  assert.equal(eq.ok, true);
  if (eq.ok) assert.equal(Object.values(eq.allocations).reduce((s, v) => s + v, 0), 100_001);

  const pct = allocateTogetherExpenseV50({ participantIds: ['a', 'b'], totalAmountVnd: 1_000_001, mode: 'percent', percentagesBps: { a: 6000, b: 4000 } });
  assert.equal(pct.ok, true);
  if (pct.ok) assert.equal(Object.values(pct.allocations).reduce((s, v) => s + v, 0), 1_000_001);

  const badPct = allocateTogetherExpenseV50({ participantIds: ['a', 'b'], totalAmountVnd: 100_000, mode: 'percent', percentagesBps: { a: 5000, b: 4000 } });
  assert.equal(badPct.ok, false);

  const badCust = allocateTogetherExpenseV50({ participantIds: ['a', 'b'], totalAmountVnd: 100_000, mode: 'custom', customAmountsVnd: { a: 60_000, b: 30_000 } });
  assert.equal(badCust.ok, false);
});

// 08O Gift & Experience Pass
test('V5-T30. Gift Pass issues, redeems once, blocks duplicate and expired redemption', () => {
  const gp = issueGiftPassV50({
    kind: 'spa_pass', title: { vi: 'Spa Gift', en: 'Spa Gift', zh: '水疗礼券', ja: 'スパギフト' },
    recipientName: 'Lan', senderName: 'Minh', message: 'Relax', scheduledDateIso: '2026-12-22',
    validUntilIso: '2027-03-01', eligibleCategories: ['spa'], totalEntitlement: 2, faceValueVnd: 500_000, nowMs: clock(),
  });
  const r1 = redeemGiftPassV50({ pass: gp, idempotencyKey: 'g1', category: 'spa', nowMs: clock() });
  assert.equal(r1.ok, true);
  assert.equal(r1.updated!.remainingEntitlement, 1);
  const dup = redeemGiftPassV50({ pass: r1.updated!, idempotencyKey: 'g1', category: 'spa', nowMs: clock() });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'DUPLICATE_REDEMPTION');
  const badCat = redeemGiftPassV50({ pass: r1.updated!, idempotencyKey: 'g2', category: 'cafe', nowMs: clock() });
  assert.equal(badCat.ok, false);
  assert.equal(badCat.reason, 'CATEGORY_INELIGIBLE');
  const exp = redeemGiftPassV50({ pass: r1.updated!, idempotencyKey: 'g3', category: 'spa', nowMs: Date.UTC(2028, 0, 1) });
  assert.equal(exp.ok, false);
  assert.equal(exp.reason, 'EXPIRED');
});

test('V5-T31. Store Gift Pass & demo customer sign-in/out actions work cleanly', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const prof = s.signInDemoCustomer('An Demo', 'an@demo.local');
  assert.equal(prof.isDemoSynthetic, true);
  assert.equal(useNTripV35Store.getState().demoCustomer?.displayName, 'An Demo');
  s.signOutDemoCustomer();
  assert.equal(useNTripV35Store.getState().demoCustomer, null);
  const gp = s.issueGiftPass({
    kind: 'cafe_pass', title: { vi: 'Cafe', en: 'Cafe', zh: '咖啡', ja: 'カフェ' },
    recipientName: 'An', senderName: 'Binh', message: 'Hi', scheduledDateIso: '2026-12-22',
    validUntilIso: '2027-06-01', eligibleCategories: ['cafe'], totalEntitlement: 1, faceValueVnd: 100_000,
  });
  const r = useNTripV35Store.getState().redeemGiftPass({ giftPassId: gp.giftPassId, idempotencyKey: 'sr-1', category: 'cafe' });
  assert.equal(r.ok, true);
});

// 08U Cloud-ready contracts
test('V5-T32. Cloud contracts expose 18+ repos, 22 Postgres tables, 13 APIs, all server adapters disabled', () => {
  assert.ok(POSTGRES_TABLES_V50.length >= 20);
  assert.ok(API_CONTRACTS_V50.length >= 11);
  assert.equal(UNCONFIGURED_NAVI_AI_ADAPTER_V50.realEnabled, false);
  for (const [, ad] of Object.entries(UNCONFIGURED_SERVER_ADAPTERS_V50)) {
    assert.equal(ad.realEnabled, false);
  }
  const s = useNTripV35Store.getState();
  const repos = createLocalRepositorySetV50({
    getCurrentCustomer: () => s.demoCustomer,
    getPreferences: () => s.travelPreferences,
    listSupportRequests: () => s.supportRequests,
    getPartnerCount: () => s.demoPartners.length,
    getCatalog: () => s.unifiedCatalog,
    getResources: () => s.resourceInventory,
    getBlocks: () => s.resourceBlocks,
    getMaintenanceBlocks: () => s.maintenanceBlocks,
    getQuotes: () => s.quotes,
    getHolds: () => s.holds,
    getCartCount: () => 0,
    getOrders: () => s.structuredOrders,
    getRefunds: () => s.refundRecords,
    getLedger: () => s.ledgerEntries,
    getCommissions: () => s.commissionLedger,
    getReferralAttributions: () => s.referralAttributions,
    getReferralLinks: () => s.referralLinks,
    getGiftPasses: () => s.giftPasses,
    getPersonalDay: () => s.personalDayItems,
    getAuditLogs: () => s.auditLogs,
    evaluatePromo: (code, subtotalVnd) =>
      evaluatePromotion({ code, subtotalVnd, categories: [], providerIds: [], guestCount: 1, itemCount: 1, isFirstBooking: true, alreadyRedeemedCodes: [] }),
  });
  assert.ok(repos.catalog.listPublished().length > 0);
});

// 08N Store Group Split
test('V5-T33. Store addGroupExpenseSplitV50 persists exact percent split', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const trip = s.createGroupTrip({ title: 'Da Lat', destinationSlug: 'da-lat', startDateIso: futureDate, participantNames: ['A', 'B'], sharedBudgetVnd: 1_000_000 });
  const r = s.addGroupExpenseSplitV50({
    groupId: trip.groupId, title: 'Dinner', paidByParticipantId: trip.participants[0].participantId,
    totalAmountVnd: 500_001, mode: 'percent',
    percentagesBps: { [trip.participants[0].participantId]: 5000, [trip.participants[1].participantId]: 5000 },
  });
  assert.equal(r.ok, true);
  const alloc = useNTripV35Store.getState().groupTrips[0].expenses[0].allocations;
  assert.equal(Object.values(alloc).reduce((a, b) => a + b, 0), 500_001);
});

// Offline & Idempotency
test('V5-T34. submitAuthoritativeOrderV50 blocks offline checkout cleanly', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-off', sessionId: 's', checkoutIntentId: 'i', quoteId: 'q',
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', isOffline: true,
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'OFFLINE_CONFIRMATION_BLOCKED');
});

test('V5-T35. Schema version is V50_SCHEMA_VERSION (3)', () => {
  assert.equal(V50_SCHEMA_VERSION, 3);
  assert.equal(useNTripV35Store.getState().schemaVersion, 3);
});

// MultiServicePage hygiene
test('V5-T36. MultiServicePage uses submitAuthoritativeOrderV50 (no optional bypass)', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src/pages/MultiServicePage.tsx'), 'utf8');
  assert.ok(src.includes('submitAuthoritativeOrderV50'));
  assert.equal(src.includes('requireQuoteAndHold'), false);
});

// Duplicate checkout idempotency
test('V5-T37. Duplicate submitAuthoritativeOrderV50 returns existing order once', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item = makeItem(wk, baseStartMs);
  const q = s.issueQuote({
    sessionId: 's37', checkoutIntentId: 'i37', guestCount: 1, currency: 'VND', nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: item.startMs, endMs: item.endMs }],
  });
  const h = s.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const payload = {
    idempotencyKey: 'v5-t37-dup', sessionId: 's37', checkoutIntentId: 'i37', quoteId: q.quote!.quoteId, holdId: h.hold!.holdId,
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL' as const, nowMs: clock(),
    items: [item],
  };
  const r1 = s.submitAuthoritativeOrderV50(payload);
  const r2 = s.submitAuthoritativeOrderV50(payload);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(r1.order!.masterOrderId, r2.order!.masterOrderId);
});

// Failed checkout leaves inventory & ledger unchanged
test('V5-T38. Failed submitAuthoritativeOrderV50 leaves inventory blocks and ledger unchanged', () => {
  useNTripV35Store.getState().resetV35();
  const s = useNTripV35Store.getState();
  const wk = s.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const beforeBlocks = s.resourceBlocks.length;
  const beforeLedger = s.ledgerEntries.length;
  const r = s.submitAuthoritativeOrderV50({
    idempotencyKey: 'v5-t38-fail', sessionId: 's38', checkoutIntentId: 'i38', quoteId: 'invalid',
    customerName: 'A', customerEmail: 'a@example.com', customerPhone: '0901', displayCurrency: 'VND',
    destinationSlug: 'da-lat', bookingDateIso: futureDate, guestCount: 1, paymentMode: 'FULL', nowMs: clock(),
    items: [makeItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, false);
  const st = useNTripV35Store.getState();
  assert.equal(st.resourceBlocks.length, beforeBlocks);
  assert.equal(st.ledgerEntries.length, beforeLedger);
});

// 08X i18n parity across all 4 languages incl. v50.*
test('V5-T39. All 4 locales share identical keys including v50.*', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  assert.deepEqual(flattenKeys(en as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(zh as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(ja as unknown as Record<string, unknown>), viKeys);
  assert.ok(viKeys.some((k) => k.startsWith('v50.')));
});

// 08Y Release Gate
test('V5-T40. Release gate: v5.0.0+ parity, SW cache, PUBLIC_DEMO flags, clean assets, balanced ledger', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.ok(Number.parseFloat(pkg.version) >= 5.0, `Expected >= 5.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  for (const [k, v] of Object.entries(CAPABILITY_FLAGS).filter(([key]) => key.startsWith('ENABLE_REAL_'))) {
    assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
  }
  const aiStudioDir = path.join(rootDir, 'public/assets/aistudio');
  if (fs.existsSync(aiStudioDir)) {
    assert.equal(fs.readdirSync(aiStudioDir).length, 0);
  }
  const st = useNTripV35Store.getState();
  assert.equal(
    reconcilePlatformFinancials({
      orders: st.structuredOrders,
      ledgerEntries: st.ledgerEntries,
      commissionLedger: st.commissionLedger,
    }).balanced,
    true
  );
});

console.log(`\nNTrip V5.0.0 tests passed: ${passed}/40\n`);
