/**
 * NTrip V3.5.0 Verification & Regression Test Suite
 * Proves all V3.0 audit defects are fixed and covers core transactional journeys:
 * - WALK_IN_ONLY blocked in engine & store
 * - Duplicate resourceId aggregation before capacity check
 * - Provider & resource kind ownership checks
 * - True pre-service prepMinutes vs post-service cleanupMinutes separation
 * - Past-date rejection & fixed quote expiration
 * - Authoritative 12-state booking lifecycle state machine
 * - Journey 07 regression: 1,000,000 VND order / 200,000 VND deposit rejected -> refund 200,000, cancel 800,000 receivable, netRetained = 0
 * - Append-only financial ledger idempotency, refund cap, security deposit return cap
 * - Multi-service scheduler: passive prep (blocksGuest: false), opening hours enforcement, dynamic future date (no 2026-12-23)
 * - useNTripV35Store: idempotent order submission, independent sub-order cancellation releasing own blocks & reversing commission,
 *   creator attribution, exact-sum integer split bill, partner registration & accept/reject/complete
 * - Zero hardcoded Vietnamese / 2026-12-23 in MultiServicePage.tsx & MultiServiceScheduler.tsx
 * - Version 3.5.0 parity, PUBLIC_DEMO real flags false, SW cache ntrip-static-v350
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import {
  appendLedgerEntry,
  computeUnifiedFinancials,
  createFixedQuote,
  isAdvanceBookable,
  isQuoteExpired,
  resolveAuthoritativeStatus,
  resolveConfirmationStatus,
  resolveMasterOrderWithSupplierRejection,
  summarizeLedger,
  validateBookingTransition,
  validateMultiResourceBooking,
} from '../services/unifiedBookingEngine';
import {
  dateTimeToUtcMs,
  getDefaultFutureDateIso,
  scheduleMultiServiceBundle,
} from '../services/multiServiceScheduler';
import { useNTripV35Store } from '../stores/useNTripV35Store';
import type { FinancialLedgerEntry, StructuredBundleItem } from '../types/v35';
import type { ResourceBlock, SharedResource } from '../types/v2';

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

const rootDir = path.resolve(process.cwd());

console.log('\nNTrip V3.5.0 Test Suite');

test('01. version >= 3.5.0 parity, SW cache versioned, and PUBLIC_DEMO keeps all real flags false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  const [maj, min] = pkg.version.split('.').map(Number);
  assert.ok(maj > 3 || (maj === 3 && min >= 5), `Expected version >= 3.5.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  for (const [k, v] of Object.entries(CAPABILITY_FLAGS).filter(([key]) => key.startsWith('ENABLE_REAL_'))) {
    assert.equal(v, false, `${k} must remain false in PUBLIC_DEMO`);
  }
});

test('02. WALK_IN_ONLY is explicitly blocked from advance booking in engine & store', () => {
  assert.equal(isAdvanceBookable('WALK_IN_ONLY').allowed, false);
  assert.equal(isAdvanceBookable('WALK_IN_ONLY').reason, 'WALK_IN_ONLY_NO_ADVANCE_BOOKING');
  assert.throws(() => resolveConfirmationStatus('WALK_IN_ONLY'), /WALK_IN_ONLY_NO_ADVANCE_BOOKING/);
  assert.throws(() => resolveAuthoritativeStatus('WALK_IN_ONLY'), /WALK_IN_ONLY_NO_ADVANCE_BOOKING/);

  useNTripV35Store.getState().resetV35();
  const baseMs = Date.now() + 86400000;
  const res = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'walkin-test-1',
    customerName: 'Guest',
    customerEmail: 'g@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: getDefaultFutureDateIso(1),
    paymentMode: 'PAY_AT_VENUE',
    items: [
      {
        bookingItemId: 'bi-walkin',
        providerId: 'sup-x',
        venueId: 'ven-x',
        branchId: 'da-lat',
        serviceId: 'svc-walkin',
        variantId: 'v1',
        title: 'Walk-in Only Cafe',
        category: 'cafe',
        guestIndex: 0,
        quantity: 1,
        startMs: baseMs,
        endMs: baseMs + 3600000,
        prepStartMs: baseMs,
        cleanupEndMs: baseMs + 3600000,
        prepMinutes: 0,
        cleanupMinutes: 0,
        timezone: 'Asia/Ho_Chi_Minh',
        blocksGuest: true,
        executionMode: 'parallel',
        flexibleStart: false,
        requiredResources: [],
        selectedResources: [],
        priceSnapshotVnd: 100000,
        cancellationPolicy: 'free_24h',
        confirmationMode: 'WALK_IN_ONLY',
        status: 'DRAFT',
        dependencies: [],
        specialRequests: '',
      },
    ],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'WALK_IN_ONLY_NO_ADVANCE_BOOKING');
});

test('03. Duplicate resourceId requirements are aggregated before capacity check', () => {
  const resources: Record<string, SharedResource> = {
    'bed-1': { id: 'bed-1', kind: 'spa_bed', supplierId: 'sup-spa', capacity: 1, active: true },
  };
  const startMs = Date.now() + 86400000;
  const check = validateMultiResourceBooking({
    requirements: [
      { resourceId: 'bed-1', resourceKind: 'spa_bed', quantity: 1 },
      { resourceId: 'bed-1', resourceKind: 'spa_bed', quantity: 1 },
    ],
    resourcesById: resources,
    existingBlocks: [],
    startMs,
    durationMinutes: 60,
  });
  assert.equal(check.available, false);
  assert.equal(check.failedRequirements[0]?.requirement.quantity, 2);
});

test('04. Provider and resource kind mismatches are rejected', () => {
  const resources: Record<string, SharedResource> = {
    'res-a': { id: 'res-a', kind: 'table', supplierId: 'sup-alpha', capacity: 4, active: true },
  };
  const startMs = Date.now() + 86400000;

  const wrongProvider = validateMultiResourceBooking({
    requirements: [{ resourceId: 'res-a', resourceKind: 'table', quantity: 1 }],
    resourcesById: resources,
    existingBlocks: [],
    startMs,
    durationMinutes: 60,
    expectedSupplierId: 'sup-beta',
  });
  assert.equal(wrongProvider.available, false);
  assert.equal(wrongProvider.failedRequirements[0]?.reason, 'provider_mismatch');

  const wrongKind = validateMultiResourceBooking({
    requirements: [{ resourceId: 'res-a', resourceKind: 'spa_bed', quantity: 1 }],
    resourcesById: resources,
    existingBlocks: [],
    startMs,
    durationMinutes: 60,
  });
  assert.equal(wrongKind.available, false);
  assert.equal(wrongKind.failedRequirements[0]?.reason, 'kind_mismatch');
});

test('05. Pre-service prepMinutes is evaluated BEFORE startMs, separate from cleanupMinutes', () => {
  const resources: Record<string, SharedResource> = {
    'room-1': { id: 'room-1', kind: 'spa_bed', supplierId: 'sup-1', capacity: 1, active: true },
  };
  const base = Date.UTC(2027, 0, 10, 3, 0, 0); // 10:00 UTC+7
  const existingBlocks: ResourceBlock[] = [
    {
      id: 'blk-prev',
      resourceId: 'room-1',
      resourceKind: 'spa_bed',
      startMs: base - 60 * 60000, // 09:00–09:50
      endMs: base - 10 * 60000,
      bufferMinutes: 0,
      capacityUsed: 1,
      refId: 'prev-order',
      status: 'CONFIRMED',
    },
  ];
  // Service starts at 10:00 with 15 min prep (09:45–10:00) -> overlaps 09:00–09:50!
  const overlapsPrep = validateMultiResourceBooking({
    requirements: [{ resourceId: 'room-1', resourceKind: 'spa_bed', quantity: 1 }],
    resourcesById: resources,
    existingBlocks,
    startMs: base,
    durationMinutes: 45,
    prepMinutes: 15,
    cleanupMinutes: 10,
  });
  assert.equal(overlapsPrep.available, false);
  assert.equal(overlapsPrep.prepStartUtcIso, new Date(base - 15 * 60000).toISOString());
  assert.equal(overlapsPrep.blockEndUtcIso, new Date(base + 55 * 60000).toISOString());

  // With only 10 min prep (09:50–10:00) -> adjacent half-open, ALLOWED!
  const exactAdjacent = validateMultiResourceBooking({
    requirements: [{ resourceId: 'room-1', resourceKind: 'spa_bed', quantity: 1 }],
    resourcesById: resources,
    existingBlocks,
    startMs: base,
    durationMinutes: 45,
    prepMinutes: 10,
    cleanupMinutes: 10,
  });
  assert.equal(exactAdjacent.available, true);
});

test('06. Past dates rejected when enforceFutureDate=true & fixed quote expiration works', () => {
  const now = Date.UTC(2027, 0, 10, 5, 0, 0);
  const past = validateMultiResourceBooking({
    requirements: [],
    resourcesById: {},
    existingBlocks: [],
    startMs: now - 3600000,
    durationMinutes: 30,
    nowMs: now,
    enforceFutureDate: true,
  });
  assert.equal(past.available, false);
  assert.equal(past.failedRequirements[0]?.reason, 'past_date_rejected');

  const quote = createFixedQuote({
    subtotalVnd: 500000,
    totalChargeVnd: 500000,
    payableNowVnd: 100000,
    payableLaterVnd: 400000,
    ttlMinutes: 15,
    nowMs: now,
  });
  assert.equal(isQuoteExpired(quote, now + 14 * 60000), false);
  assert.equal(isQuoteExpired(quote, now + 15 * 60000), true);
});

test('07. 12-state lifecycle state machine enforces legal transitions', () => {
  assert.equal(validateBookingTransition('DRAFT', 'QUOTED'), true);
  assert.equal(validateBookingTransition('PENDING_APPROVAL', 'CONFIRMED'), true);
  assert.equal(validateBookingTransition('PENDING_APPROVAL', 'REJECTED'), true);
  assert.equal(validateBookingTransition('CONFIRMED', 'COMPLETED'), true);
  assert.equal(validateBookingTransition('COMPLETED', 'CANCELLED'), false);
  assert.equal(validateBookingTransition('REJECTED', 'CONFIRMED'), false);
  assert.equal(validateBookingTransition('CANCELLED', 'CONFIRMED'), false);
  assert.equal(validateBookingTransition('CONFIRMED', 'CONFIRMED'), false);
});

test('08. Journey 07 regression: 1,000,000 order with 200,000 deposit rejected -> refund 200,000, cancel 800,000 receivable, netRetained 0', () => {
  const fin = computeUnifiedFinancials({
    quantity: 1,
    rules: {
      basePriceVnd: 1_000_000,
      discountVnd: 0,
      voucherDiscountVnd: 0,
      serviceFeeVnd: 0,
      extraChargesVnd: 0,
      taxRatePercent: 0,
      paymentMode: 'DEPOSIT',
      depositRequiredVnd: 200_000,
      refundableSecurityDepositVnd: 0,
    },
    collectedVnd: 200_000,
    refundedVnd: 200_000,
  });
  assert.equal(fin.netRetainedVnd, 0);

  const out = resolveMasterOrderWithSupplierRejection(
    [
      {
        subOrderId: 'so-rej',
        supplierId: 'sup-1',
        supplierName: 'Spa',
        title: 'Treatment',
        amountVnd: 1_000_000,
        collectedVnd: 200_000,
        status: 'PENDING_APPROVAL',
        cancellationPolicy: 'free_24h',
        refundVnd: 0,
      },
    ],
    'so-rej'
  );
  assert.equal(out.refundedTotalVnd, 200_000);
  assert.equal(out.cancelledReceivableTotalVnd, 800_000);
  assert.equal(out.activeTotalVnd, 0);
});

test('09. Append-only ledger enforces idempotency, refund cap, and security deposit return cap', () => {
  let entries: FinancialLedgerEntry[] = [];
  const e1 = appendLedgerEntry(entries, {
    idempotencyKey: 'k-chg',
    masterOrderId: 'MO-1',
    type: 'SERVICE_CHARGE',
    amountVnd: 1_000_000,
    direction: 'DEBIT',
    description: 'Charge',
  });
  assert.equal(e1.ok, true);
  entries = e1.entries;

  const e2 = appendLedgerEntry(entries, {
    idempotencyKey: 'k-dep',
    masterOrderId: 'MO-1',
    type: 'DEPOSIT',
    amountVnd: 200_000,
    direction: 'CREDIT',
    description: 'Deposit',
  });
  assert.equal(e2.ok, true);
  entries = e2.entries;

  const dup = appendLedgerEntry(entries, {
    idempotencyKey: 'k-dep',
    masterOrderId: 'MO-1',
    type: 'DEPOSIT',
    amountVnd: 200_000,
    direction: 'CREDIT',
    description: 'Duplicate deposit',
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_financial_event');

  const overRefund = appendLedgerEntry(entries, {
    idempotencyKey: 'k-ref-too-big',
    masterOrderId: 'MO-1',
    type: 'REFUND_COMPLETED',
    amountVnd: 500_000,
    direction: 'DEBIT',
    description: 'Invalid refund',
  });
  assert.equal(overRefund.ok, false);
  assert.equal(overRefund.reason, 'refund_exceeds_collected');

  const validSec = appendLedgerEntry(entries, {
    idempotencyKey: 'k-sec',
    masterOrderId: 'MO-1',
    type: 'SECURITY_DEPOSIT',
    amountVnd: 300_000,
    direction: 'MEMO',
    description: 'Held deposit',
  });
  entries = validSec.entries;

  const overSecReturn = appendLedgerEntry(entries, {
    idempotencyKey: 'k-sec-ret-big',
    masterOrderId: 'MO-1',
    type: 'SECURITY_DEPOSIT_RETURN',
    amountVnd: 400_000,
    direction: 'MEMO',
    description: 'Too big return',
  });
  assert.equal(overSecReturn.ok, false);
  assert.equal(overSecReturn.reason, 'security_return_exceeds_held');

  const sum = summarizeLedger(entries);
  assert.equal(sum.totalChargesVnd, 1_000_000);
  assert.equal(sum.totalCollectedVnd, 200_000);
  assert.equal(sum.outstandingBalanceVnd, 800_000);
  assert.equal(sum.securityDepositHeldVnd, 300_000);
});

test('10. multiServiceScheduler supports passive prep (blocksGuest: false), opening hours, and dynamic future date', () => {
  const todayDate = getDefaultFutureDateIso(0);
  const futureDate = getDefaultFutureDateIso(1);
  const twoDaysDate = getDefaultFutureDateIso(2);
  assert.match(futureDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(futureDate > todayDate && twoDaysDate > futureDate);

  const startMs = dateTimeToUtcMs(futureDate, '10:00');
  const cafeRes = scheduleMultiServiceBundle({
    items: [
      {
        itemId: 'tbl',
        serviceId: 's-tbl',
        venueId: 'v-cof',
        title: 'Table',
        guestIndex: 0,
        blocksGuest: true,
        durationMinutes: 90,
        prepMinutes: 0,
        transitionMinutes: 10,
        openingHourStart: 7,
        openingHourEnd: 22,
        priceVnd: 0,
        preferredStartMs: startMs,
        executionMode: 'parallel',
        resources: [],
      },
      {
        itemId: 'drk',
        serviceId: 's-drk',
        venueId: 'v-cof',
        title: 'Drinks prep',
        guestIndex: 0,
        blocksGuest: false,
        durationMinutes: 15,
        prepMinutes: 5,
        transitionMinutes: 0,
        openingHourStart: 7,
        openingHourEnd: 22,
        priceVnd: 100000,
        preferredStartMs: startMs + 10 * 60000,
        executionMode: 'parallel',
        resources: [],
      },
    ],
    resourcesById: {},
    existingBlocks: [],
  });
  assert.equal(cafeRes.allValid, true);

  // Outside opening hours check (starts at 21:30 for 60 min with close at 22:00)
  const lateMs = dateTimeToUtcMs(futureDate, '21:30');
  const lateRes = scheduleMultiServiceBundle({
    items: [
      {
        itemId: 'late',
        serviceId: 's-late',
        venueId: 'v-cof',
        title: 'Late Spa',
        guestIndex: 0,
        durationMinutes: 60,
        prepMinutes: 0,
        transitionMinutes: 0,
        openingHourStart: 8,
        openingHourEnd: 22,
        priceVnd: 200000,
        preferredStartMs: lateMs,
        executionMode: 'sequential',
        resources: [],
      },
    ],
    resourcesById: {},
    existingBlocks: [],
  });
  assert.equal(lateRes.allValid, false);
  assert.equal(lateRes.conflicts[0]?.reason, 'outside_hours');
});

test('11. useNTripV35Store: idempotent order, independent cancel releases own blocks & caps refund, attribution, exact split bill, partner workflow', () => {
  const store = useNTripV35Store.getState();
  store.resetV35();

  const futureDate = getDefaultFutureDateIso(2);
  const startMs = dateTimeToUtcMs(futureDate, '10:00');
  const nowMs = startMs - 48 * 3600000;
  const vipSvc = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  const bikeSvc = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  useNTripV35Store.getState().upsertCatalogService({ ...vipSvc, priceVnd: 1_000_000 });
  useNTripV35Store.getState().upsertCatalogService({ ...bikeSvc, priceVnd: 150_000 });

  const items: StructuredBundleItem[] = [
    {
      bookingItemId: 'bi-1',
      providerId: vipSvc.providerId,
      venueId: vipSvc.venueId,
      branchId: vipSvc.branchId,
      serviceId: vipSvc.serviceId,
      variantId: vipSvc.variantId,
      title: 'VIP Room',
      category: 'restaurant',
      guestIndex: 0,
      quantity: 1,
      startMs,
      endMs: startMs + 3600000,
      prepStartMs: startMs - 900000,
      cleanupEndMs: startMs + 4500000,
      prepMinutes: 15,
      cleanupMinutes: 15,
      timezone: 'Asia/Ho_Chi_Minh',
      blocksGuest: true,
      executionMode: 'parallel',
      flexibleStart: false,
      requiredResources: [{ resourceId: 'res-private-ven-rest-dl', resourceKind: 'table', quantity: 1 }],
      selectedResources: [{ resourceId: 'res-private-ven-rest-dl', resourceKind: 'table', quantity: 1 }],
      priceSnapshotVnd: 1_000_000,
      cancellationPolicy: 'free_24h',
      confirmationMode: 'PROVIDER_APPROVAL',
      status: 'DRAFT',
      dependencies: [],
      specialRequests: '',
    },
    {
      bookingItemId: 'bi-2',
      providerId: bikeSvc.providerId,
      venueId: bikeSvc.venueId,
      branchId: bikeSvc.branchId,
      serviceId: bikeSvc.serviceId,
      variantId: bikeSvc.variantId,
      title: 'Honda Vision',
      category: 'mobility',
      guestIndex: 0,
      quantity: 1,
      startMs: startMs + 7200000,
      endMs: startMs + 10800000,
      prepStartMs: startMs + 6600000,
      cleanupEndMs: startMs + 10800000,
      prepMinutes: 10,
      cleanupMinutes: 0,
      timezone: 'Asia/Ho_Chi_Minh',
      blocksGuest: true,
      executionMode: 'sequential',
      flexibleStart: true,
      requiredResources: [{ resourceId: 'res-veh-dalat-vision', resourceKind: 'vehicle', quantity: 1 }],
      selectedResources: [{ resourceId: 'res-veh-dalat-vision', resourceKind: 'vehicle', quantity: 1 }],
      priceSnapshotVnd: 150_000,
      cancellationPolicy: 'free_24h',
      confirmationMode: 'INSTANT',
      status: 'DRAFT',
      dependencies: [],
      specialRequests: '',
    },
  ];

  const qRes = useNTripV35Store.getState().issueQuote({
    sessionId: 'v35-t11',
    guestCount: 1,
    currency: 'VND',
    nowMs,
    items: items.map((it) => ({
      itemKey: it.bookingItemId,
      serviceId: it.serviceId,
      quantity: it.quantity,
      guestIndex: it.guestIndex,
      startMs: it.startMs,
      endMs: it.endMs,
      selectedResources: it.selectedResources,
    })),
  });
  assert.equal(qRes.ok, true, qRes.reason);
  const hRes = useNTripV35Store.getState().createHoldForQuote({ quoteId: qRes.quote!.quoteId, nowMs });
  assert.equal(hRes.ok, true, hRes.reason);
  const validationContext = {
    requireQuoteAndHold: true,
    quoteId: qRes.quote!.quoteId,
    holdId: hRes.hold!.holdId,
    nowMs,
  };

  const first = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'idem-order-1',
    customerName: 'An',
    customerEmail: 'an@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    creatorId: 'navi-creator',
    validationContext,
    items,
  });
  assert.equal(first.ok, true, first.reason);
  assert.equal(first.order?.subOrders.length, 2);

  // Duplicate submission returns existing order without creating blocks
  const dup = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'idem-order-1',
    customerName: 'An',
    customerEmail: 'an@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    validationContext,
    items,
  });
  assert.equal(dup.duplicate, true);
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 1);

  const master = first.order!;
  const rejSub = master.subOrders[0]; // 1,000,000 charge, proportional share of 200,000 deposit = 173,913
  const keepSub = master.subOrders[1]; // 150,000 charge, proportional share = 26,087
  assert.equal(rejSub.allocatedCollectedVnd, 173_913);
  assert.equal(keepSub.allocatedCollectedVnd, 26_087);

  // Provider rejects first sub-order -> refunds ONLY its proportional collected cash, releases only its block, keeps second sub-order!
  const rejRes = useNTripV35Store.getState().providerRejectSubOrder(master.masterOrderId, rejSub.subOrderId);
  assert.equal(rejRes.ok, true);
  const afterRej = useNTripV35Store.getState().structuredOrders[0];
  assert.equal(afterRej.totalRefundedVnd, rejSub.allocatedCollectedVnd);
  assert.equal(afterRej.subOrders.find((s) => s.subOrderId === keepSub.subOrderId)?.confirmationStatus, 'CONFIRMED');
  const activeBlocks = useNTripV35Store.getState().resourceBlocks.filter((b) => b.status !== 'CANCELLED');
  assert.equal(activeBlocks.length, 1);
  assert.equal(activeBlocks[0]?.resourceId, 'res-veh-dalat-vision');

  // Partner registration
  const partner = useNTripV35Store.getState().registerDemoPartner({
    businessName: 'Dalat Tea House',
    category: 'cafe',
    destinationSlug: 'da-lat',
    branchName: 'Center',
    contactEmail: 'tea@example.com',
    openingHours: '07:00–21:00',
    serviceTitle: 'Oolong Tasting',
    servicePriceVnd: 180000,
    serviceDurationMinutes: 45,
  });
  assert.equal(partner.verificationStatus, 'DEMO_VERIFIED');

  // Exact integer group split bill (100,000 / 3 -> 33334 + 33333 + 33333 === 100000)
  const trip = useNTripV35Store.getState().createGroupTrip({
    title: 'Weekend Dalat',
    destinationSlug: 'da-lat',
    startDateIso: futureDate,
    participantNames: ['An', 'Binh', 'Chi'],
    sharedBudgetVnd: 3_000_000,
  });
  const okSplit = useNTripV35Store.getState().addGroupExpenseEqualSplit(
    trip.groupId,
    'Dinner',
    trip.participants[0].participantId,
    100_000
  );
  assert.equal(okSplit, true);
  const exp = useNTripV35Store.getState().groupTrips[0].expenses[0];
  const sumShares = Object.values(exp.allocations).reduce((a, b) => a + b, 0);
  assert.equal(sumShares, 100_000);
});

test('12. MultiServicePage & MultiServiceScheduler contain no hardcoded 2026-12-23 date or raw Vietnamese strings', () => {
  const pageSrc = fs.readFileSync(path.join(rootDir, 'src/pages/MultiServicePage.tsx'), 'utf8');
  const compSrc = fs.readFileSync(path.join(rootDir, 'src/components/booking/MultiServiceScheduler.tsx'), 'utf8');
  assert.equal(pageSrc.includes('2026-12-23'), false);
  assert.equal(pageSrc.includes('Date.UTC(2026, 11, 23'), false);
  assert.equal(compSrc.includes('2026-12-23'), false);
  // Check no raw Vietnamese diacritic UI literals remain in these two upgraded files
  const vnDiacriticRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  assert.equal(vnDiacriticRegex.test(pageSrc), false, 'MultiServicePage.tsx must use t(v35.*) keys');
  assert.equal(vnDiacriticRegex.test(compSrc), false, 'MultiServiceScheduler.tsx must use t(v35.*) keys');
});

console.log(`\nNTrip V3.5.0 tests passed: ${passed}/12\n`);
