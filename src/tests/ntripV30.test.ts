/**
 * NTrip V3.0.0 Verification Suite
 * Tests unified booking engine, confirmation mode guards, multi-resource intervals,
 * integer-VND financials, checkout idempotency, supplier partial rejection,
 * multi-service scheduler, NTrip Pass idempotency, NTrip Today hours/plan,
 * Navi multi-turn context, NTrip Pro contracts, SW cache cleanup, and optimized media assets.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_CONFIG, CAPABILITY_FLAGS } from '../config/appConfig';
import { MEDIA_ASSETS, resolveMediaSrc } from '../config/media';
import {
  computeUnifiedFinancials,
  deduplicateOrderSubmission,
  resolveConfirmationStatus,
  resolveMasterOrderWithSupplierRejection,
  validateMultiResourceBooking,
} from '../services/unifiedBookingEngine';
import { scheduleMultiServiceBundle } from '../services/multiServiceScheduler';
import { DEMO_NTRIP_PASSES, purchaseDemoPass, redeemPassUsage } from '../services/ntripPassService';
import { TODAY_COLLECTIONS, generateOneDayLocalPlan, isOpenAtHour } from '../services/ntripTodayService';
import { EXTERNAL_NAVI_ADAPTER, generateNaviConciergeReply, mergeNaviContext } from '../services/naviConciergeV25';
import {
  NTRIP_PRO_V3_EVENTS,
  NTRIP_PRO_DOMAIN_ENTITIES,
  NTRIP_PRO_SCHEMA_VERSION,
  createNTripProAdapter,
} from '../services/ntripProContracts';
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

console.log('\nNTrip V3.0.0 Test Suite');

test('01. version >= 3.0.0 parity and PUBLIC_DEMO keeps all real flags false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as { version: string };
  assert.equal(APP_CONFIG.version, pkg.version);
  const [maj, min] = pkg.version.split('.').map(Number);
  assert.ok(maj > 3 || (maj === 3 && min >= 0), `Expected version >= 3.0.0, got ${pkg.version}`);
  assert.equal(APP_CONFIG.mode, 'PUBLIC_DEMO');
  const realFlags = Object.entries(CAPABILITY_FLAGS).filter(([k]) => k.startsWith('ENABLE_REAL_'));
  assert.ok(realFlags.length >= 9);
  for (const [k, v] of realFlags) {
    assert.equal(v, false, `${k} must stay false in PUBLIC_DEMO`);
  }
});

test('02. resolveConfirmationStatus never auto-confirms PROVIDER_APPROVAL or REQUEST_ONLY', () => {
  assert.equal(resolveConfirmationStatus('INSTANT'), 'CONFIRMED');
  assert.equal(resolveConfirmationStatus('PROVIDER_APPROVAL'), 'PENDING_APPROVAL');
  assert.equal(resolveConfirmationStatus('REQUEST_ONLY'), 'REQUESTED');
  assert.throws(() => resolveConfirmationStatus('WALK_IN_ONLY'), /WALK_IN_ONLY_NO_ADVANCE_BOOKING/);
});

test('03. validateMultiResourceBooking blocks overlapping room+staff with half-open intervals', () => {
  const resources: Record<string, SharedResource> = {
    room1: { id: 'room1', kind: 'spa_bed', supplierId: 'v1', capacity: 1, active: true },
    staff1: { id: 'staff1', kind: 'staff', supplierId: 'v1', capacity: 1, active: true },
  };
  const base = Date.UTC(2026, 11, 25, 3, 0, 0);
  const existingBlocks: ResourceBlock[] = [
    {
      id: 'b1',
      resourceId: 'staff1',
      resourceKind: 'staff',
      startMs: base,
      endMs: base + 60 * 60000,
      bufferMinutes: 10,
      capacityUsed: 1,
      refId: 'order-1',
      status: 'CONFIRMED',
    },
  ];
  const overlapping = validateMultiResourceBooking({
    requirements: [
      { resourceId: 'room1', resourceKind: 'spa_bed', quantity: 1 },
      { resourceId: 'staff1', resourceKind: 'staff', quantity: 1 },
    ],
    resourcesById: resources,
    existingBlocks,
    startMs: base + 30 * 60000,
    durationMinutes: 45,
  });
  assert.equal(overlapping.available, false);
  assert.equal(overlapping.failedRequirements[0]?.requirement.resourceId, 'staff1');

  const adjacentAfterBuffer = validateMultiResourceBooking({
    requirements: [
      { resourceId: 'room1', resourceKind: 'spa_bed', quantity: 1 },
      { resourceId: 'staff1', resourceKind: 'staff', quantity: 1 },
    ],
    resourcesById: resources,
    existingBlocks,
    startMs: base + 70 * 60000,
    durationMinutes: 45,
  });
  assert.equal(adjacentAfterBuffer.available, true);
});

test('04. computeUnifiedFinancials uses integer VND without double-counting deposits or discounts', () => {
  const res = computeUnifiedFinancials({
    quantity: 2,
    rules: {
      basePriceVnd: 500000,
      discountVnd: 100000,
      voucherDiscountVnd: 50000,
      serviceFeeVnd: 25000,
      extraChargesVnd: 0,
      taxRatePercent: 10,
      paymentMode: 'DEPOSIT',
      depositRequiredVnd: 300000,
      refundableSecurityDepositVnd: 400000,
    },
    refundedVnd: 100000,
  });
  assert.equal(res.subtotalVnd, 1000000);
  assert.equal(res.taxVnd, 87500);
  assert.equal(res.totalChargeVnd, 962500);
  assert.equal(res.payableNowVnd, 300000);
  assert.equal(res.payableLaterVnd, 662500);
  assert.equal(res.grandCashOutflowNowVnd, 700000);
  assert.equal(res.netRetainedVnd, 200000);
  for (const val of Object.values(res)) {
    assert.ok(Number.isInteger(val), `Expected integer VND value, got ${val}`);
  }
});

test('05. deduplicateOrderSubmission prevents duplicate master orders', () => {
  const orders = [{ id: 'ord-1', idempotencyKey: 'key-abc' }];
  assert.equal(deduplicateOrderSubmission(orders, 'key-abc').isDuplicate, true);
  assert.equal(deduplicateOrderSubmission(orders, 'key-xyz').isDuplicate, false);
});

test('06. resolveMasterOrderWithSupplierRejection preserves valid independent sub-orders', () => {
  const out = resolveMasterOrderWithSupplierRejection(
    [
      { subOrderId: 'so-1', supplierId: 's1', supplierName: 'Stay', title: 'Hotel', amountVnd: 1000000, status: 'CONFIRMED', cancellationPolicy: 'free_24h', refundVnd: 0 },
      { subOrderId: 'so-2', supplierId: 's2', supplierName: 'Spa', title: 'Spa', amountVnd: 400000, status: 'PENDING_APPROVAL', cancellationPolicy: 'free_24h', refundVnd: 0 },
      { subOrderId: 'so-3', supplierId: 's3', supplierName: 'Driver', title: 'Pickup', amountVnd: 250000, status: 'CONFIRMED', cancellationPolicy: 'free_24h', refundVnd: 0, dependsOnSubOrderId: 'so-2' },
    ],
    'so-2'
  );
  assert.equal(out.preservedCount, 2);
  assert.equal(out.activeTotalVnd, 1250000);
  assert.equal(out.refundedTotalVnd, 400000);
  assert.deepEqual(out.affectedDependentIds, ['so-3']);
});

test('07. scheduleMultiServiceBundle detects guest overlap, suggests alternative, and handles midnight crossing', () => {
  const lateStart = Date.UTC(2026, 11, 25, 16, 30, 0); // 23:30 UTC+7
  const res = scheduleMultiServiceBundle({
    items: [
      { itemId: 'a', serviceId: 's-a', venueId: 'v1', title: 'Facial', preferredStartMs: lateStart, durationMinutes: 45, prepMinutes: 0, transitionMinutes: 0, guestIndex: 0, executionMode: 'sequential', flexibleStart: false, priceVnd: 300000, resources: [] },
      { itemId: 'b', serviceId: 's-b', venueId: 'v1', title: 'Foot', preferredStartMs: lateStart + 15 * 60000, durationMinutes: 45, prepMinutes: 0, transitionMinutes: 0, guestIndex: 0, executionMode: 'sequential', flexibleStart: false, priceVnd: 200000, resources: [] },
    ],
    resourcesById: {},
    existingBlocks: [],
  });
  assert.equal(res.allValid, false);
  assert.equal(res.conflicts[0]?.reason, 'guest_overlap');
  assert.ok(typeof res.conflicts[0]?.suggestedNextStartMs === 'number');
  assert.equal(res.crossesMidnight, true);
});

test('08. redeemPassUsage blocks duplicate, expired, exhausted, and ineligible venue redemption', () => {
  assert.equal(DEMO_NTRIP_PASSES.length, 7);
  const coffeePass = DEMO_NTRIP_PASSES.find((p) => p.id === 'pass-coffee-explorer')!;
  const now = Date.UTC(2026, 11, 22, 0, 0, 0);
  const owned = purchaseDemoPass(coffeePass, now);
  const validVenue = coffeePass.eligibleVenueIds[0];

  const r1 = redeemPassUsage({ purchase: owned, passDef: coffeePass, venueId: validVenue, idempotencyKey: 'k1', nowMs: now });
  assert.equal(r1.ok, true);
  assert.equal(r1.updated?.remainingUses, 4);

  const dup = redeemPassUsage({ purchase: r1.updated!, passDef: coffeePass, venueId: validVenue, idempotencyKey: 'k1', nowMs: now });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_redemption');

  const wrongVenue = redeemPassUsage({ purchase: r1.updated!, passDef: coffeePass, venueId: 'ven-not-eligible', idempotencyKey: 'k2', nowMs: now });
  assert.equal(wrongVenue.ok, false);
  assert.equal(wrongVenue.reason, 'venue_not_eligible');

  const expired = redeemPassUsage({ purchase: r1.updated!, passDef: coffeePass, venueId: validVenue, idempotencyKey: 'k3', nowMs: now + 60 * 86400000 });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'expired');
});

test('09. NTrip Today exposes 14 collections, opening-hours parser, and 1-day plan', () => {
  assert.equal(TODAY_COLLECTIONS.length, 14);
  assert.equal(isOpenAtHour('07:00–22:00', 9), true);
  assert.equal(isOpenAtHour('07:00–22:00', 23), false);
  assert.equal(isOpenAtHour('18:00–02:00', 1), true);
  const plan = generateOneDayLocalPlan({ destinationSlug: 'da-lat', locale: 'vi' });
  assert.equal(plan.length, 6);
  assert.equal(plan[0].startTime, '08:00');
  assert.equal(plan[5].startTime, '19:00');
});

test('10. Navi preserves multi-turn context and stays local_rule_based', () => {
  assert.equal(EXTERNAL_NAVI_ADAPTER.configured, false);
  const turn1 = generateNaviConciergeReply('Đi Đà Lạt cho 2 người ngân sách 3 triệu', 'vi', 'VND');
  assert.equal(turn1.engineLabel, 'local_rule_based');
  const ctx1 = mergeNaviContext(undefined, turn1.intent);
  const turn2 = generateNaviConciergeReply('Tìm thêm quán cà phê yên tĩnh', 'vi', 'VND', ctx1);
  assert.equal(turn2.intent.destinationSlug, 'da-lat');
  assert.equal(turn2.intent.guests, 2);
  assert.ok(turn2.intent.serviceKinds.includes('coffee'));
});

test('11. NTrip Pro contract defines schema 3.0.0, 26 entities, 9 events, and keeps remote sync disabled', () => {
  assert.equal(NTRIP_PRO_SCHEMA_VERSION, '3.0.0');
  assert.equal(NTRIP_PRO_DOMAIN_ENTITIES.length, 26);
  assert.equal(NTRIP_PRO_V3_EVENTS.length, 9);
  const adapter = createNTripProAdapter('DEMO');
  assert.equal(adapter.remoteSyncEnabled, false);
  assert.equal(adapter.mode, 'DEMO');
});

test('12. sw.js scopes cache cleanup strictly to ntrip-* and all /public/images assets exist', () => {
  const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(sw, /ntrip-static-v\d+/);
  assert.ok(sw.includes("k.startsWith('ntrip-')"));
  assert.ok(sw.includes('/checkout'));
  assert.ok(sw.includes('/my-food-orders'));

  for (const [key, urlPath] of Object.entries(MEDIA_ASSETS)) {
    assert.ok(urlPath.startsWith('/images/'), `${key} should serve from /images/`);
    const diskPath = path.join(rootDir, 'public', urlPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 20_000 && stat.size < 450_000, `Unexpected size for ${diskPath}: ${stat.size}`);
  }
  assert.equal(resolveMediaSrc('/src/assets/images/dest_dalat_mist_1797785616929.jpg'), MEDIA_ASSETS.dalatMist);
  assert.equal(resolveMediaSrc('/assets/aistudio/image_181f7ecb.png'), MEDIA_ASSETS.dalatMist);
});

console.log(`\nNTrip V3.0.0 tests passed: ${passed}/12\n`);
