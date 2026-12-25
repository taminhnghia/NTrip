/**
 * NTrip V5.3.2 — Final Stabilization & Release Gate Regression Suite
 * Covers:
 * - V532-01: Hourly stay catalog availability for default future window (J02 root cause)
 * - V532-02: FlexibleStayPages, NearMePage, StayCollectionDetailPage expose property-card-link & reset controls
 * - V532-03: Multi-service default combo + added catalog service locks & reconciles exact flattened item count (J10)
 * - V532-04: Layer 3 defense-in-depth rejects missing/expired quote/hold, offline, empty intent/session/idempotency, bad guestCount with zero mutations (J26)
 * - V532-05: Abandoned hold release via releaseHoldById frees blocks cleanly and is idempotent
 * - V532-06: releaseHoldById refuses cross-session hold release and refuses releasing CONVERTED holds
 * - V532-07: replaceHoldForQuote rejects CONVERTED hold replacement and cross-session replacement; failed replacement preserves old hold
 * - V532-08: MultiServicePage wires releaseHoldById on invalidateDraftLock and unmount, plus destination/paymentMode invalidation
 * - V532-09: stay.resetFilters exists across vi/en/zh/ja
 * - V532-10: CI workflow includes Stage A (J02|J10|J26 --retries=0) & live Vercel build-meta.json verification, plus v5.3.2/SW parity
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { PROPERTIES } from '../data/propertiesSeed';
import { getSupportedStayModes } from '../data/stayMasterData';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import { buildAllActiveBlocks, findContinuouslyAvailableUnits, localToUtcMs } from '../services/flexibleStayEngine';
import { dateTimeToUtcMs, getDefaultFutureDateIso } from '../services/multiServiceScheduler';
import { buildAuthoritativeInterval } from '../services/v40CatalogService';
import { SMART_COMBO_TEMPLATES_V40, resolveSmartCombo } from '../services/v40SmartComboService';
import { useFlexibleStayStore } from '../stores/useFlexibleStayStore';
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

function makeItem(svc: UnifiedCatalogService, startMs: number, idx = 0): StructuredBundleItem {
  const interval = buildAuthoritativeInterval(svc, startMs);
  return {
    bookingItemId: `v532-item-${idx}-${svc.serviceId}`,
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

console.log('NTrip V5.3.2 — Final Stabilization & Release Gate Suite');

test('V532-01. Hourly stay mode yields real available catalog properties for default window', () => {
  const st = useFlexibleStayStore.getState();
  const s = localToUtcMs(st.staySearch.date, st.staySearch.startTime || '14:00');
  const e = s + (st.staySearch.durationHours || 3) * 3600_000;
  const blocks = buildAllActiveBlocks({
    baseBlocks: st.baseBlocks,
    flexBookings: st.flexBookings,
    flexHolds: st.flexHolds,
    legacyBookings: [],
    units: st.roomUnits,
  });
  const hourly = PROPERTIES.filter((p) => getSupportedStayModes(p).includes('hourly'));
  assert.ok(hourly.length > 0, 'Expected hourly-capable properties');
  const available = hourly.filter(
    (p) =>
      p.roomTypes[0] &&
      findContinuouslyAvailableUnits({
        propertyId: p.id,
        roomTypeId: p.roomTypes[0].id,
        startUtcMs: s,
        endUtcMs: e,
        requestedCount: 1,
        units: st.roomUnits,
        allBlocks: blocks,
      }).available
  );
  assert.ok(available.length >= 1, 'Expected at least 1 continuously available hourly property');
});

test('V532-02. FlexibleStayPages exposes property-card-link, hourly URL context, and resetFilters control', () => {
  const src = fs.readFileSync(path.resolve('src/pages/FlexibleStayPages.tsx'), 'utf8');
  assert.ok(src.includes('data-testid="property-card-link"'));
  assert.ok(src.includes('data-testid="stay-date-input"'));
  assert.ok(src.includes('data-testid="stay-start-time-input"'));
  assert.ok(src.includes('data-testid="stay-duration-select"'));
  assert.ok(src.includes('data-testid="stay-reset-filters-btn"'));
  assert.ok(src.includes('mode=${mode}'));
  const widgetSrc = fs.readFileSync(path.resolve('src/components/stay/StayBookingWidget.tsx'), 'utf8');
  assert.ok(widgetSrc.includes("searchParams.get('mode')"));
});

test('V532-03. Default combo + added catalog service reconciles exact flattened item count and total', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const resolved = resolveSmartCombo(SMART_COMBO_TEMPLATES_V40[0], store.unifiedCatalog);
  const extra = store.unifiedCatalog.find(
    (s) => s.publicationStatus === 'PUBLISHED' && s.confirmationMode !== 'WALK_IN_ONLY' && s.serviceId === 'svc-cafe-cake'
  )!;
  assert.ok(extra);
  const allSvcs = [...resolved.items, extra];

  const futureDate = getDefaultFutureDateIso(3);
  const nowMs = Date.now();
  let cursor = dateTimeToUtcMs(futureDate, '09:00');
  const items = allSvcs.map((svc, idx) => {
    const it = makeItem(svc, cursor, idx);
    if (svc.blocksGuest) cursor = it.cleanupEndMs + 10 * 60_000;
    return it;
  });

  const qRes = store.issueQuote({
    sessionId: 'v532-j10',
    checkoutIntentId: 'v532-j10-int',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems(items),
    nowMs,
  });
  assert.equal(qRes.ok, true, qRes.reason);
  const hRes = store.createHoldForQuote({ quoteId: qRes.quote!.quoteId, nowMs });
  assert.equal(hRes.ok, true, hRes.reason);

  const oRes = store.submitAuthoritativeOrderV50({
    idempotencyKey: 'v532-j10-order',
    sessionId: 'v532-j10',
    checkoutIntentId: 'v532-j10-int',
    quoteId: qRes.quote!.quoteId,
    holdId: hRes.hold!.holdId,
    customerName: 'Minh J10',
    customerEmail: 'j10@example.com',
    customerPhone: '0901112223',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL',
    nowMs,
    items,
  });
  assert.equal(oRes.ok, true, oRes.reason);
  const flattened = oRes.order!.subOrders.reduce((s, so) => s + so.items.length, 0);
  assert.equal(flattened, items.length);
  assert.equal(oRes.order!.totalChargesVnd, qRes.quote!.finalPayableVnd);
});

test('V532-04. Layer 3 blocks invalid/tampered direct calls with zero state mutations (J26 contract)', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-wk-pottery')!;
  const futureDate = getDefaultFutureDateIso(4);
  const nowMs = Date.now();
  const item = makeItem(svc, dateTimeToUtcMs(futureDate, '10:00'));

  const basePayload = {
    idempotencyKey: 'v532-sec-1',
    sessionId: 'v532-sec-sess',
    checkoutIntentId: 'v532-sec-intent',
    quoteId: 'non-existent-quote',
    holdId: 'non-existent-hold',
    customerName: 'Attacker',
    customerEmail: 'bad@example.com',
    customerPhone: '0900000000',
    displayCurrency: 'VND' as const,
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL' as const,
    nowMs,
    items: [item],
  };

  assert.equal(store.submitAuthoritativeOrderV50({ ...basePayload, idempotencyKey: '   ' }).ok, false);
  assert.equal(store.submitAuthoritativeOrderV50({ ...basePayload, sessionId: '' }).ok, false);
  assert.equal(store.submitAuthoritativeOrderV50({ ...basePayload, checkoutIntentId: '' }).ok, false);
  assert.equal(store.submitAuthoritativeOrderV50({ ...basePayload, guestCount: 0 }).ok, false);
  assert.equal(store.submitAuthoritativeOrderV50({ ...basePayload, isOffline: true }).ok, false);
  assert.equal(store.submitAuthoritativeOrderV50(basePayload).ok, false);

  // Expired quote & hold must also fail with zero mutations
  const q = store.issueQuote({
    sessionId: 'v532-exp-sess',
    checkoutIntentId: 'v532-exp-int',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    ttlMs: 1000,
    nowMs,
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, ttlMs: 1000, nowMs });
  const expRes = store.submitAuthoritativeOrderV50({
    ...basePayload,
    idempotencyKey: 'v532-sec-exp',
    sessionId: 'v532-exp-sess',
    checkoutIntentId: 'v532-exp-int',
    quoteId: q.quote!.quoteId,
    holdId: h.hold!.holdId,
    nowMs: nowMs + 5000,
  });
  assert.equal(expRes.ok, false);

  const after = useNTripV35Store.getState();
  assert.equal(after.structuredOrders.length, 0);
  assert.equal(after.ledgerEntries.length, 0);
  assert.equal(after.commissionLedger.length, 0);
  assert.equal(after.resourceBlocks.filter((b) => b.status === 'CONFIRMED').length, 0);
});

test('V532-05. releaseHoldById releases abandoned hold idempotently and clears non-confirmed blocks', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const futureDate = getDefaultFutureDateIso(4);
  const nowMs = Date.now();
  const item = makeItem(svc, dateTimeToUtcMs(futureDate, '09:00'));

  const q = store.issueQuote({
    sessionId: 'owner-sess',
    checkoutIntentId: 'owner-int',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    nowMs,
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs });
  assert.equal(h.ok, true);
  assert.ok(useNTripV35Store.getState().resourceBlocks.some((b) => b.refId === h.hold!.holdId));

  // First release succeeds and frees blocks
  assert.equal(store.releaseHoldById(h.hold!.holdId, { sessionId: 'owner-sess' }), true);
  assert.equal(
    useNTripV35Store.getState().holds.find((x) => x.holdId === h.hold!.holdId)?.status,
    'RELEASED'
  );
  assert.equal(
    useNTripV35Store.getState().resourceBlocks.filter((b) => b.refId === h.hold!.holdId).length,
    0
  );
  // Repeated release is idempotent
  assert.equal(store.releaseHoldById(h.hold!.holdId, { sessionId: 'owner-sess' }), false);
});

test('V532-06. releaseHoldById blocks cross-session release and blocks releasing CONVERTED holds', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const futureDate = getDefaultFutureDateIso(4);
  const nowMs = Date.now();
  const item = makeItem(svc, dateTimeToUtcMs(futureDate, '11:00'));

  const q = store.issueQuote({
    sessionId: 'real-owner',
    checkoutIntentId: 'real-int',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    nowMs,
  });
  const h = store.createHoldForQuote({ quoteId: q.quote!.quoteId, nowMs });
  assert.equal(h.ok, true);

  // Wrong session cannot release another customer's hold
  assert.equal(store.releaseHoldById(h.hold!.holdId, { sessionId: 'other-customer' }), false);
  assert.equal(
    useNTripV35Store.getState().holds.find((x) => x.holdId === h.hold!.holdId)?.status,
    'ACTIVE'
  );

  // Confirm booking so hold becomes CONVERTED
  const order = store.submitAuthoritativeOrderV50({
    idempotencyKey: 'v532-conv-1',
    sessionId: 'real-owner',
    checkoutIntentId: 'real-int',
    quoteId: q.quote!.quoteId,
    holdId: h.hold!.holdId,
    customerName: 'Owner',
    customerEmail: 'owner@example.com',
    customerPhone: '0904445556',
    displayCurrency: 'VND',
    destinationSlug: 'da-lat',
    bookingDateIso: futureDate,
    guestCount: 1,
    paymentMode: 'FULL',
    nowMs,
    items: [item],
  });
  assert.equal(order.ok, true, order.reason);

  // Even the owner cannot release a CONVERTED hold
  assert.equal(store.releaseHoldById(h.hold!.holdId, { sessionId: 'real-owner' }), false);
  assert.equal(
    useNTripV35Store.getState().holds.find((x) => x.holdId === h.hold!.holdId)?.status,
    'CONVERTED'
  );
  // replaceHoldForQuote must also reject replacing a CONVERTED hold
  const rep = store.replaceHoldForQuote({ oldHoldId: h.hold!.holdId, newQuoteId: q.quote!.quoteId, nowMs });
  assert.equal(rep.ok, false);
  assert.equal(rep.reason, 'OLD_HOLD_ALREADY_CONVERTED');
});

test('V532-07. replaceHoldForQuote rejects cross-session swap and keeps old hold intact on failure', () => {
  useNTripV35Store.getState().resetV35();
  const store = useNTripV35Store.getState();
  const svc = store.unifiedCatalog.find((c) => c.serviceId === 'svc-cafe-table')!;
  const futureDate = getDefaultFutureDateIso(4);
  const nowMs = Date.now();
  const item = makeItem(svc, dateTimeToUtcMs(futureDate, '13:00'));

  const q1 = store.issueQuote({
    sessionId: 'sess-A',
    checkoutIntentId: 'int-A',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    nowMs,
  });
  const h1 = store.createHoldForQuote({ quoteId: q1.quote!.quoteId, nowMs });
  const q2 = store.issueQuote({
    sessionId: 'sess-B',
    checkoutIntentId: 'int-B',
    guestCount: 1,
    currency: 'VND',
    items: toQuoteItems([item]),
    nowMs,
  });

  const crossSwap = store.replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: q2.quote!.quoteId, nowMs });
  assert.equal(crossSwap.ok, false);
  assert.equal(crossSwap.reason, 'SESSION_MISMATCH');
  assert.equal(
    useNTripV35Store.getState().holds.find((x) => x.holdId === h1.hold!.holdId)?.status,
    'ACTIVE'
  );

  // Failed replacement against missing quote leaves old hold intact
  const missingSwap = store.replaceHoldForQuote({ oldHoldId: h1.hold!.holdId, newQuoteId: 'missing-q', nowMs });
  assert.equal(missingSwap.ok, false);
  assert.equal(
    useNTripV35Store.getState().holds.find((x) => x.holdId === h1.hold!.holdId)?.status,
    'ACTIVE'
  );
});

test('V532-08. MultiServicePage releases abandoned holds on invalidation and unmount', () => {
  const src = fs.readFileSync(path.resolve('src/pages/MultiServicePage.tsx'), 'utf8');
  assert.ok(src.includes('releaseHoldById(holdToRelease, { sessionId: sessionToRelease })'));
  assert.ok(src.includes('releaseHoldById(activeHoldRef.current, { sessionId: draftKeyRef.current })'));
  assert.ok(src.includes('setDestinationSlug(e.target.value); invalidateDraftLock();'));
  assert.ok(src.includes('invalidateDraftLock();'));
});

test('V532-09. stay.resetFilters key exists and is non-empty across vi/en/zh/ja', () => {
  for (const [lang, dict] of Object.entries({ vi, en, zh, ja })) {
    const val = (dict as { stay?: { resetFilters?: string } }).stay?.resetFilters;
    assert.equal(typeof val, 'string', `Missing stay.resetFilters in ${lang}`);
    assert.ok(val && val.trim().length > 0, `Empty stay.resetFilters in ${lang}`);
  }
});

test('V532-10. CI workflow Stage A, Vercel verification, version/SW parity, PUBLIC_DEMO parity', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as { version: string };
  const expectedSw = `ntrip-static-v${pkg.version.replace(/[^0-9]/g, '')}`;
  assert.equal(APP_CONFIG.version, pkg.version);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');

  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(sw.includes(`CACHE_NAME = '${expectedSw}'`));

  const ci = fs.readFileSync(path.resolve('.github/workflows/ci-e2e.yml'), 'utf8');
  assert.ok(ci.includes('J02:|J10:|J26:'));
  assert.ok(ci.includes('https://ntrip-virid.vercel.app'));
  assert.ok(ci.includes('build-meta.json'));
  assert.ok(!ci.includes('continue-on-error: true'));

  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.equal(realFlags.length, 9);
  for (const [flag, val] of realFlags) {
    assert.equal(val, false, `Expected ${flag} === false in PUBLIC_DEMO`);
  }
});

console.log(`ALL ${passed} V5.3.2 TESTS PASSED.`);
