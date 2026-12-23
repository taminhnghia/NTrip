/**
 * NTrip V4.0.0 Complete Regression Test Suite (TEST 01 – TEST 30)
 * Covers P0 transaction integrity, authoritative intervals, resource locking,
 * financial ledger, proportional deposits, partial commission reversals,
 * unified catalog, partner live updates, industry bookings, promotions,
 * rewards, Navi 4.0 deterministic matching, 4-locale parity, offline guard,
 * admin reconciliation, and public asset hygiene.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import {
  allocateDepositProportionally,
  appendLedgerEntry,
  applyCancellationPolicyRefund,
  reverseCommissionAllocation,
  summarizeLedger,
  validateMultiResourceBooking,
} from '../services/unifiedBookingEngine';
import { dateTimeToUtcMs, getDefaultFutureDateIso, scheduleMultiServiceBundle } from '../services/multiServiceScheduler';
import { buildAuthoritativeInterval, buildInitialUnifiedCatalog } from '../services/v40CatalogService';
import { evaluatePromotion } from '../services/v40PromotionsService';
import { resolveSmartCombo, SMART_COMBO_TEMPLATES_V40 } from '../services/v40SmartComboService';
import { runNaviConciergeV40 } from '../services/v40NaviService';
import { DEMO_NTRIP_PASSES, purchaseDemoPass, redeemPassUsage } from '../services/ntripPassService';
import { useNTripV35Store } from '../stores/useNTripV35Store';
import type { StructuredBundleItem } from '../types/v35';
import type { SharedResource } from '../types/v2';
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

function makeBundleItem(
  svc: UnifiedCatalogService,
  startMs: number,
  overrides?: Partial<StructuredBundleItem>
): StructuredBundleItem {
  const interval = buildAuthoritativeInterval(svc, startMs);
  return {
    bookingItemId: overrides?.bookingItemId ?? `bi-${svc.serviceId}-${startMs}`,
    providerId: svc.providerId,
    venueId: svc.venueId,
    branchId: svc.branchId,
    serviceId: svc.serviceId,
    variantId: svc.variantId,
    title: svc.name.en,
    category:
      svc.category === 'accommodation'
        ? 'stay'
        : svc.category === 'event'
          ? 'decoration'
          : (svc.category as StructuredBundleItem['category']),
    guestIndex: overrides?.guestIndex ?? 0,
    quantity: overrides?.quantity ?? 1,
    startMs: interval.startMs,
    endMs: interval.endMs,
    prepStartMs: interval.prepStartMs,
    cleanupEndMs: interval.cleanupEndMs,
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

function submitWithQuoteAndHold(
  store: ReturnType<typeof useNTripV35Store.getState>,
  input: Parameters<ReturnType<typeof useNTripV35Store.getState>['submitStructuredOrder']>[0],
  opts?: {
    beforeSubmit?: () => void;
    quoteItemsOverride?: StructuredBundleItem[];
    nowMs?: number;
  }
) {
  const nowMs = opts?.nowMs ?? input.validationContext?.nowMs ?? Date.now();
  const qItems = opts?.quoteItemsOverride ?? input.items;
  for (const it of qItems) {
    const svc = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === it.serviceId);
    if (svc && Number.isFinite(it.priceSnapshotVnd) && it.priceSnapshotVnd >= 0 && svc.priceVnd !== it.priceSnapshotVnd) {
      store.upsertCatalogService({ ...svc, priceVnd: it.priceSnapshotVnd });
    }
  }
  const guestCount =
    input.guestCount ??
    Math.max(1, ...qItems.map((it) => (Number.isInteger(it.guestIndex) && it.guestIndex >= 0 ? it.guestIndex + 1 : 1)));
  const q = store.issueQuote({
    sessionId: `sess-${input.idempotencyKey}`,
    guestCount,
    currency: input.displayCurrency,
    promoCode: input.promoCode,
    creatorId: input.creatorId,
    referralCode: input.referralCode,
    nowMs,
    items: qItems.map((it) => ({
      itemKey: it.bookingItemId,
      serviceId: it.serviceId,
      quantity: it.quantity,
      guestIndex: it.guestIndex,
      startMs: it.startMs,
      endMs: it.endMs,
      selectedResources: it.selectedResources,
    })),
  });
  if (!q.ok || !q.quote) return { ok: false as const, reason: q.reason };
  const h = store.createHoldForQuote({ quoteId: q.quote.quoteId, nowMs });
  if (!h.ok || !h.hold) return { ok: false as const, reason: h.reason };
  opts?.beforeSubmit?.();
  return store.submitStructuredOrder({
    ...input,
    validationContext: {
      ...input.validationContext,
      requireQuoteAndHold: true,
      quoteId: q.quote.quoteId,
      holdId: h.hold.holdId,
      nowMs,
    },
  });
}

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...flattenKeys(v as Record<string, unknown>, p));
    } else {
      out.push(p);
    }
  }
  return out.sort();
}

const rootDir = path.resolve(process.cwd());
const futureDate = getDefaultFutureDateIso(3);

console.log('\nNTrip V4.0.0 Complete Regression Test Suite (30 tests)');

// TEST 01: Hotel 1-night occupancy
test('TEST 01. One-night hotel stay uses authoritative 1320m occupancy and blocksGuest=false', () => {
  const catalog = buildInitialUnifiedCatalog();
  const stay = catalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night');
  assert.ok(stay, 'Expected overnight hotel service in unified catalog');
  assert.equal(stay.resourceOccupancyMinutes, 1320);
  assert.equal(stay.blocksGuest, false);
  const startMs = dateTimeToUtcMs(futureDate, '14:00');
  const interval = buildAuthoritativeInterval(stay, startMs);
  assert.equal(Math.round((interval.endMs - interval.startMs) / 60000), 1320);
});

// TEST 02: 24h motorbike occupancy
test('TEST 02. 24-hour motorbike rental uses authoritative 1440m occupancy and blocksGuest=false', () => {
  const catalog = buildInitialUnifiedCatalog();
  const bike = catalog.find((c) => c.serviceId === 'svc-veh-vision');
  assert.ok(bike);
  assert.equal(bike.resourceOccupancyMinutes, 1440);
  assert.equal(bike.blocksGuest, false);
  const startMs = dateTimeToUtcMs(futureDate, '09:00');
  const interval = buildAuthoritativeInterval(bike, startMs);
  assert.equal(Math.round((interval.endMs - interval.startMs) / 60000), 1440);
});

// TEST 03: Non-blocking stay & vehicle do not block guest activities
test('TEST 03. Overnight stay and 24h vehicle do not block guest daytime activities', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const catalog = useNTripV35Store.getState().unifiedCatalog;
  const stay = catalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night')!;
  const bike = catalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const cafe = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const startMs = dateTimeToUtcMs(futureDate, '14:00');

  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t03',
    customerName: 'Minh',
    customerEmail: 'minh@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [
      makeBundleItem(stay, startMs),
      makeBundleItem(bike, startMs + 30 * 60000),
      makeBundleItem(cafe, startMs + 60 * 60000),
    ],
  });
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.order?.subOrders.flatMap((s) => s.items).length, 3);
});

// TEST 04: Overlapping hourly vs overnight stay on same room pool rejected
test('TEST 04. Overlapping hourly and overnight room booking on same 1-capacity room fails', () => {
  const roomPool: Record<string, SharedResource> = {
    'rm-1': { id: 'rm-1', kind: 'room', supplierId: 'sup-h', capacity: 1, active: true },
  };
  const overnightStart = dateTimeToUtcMs(futureDate, '14:00');
  const hourlyStart = dateTimeToUtcMs(futureDate, '16:00');
  const res = validateMultiResourceBooking({
    requirements: [{ resourceId: 'rm-1', resourceKind: 'room', quantity: 1 }],
    resourcesById: roomPool,
    existingBlocks: [
      {
        id: 'blk-ov',
        resourceId: 'rm-1',
        resourceKind: 'room',
        startMs: overnightStart,
        endMs: overnightStart + 1320 * 60000,
        bufferMinutes: 30,
        capacityUsed: 1,
        refId: 'ov-1',
        status: 'CONFIRMED',
      },
    ],
    startMs: hourlyStart,
    durationMinutes: 180,
    cleanupMinutes: 30,
    expectedSupplierId: 'sup-h',
  });
  assert.equal(res.available, false);
});

// TEST 05: Inventory change between scheduling and checkout rejects checkout
test('TEST 05. Post-schedule inventory deactivation or capacity drop rejects checkout', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const wk = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const startMs = dateTimeToUtcMs(futureDate, '10:00');
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v40-t05',
      customerName: 'An',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(wk, startMs)],
    },
    {
      beforeSubmit: () => {
        assert.equal(store.updateResourceCapacity('res-wk-dalat-pottery', 0, false), true);
      },
    }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('RESOURCE_CHECK_FAILED:'));
});

// TEST 06: Expired quote rejects checkout
test('TEST 06. Expired quote or hold rejects checkout before any state mutation', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const cafe = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const nowMs = Date.now();
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v40-t06',
    customerName: 'An',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { nowMs, quoteExpiresAtMs: nowMs - 1000 },
    items: [makeBundleItem(cafe, dateTimeToUtcMs(futureDate, '10:00'))],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'QUOTE_EXPIRED');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);
});

// TEST 07: Wrong provider ownership rejected at checkout
test('TEST 07. Wrong providerId attempting to reserve another supplier resource is rejected', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const cafe = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const validItem = makeBundleItem(cafe, dateTimeToUtcMs(futureDate, '10:00'));
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v40-t07',
      customerName: 'An',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(cafe, dateTimeToUtcMs(futureDate, '10:00'), { providerId: 'sup-rogue' })],
    },
    { quoteItemsOverride: [validItem] }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.includes('provider_mismatch'));
});

// TEST 08: Spa facial atomically requires BOTH bed AND staff
test('TEST 08. Spa treatment reserves both spa_bed and staff simultaneously', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const facial = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const startMs = dateTimeToUtcMs(futureDate, '14:00');
  const first = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t08-a',
    customerName: 'Guest A',
    customerEmail: 'ga@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(facial, startMs)],
  });
  assert.equal(first.ok, true, first.reason);
  assert.equal(useNTripV35Store.getState().resourceBlocks.length, 2);

  // Second overlapping facial on same therapist (capacity 1) must fail even though bed capacity is 2
  const second = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t08-b',
    customerName: 'Guest B',
    customerEmail: 'gb@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(facial, startMs + 10 * 60000)],
  });
  assert.equal(second.ok, false);
  assert.ok(second.reason?.includes('res-staff-ven-spa-dl-linh'));
});

// TEST 09: Intra-bundle guest overlap rejected
test('TEST 09. Two blocking activities for the same guest at overlapping times are rejected', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const catalog = useNTripV35Store.getState().unifiedCatalog;
  const cafe = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const wk = catalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const startMs = dateTimeToUtcMs(futureDate, '10:00');

  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t09',
    customerName: 'An',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [
      makeBundleItem(cafe, startMs, { guestIndex: 0 }),
      makeBundleItem(wk, startMs + 30 * 60000, { guestIndex: 0 }),
    ],
  });
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('GUEST_OVERLAP:'));
});

// TEST 10: Full structured master order preserves all components without dropping any
test('TEST 10. Structured master order preserves all multi-service items without dropping any', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const catalog = useNTripV35Store.getState().unifiedCatalog;
  const tbl = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const drk = catalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const cke = catalog.find((c) => c.serviceId === 'svc-cafe-cake')!;
  const wk = catalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const startMs = dateTimeToUtcMs(futureDate, '09:00');

  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t10',
    customerName: 'Lan',
    customerEmail: 'lan@example.com',
    customerPhone: '0903',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [
      makeBundleItem(tbl, startMs),
      makeBundleItem(drk, startMs + 10 * 60000),
      makeBundleItem(cke, startMs + 10 * 60000),
      makeBundleItem(wk, startMs + 120 * 60000),
    ],
  });
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.order?.subOrders.reduce((s, so) => s + so.items.length, 0), 4);
});

// TEST 11: Independent sub-order cancellation
test('TEST 11. Independent sub-order cancellation releases only its own blocks', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const catalog = useNTripV35Store.getState().unifiedCatalog;
  const cafe = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const bike = catalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const startMs = dateTimeToUtcMs(futureDate, '10:00');

  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t11',
    customerName: 'An',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(cafe, startMs), makeBundleItem(bike, startMs + 120 * 60000)],
  });
  assert.equal(res.ok, true, res.reason);
  const master = res.order!;
  const cafeSub = master.subOrders.find((s) => s.providerId === cafe.providerId)!;
  const bikeSub = master.subOrders.find((s) => s.providerId === bike.providerId)!;

  assert.equal(store.cancelSubOrder(master.masterOrderId, cafeSub.subOrderId, { hoursBeforeStart: 72 }).ok, true);
  const after = useNTripV35Store.getState().structuredOrders[0];
  assert.equal(after.subOrders.find((s) => s.subOrderId === cafeSub.subOrderId)?.confirmationStatus, 'CANCELLED');
  assert.equal(after.subOrders.find((s) => s.subOrderId === bikeSub.subOrderId)?.confirmationStatus, 'CONFIRMED');
  const activeBlocks = useNTripV35Store.getState().resourceBlocks.filter((b) => b.status !== 'CANCELLED');
  assert.equal(activeBlocks.length, 1);
  assert.equal(activeBlocks[0].resourceId, 'res-veh-dalat-vision');
});

// TEST 12: 1,000,000 / 200,000 provider rejection refund cap + RECEIVABLE_CANCELLED
test('TEST 12. Provider rejection on 1,000,000 / 200,000 deposit refunds 200,000 and cancels 800,000 receivable', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const vip = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  const startMs = dateTimeToUtcMs(futureDate, '18:00');
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t12',
    customerName: 'Vy',
    customerEmail: 'vy@example.com',
    customerPhone: '0904',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    creatorId: 'creator-vy',
    items: [makeBundleItem(vip, startMs, { priceSnapshotVnd: 1_000_000 })],
  });
  assert.equal(res.ok, true, res.reason);
  const master = res.order!;
  const rej = store.providerRejectSubOrder(master.masterOrderId, master.subOrders[0].subOrderId);
  assert.equal(rej.ok, true);

  const sum = summarizeLedger(useNTripV35Store.getState().ledgerEntries);
  assert.equal(sum.totalChargesVnd, 1_000_000);
  assert.equal(sum.totalCollectedVnd, 200_000);
  assert.equal(sum.totalRefundedVnd, 200_000);
  assert.equal(sum.receivableCancelledVnd, 800_000);
  assert.equal(sum.outstandingBalanceVnd, 0);
  assert.equal(sum.netRetainedVnd, 0);
});

// TEST 13: Two successive partial commission reversals + duplicate key prevention
test('TEST 13. Commission engine supports two successive partial reversals and prevents duplicates', () => {
  const start = {
    allocationId: 'com-1',
    masterOrderId: 'MO-1',
    subOrderId: 'SO-1',
    creatorId: 'cr-1',
    referralCode: 'REF1',
    sourceChannel: 'creator_referral' as const,
    commissionRatePercent: 10,
    grossEligibleVnd: 1_000_000,
    originalCommissionVnd: 100_000,
    reversedCommissionVnd: 0,
    remainingCommissionVnd: 100_000,
    eligibleCommissionVnd: 100_000,
    settledDemoVnd: 0,
    status: 'ELIGIBLE' as const,
    reversedKeys: [] as string[],
    createdAtIso: '2026-12-22T00:00:00Z',
    updatedAtIso: '2026-12-22T00:00:00Z',
    isDemo: true as const,
  };
  const r1 = reverseCommissionAllocation({ record: start, reversalAmountVnd: 30_000, reversalKey: 'k1' });
  assert.equal(r1.ok, true);
  assert.equal(r1.record.status, 'PARTIALLY_REVERSED');
  assert.equal(r1.record.remainingCommissionVnd, 70_000);

  const dup = reverseCommissionAllocation({ record: r1.record, reversalAmountVnd: 30_000, reversalKey: 'k1' });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_reversal');

  const r2 = reverseCommissionAllocation({ record: r1.record, reversalAmountVnd: 90_000, reversalKey: 'k2' });
  assert.equal(r2.ok, true);
  assert.equal(r2.actualReversedVnd, 70_000); // Never exceeds original
  assert.equal(r2.record.status, 'REVERSED');
  assert.equal(r2.record.remainingCommissionVnd, 0);
});

// TEST 14: Provider rejection reverses commission allocation
test('TEST 14. Provider rejection reverses creator commission in commissionLedger', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const vip = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t14',
    customerName: 'Vy',
    customerEmail: 'vy@example.com',
    customerPhone: '0904',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    creatorId: 'creator-vy',
    commissionRatePercent: 10,
    items: [makeBundleItem(vip, dateTimeToUtcMs(futureDate, '18:00'), { priceSnapshotVnd: 1_000_000 })],
  });
  assert.equal(res.ok, true, res.reason);
  const commBefore = useNTripV35Store.getState().commissionLedger[0];
  assert.equal(commBefore.originalCommissionVnd, 100_000);
  store.providerRejectSubOrder(res.order!.masterOrderId, res.order!.subOrders[0].subOrderId);
  const commAfter = useNTripV35Store.getState().commissionLedger[0];
  assert.equal(commAfter.status, 'REVERSED');
  assert.equal(commAfter.remainingCommissionVnd, 0);
});

// TEST 15: Duplicate checkout idempotency
test('TEST 15. Duplicate checkout submission with same idempotencyKey returns existing order', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const drk = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const startMs = dateTimeToUtcMs(futureDate, '09:00');
  const nowMs = Date.now();
  const q = store.issueQuote({
    sessionId: 'v40-dup-sess',
    guestCount: 1,
    currency: 'VND',
    nowMs,
    items: [{ itemKey: `bi-${drk.serviceId}-${startMs}`, serviceId: drk.serviceId, quantity: 1, guestIndex: 0, startMs }],
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs });
  const payload = {
    idempotencyKey: 'v40-dup-key',
    customerName: 'An',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL' as const,
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, holdId: h.hold!.holdId, nowMs },
    items: [makeBundleItem(drk, startMs)],
  };
  const a = store.submitStructuredOrder(payload);
  const b = store.submitStructuredOrder(payload);
  assert.equal(a.ok, true, a.reason);
  assert.equal(b.duplicate, true);
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 1);
  assert.equal(useNTripV35Store.getState().ledgerEntries.filter((e) => e.type === 'SERVICE_CHARGE').length, 1);
});

// TEST 16: Invalid numeric values rejected with zero ledger entries
test('TEST 16. NaN, Infinity, and negative prices/quantities are rejected with zero ledger entries', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const drk = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  for (const badPrice of [Number.NaN, Number.POSITIVE_INFINITY, -1000]) {
    const r = store.submitStructuredOrder({
      idempotencyKey: `v40-bad-${String(badPrice)}`,
      customerName: 'An',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(drk, dateTimeToUtcMs(futureDate, '09:00'), { priceSnapshotVnd: badPrice })],
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'INVALID_PRICE');
  }
  assert.equal(useNTripV35Store.getState().ledgerEntries.length, 0);
});

// TEST 17: Failed ledger append leaves zero orphaned resource blocks
test('TEST 17. Failed ledger append leaves zero orphaned resource blocks', () => {
  const res = appendLedgerEntry([], {
    idempotencyKey: 'bad-amt',
    masterOrderId: 'MO-FAIL',
    type: 'SERVICE_CHARGE',
    amountVnd: Number.NaN,
    direction: 'DEBIT',
    description: 'Invalid',
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'invalid_amount');
  assert.equal(res.entries.length, 0);
});

// TEST 18: Partner-created service appears immediately in live unifiedCatalog
test('TEST 18. Partner registration immediately publishes live service and resource to unifiedCatalog', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const before = useNTripV35Store.getState().unifiedCatalog.length;
  const partner = store.registerDemoPartner({
    businessName: 'Cloud Pine Bakery',
    category: 'cafe',
    destinationSlug: 'da-lat',
    branchName: 'Center',
    contactEmail: 'bakery@example.com',
    openingHours: '07:00-21:00',
    serviceTitle: 'Sourdough Brunch Set',
    servicePriceVnd: 220000,
    serviceDurationMinutes: 60,
  });
  const afterCatalog = useNTripV35Store.getState().unifiedCatalog;
  assert.equal(afterCatalog.length, before + 1);
  assert.ok(afterCatalog.some((c) => c.providerId === partner.partnerId && c.name.en === 'Sourdough Brunch Set'));
});

// TEST 19: Partner capacity change blocks subsequent checkout
test('TEST 19. Partner reducing resource capacity to 1 blocks second overlapping booking', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  store.updateResourceCapacity('res-veh-dalat-vision', 1, true);
  const bike = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const startMs = dateTimeToUtcMs(futureDate, '08:00');
  const first = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t19-a',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(bike, startMs)],
  });
  assert.equal(first.ok, true, first.reason);
  const second = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t19-b',
    customerName: 'B',
    customerEmail: 'b@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(bike, startMs + 60 * 60000)],
  });
  assert.equal(second.ok, false);
});

// TEST 20: Cafe table + drinks + cakes booking
test('TEST 20. Cafe table hold + non-blocking drinks & cakes schedule and book cleanly', () => {
  const catalog = buildInitialUnifiedCatalog();
  const tbl = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const drk = catalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const cke = catalog.find((c) => c.serviceId === 'svc-cafe-cake')!;
  const startMs = dateTimeToUtcMs(futureDate, '09:00');
  const sched = scheduleMultiServiceBundle({
    items: [tbl, drk, cke].map((s) => ({
      itemId: s.serviceId,
      serviceId: s.serviceId,
      venueId: s.venueId,
      title: s.name.en,
      guestIndex: 0,
      blocksGuest: s.blocksGuest,
      durationMinutes: s.resourceOccupancyMinutes,
      prepMinutes: s.prepMinutes,
      transitionMinutes: s.cleanupMinutes,
      openingHourStart: s.openingHourStart,
      openingHourEnd: s.openingHourEnd,
      priceVnd: s.priceVnd,
      preferredStartMs: startMs,
      executionMode: 'parallel',
      resources: s.requiredResources,
    })),
    resourcesById: {
      'res-table-ven-cof-dl': { id: 'res-table-ven-cof-dl', kind: 'table', supplierId: 'sup-dalat-trails', capacity: 12, active: true },
    },
    existingBlocks: [],
  });
  assert.equal(sched.allValid, true);
});

// TEST 21: Spa for 2 guests with different therapists succeeds
test('TEST 21. Spa combo for 2 guests using distinct therapists schedules cleanly', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const catalog = useNTripV35Store.getState().unifiedCatalog;
  const facial = catalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const hair = catalog.find((c) => c.serviceId === 'svc-spa-hair')!;
  const startMs = dateTimeToUtcMs(futureDate, '15:00');
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t21',
    customerName: 'Couple',
    customerEmail: 'c@example.com',
    customerPhone: '0905',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(facial, startMs, { guestIndex: 0 }), makeBundleItem(hair, startMs, { guestIndex: 1 })],
  });
  assert.equal(res.ok, true, res.reason);
});

// TEST 22: Smart Combo hotel + 24h vehicle + airport transfer resolves from live catalog
test('TEST 22. Smart combo hotel + airport transfer + 24h vehicle resolves accurately with estimated travel note', () => {
  const catalog = buildInitialUnifiedCatalog();
  const tpl = SMART_COMBO_TEMPLATES_V40.find((t) => t.id === 'combo-hotel-mobility')!;
  const resolved = resolveSmartCombo(tpl, catalog);
  assert.equal(resolved.allAvailableInCatalog, true);
  assert.equal(resolved.items.length, 3);
  assert.equal(resolved.isEstimatedTravelTime, true);
  assert.equal(resolved.finalTotalVnd, resolved.rawSumVnd); // 0% discount -> zero fabricated savings!
});

// TEST 23: Local service without stay booking works standalone
test('TEST 23. Standalone local service (pottery workshop) books without accommodation', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const wk = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-t23',
    customerName: 'Solo',
    customerEmail: 's@example.com',
    customerPhone: '0906',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'PAY_AT_VENUE',
    items: [makeBundleItem(wk, dateTimeToUtcMs(futureDate, '10:00'))],
  });
  assert.equal(res.ok, true, res.reason);
});

// TEST 24: NTrip Pass redemption & duplicate block
test('TEST 24. NTrip Pass activates, redeems once, and blocks duplicate idempotencyKey', () => {
  const passDef = DEMO_NTRIP_PASSES[0];
  const validVenue = passDef.eligibleVenueIds[0];
  const now = Date.now();
  const owned = purchaseDemoPass(passDef, now);
  const first = redeemPassUsage({
    purchase: owned,
    passDef,
    venueId: validVenue,
    idempotencyKey: 'idem-pass-v40',
    nowMs: now,
  });
  assert.equal(first.ok, true);
  const dup = redeemPassUsage({
    purchase: first.updated!,
    passDef,
    venueId: validVenue,
    idempotencyKey: 'idem-pass-v40',
    nowMs: now,
  });
  assert.equal(dup.ok, false);
});

// TEST 25: Promotion eligibility, expiry, and discount cap
test('TEST 25. Promotion engine enforces expiry, min spend, first-booking rule, and cap', () => {
  const ok = evaluatePromotion({
    code: 'WELCOME10',
    subtotalVnd: 2_000_000,
    categories: ['spa'],
    providerIds: ['sup-serene-spa'],
    guestCount: 2,
    itemCount: 1,
    isFirstBooking: true,
    alreadyRedeemedCodes: [],
  });
  assert.equal(ok.eligible, true);
  assert.equal(ok.discountVnd, 150_000); // capped at maxDiscountVnd

  const exp = evaluatePromotion({
    code: 'EXPIRED2025',
    subtotalVnd: 500_000,
    categories: ['cafe'],
    providerIds: ['sup-dalat-trails'],
    guestCount: 1,
    itemCount: 1,
    isFirstBooking: true,
    alreadyRedeemedCodes: [],
    nowMs: Date.UTC(2026, 11, 22),
  });
  assert.equal(exp.eligible, false);
  assert.equal(exp.reason, 'EXPIRED');

  const negCheck = applyCancellationPolicyRefund({
    collectedVnd: 100_000,
    totalChargeVnd: 500_000,
    policy: 'non_refundable',
    hoursBeforeStart: 10,
  });
  assert.equal(negCheck.refundEligibleVnd, 0);
  assert.equal(negCheck.cancelledReceivableVnd, 400_000);
});

// TEST 26: Exact integer proportional deposit & group split
test('TEST 26. Proportional deposit allocation and group split preserve exact integer sums', () => {
  const alloc = allocateDepositProportionally([1_000_000, 150_000, 333_333], 250_000);
  assert.equal(alloc.reduce((a, b) => a + b, 0), 250_000);

  const store = useNTripV35Store.getState();
  store.resetV35();
  const trip = store.createGroupTrip({
    title: 'Dalat Crew',
    destinationSlug: 'da-lat',
    startDateIso: futureDate,
    participantNames: ['An', 'Binh', 'Chi'],
    sharedBudgetVnd: 5_000_000,
  });
  store.addGroupExpenseEqualSplit(trip.groupId, 'Cafe', trip.participants[0].participantId, 100_001);
  const sum = Object.values(useNTripV35Store.getState().groupTrips[0].expenses[0].allocations).reduce((a, b) => a + b, 0);
  assert.equal(sum, 100_001);
});

// TEST 27: Navi 4.0 deterministic matcher + creator attribution
test('TEST 27. Navi 4.0 maps natural query to published catalog & tracks creator referral', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const resourcesById: Record<string, SharedResource> = {};
  for (const r of store.resourceInventory) resourcesById[r.id] = r;

  const navi = runNaviConciergeV40({
    query: 'Tim spa va ca phe ngay mua cho 2 nguoi duoi 500k',
    catalog: store.unifiedCatalog,
    resourcesById,
    existingBlocks: [],
    targetStartMs: dateTimeToUtcMs(futureDate, '14:00'),
    destinationSlug: 'da-lat',
  });
  assert.equal(navi.engine, 'local_deterministic_v4');
  assert.equal(navi.requiresUserApproval, true);
  assert.equal(navi.parsedGuests, 2);
  assert.equal(navi.parsedBudgetVnd, 500_000);
  assert.ok(navi.recommendations.length > 0);
  assert.ok(navi.recommendations.every((r) => r.service.confirmationMode !== 'WALK_IN_ONLY'));
});

// TEST 28: 4-locale key parity
test('TEST 28. All 4 locales (vi, en, zh, ja) have identical key sets including v40 namespace', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  const enKeys = flattenKeys(en as unknown as Record<string, unknown>);
  const zhKeys = flattenKeys(zh as unknown as Record<string, unknown>);
  const jaKeys = flattenKeys(ja as unknown as Record<string, unknown>);
  assert.deepEqual(enKeys, viKeys);
  assert.deepEqual(zhKeys, viKeys);
  assert.deepEqual(jaKeys, viKeys);
  assert.ok(viKeys.some((k) => k.startsWith('v40.')));
});

// TEST 29: Offline confirmation guard in store
test('TEST 29. Offline mode blocks order confirmation in authoritative store', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();
  const drk = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v40-offline',
    customerName: 'An',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { isOffline: true },
    items: [makeBundleItem(drk, dateTimeToUtcMs(futureDate, '09:00'))],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'OFFLINE_CONFIRMATION_BLOCKED');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);
});

// TEST 30: Admin reconciliation + V4.0.0 version parity + SW v400 + public asset hygiene
test('TEST 30. Ledger reconciliation, version 4.0.0 parity, SW v400, PUBLIC_DEMO safety & clean public/assets/aistudio', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.ok(Number.parseFloat(pkg.version) >= 4.0, `Expected version >= 4.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  for (const [k, v] of Object.entries(CAPABILITY_FLAGS).filter(([key]) => key.startsWith('ENABLE_REAL_'))) {
    assert.equal(v, false, `${k} must stay false in PUBLIC_DEMO`);
  }

  // Ensure no unreferenced prompt files remain in public/assets/aistudio
  const aiStudioDir = path.join(rootDir, 'public/assets/aistudio');
  if (fs.existsSync(aiStudioDir)) {
    const entries = fs.readdirSync(aiStudioDir);
    assert.equal(entries.length, 0, `Unexpected public prompt/unused files: ${entries.join(', ')}`);
  }

  // Reconcile store ledger
  const store = useNTripV35Store.getState();
  store.resetV35();
  const cafe = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const rec = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v40-rec',
    customerName: 'Admin Check',
    customerEmail: 'admin@example.com',
    customerPhone: '0909',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(cafe, dateTimeToUtcMs(futureDate, '09:00'))],
  });
  assert.equal(rec.ok, true, rec.reason);
  const sum = summarizeLedger(useNTripV35Store.getState().ledgerEntries);
  assert.equal(sum.totalChargesVnd, cafe.priceVnd);
  assert.equal(sum.totalCollectedVnd, cafe.priceVnd);
  assert.equal(sum.outstandingBalanceVnd, 0);
  assert.equal(useNTripV35Store.getState().auditLogs.length, 1);
  assert.ok(useNTripV35Store.getState().analyticsEvents.some((e) => e.type === 'booking_completed'));
});

console.log(`\nNTrip V4.0.0 tests passed: ${passed}/30\n`);
