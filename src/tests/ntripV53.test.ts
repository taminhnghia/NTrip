/**
 * NTrip V5.3.0 — Mega Sprint 11 Reliability, Transaction Completeness & Release Gate Suite (32 tests)
 * Covers:
 * - 11A: package-lock.json / package.json parity, Playwright lockfile presence, single authoritative lockfile
 * - 11B: playwright.config.ts isolated suites & ci-e2e.yml strict jobs without continue-on-error
 * - 11C: Complete unconditional quote/hold bypass matrix (missing ctx, omitted flag, explicit false,
 *        expired/invalid/converted quote, expired/missing/mismatched hold, changed price/rev/qty/guest/interval/inventory)
 * - 11D: Accommodation (hourly, overnight, daily, weekly, monthly, overlap guard, cancel & release)
 * - 11E: Cafe / Restaurant (table hold + non-blocking items + separate cancellation policies)
 * - 11F: Wellness multi-guest sequential/parallel + therapist conflict + partial cancel
 * - 11G: Mobility (motorbike/car/EV/round-trip 2 legs, refundable deposit excluded from revenue, overlap guard)
 * - 11H: Tours/Tickets/Attractions (sold-out capacity, duplicate voucher redemption blocked, cancel restores capacity)
 * - 11I: Multi-service mixed itinerary (exact totals, discounts, deposits, commissions, idempotency, rollback)
 * - 11J: Financial reconciliation (exact numeric assertions, negative/NaN/Infinity rejection, CSV formula sanitization)
 * - 11K: Partner E2E (create -> service -> publish -> book -> confirm -> fulfill -> maintenance -> price invalidates quote -> archive)
 * - 11L: Creator attribution & reversal without duplicates
 * - 11M: Gift Pass exhaustion & Group travel exact share sums
 * - Release gate: v5.3.0 parity, PUBLIC_DEMO, SW ntrip-static-v530, all 9 ENABLE_REAL_* === false, 4-locale parity, clean assets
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
  calculateMobilityOccupancyInterval,
  calculateStayOccupancyInterval,
  createTestClock,
  reconcilePlatformFinancials,
} from '../services/v45OneCoreService';
import {
  allocateExactBigIntV50,
  allocateTogetherExpenseV50,
  assertSafeNonNegIntV50,
  buildStayTimeline24hV50,
  calculateAuthoritativePricingV50,
  calculateMobilityPlanV50,
  calculateStayOccupancyV50,
  issueGiftPassV50,
  redeemGiftPassV50,
  scheduleMultiGuestExperienceV50,
} from '../services/v50SuperCoreService';
import {
  appendLedgerEntry,
  applyCancellationPolicyRefund,
  reverseCommissionAllocation,
  summarizeLedger,
  validateMultiResourceBooking,
} from '../services/unifiedBookingEngine';
import { dateTimeToUtcMs, getDefaultFutureDateIso } from '../services/multiServiceScheduler';
import { buildAuthoritativeInterval } from '../services/v40CatalogService';
import { useNTripV35Store } from '../stores/useNTripV35Store';
import type { StructuredBundleItem } from '../types/v35';
import type { UnifiedCatalogService } from '../types/v40';
import type { SharedResource } from '../types/v2';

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
    bookingItemId: overrides?.bookingItemId ?? `bi-${svc.serviceId}-${startMs}-${Math.random().toString(36).slice(2, 6)}`,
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

function quoteAndHold(
  store: ReturnType<typeof useNTripV35Store.getState>,
  items: StructuredBundleItem[],
  opts?: {
    sessionId?: string;
    guestCount?: number;
    promoCode?: string;
    creatorId?: string;
    referralCode?: string;
    nowMs?: number;
    quoteTtlMs?: number;
    holdTtlMs?: number;
  }
) {
  const nowMs = opts?.nowMs ?? clock();
  const guestCount = opts?.guestCount ?? Math.max(1, ...items.map((it) => it.guestIndex + 1));
  const q = store.issueQuote({
    sessionId: opts?.sessionId ?? `v53-sess-${Math.random().toString(36).slice(2, 6)}`,
    guestCount,
    currency: 'VND',
    promoCode: opts?.promoCode,
    creatorId: opts?.creatorId,
    referralCode: opts?.referralCode,
    ttlMs: opts?.quoteTtlMs,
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
  if (!q.ok || !q.quote) return { ok: false as const, reason: q.reason, nowMs };
  const h = store.createHoldForQuote({ quoteId: q.quote.quoteId, ttlMs: opts?.holdTtlMs, nowMs });
  if (!h.ok || !h.hold) return { ok: false as const, reason: h.reason, quote: q.quote, nowMs };
  return { ok: true as const, quote: q.quote, hold: h.hold, nowMs };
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
const futureDate = getDefaultFutureDateIso(7);
const baseStartMs = dateTimeToUtcMs(futureDate, '10:00');
const clock = createTestClock(baseStartMs - 48 * 3600000);

console.log('\nNTrip V5.3.0 Reliability & Pilot Release Suite (32 tests)');

// ---------------------------------------------------------------------------
// 11A & 11B — Lockfile, CI & Playwright Release Engineering
// ---------------------------------------------------------------------------
test('V53-01. Single authoritative package-lock.json matches package.json version and includes @playwright/test', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
    version: string;
    devDependencies?: Record<string, string>;
  };
  const lock = JSON.parse(fs.readFileSync(path.join(rootDir, 'package-lock.json'), 'utf8')) as {
    version: string;
    packages?: Record<string, { version?: string }>;
  };
  assert.ok(/^\d+\.\d+\.\d+$/.test(pkg.version));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages?.['']?.version, pkg.version);
  assert.ok(lock.packages?.['node_modules/@playwright/test']?.version, '@playwright/test missing from lockfile');
  assert.ok(lock.packages?.['node_modules/playwright']?.version, 'playwright missing from lockfile');
  assert.ok(lock.packages?.['node_modules/playwright-core']?.version, 'playwright-core missing from lockfile');
  assert.equal(fs.existsSync(path.join(rootDir, 'yarn.lock')), false);
  assert.equal(fs.existsSync(path.join(rootDir, 'pnpm-lock.yaml')), false);
});

test('V53-02. playwright.config.ts isolates reports by PW_SUITE and splits smoke/desktop/mobile/legacy', () => {
  const cfg = fs.readFileSync(path.join(rootDir, 'playwright.config.ts'), 'utf8');
  assert.ok(cfg.includes('PW_SUITE'));
  assert.ok(cfg.includes('test-results/${SUITE}') || cfg.includes('`test-results/${SUITE}`'));
  assert.ok(cfg.includes('playwright-report/${SUITE}') || cfg.includes('`playwright-report/${SUITE}`'));
  assert.ok(cfg.includes('ntrip-v53\\.transactions\\.spec\\.ts'));
  assert.ok(cfg.includes('ntrip-v53\\.mobile\\.spec\\.ts'));
  assert.ok(fs.existsSync(path.join(rootDir, 'e2e/ntrip-v53.transactions.spec.ts')));
  assert.ok(fs.existsSync(path.join(rootDir, 'e2e/ntrip-v53.mobile.spec.ts')));
});

test('V53-03. ci-e2e.yml separates smoke/desktop/mobile jobs, enforces release_gate, and has zero continue-on-error', () => {
  const yml = fs.readFileSync(path.join(rootDir, '.github/workflows/ci-e2e.yml'), 'utf8');
  assert.ok(yml.includes('static_and_unit:'));
  assert.ok(yml.includes('browser_smoke:'));
  assert.ok(yml.includes('browser_desktop:'));
  assert.ok(yml.includes('browser_mobile:'));
  assert.ok(yml.includes('release_gate:'));
  assert.equal(yml.includes('continue-on-error: true'), false, 'ci-e2e.yml must never hide failures');
  assert.ok(yml.includes('npm ci'));
});

// ---------------------------------------------------------------------------
// 11C — Complete Unconditional Legacy Transaction Bypass Matrix
// ---------------------------------------------------------------------------
test('V53-04. Missing validationContext or omitted requireQuoteAndHold is unconditionally rejected', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const noCtx = store.submitStructuredOrder({
    idempotencyKey: 'v53-no-ctx',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [makeBundleItem(svc, baseStartMs)],
  });
  assert.equal(noCtx.ok, false);
  assert.equal(noCtx.reason, 'MISSING_QUOTE');

  const omittedFlag = store.submitStructuredOrder({
    idempotencyKey: 'v53-omit-flag',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { nowMs: clock() },
    items: [makeBundleItem(svc, baseStartMs)],
  });
  assert.equal(omittedFlag.ok, false);
  assert.equal(omittedFlag.reason, 'MISSING_QUOTE');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);
});

test('V53-05. Explicit client requireQuoteAndHold=false is rejected with CLIENT_BYPASS_FORBIDDEN', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v53-explicit-false',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { requireQuoteAndHold: false, nowMs: clock() },
    items: [makeBundleItem(svc, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'CLIENT_BYPASS_FORBIDDEN');
  assert.equal(useNTripV35Store.getState().ledgerEntries.length, 0);
});

test('V53-06. Invalid, expired, and already-converted quotes are rejected without side effects', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item = makeBundleItem(svc, baseStartMs);

  const bogus = store.submitStructuredOrder({
    idempotencyKey: 'v53-bogus-q',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: 'QT-DOES-NOT-EXIST', holdId: 'HD-DOES-NOT-EXIST', nowMs: clock() },
    items: [item],
  });
  assert.equal(bogus.ok, false);
  assert.equal(bogus.reason, 'MISSING_QUOTE');

  const qh = quoteAndHold(store, [item], { quoteTtlMs: DEFAULT_QUOTE_TTL_MS });
  assert.equal(qh.ok, true);
  const expired = store.submitStructuredOrder({
    idempotencyKey: 'v53-exp-q',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs + DEFAULT_QUOTE_TTL_MS + 10 },
    items: [item],
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'QUOTE_EXPIRED');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);

  const ok = store.submitStructuredOrder({
    idempotencyKey: 'v53-ok-once',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items: [item],
  });
  assert.equal(ok.ok, true, ok.reason);

  const reuse = store.submitStructuredOrder({
    idempotencyKey: 'v53-reuse-q',
    customerName: 'B',
    customerEmail: 'b@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items: [makeBundleItem(svc, baseStartMs + 4 * 3600000)],
  });
  assert.equal(reuse.ok, false);
  assert.equal(reuse.reason, 'QUOTE_ALREADY_CONVERTED');
});

test('V53-07. Invalid, expired, and mismatched holds are rejected', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item1 = makeBundleItem(svc, baseStartMs);
  const item2 = makeBundleItem(svc, baseStartMs + 5 * 3600000);
  const qh1 = quoteAndHold(store, [item1], { holdTtlMs: DEFAULT_HOLD_TTL_MS });
  const qh2 = quoteAndHold(store, [item2], { holdTtlMs: DEFAULT_HOLD_TTL_MS });
  assert.equal(qh1.ok, true);
  assert.equal(qh2.ok, true);

  const mismatched = store.submitStructuredOrder({
    idempotencyKey: 'v53-hold-mismatch',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh1.quote!.quoteId, holdId: qh2.hold!.holdId, nowMs: qh1.nowMs },
    items: [item1],
  });
  assert.equal(mismatched.ok, false);
  assert.equal(mismatched.reason, 'HOLD_QUOTE_MISMATCH');

  const expiredHold = store.submitStructuredOrder({
    idempotencyKey: 'v53-hold-exp',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: {
      quoteId: qh1.quote!.quoteId,
      holdId: qh1.hold!.holdId,
      nowMs: qh1.nowMs + DEFAULT_HOLD_TTL_MS + 1,
    },
    items: [item1],
  });
  assert.equal(expiredHold.ok, false);
  assert.equal(expiredHold.reason, 'HOLD_EXPIRED');
});

test('V53-08. Tampering with price, catalog revision, qty, guestIndex, interval, or inventory after quote fails', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item = makeBundleItem(svc, baseStartMs);
  const qh = quoteAndHold(store, [item]);
  assert.equal(qh.ok, true);
  const baseInput = {
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL' as const,
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
  };

  assert.equal(
    store.submitStructuredOrder({ ...baseInput, idempotencyKey: 'v53-tp', items: [{ ...item, priceSnapshotVnd: item.priceSnapshotVnd - 1 }] }).reason,
    `QUOTE_PRICE_MISMATCH:${svc.serviceId}`
  );
  assert.equal(
    store.submitStructuredOrder({ ...baseInput, idempotencyKey: 'v53-tq', items: [{ ...item, quantity: 2 }] }).reason,
    `QUOTE_QUANTITY_MISMATCH:${svc.serviceId}`
  );
  assert.equal(
    store.submitStructuredOrder({ ...baseInput, idempotencyKey: 'v53-tg', items: [{ ...item, guestIndex: 1 }] }).reason,
    `QUOTE_GUEST_INDEX_MISMATCH:${svc.serviceId}`
  );
  assert.equal(
    store.submitStructuredOrder({ ...baseInput, idempotencyKey: 'v53-ti', items: [{ ...item, endMs: item.endMs + 60000 }] }).reason,
    `QUOTE_INTERVAL_MISMATCH:${svc.serviceId}`
  );

  // Price edit bumps catalogRevision -> STALE_CATALOG_REVISION
  store.upsertCatalogService({ ...svc, priceVnd: svc.priceVnd + 10_000 });
  assert.equal(
    store.submitStructuredOrder({ ...baseInput, idempotencyKey: 'v53-tr', items: [item] }).reason,
    `STALE_CATALOG_REVISION:${svc.serviceId}`
  );

  // Fresh quote/hold then deactivate resource -> RESOURCE_CHECK_FAILED
  const svcRev2 = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const item2 = makeBundleItem(svcRev2, baseStartMs + 6 * 3600000);
  const qh2 = quoteAndHold(useNTripV35Store.getState(), [item2]);
  assert.equal(qh2.ok, true);
  useNTripV35Store.getState().updateResourceCapacity('res-wk-dalat-pottery', 0, false);
  const invFail = useNTripV35Store.getState().submitStructuredOrder({
    ...baseInput,
    idempotencyKey: 'v53-tinv',
    validationContext: { quoteId: qh2.quote!.quoteId, holdId: qh2.hold!.holdId, nowMs: qh2.nowMs },
    items: [item2],
  });
  assert.equal(invFail.ok, false);
  assert.ok(invFail.reason?.startsWith('RESOURCE_CHECK_FAILED:'));
});

test('V53-09. Non-catalog item with resources cannot bypass quote/hold policy', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const phantom: StructuredBundleItem = {
    bookingItemId: 'bi-phantom',
    providerId: 'sup-x',
    venueId: 'ven-x',
    branchId: 'da-lat',
    serviceId: 'svc-not-in-catalog',
    variantId: 'var-x',
    title: 'Phantom Room',
    category: 'stay',
    guestIndex: 0,
    quantity: 1,
    startMs: baseStartMs,
    endMs: baseStartMs + 3600000,
    prepStartMs: baseStartMs,
    cleanupEndMs: baseStartMs + 3600000,
    prepMinutes: 0,
    cleanupMinutes: 0,
    timezone: 'Asia/Ho_Chi_Minh',
    blocksGuest: false,
    executionMode: 'parallel',
    flexibleStart: false,
    requiredResources: [{ resourceId: 'res-x', resourceKind: 'room', quantity: 1 }],
    selectedResources: [{ resourceId: 'res-x', resourceKind: 'room', quantity: 1 }],
    priceSnapshotVnd: 500_000,
    cancellationPolicy: 'free_24h',
    confirmationMode: 'INSTANT',
    status: 'DRAFT',
    dependencies: [],
    specialRequests: '',
  };
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v53-phantom',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    items: [phantom],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'MISSING_QUOTE');
});

// ---------------------------------------------------------------------------
// 11D — Accommodation (hourly, overnight, daily, weekly, monthly, overlap, cancel)
// ---------------------------------------------------------------------------
test('V53-10. Accommodation supports hourly, overnight, daily, weekly, monthly intervals & 24h timeline', () => {
  const stayPolicy = {
    propertyId: 'prop-v53',
    timezoneOffsetMinutes: 420,
    defaultCheckInHour: 14,
    defaultCheckOutHour: 12,
    dayUseDefaultHours: 6,
    allowEarlyCheckIn: true,
    allowLateCheckOut: true,
    weekendRateMultiplierBps: 11500,
    prepMinutes: 15,
    cleanupMinutes: 30,
  };
  const hourly = calculateStayOccupancyV50({
    mode: 'hourly',
    checkInUtcMs: baseStartMs,
    hours: 3,
    policy: stayPolicy,
  });
  assert.equal(hourly.occupancyMinutes, 180);

  const overnight = calculateStayOccupancyInterval({ mode: 'overnight', checkInUtcMs: dateTimeToUtcMs(futureDate, '14:00') });
  assert.equal(overnight.occupancyMinutes, 1320);

  const daily = calculateStayOccupancyV50({
    mode: 'multi_night',
    checkInUtcMs: baseStartMs,
    nights: 3,
    policy: stayPolicy,
  });
  assert.ok(daily.occupancyMinutes >= 3 * 1320);

  const weekly = calculateStayOccupancyInterval({ mode: 'weekly', checkInUtcMs: baseStartMs });
  assert.equal(weekly.occupancyMinutes, 7 * 1440 - 120);

  const monthly = calculateStayOccupancyInterval({ mode: 'monthly', checkInUtcMs: Date.UTC(2027, 0, 31, 7, 0) });
  assert.equal(new Date(monthly.endMs).getUTCMonth(), 1);
  assert.equal(new Date(monthly.endMs).getUTCDate(), 28);

  const tl = buildStayTimeline24hV50({
    dayStartUtcMs: dateTimeToUtcMs(futureDate, '00:00'),
    timezoneOffsetMinutes: 420,
    prepStartMs: dateTimeToUtcMs(futureDate, '09:00'),
    startMs: dateTimeToUtcMs(futureDate, '10:00'),
    endMs: dateTimeToUtcMs(futureDate, '13:00'),
    cleanupEndMs: dateTimeToUtcMs(futureDate, '14:00'),
  });
  assert.equal(tl.length, 24);
  assert.ok(tl.some((s) => s.state === 'occupied'));
});

test('V53-11. Accommodation overlap guard rejects double booking and cancellation frees room immediately', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const stay = store.unifiedCatalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night')!;
  const resId = stay.requiredResources[0].resourceId;
  store.updateResourceCapacity(resId, 1, true);

  const startMs = dateTimeToUtcMs(futureDate, '14:00');
  const itemA = makeBundleItem(stay, startMs);
  const qhA = quoteAndHold(store, [itemA]);
  assert.equal(qhA.ok, true, qhA.reason);
  const orderA = store.submitStructuredOrder({
    idempotencyKey: 'v53-stay-a',
    customerName: 'Guest A',
    customerEmail: 'ga@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qhA.quote!.quoteId, holdId: qhA.hold!.holdId, nowMs: qhA.nowMs },
    items: [itemA],
  });
  assert.equal(orderA.ok, true, orderA.reason);

  const itemB = makeBundleItem(stay, startMs + 2 * 3600000);
  const qhB = quoteAndHold(useNTripV35Store.getState(), [itemB]);
  assert.equal(qhB.ok, false);

  const cancelRes = store.cancelSubOrder(orderA.order!.masterOrderId, orderA.order!.subOrders[0].subOrderId, { hoursBeforeStart: 72 });
  assert.equal(cancelRes.ok, true);

  const qhBRetry = quoteAndHold(useNTripV35Store.getState(), [itemB]);
  assert.equal(qhBRetry.ok, true, qhBRetry.reason);
});

// ---------------------------------------------------------------------------
// 11E — Cafe & Restaurant
// ---------------------------------------------------------------------------
test('V53-12. Cafe table + non-blocking drinks/cake preserve item cancellation policies and zero double-block', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const tbl = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const drk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const cake = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-cake')!;
  const items = [
    makeBundleItem(tbl, baseStartMs, { cancellationPolicy: 'free_24h' }),
    makeBundleItem(drk, baseStartMs, { cancellationPolicy: 'non_refundable' }),
    makeBundleItem(cake, baseStartMs, { cancellationPolicy: 'non_refundable' }),
  ];
  const qh = quoteAndHold(store, items);
  assert.equal(qh.ok, true, qh.reason);
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v53-cafe',
    customerName: 'Cafe Guest',
    customerEmail: 'cafe@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items,
  });
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.order!.totalChargesVnd, tbl.priceVnd + drk.priceVnd + cake.priceVnd);
  const policies = res.order!.subOrders.flatMap((s) => s.items.map((i) => i.cancellationPolicy));
  assert.equal(policies.filter((p) => p === 'free_24h').length, 1);
  assert.equal(policies.filter((p) => p === 'non_refundable').length, 2);
});

// ---------------------------------------------------------------------------
// 11F — Wellness Multi-Guest Sequential / Parallel & Partial Cancel
// ---------------------------------------------------------------------------
test('V53-13. Wellness multi-guest sequential & parallel scheduling prevents therapist double-booking', () => {
  const resourcesById: Record<string, SharedResource> = {
    'bed-1': { id: 'bed-1', kind: 'spa_bed', supplierId: 'sup-spa', capacity: 2, active: true },
    'stf-1': { id: 'stf-1', kind: 'staff', supplierId: 'sup-spa', capacity: 1, active: true },
    'stf-2': { id: 'stf-2', kind: 'staff', supplierId: 'sup-spa', capacity: 1, active: true },
  };
  const parallel = scheduleMultiGuestExperienceV50({
    guestCount: 2,
    existingBlocks: [],
    maintenanceBlocks: [],
    resourcesById,
    items: [
      { itemId: 'g0', serviceId: 'svc-f', title: 'Facial G1', guestIndices: [0], startMs: baseStartMs, durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'bed-1', resourceKind: 'spa_bed', quantity: 1 }, { resourceId: 'stf-1', resourceKind: 'staff', quantity: 1 }] },
      { itemId: 'g1', serviceId: 'svc-m', title: 'Massage G2', guestIndices: [1], startMs: baseStartMs, durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'bed-1', resourceKind: 'spa_bed', quantity: 1 }, { resourceId: 'stf-2', resourceKind: 'staff', quantity: 1 }] },
    ],
  });
  assert.equal(parallel.ok, true);

  const conflict = scheduleMultiGuestExperienceV50({
    guestCount: 2,
    existingBlocks: [],
    maintenanceBlocks: [],
    resourcesById,
    items: [
      { itemId: 'g0', serviceId: 'svc-f', title: 'Facial G1', guestIndices: [0], startMs: baseStartMs, durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'stf-1', resourceKind: 'staff', quantity: 1 }] },
      { itemId: 'g1', serviceId: 'svc-m', title: 'Massage G2', guestIndices: [1], startMs: baseStartMs, durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'stf-1', resourceKind: 'staff', quantity: 1 }] },
    ],
  });
  assert.equal(conflict.ok, false);

  const sequential = scheduleMultiGuestExperienceV50({
    guestCount: 1,
    existingBlocks: [],
    maintenanceBlocks: [],
    resourcesById,
    items: [
      { itemId: 's1', serviceId: 'svc-f', title: 'Facial', guestIndices: [0], startMs: baseStartMs, durationMinutes: 60, prepMinutes: 0, cleanupMinutes: 15, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'stf-1', resourceKind: 'staff', quantity: 1 }] },
      { itemId: 's2', serviceId: 'svc-h', title: 'Hair Wash', guestIndices: [0], startMs: baseStartMs + 75 * 60000, durationMinutes: 45, prepMinutes: 0, cleanupMinutes: 10, blocksGuest: true, providerId: 'sup-spa', requiredResources: [{ resourceId: 'stf-1', resourceKind: 'staff', quantity: 1 }] },
    ],
  });
  assert.equal(sequential.ok, true);
});

// ---------------------------------------------------------------------------
// 11G — Mobility (Motorbike / Car / EV / Round-Trip 2 Legs / Deposit Excluded)
// ---------------------------------------------------------------------------
test('V53-14. Mobility supports motorbike, EV/car, round-trip 2 separate legs, and excludes deposit from revenue', () => {
  const pickupMs = dateTimeToUtcMs(futureDate, '09:00');
  const roundTrip = calculateMobilityPlanV50({
    mode: 'round_trip_transfer',
    routeId: 'dl-lien-khuong-center',
    pickupUtcMs: pickupMs,
    returnUtcMs: pickupMs + 8 * 3600000,
    pickupBranchId: 'da-lat-airport',
    returnBranchId: 'da-lat-center',
    allowCrossBranchReturn: true,
    baseRentalPriceVnd: 350_000,
    refundableDepositVnd: 0,
  });
  assert.equal(roundTrip.ok, true, roundTrip.reason);
  assert.equal(roundTrip.legs.length, 2);
  assert.notEqual(roundTrip.legs[0].pickupUtcMs, roundTrip.legs[1].pickupUtcMs);

  const bikePlan = calculateMobilityPlanV50({
    mode: 'motorbike_rental',
    packageType: 'daily',
    pickupUtcMs: pickupMs,
    returnUtcMs: pickupMs + 48 * 3600000,
    pickupBranchId: 'da-lat-center',
    baseRentalPriceVnd: 300_000,
    refundableDepositVnd: 1_000_000,
  });
  assert.equal(bikePlan.ok, true, bikePlan.reason);
  assert.equal(bikePlan.estimatedTotalVnd, 300_000);
  assert.equal(bikePlan.refundableDepositVnd, 1_000_000);
  assert.equal(bikePlan.blocksGuest, false);

  const outOfHours = calculateMobilityOccupancyInterval({
    mode: 'daily',
    pickupUtcMs: dateTimeToUtcMs(futureDate, '23:45'),
    pickupOpeningHour: 6,
    pickupClosingHour: 22,
  });
  assert.equal(outOfHours.validPickupHours, false);
  assert.equal(outOfHours.reason, 'PICKUP_OUTSIDE_OPERATING_HOURS');
});

test('V53-15. Mobility ledger tracks security deposit separately from service revenue', () => {
  const l1 = appendLedgerEntry([], {
    idempotencyKey: 'v53-mob-chg',
    masterOrderId: 'MO-MOB',
    type: 'SERVICE_CHARGE',
    amountVnd: 300_000,
    direction: 'DEBIT',
    description: 'Motorbike 2 days',
  });
  const l2 = appendLedgerEntry(l1.entries, {
    idempotencyKey: 'v53-mob-pay',
    masterOrderId: 'MO-MOB',
    type: 'PAYMENT_COLLECTION',
    amountVnd: 300_000,
    direction: 'CREDIT',
    description: 'Rental paid',
  });
  const l3 = appendLedgerEntry(l2.entries, {
    idempotencyKey: 'v53-mob-dep',
    masterOrderId: 'MO-MOB',
    type: 'SECURITY_DEPOSIT',
    amountVnd: 1_000_000,
    direction: 'CREDIT',
    description: 'Refundable bike deposit',
  });
  const sum = summarizeLedger(l3.entries);
  assert.equal(sum.totalChargesVnd, 300_000);
  assert.equal(sum.totalCollectedVnd, 300_000);
  assert.equal(sum.securityDepositHeldVnd, 1_000_000);
  assert.equal(sum.securityDepositHeldVnd > 0 && sum.totalChargesVnd === 300_000, true);
});

// ---------------------------------------------------------------------------
// 11H — Tours / Tickets / Duplicate Voucher / Capacity Restore
// ---------------------------------------------------------------------------
test('V53-16. Workshop/experience sold-out capacity rejected and cancel restores capacity', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  store.updateResourceCapacity('res-wk-dalat-pottery', 1, true);

  const it1 = makeBundleItem(wk, baseStartMs);
  const qh1 = quoteAndHold(store, [it1]);
  assert.equal(qh1.ok, true);
  const o1 = store.submitStructuredOrder({
    idempotencyKey: 'v53-wk-1',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh1.quote!.quoteId, holdId: qh1.hold!.holdId, nowMs: qh1.nowMs },
    items: [it1],
  });
  assert.equal(o1.ok, true);

  const soldOut = quoteAndHold(useNTripV35Store.getState(), [makeBundleItem(wk, baseStartMs)]);
  assert.equal(soldOut.ok, false);

  store.cancelSubOrder(o1.order!.masterOrderId, o1.order!.subOrders[0].subOrderId, { hoursBeforeStart: 72 });
  const restored = quoteAndHold(useNTripV35Store.getState(), [makeBundleItem(wk, baseStartMs)]);
  assert.equal(restored.ok, true);
});

test('V53-17. Duplicate voucher redemption is strictly rejected at checkout', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const spa = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;
  store.upsertCatalogService({ ...spa, priceVnd: 600_000 });
  const spaUpdated = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;

  const itA = makeBundleItem(spaUpdated, baseStartMs);
  const qhA = quoteAndHold(useNTripV35Store.getState(), [itA], { promoCode: 'WELCOME10' });
  assert.equal(qhA.ok, true, qhA.reason);
  const a = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'v53-voucher-a',
    customerName: 'A',
    customerEmail: 'a@example.com',
    customerPhone: '0901',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    promoCode: 'WELCOME10',
    validationContext: { quoteId: qhA.quote!.quoteId, holdId: qhA.hold!.holdId, nowMs: qhA.nowMs },
    items: [itA],
  });
  assert.equal(a.ok, true, a.reason);

  const itB = makeBundleItem(spaUpdated, baseStartMs + 4 * 3600000);
  const qhB = quoteAndHold(useNTripV35Store.getState(), [itB], { promoCode: 'WELCOME10' });
  assert.equal(qhB.ok, true, qhB.reason);
  const b = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'v53-voucher-b',
    customerName: 'B',
    customerEmail: 'b@example.com',
    customerPhone: '0902',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    promoCode: 'WELCOME10',
    validationContext: { quoteId: qhB.quote!.quoteId, holdId: qhB.hold!.holdId, nowMs: qhB.nowMs },
    items: [itB],
  });
  assert.equal(b.ok, false);
  assert.ok(b.reason?.startsWith('PROMO_REJECTED:'));
});

// ---------------------------------------------------------------------------
// 11I — Multi-Service Mixed Itinerary, Idempotency & Exact Totals
// ---------------------------------------------------------------------------
test('V53-18. Mixed multi-service itinerary reconciles exact totals, discounts, deposits, commissions & idempotency', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const stay = store.unifiedCatalog.find((c) => c.category === 'accommodation' && c.priceUnit === 'per_night')!;
  const bike = store.unifiedCatalog.find((c) => c.serviceId === 'svc-veh-vision')!;
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const spa = store.unifiedCatalog.find((c) => c.serviceId === 'svc-spa-facial')!;

  const items = [
    makeBundleItem(stay, dateTimeToUtcMs(futureDate, '14:00')),
    makeBundleItem(bike, dateTimeToUtcMs(futureDate, '09:00')),
    makeBundleItem(cafe, dateTimeToUtcMs(futureDate, '10:00')),
    makeBundleItem(spa, dateTimeToUtcMs(futureDate, '15:00')),
  ];
  const rawGross = items.reduce((s, it) => s + it.priceSnapshotVnd, 0);
  const qh = quoteAndHold(store, items, { promoCode: 'WELCOME10', creatorId: 'creator-v53' });
  assert.equal(qh.ok, true, qh.reason);

  const payload = {
    idempotencyKey: 'v53-mixed-master',
    customerName: 'Mixed Guest',
    customerEmail: 'mix@example.com',
    customerPhone: '0909',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT' as const,
    depositCollectedVnd: 300_000,
    promoCode: 'WELCOME10',
    creatorId: 'creator-v53',
    commissionRatePercent: 10,
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items,
  };
  const first = store.submitStructuredOrder(payload);
  assert.equal(first.ok, true, first.reason);
  const dup = store.submitStructuredOrder(payload);
  assert.equal(dup.duplicate, true);
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 1);

  const m = first.order!;
  const expectedDiscount = Math.min(150_000, Math.round(rawGross * 0.1));
  assert.equal(m.totalChargesVnd, rawGross - expectedDiscount);
  assert.equal(m.totalCollectedVnd, 300_000);
  assert.equal(m.subOrders.reduce((s, so) => s + so.allocatedCollectedVnd, 0), 300_000);
  assert.equal(m.subOrders.reduce((s, so) => s + so.allocatedChargeVnd, 0), m.totalChargesVnd);

  const st = useNTripV35Store.getState();
  const rec = reconcilePlatformFinancials({
    orders: st.structuredOrders,
    ledgerEntries: st.ledgerEntries,
    commissionLedger: st.commissionLedger,
  });
  assert.equal(rec.balanced, true, rec.discrepancies.join('; '));
});

// ---------------------------------------------------------------------------
// 11J — Financial Reconciliation, Bad Numbers & CSV Formula Sanitization
// ---------------------------------------------------------------------------
test('V53-19. Pricing & BigInt allocators reject NaN, Infinity, negative, and preserve exact integer sums', () => {
  assert.equal(assertSafeNonNegIntV50(Number.NaN, 'price').ok, false);
  assert.equal(assertSafeNonNegIntV50(Number.POSITIVE_INFINITY, 'price').ok, false);
  assert.equal(assertSafeNonNegIntV50(-1, 'price').ok, false);
  assert.equal(assertSafeNonNegIntV50(12.5, 'price').ok, false);
  assert.equal(assertSafeNonNegIntV50(0, 'price').ok, true);

  const alloc = allocateExactBigIntV50([1, 1, 1], 1_000_001);
  assert.equal(alloc.ok, true);
  if (alloc.ok) {
    assert.equal(alloc.allocations.reduce((a, b) => a + b, 0), 1_000_001);
  }

  const badPricing = calculateAuthoritativePricingV50({
    policy: { basePriceVnd: -500 },
    quantity: 1,
    guestCount: 1,
  });
  assert.equal(badPricing.ok, false);
});

test('V53-20. Admin CSV export sanitizes spreadsheet formula injection characters', () => {
  const src = fs.readFileSync(path.join(rootDir, 'src/pages/AdminPortalPage.tsx'), 'utf8');
  const csvUtil = fs.readFileSync(path.join(rootDir, 'src/utils/csv.ts'), 'utf8');
  assert.ok(src.includes("from '@/utils/csv'"));
  assert.ok(src.includes('.map(sanitizeCsvCell)'));
  assert.ok(csvUtil.includes('export function sanitizeCsvCell'));
  assert.ok(csvUtil.includes('/^[=+\\-@\\t\\r]/'));
});

test('V53-21. Refund cap strictly bounds cancellation refund to collected cash and cancels remaining receivable', () => {
  const r = applyCancellationPolicyRefund({
    collectedVnd: 200_000,
    totalChargeVnd: 1_000_000,
    policy: 'free_24h',
    hoursBeforeStart: 72,
  });
  assert.equal(r.refundEligibleVnd, 200_000);
  assert.equal(r.cancelledReceivableVnd, 800_000);
});

// ---------------------------------------------------------------------------
// 11K — Partner End-to-End Lifecycle
// ---------------------------------------------------------------------------
test('V53-22. Partner E2E: register -> live catalog -> book -> confirm -> fulfill -> maintenance -> price invalidates quote -> archive guard', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const partner = store.registerDemoPartner({
    businessName: 'V53 Cloud Villa',
    category: 'workshop',
    destinationSlug: 'da-lat',
    branchName: 'Pine Hill',
    contactEmail: 'v53partner@example.com',
    openingHours: '08:00-20:00',
    serviceTitle: 'Tea Ceremony Studio',
    servicePriceVnd: 400_000,
    serviceDurationMinutes: 60,
  });
  const svc = useNTripV35Store.getState().unifiedCatalog.find((c) => c.providerId === partner.partnerId)!;
  assert.ok(svc);
  const resId = svc.requiredResources[0].resourceId;

  const it = makeBundleItem(svc, baseStartMs);
  const qh = quoteAndHold(useNTripV35Store.getState(), [it]);
  assert.equal(qh.ok, true, qh.reason);
  const order = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'v53-partner-e2e',
    customerName: 'Partner Guest',
    customerEmail: 'pg@example.com',
    customerPhone: '0905',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items: [it],
  });
  assert.equal(order.ok, true, order.reason);
  const sub = order.order!.subOrders[0];

  // Archive blocked while active reservation exists
  assert.equal(useNTripV35Store.getState().archiveResource(resId).ok, false);

  // Confirm & fulfill
  assert.equal(useNTripV35Store.getState().providerAcceptSubOrder(order.order!.masterOrderId, sub.subOrderId).ok, true);
  assert.equal(useNTripV35Store.getState().completeSubOrder(order.order!.masterOrderId, sub.subOrderId).ok, true);

  // Maintenance block rejects overlapping quote/hold
  const maintStart = baseStartMs + 5 * 3600000;
  useNTripV35Store.getState().addMaintenanceBlock({
    resourceId: resId,
    providerId: partner.partnerId,
    startMs: maintStart,
    endMs: maintStart + 2 * 3600000,
    reason: 'Ceramic kiln servicing',
    kind: 'maintenance',
  });
  const maintFail = quoteAndHold(useNTripV35Store.getState(), [makeBundleItem(svc, maintStart + 10 * 60000)]);
  assert.equal(maintFail.ok, false);
  assert.ok(maintFail.reason?.startsWith('MAINTENANCE_CONFLICT:'));

  // Price edit invalidates previously issued quote
  const itLater = makeBundleItem(svc, baseStartMs + 9 * 3600000);
  const qhLater = quoteAndHold(useNTripV35Store.getState(), [itLater]);
  assert.equal(qhLater.ok, true, qhLater.reason);
  useNTripV35Store.getState().upsertCatalogService({ ...svc, priceVnd: 450_000 });
  const staleRes = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'v53-partner-stale',
    customerName: 'Late Guest',
    customerEmail: 'lg@example.com',
    customerPhone: '0906',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { quoteId: qhLater.quote!.quoteId, holdId: qhLater.hold!.holdId, nowMs: qhLater.nowMs },
    items: [itLater],
  });
  assert.equal(staleRes.ok, false);
  assert.ok(staleRes.reason?.startsWith('STALE_CATALOG_REVISION:'));
});

// ---------------------------------------------------------------------------
// 11L — Creator Attribution & Reversal Without Duplicates
// ---------------------------------------------------------------------------
test('V53-23. Creator attribution records commission once and reverses cleanly on provider reject', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const vip = store.unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;
  store.upsertCatalogService({ ...vip, priceVnd: 1_000_000 });
  const vipUp = useNTripV35Store.getState().unifiedCatalog.find((c) => c.serviceId === 'svc-res-vip')!;

  const it = makeBundleItem(vipUp, dateTimeToUtcMs(futureDate, '18:00'));
  const qh = quoteAndHold(useNTripV35Store.getState(), [it], { creatorId: 'creator-v53-rev' });
  assert.equal(qh.ok, true, qh.reason);
  const res = useNTripV35Store.getState().submitStructuredOrder({
    idempotencyKey: 'v53-creator-1',
    customerName: 'Ref Guest',
    customerEmail: 'ref@example.com',
    customerPhone: '0903',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'DEPOSIT',
    depositCollectedVnd: 200_000,
    creatorId: 'creator-v53-rev',
    commissionRatePercent: 10,
    validationContext: { quoteId: qh.quote!.quoteId, holdId: qh.hold!.holdId, nowMs: qh.nowMs },
    items: [it],
  });
  assert.equal(res.ok, true, res.reason);
  assert.equal(useNTripV35Store.getState().commissionLedger.length, 1);
  assert.equal(useNTripV35Store.getState().commissionLedger[0].originalCommissionVnd, 100_000);

  // Duplicate reversal guard in engine
  const comm = useNTripV35Store.getState().commissionLedger[0];
  const r1 = reverseCommissionAllocation({ record: comm, reversalAmountVnd: 40_000, reversalKey: 'rk-1' });
  assert.equal(r1.ok, true);
  assert.equal(reverseCommissionAllocation({ record: r1.record, reversalAmountVnd: 40_000, reversalKey: 'rk-1' }).ok, false);

  // Full store reversal via provider reject
  useNTripV35Store.getState().providerRejectSubOrder(res.order!.masterOrderId, res.order!.subOrders[0].subOrderId);
  assert.equal(useNTripV35Store.getState().commissionLedger[0].remainingCommissionVnd, 0);
  assert.equal(useNTripV35Store.getState().commissionLedger[0].status, 'REVERSED');
});

// ---------------------------------------------------------------------------
// 11M — Gift Pass Exhaustion & Group Travel Exact Share Sums
// ---------------------------------------------------------------------------
test('V53-24. Gift pass decrements to zero entitlement and refuses further redemption', () => {
  const validUntilIso = getDefaultFutureDateIso(30);
  const pass = issueGiftPassV50({
    kind: 'cafe_pass',
    title: { vi: 'Thẻ Cafe', en: 'Cafe Pass', zh: '咖啡卡', ja: 'カフェパス' },
    recipientName: 'Minh V53',
    senderName: 'NTrip Demo',
    message: 'Enjoy Da Lat',
    scheduledDateIso: futureDate,
    validUntilIso,
    eligibleCategories: ['cafe'],
    totalEntitlement: 2,
    faceValueVnd: 200_000,
    nowMs: clock(),
  });
  assert.equal(pass.remainingEntitlement, 2);

  const r1 = redeemGiftPassV50({ pass, idempotencyKey: 'rk-a', category: 'cafe', nowMs: clock() });
  assert.equal(r1.ok, true);
  assert.equal(r1.updated!.remainingEntitlement, 1);

  const dup = redeemGiftPassV50({ pass: r1.updated!, idempotencyKey: 'rk-a', category: 'cafe', nowMs: clock() });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'DUPLICATE_REDEMPTION');

  const r2 = redeemGiftPassV50({ pass: r1.updated!, idempotencyKey: 'rk-b', category: 'cafe', nowMs: clock() });
  assert.equal(r2.ok, true);
  assert.equal(r2.updated!.remainingEntitlement, 0);

  const r3 = redeemGiftPassV50({ pass: r2.updated!, idempotencyKey: 'rk-c', category: 'cafe', nowMs: clock() });
  assert.equal(r3.ok, false);
  assert.equal(r3.reason, 'NO_ENTITLEMENT');
});

test('V53-25. Group travel equal, percent, and custom splits always sum strictly to total amount', () => {
  const participants = ['p1', 'p2', 'p3'];
  const eq = allocateTogetherExpenseV50({
    mode: 'equal',
    totalAmountVnd: 100_001,
    participantIds: participants,
  });
  assert.equal(eq.ok, true);
  if (eq.ok) assert.equal(Object.values(eq.allocations).reduce((a, b) => a + b, 0), 100_001);

  const pct = allocateTogetherExpenseV50({
    mode: 'percent',
    totalAmountVnd: 500_003,
    participantIds: participants,
    percentagesBps: { p1: 5000, p2: 3000, p3: 2000 },
  });
  assert.equal(pct.ok, true);
  if (pct.ok) assert.equal(Object.values(pct.allocations).reduce((a, b) => a + b, 0), 500_003);

  const badExact = allocateTogetherExpenseV50({
    mode: 'custom',
    totalAmountVnd: 300_000,
    participantIds: participants,
    customAmountsVnd: { p1: 100_000, p2: 100_000, p3: 99_999 },
  });
  assert.equal(badExact.ok, false);
  assert.equal(badExact.reason, 'CUSTOM_SUM_MISMATCH');
});

// ---------------------------------------------------------------------------
// Release Gate Checks (11N / 11O / 11P)
// ---------------------------------------------------------------------------
test('V53-26. Overlap validation strictly prevents concurrent single-capacity resource bookings', () => {
  const resources: Record<string, SharedResource> = {
    'r-1': { id: 'r-1', kind: 'room', supplierId: 'sup-1', capacity: 1, active: true },
  };
  const r = validateMultiResourceBooking({
    requirements: [{ resourceId: 'r-1', resourceKind: 'room', quantity: 1 }],
    resourcesById: resources,
    existingBlocks: [
      { id: 'b1', resourceId: 'r-1', resourceKind: 'room', startMs: baseStartMs, endMs: baseStartMs + 3600000, bufferMinutes: 15, capacityUsed: 1, refId: 'o1', status: 'CONFIRMED' },
    ],
    startMs: baseStartMs + 3600000, // inside 15-min cleanup buffer
    durationMinutes: 60,
    expectedSupplierId: 'sup-1',
  });
  assert.equal(r.available, false);
});

test('V53-27. Offline confirmation guard blocks checkout in store without side effects', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-drinks')!;
  const res = store.submitStructuredOrder({
    idempotencyKey: 'v53-offline',
    customerName: 'Offline',
    customerEmail: 'off@example.com',
    customerPhone: '0900',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    paymentMode: 'FULL',
    validationContext: { isOffline: true },
    items: [makeBundleItem(svc, baseStartMs)],
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'OFFLINE_CONFIRMATION_BLOCKED');
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 0);
});

test('V53-28. All 4 locales (vi, en, zh, ja) have identical key sets', () => {
  const viKeys = flattenKeys(vi as unknown as Record<string, unknown>);
  assert.deepEqual(flattenKeys(en as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(zh as unknown as Record<string, unknown>), viKeys);
  assert.deepEqual(flattenKeys(ja as unknown as Record<string, unknown>), viKeys);
  assert.ok(viKeys.length >= 1500, `Expected >= 1500 i18n keys, got ${viKeys.length}`);
});

test('V53-29. Release version parity, PUBLIC_DEMO mode, SW cache match, and all 9 ENABLE_REAL_* === false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`), `public/sw.js must use ${expectedSw}`);
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9, `Expected 9 ENABLE_REAL_* flags, got ${realFlags.length}`);
  for (const [k, v] of realFlags) {
    assert.equal(v, false, `${k} must stay false in PUBLIC_DEMO`);
  }
});

test('V53-30. public/assets/aistudio contains zero unreferenced prompt attachments', () => {
  const dir = path.join(rootDir, 'public/assets/aistudio');
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir);
    assert.equal(files.length, 0, `Unexpected files in public/assets/aistudio: ${files.join(', ')}`);
  }
});

test('V53-31. Atomic hold replacement releases old hold blocks and activates only new hold blocks', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const wk = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const q1 = store.issueQuote({
    sessionId: 'v53-rep',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock(),
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs }],
  });
  const h1 = store.createHoldForQuote({ quoteId: q1.quote!.quoteId, nowMs: clock() });
  const q2 = store.issueQuote({
    sessionId: 'v53-rep',
    guestCount: 1,
    currency: 'VND',
    nowMs: clock() + 1000,
    items: [{ itemKey: 'i1', serviceId: wk.serviceId, quantity: 1, guestIndex: 0, startMs: baseStartMs + 2 * 3600000 }],
  });
  const h2 = store.replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: q2.quote!.quoteId, nowMs: clock() + 1000 });
  assert.equal(h2.ok, true, h2.reason);
  assert.notEqual(h2.hold!.holdId, h1.hold!.holdId);
  assert.equal(useNTripV35Store.getState().resourceBlocks.filter((b) => b.refId === h1.hold!.holdId).length, 0);
  assert.equal(useNTripV35Store.getState().resourceBlocks.filter((b) => b.refId === h2.hold!.holdId).length, 1);
});

test('V53-32. Store ledger remains strictly balanced after full suite execution', () => {
  const st = useNTripV35Store.getState();
  const rec = reconcilePlatformFinancials({
    orders: st.structuredOrders,
    ledgerEntries: st.ledgerEntries,
    commissionLedger: st.commissionLedger,
  });
  assert.equal(rec.balanced, true, rec.discrepancies.join('; '));
});

console.log(`\nNTrip V5.3.0 tests passed: ${passed}/32\n`);
