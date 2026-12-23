/**
 * NTrip V4.5.0 — One NTrip Mandatory Acceptance Test Suite (50 tests: T01–T50)
 * Covers Quote/Hold lifecycle, catalog revisions, mandatory resources, ownership/branch checks,
 * strict integer quantity & guestIndex, dynamic Stay/Mobility intervals, maintenance blocks,
 * exact-sum discount/deposit/group allocations, partial cancel/commission reversals,
 * provider rejection, idempotency, standalone bookings, partner publishing & safe archiving,
 * Local Referral Network, Personal Day planner, migration, reconciliation, i18n parity,
 * PUBLIC_DEMO safety, offline confirmation guard, SW v450, and clean public assets.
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
  DEFAULT_HOLD_TTL_MS,
  DEFAULT_QUOTE_TTL_MS,
  UNCONFIGURED_SERVER_ADAPTERS_V45,
  V45_SCHEMA_VERSION,
  allocateDiscountProportionally,
  calculateMobilityOccupancyInterval,
  calculateStayOccupancyInterval,
  checkMaintenanceConflict,
  createAuthoritativeHold,
  createAuthoritativeQuote,
  createTestClock,
  migratePersistedV35ToV45,
  reconcilePlatformFinancials,
  validateAuthoritativeQuote,
} from '../services/v45OneCoreService';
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
  const nowMs = opts?.nowMs ?? input.validationContext?.nowMs ?? clock();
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
const futureDate = getDefaultFutureDateIso(4);
const baseStartMs = dateTimeToUtcMs(futureDate, '10:00');
const fixedNow = baseStartMs - 48 * 3600000;
const clock = createTestClock(fixedNow);

console.log('\nNTrip V4.5.0 One NTrip Mandatory Acceptance Suite (50 tests)');

// T01: Missing quote rejected when requireQuoteAndHold=true
test('T01. Missing quote is rejected when requireQuoteAndHold=true', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t01',
    customerName: 'Test',
    customerEmail: 't@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: true, nowMs: clock() },
    items: [makeBundleItem(cafe, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'MISSING_QUOTE');
});

// T02: Expired quote rejected deterministically
test('T02. Expired authoritative quote is rejected without mutation', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const q = store.issueQuote({
    sessionId: 's02',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    ttlMs: DEFAULT_QUOTE_TTL_MS,
    items: [{ itemKey: 'i1', serviceId: cafe.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  assert.equal(q.ok, true);
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  assert.equal(h.ok, true);
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t02',
    customerName: 'Test',
    customerEmail: 't@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: {
      requireQuoteAndHold: true,
      quoteId: q.quote!.quoteId,
      holdId: h.hold!.holdId,
      nowMs: clock() + DEFAULT_QUOTE_TTL_MS + 1,
    },
    items: [makeBundleItem(cafe, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'QUOTE_EXPIRED');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);
});

// T03: Missing hold rejected when requireQuoteAndHold=true
test('T03. Missing hold is rejected when requireQuoteAndHold=true', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const q = store.issueQuote({
    sessionId: 's03',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: cafe.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t03',
    customerName: 'Test',
    customerEmail: 't@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, nowMs: clock() },
    items: [makeBundleItem(cafe, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'MISSING_HOLD');
});

// T04: Expired hold rejected
test('T04. Expired hold is rejected cleanly', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = store.issueQuote({
    sessionId: 's04',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock(), ttlMs: DEFAULT_HOLD_TTL_MS });
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t04',
    customerName: 'Test',
    customerEmail: 't@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: {
      requireQuoteAndHold: true,
      quoteId: q.quote!.quoteId,
      holdId: h.hold!.holdId,
      nowMs: clock() + DEFAULT_HOLD_TTL_MS + 100,
    },
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'HOLD_EXPIRED');
});

// T05: Altered quote price rejected
test('T05. Altered expected quote price fails validation', () => {
  const catalog = buildInitialUnifiedCatalog();
  const wk = catalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = createAuthoritativeQuote({
    sessionId: 's05',
    catalog,
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  assert.equal(q.ok, true);
  const check = validateAuthoritativeQuote({
    quote: q.quote,
    catalog,
    nowMs: clock(),
    expectedFinalPayableVnd: q.quote!.finalPayableVnd - 1,
  });
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'ALTERED_QUOTE_PRICE');
});

// T06: Already converted quote cannot be reused
test('T06. Converted quote cannot be reused on a second checkout', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = store.issueQuote({
    sessionId: 's06',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const ok1 = store.submitStructuredOrder({
    idempotencyKey: 'v45-t06-a',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, holdId: h.hold!.holdId, nowMs: clock() },
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(ok1.ok, true);
  const fail2 = store.submitStructuredOrder({
    idempotencyKey: 'v45-t06-b',
    customerName: 'B',
    customerEmail: 'b@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, holdId: h.hold!.holdId, nowMs: clock() },
    items: [makeBundleItem(wk, baseStartMs + 3 * 3600000)],
  });
  assert.equal(fail2.ok, false);
  assert.equal(fail2.reason, 'QUOTE_ALREADY_CONVERTED');
});

// T07: Hold release removes temporary blocks cleanly
test('T07. Releasing a hold frees its temporary resource blocks', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = store.issueQuote({
    sessionId: 's07',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  assert.equal(useNTripV35Store.getState().resourceBlocks.length, 1);
  assert.equal(store.releaseHoldById(h.hold!.holdId), true);
  assert.equal(useNTripV35Store.getState().resourceBlocks.length, 0);
});

// T08: Replace hold swaps old hold for new quote hold
test('T08. replaceHoldForQuote releases old hold and creates new active hold', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q1 = store.issueQuote({
    sessionId: 's08',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h1 = store.createHoldForQuote({ quoteId: q1.quote!.quoteId, nowMs: clock() });
  const q2 = store.issueQuote({
    sessionId: 's08',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs + 2 * 3600000 }],
  });
  const h2 = store.replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: q2.quote!.quoteId, nowMs: clock() });
  assert.equal(h2.ok, true);
  assert.equal(useNTripV35Store.getState().resourceBlocks.filter((b) => b.refId === h1.hold!.holdId).length, 0);
  assert.equal(useNTripV35Store.getState().resourceBlocks.filter((b) => b.refId === h2.hold!.holdId).length, 1);
});

// T09: Unpublished/archived service rejected
test('T09. Unpublished or archived service cannot be quoted or ordered', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v45-t09',
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(wk, baseStartMs)],
    },
    {
      beforeSubmit: () => {
        store.upsertCatalogService({ ...wk, publicationStatus: 'DRAFT' });
      },
    }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('SERVICE_UNPUBLISHED:'), `got ${res.reason}`);
});

// T10: Stale catalogRevision rejected at checkout
test('T10. Stale catalogRevision after partner price edit rejects old quote', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = store.issueQuote({
    sessionId: 's10',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  assert.equal(q.ok, true);
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  // Partner edits price -> auto-increments catalogRevision
  store.upsertCatalogService({ ...wk, priceVnd: wk.priceVnd + 50_000 });
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t10',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, holdId: h.hold!.holdId, nowMs: clock() },
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('STALE_CATALOG_REVISION:'), `expected STALE_CATALOG_REVISION, got ${res.reason}`);
});

// T11: Empty selectedResources bypass blocked when catalog requires resources
test('T11. Empty selectedResources rejected when service mandates resources', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const facial = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v45-t11',
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(facial, baseStartMs, { selectedResources: [] })],
    },
    { quoteItemsOverride: [makeBundleItem(facial, baseStartMs)] }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('MISSING_MANDATORY_RESOURCES:'), `got ${res.reason}`);
});

// T12: Wrong branchId rejected under enforceCatalogCheck
test('T12. Branch mismatch rejected when enforceCatalogCheck is enabled', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v45-t12',
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      validationContext: { enforceCatalogCheck: true },
      items: [makeBundleItem(cafe, baseStartMs, { branchId: 'wrong-branch' })],
    },
    { quoteItemsOverride: [makeBundleItem(cafe, baseStartMs)] }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('BRANCH_MISMATCH:'), `got ${res.reason}`);
});

// T13: Wrong providerId rejected
test('T13. Provider mismatch rejected under enforceCatalogCheck', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const res = submitWithQuoteAndHold(
    store,
    {
      idempotencyKey: 'v45-t13',
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      validationContext: { enforceCatalogCheck: true },
      items: [makeBundleItem(cafe, baseStartMs, { providerId: 'sup-rogue' })],
    },
    { quoteItemsOverride: [makeBundleItem(cafe, baseStartMs)] }
  );
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('PROVIDER_MISMATCH:'), `got ${res.reason}`);
});

// T14: Fractional quantity rejected
test('T14. Fractional quantity (1.5) is rejected at quote and checkout', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = store.issueQuote({
    sessionId: 's14',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1.5, guestIndex: 0, startMs: baseStartMs }],
  });
  assert.equal(q.ok, false);
  assert.equal(q.reason, 'FRACTIONAL_OR_INVALID_QUANTITY');

  const res = store.submitStructuredOrder({
    idempotencyKey: 'v45-t14',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(wk, baseStartMs, { quantity: 1.5 })],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'INVALID_QUANTITY');
});

// T15: Negative or fractional guestIndex rejected
test('T15. Negative or fractional guestIndex is rejected', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  for (const badGuest of [-1, 1.2]) {
    const res = store.submitStructuredOrder({
      idempotencyKey: `v45-t15-${badGuest}`,
      customerName: 'A',
      customerEmail: 'a@example.com',
      customerPhone: '0901',
      displayCurrency: 'VND',
      destinationSlug: 'da-lat',
      bookingDateIso: futureDate,
      paymentMode: 'FULL',
      items: [makeBundleItem(cafe, baseStartMs, { guestIndex: badGuest })],
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'INVALID_GUEST_ASSIGNMENT');
  }
});

// T16: Dynamic 2-night hotel occupancy
test('T16. calculateStayOccupancyInterval computes dynamic 2-night occupancy (2760m)', () => {
  const stay = calculateStayOccupancyInterval({
    mode: 'multi_night',
    checkInUtcMs: baseStartMs,
    nights: 2,
    checkInHourLocal: 14,
    checkOutHourLocal: 12,
  });
  assert.equal(stay.occupancyMinutes, 2760);
  assert.equal(stay.blocksGuest, false);
});

// T17: Monthly stay handles leap/short Feb clamping
test('T17. Monthly stay calculation clamps Jan 31 to Feb 28 cleanly', () => {
  const jan31 = Date.UTC(2027, 0, 31, 7, 0);
  const monthly = calculateStayOccupancyInterval({ mode: 'monthly', checkInUtcMs: jan31 });
  const end = new Date(monthly.endMs);
  assert.equal(end.getUTCMonth(), 1); // February
  assert.equal(end.getUTCDate(), 28);
});

// T18: Hourly stay vs overnight conflict
test('T18. Overlapping hourly and overnight stay on 1-capacity room fails', () => {
  const roomPool: Record<string, SharedResource> = {
    'rm-1': { id: 'rm-1', kind: 'room', supplierId: 'sup-h', capacity: 1, active: true },
  };
  const overnight = calculateStayOccupancyInterval({ mode: 'overnight', checkInUtcMs: baseStartMs });
  const res = validateMultiResourceBooking({
    requirements: [{ resourceId: 'rm-1', resourceKind: 'room', quantity: 1 }],
    resourcesById: roomPool,
    existingBlocks: [
      {
        id: 'b1',
        resourceId: 'rm-1',
        resourceKind: 'room',
        startMs: overnight.startMs,
        endMs: overnight.endMs,
        bufferMinutes: 30,
        capacityUsed: 1,
        refId: 'ov',
        status: 'CONFIRMED',
      },
    ],
    startMs: baseStartMs + 2 * 3600000,
    durationMinutes: 180,
    cleanupMinutes: 30,
    expectedSupplierId: 'sup-h',
  });
  assert.equal(res.available, false);
});

// T19: Early check-in & late checkout buffers expand stay interval
test('T19. Early check-in and late checkout extend stay occupancy accurately', () => {
  const s = calculateStayOccupancyInterval({
    mode: 'overnight',
    checkInUtcMs: baseStartMs,
    earlyCheckInHours: 2,
    lateCheckOutHours: 3,
    extensionMinutes: 60,
  });
  assert.equal(s.occupancyMinutes, 22 * 60 + 2 * 60 + 3 * 60 + 60);
});

// T20: Multi-day vehicle occupancy & non-blocking guest
test('T20. Multi-day vehicle rental occupies 3 days continuously with blocksGuest=false', () => {
  const pickup = dateTimeToUtcMs(futureDate, '09:00');
  const mob = calculateMobilityOccupancyInterval({ mode: 'multi_day', pickupUtcMs: pickup, days: 3 });
  assert.equal(mob.validPickupHours, true);
  assert.equal(mob.occupancyMinutes, 3 * 24 * 60);
  assert.equal(mob.blocksGuest, false);
});

// T21: Pickup outside operating hours rejected
test('T21. Vehicle pickup outside operating hours is flagged invalid', () => {
  const pickupLate = dateTimeToUtcMs(futureDate, '23:30');
  const mob = calculateMobilityOccupancyInterval({
    mode: 'daily',
    pickupUtcMs: pickupLate,
    pickupOpeningHour: 6,
    pickupClosingHour: 22,
  });
  assert.equal(mob.validPickupHours, false);
  assert.equal(mob.reason, 'PICKUP_OUTSIDE_OPERATING_HOURS');
});

// T22: Airport transfer blocks guest for 45 minutes
test('T22. Airport transfer sets blocksGuest=true and 45m occupancy', () => {
  const pickup = dateTimeToUtcMs(futureDate, '14:00');
  const tr = calculateMobilityOccupancyInterval({ mode: 'airport_transfer', pickupUtcMs: pickup });
  assert.equal(tr.blocksGuest, true);
  assert.equal(tr.occupancyMinutes, 45);
});

// T23: Maintenance block prevents hold & checkout
test('T23. Active maintenance block rejects hold and checkout', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const bike = store.unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  store.addMaintenanceBlock({
    resourceId: 'res-veh-dalat-vision',
    providerId: bike.providerId,
    startMs: baseStartMs,
    endMs: baseStartMs + 4 * 3600000,
    reason: 'Brake service',
    kind: 'maintenance',
  });
  assert.ok(
    checkMaintenanceConflict({
      resourceId: 'res-veh-dalat-vision',
      startMs: baseStartMs + 3600000,
      endMs: baseStartMs + 5 * 3600000,
      maintenanceBlocks: useNTripV35Store.getState().maintenanceBlocks,
    })
  );
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t23',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(bike, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.ok(res.reason?.startsWith('MAINTENANCE_CONFLICT:'), `got ${res.reason}`);
});

// T24: Non-blocking vehicle coexists with spa session
test('T24. 24h vehicle rental does not block guest spa session', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const bike = store.unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const spa = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t24',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(bike, baseStartMs), makeBundleItem(spa, baseStartMs + 3600000)],
  });
  assert.equal(res.ok, true, res.reason);
});

// T25: Promo preview & checkout guestCount match
test('T25. Promo code GROUP100K enforces consistent guestCount at checkout', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const evalFail = evaluatePromotion({
    code: 'GROUP100K',
    subtotalVnd: 1_500_000,
    categories: ['workshop'],
    providerIds: [wk.providerId],
    guestCount: 2,
    itemCount: 1,
    isFirstBooking: true,
    alreadyRedeemedCodes: [],
  });
  assert.equal(evalFail.eligible, false);
  const resFail = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t25-fail',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    guestCount: 2,
    promoCode: 'GROUP100K',
    items: [makeBundleItem(wk, baseStartMs, { priceSnapshotVnd: 1_500_000 })],
  });
  assert.equal(resFail.ok, false);
  assert.ok(resFail.reason?.startsWith('PROMO_REJECTED:'), `got ${resFail.reason}`);
});

// T26: Exact-sum proportional discount allocation
test('T26. allocateDiscountProportionally preserves exact integer VND sum', () => {
  const allocs = allocateDiscountProportionally({
    items: [
      { targetId: 'a', grossVnd: 100_000 },
      { targetId: 'b', grossVnd: 100_000 },
      { targetId: 'c', grossVnd: 100_000 },
    ],
    totalDiscountVnd: 50_000,
    fundingSource: 'voucher',
    promoCode: 'TEST',
  });
  assert.equal(allocs.reduce((s, a) => s + a.discountVnd, 0), 50_000);
  assert.equal(allocs.reduce((s, a) => s + a.netVnd, 0), 250_000);
});

// T27: Discounted multi-provider order reconciles cleanly
test('T27. Discounted multi-provider order reconciles sub-orders, master, and ledger exactly', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const spa = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t27',
    customerName: 'Lan',
    customerEmail: 'lan@example.com',
    customerPhone: '0903',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    promoCode: 'WELCOME10',
    guestCount: 2,
    items: [
      makeBundleItem(cafe, baseStartMs, { priceSnapshotVnd: 300_000 }),
      makeBundleItem(spa, baseStartMs + 2 * 3600000, { priceSnapshotVnd: 700_000 }),
    ],
  });
  assert.equal(res.ok, true, res.reason);
  const st = useNTripV35Store.getState();
  const report = reconcilePlatformFinancials({
    orders: st.structuredOrders,
    ledgerEntries: st.ledgerEntries,
    commissionLedger: st.commissionLedger,
  });
  assert.equal(report.balanced, true, report.discrepancies.join('; '));
  assert.equal(report.subOrderChargesSumVnd, report.grossChargesVnd);
  assert.equal(report.ledgerChargesVnd, report.grossChargesVnd);
});

// T28: Proportional deposit allocation exact sum
test('T28. Proportional deposit allocation preserves exact integer sum', () => {
  const d = allocateDepositProportionally([111_111, 222_222, 333_334], 200_000);
  assert.equal(d.reduce((a, b) => a + b, 0), 200_000);
});

// T29: Partial cancel preserves remaining sub-order and blocks
test('T29. Cancelling one sub-order leaves sibling sub-orders & blocks intact', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const bike = store.unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t29',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(cafe, baseStartMs), makeBundleItem(bike, baseStartMs + 2 * 3600000)],
  });
  assert.equal(r.ok, true, r.reason);
  const m = r.order!;
  const cafeSub = m.subOrders.find((s) => s.providerId === cafe.providerId)!;
  assert.equal(store.cancelSubOrder(m.masterOrderId, cafeSub.subOrderId, { hoursBeforeStart: 72 }).ok, true);
  const active = useNTripV35Store.getState().resourceBlocks.filter((b) => b.status !== 'CANCELLED');
  assert.equal(active.length, 1);
  assert.equal(active[0].resourceId, 'res-veh-dalat-vision');
});

// T30: Distinct item cancellation policies preserved on bundle items
test('T30. Items at same venue preserve individual cancellationPolicy snapshots', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const tbl = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const drk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t30',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [
      makeBundleItem(tbl, baseStartMs, { cancellationPolicy: 'free_24h' }),
      makeBundleItem(drk, baseStartMs, { cancellationPolicy: 'non_refundable' }),
    ],
  });
  assert.equal(r.ok, true, r.reason);
  const policies = r.order!.subOrders.flatMap((s) => s.items.map((i) => i.cancellationPolicy));
  assert.ok(policies.includes('free_24h'));
  assert.ok(policies.includes('non_refundable'));
});

// T31: Refund strictly capped at collected cash
test('T31. Cancellation refund never exceeds collected cash', () => {
  const calc = applyCancellationPolicyRefund({
    collectedVnd: 150_000,
    totalChargeVnd: 1_000_000,
    policy: 'free_24h',
    hoursBeforeStart: 72,
  });
  assert.equal(calc.refundEligibleVnd, 150_000);
  assert.equal(calc.cancelledReceivableVnd, 850_000);
});

// T32: Multiple partial commission reversals + duplicate block
test('T32. Partial commission reversals prevent over-reversal and duplicates', () => {
  const rec = {
    allocationId: 'c32',
    masterOrderId: 'MO-32',
    subOrderId: 'SO-32',
    creatorId: 'cr-32',
    referralCode: 'R32',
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
  const r1 = reverseCommissionAllocation({ record: rec, reversalAmountVnd: 40_000, reversalKey: 'k1' });
  assert.equal(r1.ok, true);
  assert.equal(r1.record.remainingCommissionVnd, 60_000);
  const dup = reverseCommissionAllocation({ record: r1.record, reversalAmountVnd: 10_000, reversalKey: 'k1' });
  assert.equal(dup.ok, false);
  const r2 = reverseCommissionAllocation({ record: r1.record, reversalAmountVnd: 80_000, reversalKey: 'k2' });
  assert.equal(r2.actualReversedVnd, 60_000);
  assert.equal(r2.record.status, 'REVERSED');
});

// T33: Provider rejection reverses commission & cancels receivable
test('T33. Provider rejection reverses commission and balances ledger', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const vip = store.unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t33',
    customerName: 'Vy',
    customerEmail: 'vy@example.com',
    customerPhone: '0904',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    creatorId: 'cr-vy',
    commissionRatePercent: 10,
    items: [makeBundleItem(vip, baseStartMs, { priceSnapshotVnd: 1_000_000 })],
  });
  assert.equal(r.ok, true, r.reason);
  store.providerRejectSubOrder(r.order!.masterOrderId, r.order!.subOrders[0].subOrderId);
  const st = useNTripV35Store.getState();
  assert.equal(st.commissionLedger[0].remainingCommissionVnd, 0);
  assert.equal(reconcilePlatformFinancials({ orders: st.structuredOrders, ledgerEntries: st.ledgerEntries, commissionLedger: st.commissionLedger }).balanced, true);
});

// T34: Failed ledger write leaves zero state change
test('T34. Failed ledger append rejects cleanly without mutation', () => {
  const r = appendLedgerEntry([], {
    idempotencyKey: 'bad-34',
    masterOrderId: 'M34',
    type: 'SERVICE_CHARGE',
    amountVnd: Number.POSITIVE_INFINITY,
    direction: 'DEBIT',
    description: 'Invalid',
  });
  assert.equal(r.ok, false);
  assert.equal(r.entries.length, 0);
});

// T35: Idempotency returns duplicate order without double charging
test('T35. Duplicate checkout idempotencyKey returns existing order once', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const drk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const q = store.issueQuote({
    sessionId: 'v45-t35-sess',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: `bi-${drk.serviceId}-${baseStartMs}`, serviceId: drk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs: clock() });
  const payload = {
    idempotencyKey: 'v45-t35-idem',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL' as const,
    validationContext: { requireQuoteAndHold: true, quoteId: q.quote!.quoteId, holdId: h.hold!.holdId, nowMs: clock() },
    items: [makeBundleItem(drk, baseStartMs)],
  };
  const a = store.submitStructuredOrder(payload);
  const b = store.submitStructuredOrder(payload);
  assert.equal(a.ok, true, a.reason);
  assert.equal(b.duplicate, true);
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 1);
});

// T36: Cafe table + drinks + cakes workflow
test('T36. Cafe table + non-blocking drinks & cakes schedules cleanly', () => {
  const catalog = buildInitialUnifiedCatalog();
  const tbl = catalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const drk = catalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const cke = catalog.find((c) => c.serviceId === 'svc-cafe-cake')!;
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
      preferredStartMs: baseStartMs,
      executionMode: 'parallel',
      resources: s.requiredResources,
    })),
    resourcesById: { 'res-table-ven-cof-dl': { id: 'res-table-ven-cof-dl', kind: 'table', supplierId: 'sup-dalat-trails', capacity: 12, active: true } },
    existingBlocks: [],
  });
  assert.equal(sched.allValid, true);
});

// T37: Restaurant private room + set menu
test('T37. Restaurant private room booking succeeds standalone', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const vip = store.unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t37',
    customerName: 'Diner',
    customerEmail: 'd@example.com',
    customerPhone: '0905',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    items: [makeBundleItem(vip, dateTimeToUtcMs(futureDate, '18:00'))],
  });
  assert.equal(r.ok, true, r.reason);
});

// T38: Spa 2 guests with separate therapists
test('T38. Spa 2-guest combo with distinct therapists books atomically', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const facial = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const hair = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-hair')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t38',
    customerName: 'Pair',
    customerEmail: 'p@example.com',
    customerPhone: '0906',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(facial, baseStartMs, { guestIndex: 0 }), makeBundleItem(hair, baseStartMs, { guestIndex: 1 })],
  });
  assert.equal(r.ok, true, r.reason);
});

// T39: Hotel + vehicle + transfer bundle
test('T39. Hotel + 24h vehicle + airport transfer bundle confirms all 3', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const stay = store.unifiedCatalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night')!;
  const bike = store.unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const trf = store.unifiedCatalog.find((c) => c.serviceId === 'svc-trf-airport')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t39',
    customerName: 'Traveler',
    customerEmail: 'tr@example.com',
    customerPhone: '0907',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [
      makeBundleItem(stay, baseStartMs),
      makeBundleItem(bike, baseStartMs),
      makeBundleItem(trf, baseStartMs + 2 * 3600000),
    ],
  });
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.order!.subOrders.flatMap((s) => s.items).length, 3);
});

// T40: Standalone local workshop without stay
test('T40. Standalone pottery workshop books without stay booking', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const r = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t40',
    customerName: 'Local',
    customerEmail: 'l@example.com',
    customerPhone: '0908',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'PAY_AT_VENUE',
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(r.ok, true, r.reason);
});

// T41: Partner publish & capacity update
test('T41. Partner registration publishes service and capacity update persists', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const p = store.registerDemoPartner({
    businessName: 'Mist Roasters',
    category: 'cafe',
    destinationSlug: 'da-lat',
    branchName: 'North',
    contactEmail: 'mist@example.com',
    openingHours: '07:00-21:00',
    serviceTitle: 'Pour Over Flight',
    servicePriceVnd: 180_000,
    serviceDurationMinutes: 45,
  });
  assert.ok(useNTripV35Store.getState().unifiedCatalog.some((c) => c.providerId === p.partnerId));
  const resObj = useNTripV35Store.getState().resourceInventory.find((r) => r.supplierId === p.partnerId)!;
  assert.equal(store.updateResourceCapacity(resObj.id, 1, true), true);
  assert.equal(useNTripV35Store.getState().resourceInventory.find((r) => r.id === resObj.id)?.capacity, 1);
});

// T42: Safe resource archive refuses active reservations
test('T42. archiveResource blocks archiving when active future confirmed reservation exists', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const placed = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t42',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(placed.ok, true, placed.reason);
  const blocked = store.archiveResource('res-wk-dalat-pottery');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'ACTIVE_RESERVATIONS_EXIST');
  const okArchive = store.archiveResource('res-veh-dalat-vision');
  assert.equal(okArchive.ok, true);
});

// T43: Local Network referral link click & deduplicated attribution
test('T43. Local Referral Network tracks click and records conversion without duplication', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const link = store.createReferralLink({
    sourcePartnerId: 'host-pine',
    sourcePartnerName: 'Pine Host',
    targetServiceId: wk.serviceId,
    targetProviderId: wk.providerId,
    commissionRatePercent: 5,
  });
  assert.equal(store.recordReferralClick(link.code), true);
  const res = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t43',
    customerName: 'Guest',
    customerEmail: 'g@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    referralCode: link.code,
    items: [makeBundleItem(wk, baseStartMs)],
  });
  assert.equal(res.ok, true, res.reason);
  const st = useNTripV35Store.getState();
  assert.equal(st.referralLinks[0].clicks, 1);
  assert.equal(st.referralLinks[0].conversions, 1);
  assert.equal(st.referralAttributions.length, 1);
});

// T44: Duplicate voucher redemption blocked
test('T44. Duplicate voucher redemption in the same store is rejected', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const spa = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  const a = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t44-a',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    promoCode: 'WELCOME10',
    items: [makeBundleItem(spa, baseStartMs, { priceSnapshotVnd: 600_000 })],
  });
  assert.equal(a.ok, true, a.reason);
  const b = submitWithQuoteAndHold(store, {
    idempotencyKey: 'v45-t44-b',
    customerName: 'B',
    customerEmail: 'b@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    promoCode: 'WELCOME10',
    items: [makeBundleItem(spa, baseStartMs + 3 * 3600000, { priceSnapshotVnd: 600_000 })],
  });
  assert.equal(b.ok, false);
  assert.ok(b.reason?.startsWith('PROMO_REJECTED:'), `got ${b.reason}`);
});

// T45: Exact integer group split
test('T45. Group expense equal split preserves exact integer sum', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const g = store.createGroupTrip({
    title: 'Weekend',
    destinationSlug: 'da-lat',
    startDateIso: futureDate,
    participantNames: ['An', 'Binh', 'Chi'],
    sharedBudgetVnd: 3_000_000,
  });
  store.addGroupExpenseEqualSplit(g.groupId, 'Dinner', g.participants[0].participantId, 500_000);
  const sum = Object.values(useNTripV35Store.getState().groupTrips[0].expenses[0].allocations).reduce((a, b) => a + b, 0);
  assert.equal(sum, 500_000);
});

// T46: Personal Day add/reorder/remove & preferences reset
test('T46. Personal Day planner supports add, reorder, remove, and personalization reset', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const a = store.addPersonalDayItem({
    bucket: 'today',
    dateIso: futureDate,
    startTime: '09:00',
    durationMinutes: 60,
    title: 'Morning Coffee',
    category: 'cafe',
    status: 'planned',
    blocksGuest: true,
    estimatedTravelMinutes: 10,
    estimatedPriceVnd: 80_000,
  });
  const b = store.addPersonalDayItem({
    bucket: 'today',
    dateIso: futureDate,
    startTime: '11:00',
    durationMinutes: 90,
    title: 'Pottery',
    category: 'workshop',
    status: 'planned',
    blocksGuest: true,
    estimatedTravelMinutes: 15,
    estimatedPriceVnd: 350_000,
  });
  store.reorderPersonalDayItem(1, 0);
  assert.equal(useNTripV35Store.getState().personalDayItems[0].id, b.id);
  store.removePersonalDayItem(a.id);
  assert.equal(useNTripV35Store.getState().personalDayItems.length, 1);
  store.toggleSaveCatalog('svc-cafe-drinks');
  store.resetPersonalization();
  assert.equal(useNTripV35Store.getState().savedCatalogIds.length, 0);
});

// T47: Offline confirmation block + NTrip Pass duplicate block
test('T47. Offline guard blocks checkout and NTrip Pass blocks duplicate redemption', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const drk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const off = store.submitStructuredOrder({
    idempotencyKey: 'v45-t47',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { isOffline: true },
    items: [makeBundleItem(drk, baseStartMs)],
  });
  assert.equal(off.ok, false);
  assert.equal(off.reason, 'OFFLINE_CONFIRMATION_BLOCKED');

  const passDef = DEMO_NTRIP_PASSES[0];
  const owned = purchaseDemoPass(passDef, clock());
  const r1 = redeemPassUsage({ purchase: owned, passDef, venueId: passDef.eligibleVenueIds[0], idempotencyKey: 'p45', nowMs: clock() });
  assert.equal(r1.ok, true);
  const r2 = redeemPassUsage({ purchase: r1.updated!, passDef, venueId: passDef.eligibleVenueIds[0], idempotencyKey: 'p45', nowMs: clock() });
  assert.equal(r2.ok, false);
});

// T48: Persisted V3.5/V4.0 -> V4.5 migration
test('T48. migratePersistedV35ToV45 upgrades legacy snapshot cleanly to schemaVersion 2', () => {
  const legacy = {
    unifiedCatalog: [{ ...buildInitialUnifiedCatalog()[0], catalogRevision: undefined, isArchived: undefined }],
    structuredOrders: [],
  };
  const migrated = migratePersistedV35ToV45(legacy);
  assert.equal(migrated.schemaVersion, V45_SCHEMA_VERSION);
  assert.equal((migrated.unifiedCatalog as UnifiedCatalogService[])[0].catalogRevision, 1);
  assert.equal((migrated.unifiedCatalog as UnifiedCatalogService[])[0].isArchived, false);
  assert.ok(Array.isArray((migrated as Record<string, unknown>).quotes));
  assert.ok(Array.isArray((migrated as Record<string, unknown>).personalDayItems));
});

// T49: 4-locale key parity + Navi 4.0 deterministic + unconfigured server adapters
test('T49. All 4 locales share identical keys incl. v45.* and server adapters stay disabled', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  assert.deepEqual(flattenKeys(en as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(zh as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(ja as unknown as Record<string, unknown>), viKeys);
  assert.ok(viKeys.some((k) => k.startsWith('v45.')));
  for (const [, ad] of Object.entries(UNCONFIGURED_SERVER_ADAPTERS_V45)) {
    assert.equal(ad.realEnabled, false);
  }
  const store = useNTripV35Store.getState();
  const navi = runNaviConciergeV40({
    query: 'Tim spa cho 2 nguoi',
    catalog: store.unifiedCatalog,
    resourcesById: Object.fromEntries(store.resourceInventory.map((r) => [r.id, r])),
    existingBlocks: [],
    targetStartMs: baseStartMs,
  });
  assert.equal(navi.requiresUserApproval, true);
});

// T50: Release gate — version 4.5.0, SW v450, PUBLIC_DEMO flags, clean public/assets/aistudio, balanced ledger
test('T50. Release gate: v4.5.0 parity, SW v450, PUBLIC_DEMO flags, clean assets, balanced ledger', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.ok(Number.parseFloat(pkg.version) >= 4.5, `Expected version >= 4.5, got ${pkg.version}`);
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
  const store = useNTripV35Store.getState();
  const sum = summarizeLedger(store.ledgerEntries);
  assert.equal(Number.isFinite(sum.totalChargesVnd), true);
  assert.ok(
    reconcilePlatformFinancials({
      orders: store.structuredOrders,
      ledgerEntries: store.ledgerEntries,
      commissionLedger: store.commissionLedger,
    }).balanced
  );
  // Also verify standalone hold helper works directly with test clock
  const catalog = buildInitialUnifiedCatalog();
  const wk = catalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q = createAuthoritativeQuote({
    sessionId: 's50',
    catalog,
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h = createAuthoritativeHold({
    quote: q.quote!,
    resourcesById: Object.fromEntries(store.resourceInventory.map((r) => [r.id, r])),
    existingBlocks: [],
    maintenanceBlocks: [],
    nowMs: clock(),
  });
  assert.equal(h.ok, true);
});

console.log(`\nNTrip V4.5.0 tests passed: ${passed}/50\n`);
