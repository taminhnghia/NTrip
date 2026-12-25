/**
 * NTrip V5.3.1 — Mega Sprint 12 Transaction Recovery & Release Stabilization Suite
 * Covers:
 * - P0 initial SMART_COMBO_TEMPLATES_V40[0] bundle variantId preservation & QUOTE_VARIANT_MISMATCH rejection
 * - Zero-price restaurant reservation succeeds via buildTravelOrder without fabricated payment
 * - Idempotency key reuse blocks duplicate structured order / ledger / commission writes
 * - Cross-provider maintenance block ownership guard
 * - Shared CSV formula-injection neutralization (sanitizeCsvCell & buildSafeCsv)
 * - 4-locale parity for all 6 recovered UI keys (property.fromPrice, common.all, mkt.payableNow, mkt.payableLater, v50.storefrontSectionsLabel, v50.commerceModesLabel)
 * - Release gate parity: v5.3.1, SW ntrip-static-v531, PUBLIC_DEMO, all 9 ENABLE_REAL_* === false
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import { SMART_COMBO_TEMPLATES_V40, resolveSmartCombo } from '../services/v40SmartComboService';
import { buildAuthoritativeInterval } from '../services/v40CatalogService';
import { dateTimeToUtcMs, getDefaultFutureDateIso } from '../services/multiServiceScheduler';
import { buildTravelOrder } from '../services/travelOrderService';
import { useNTripV35Store } from '../stores/useNTripV35Store';
import { buildSafeCsv, sanitizeCsvCell } from '../utils/csv';
import type { SmartCartItem } from '../types/marketplace';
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

function makeStructuredItem(
  svc: UnifiedCatalogService,
  startMs: number,
  overrideVariantId?: string,
  idx = 0
): StructuredBundleItem {
  const interval = buildAuthoritativeInterval(svc, startMs);
  return {
    bookingItemId: `v531-item-${idx}-${svc.serviceId}`,
    providerId: svc.providerId,
    venueId: svc.venueId,
    branchId: svc.branchId,
    serviceId: svc.serviceId,
    variantId: overrideVariantId ?? svc.variantId,
    title: svc.name.en,
    category:
      svc.category === 'accommodation'
        ? 'stay'
        : svc.category === 'event'
          ? 'decoration'
          : (svc.category as StructuredBundleItem['category']),
    guestIndex: 0,
    quantity: 1,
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
  };
}

function toQuoteItems(items: StructuredBundleItem[]) {
  return items.map((it) => ({
    itemKey: it.bookingItemId,
    serviceId: it.serviceId,
    quantity: it.quantity,
    guestIndex: it.guestIndex,
    startMs: it.startMs,
    endMs: it.endMs,
    selectedResources: it.selectedResources,
  }));
}

console.log('NTrip V5.3.1 — Transaction Recovery & Release Stabilization Suite');

test('V531-01. Initial SMART_COMBO_TEMPLATES_V40[0] uses svc.variantId and completes quote -> hold -> order', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const resolved = resolveSmartCombo(SMART_COMBO_TEMPLATES_V40[0], store.unifiedCatalog);
  assert.ok(resolved.items.length >= 2, 'Expected at least 2 services in initial smart combo');

  const futureDate = getDefaultFutureDateIso(3);
  const nowMs = Date.now();
  let cursor = dateTimeToUtcMs(futureDate, '09:00');
  const items = resolved.items.map((svc, idx) => {
    const item = makeStructuredItem(svc, cursor, svc.variantId, idx);
    cursor = item.cleanupEndMs + 10 * 60_000;
    return item;
  });

  const quoteRes = store.issueQuote({
    sessionId: 'v531-sess',
    checkoutIntentId: 'v531-intent-1',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems(items),
    nowMs,
  });
  assert.equal(quoteRes.ok, true, quoteRes.reason);
  const quote = quoteRes.quote!;

  const holdRes = store.createHoldForQuote({ quoteId: quote.quoteId, nowMs });
  assert.equal(holdRes.ok, true, holdRes.reason);
  const hold = holdRes.hold!;

  const orderRes = store.submitAuthoritativeOrderV50({
    idempotencyKey: 'v531-initial-combo-ok',
    sessionId: 'v531-sess',
    checkoutIntentId: 'v531-intent-1',
    customerName: 'Minh Recovery',
    customerEmail: 'minh@example.com',
    customerPhone: '0901234567',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL',
    quoteId: quote.quoteId,
    holdId: hold.holdId,
    nowMs,
    items,
  });
  assert.equal(orderRes.ok, true, orderRes.reason);
  const totalOrderedItems = orderRes.order!.subOrders.reduce((s, so) => s + so.items.length, 0);
  assert.equal(totalOrderedItems, items.length);
  assert.ok(orderRes.order!.subOrders.length >= 2, 'Expected separate subOrders per provider/venue');
  assert.equal(orderRes.order!.totalChargesVnd, quote.finalPayableVnd);
});

test('V531-02. Mismatched variantId (simulating old serviceId bug) is strictly rejected with QUOTE_VARIANT_MISMATCH', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const cafe = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  assert.ok(cafe);
  assert.notEqual(cafe.variantId, cafe.serviceId);

  const futureDate = getDefaultFutureDateIso(3);
  const nowMs = Date.now();
  const startMs = dateTimeToUtcMs(futureDate, '09:00');
  const validItem = makeStructuredItem(cafe, startMs, cafe.variantId, 0);
  const buggyItem = makeStructuredItem(cafe, startMs, cafe.serviceId, 0);

  const quoteRes = store.issueQuote({
    sessionId: 'v531-sess-mismatch',
    checkoutIntentId: 'v531-intent-mismatch',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([validItem]),
    nowMs,
  });
  assert.equal(quoteRes.ok, true, quoteRes.reason);
  const holdRes = store.createHoldForQuote({ quoteId: quoteRes.quote!.quoteId, nowMs });
  assert.equal(holdRes.ok, true, holdRes.reason);

  const badOrder = store.submitAuthoritativeOrderV50({
    idempotencyKey: 'v531-mismatch-blocked',
    sessionId: 'v531-sess-mismatch',
    checkoutIntentId: 'v531-intent-mismatch',
    customerName: 'Test User',
    customerEmail: 't@example.com',
    customerPhone: '0901234568',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL',
    quoteId: quoteRes.quote!.quoteId,
    holdId: holdRes.hold!.holdId,
    nowMs,
    items: [buggyItem],
  });
  assert.equal(badOrder.ok, false);
  assert.ok(badOrder.reason?.startsWith('QUOTE_VARIANT_MISMATCH:'), `Unexpected reason: ${badOrder.reason}`);
});

test('V531-03. Zero-price restaurant reservation succeeds cleanly without fabricated payment', () => {
  const futureDate = getDefaultFutureDateIso(4);
  const item: SmartCartItem = {
    id: 'cart-zero-rest',
    serviceType: 'RESTAURANT',
    serviceId: 'ven-rest-dl',
    serviceSlug: 'pine-hearth-kitchen-da-lat-demo',
    title: 'Bếp Thông Đỏ — Đặt bàn (Demo)',
    subtitle: '2 khách · 19:00',
    image: '/icon.svg',
    destinationSlug: 'da-lat',
    supplierId: 'sup-coastal-bites',
    supplierName: 'Pine Hearth Demo',
    date: futureDate,
    startTime: '19:00',
    quantity: 1,
    travellers: 2,
    unitPriceVnd: 0,
    baseSubtotalVnd: 0,
    serviceFeeVnd: 0,
    depositRequiredVnd: 0,
    payableNowVnd: 0,
    payableLaterVnd: 0,
    totalPriceVnd: 0,
    confirmationMode: 'INSTANT',
    cancellationPolicy: 'free_24h',
    metadata: { optionId: 'vopt-dl-tbl' },
    addedAt: new Date().toISOString(),
  };

  const res = buildTravelOrder({
    items: [item],
    customerName: 'Lan Table',
    customerEmail: 'lan@example.com',
    customerPhone: '0902223334',
    paymentMethod: 'DEMO_PAY_AT_VENUE',
    deals: [],
    existingTourReservations: [],
    existingVehicleReservations: [],
  });
  assert.equal(res.ok, true);
  assert.equal(res.order!.totalPayableVnd, 0);
  assert.equal(res.order!.payableNowVnd, 0);
  assert.equal(res.order!.payableLaterVnd, 0);
  assert.equal(res.childReservations!.length, 1);
});

test('V531-04. Reusing idempotencyKey returns duplicate=true with zero extra orders or ledger rows', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const resolved = resolveSmartCombo(SMART_COMBO_TEMPLATES_V40[0], store.unifiedCatalog);
  const svc = resolved.items[0];
  const futureDate = getDefaultFutureDateIso(5);
  const nowMs = Date.now();
  const item = makeStructuredItem(svc, dateTimeToUtcMs(futureDate, '10:00'));

  const q = store.issueQuote({
    sessionId: 'v531-idem',
    checkoutIntentId: 'v531-idem-int',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    nowMs,
  });
  assert.equal(q.ok, true, q.reason);
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs });
  assert.equal(h.ok, true, h.reason);

  const payload = {
    idempotencyKey: 'v531-idem-key-1',
    sessionId: 'v531-idem',
    checkoutIntentId: 'v531-idem-int',
    customerName: 'Idem Guest',
    customerEmail: 'idem@example.com',
    customerPhone: '0903334445',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL' as const,
    quoteId: q.quote!.quoteId,
    holdId: h.hold!.holdId,
    nowMs,
    items: [item],
  };

  const first = store.submitAuthoritativeOrderV50(payload);
  assert.equal(first.ok, true, first.reason);
  const ledgerAfterFirst = useNTripV35Store.getState().ledgerEntries.length;
  const commsAfterFirst = useNTripV35Store.getState().commissionLedger.length;

  const second = useNTripV35Store.getState().submitAuthoritativeOrderV50(payload);
  assert.equal(second.ok, true, second.reason);
  assert.equal(second.duplicate, true);
  assert.equal(second.order!.masterOrderId, first.order!.masterOrderId);
  assert.equal(useNTripV35Store.getState().structuredOrders.length, 1);
  assert.equal(useNTripV35Store.getState().ledgerEntries.length, ledgerAfterFirst);
  assert.equal(useNTripV35Store.getState().commissionLedger.length, commsAfterFirst);
});

test('V531-05. addMaintenanceBlock rejects cross-provider resource ownership mismatch', () => {
  useNTripV35Store.getState().resetV35();
  const state = useNTripV35Store.getState();
  const resource = state.resourceInventory[0];
  assert.ok(resource);
  const nowMs = Date.now();
  assert.throws(
    () =>
      state.addMaintenanceBlock({
        resourceId: resource.id,
        providerId: `${resource.supplierId}-WRONG`,
        startMs: nowMs + 3600_000,
        endMs: nowMs + 7200_000,
        reason: 'Unauthorized maintenance',
        kind: 'maintenance',
      }),
    /CROSS_PROVIDER_MAINTENANCE_FORBIDDEN/
  );
});

test('V531-06. Shared CSV helpers neutralize formula injection and escape quotes', () => {
  assert.equal(sanitizeCsvCell('=cmd|"/C calc"!A0'), `"'=cmd|""/C calc""!A0"`);
  assert.equal(sanitizeCsvCell('+123'), `"'+123"`);
  assert.equal(sanitizeCsvCell('-500'), `"'-500"`);
  assert.equal(sanitizeCsvCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(sanitizeCsvCell('\t=1'), `"'\t=1"`);
  assert.equal(sanitizeCsvCell('\r=1'), `"'\r=1"`);
  assert.equal(sanitizeCsvCell('Hello, "NTrip"'), `"Hello, ""NTrip"""`);

  const csv = buildSafeCsv(['Name', 'Formula'], [['Lan', '=1+1']]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], '"Name","Formula"');
  assert.equal(lines[1], `"Lan","'=1+1"`);
});

test('V531-07. All 6 recovered UI localization keys exist and are non-empty across vi/en/zh/ja', () => {
  const requiredPaths: Array<[string, string]> = [
    ['property', 'fromPrice'],
    ['common', 'all'],
    ['mkt', 'payableNow'],
    ['mkt', 'payableLater'],
    ['v50', 'storefrontSectionsLabel'],
    ['v50', 'commerceModesLabel'],
  ];
  const locales = { vi, en, zh, ja } as Record<string, Record<string, Record<string, unknown>>>;
  for (const [lang, dict] of Object.entries(locales)) {
    for (const [ns, key] of requiredPaths) {
      const val = dict[ns]?.[key];
      assert.equal(typeof val, 'string', `Missing ${ns}.${key} in ${lang}`);
      assert.ok((val as string).trim().length > 0, `Empty ${ns}.${key} in ${lang}`);
    }
  }
});

test('V531-08. Release gate parity: package.json, APP_CONFIG, PUBLIC_DEMO, SW cache, all 9 ENABLE_REAL_* === false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
  const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');

  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`), `Expected SW cache ${expectedSw}`);

  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9);
  for (const [flag, val] of realFlags) {
    assert.equal(val, false, `Expected ${flag} === false in PUBLIC_DEMO`);
  }
});

console.log(`ALL ${passed} V5.3.1 TESTS PASSED.`);
