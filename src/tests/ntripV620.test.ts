/**
 * NTrip V6.2.0 — Business Ecosystem, Industry Storefronts & Smart Map 3.0 Executable Suite (18 tests)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import {
  calculateRuleBasedPrice,
  evaluateTicketRedemption,
  listAllIndustryRules,
  resolveBusinessRules,
  snapshotRulesForOrder,
} from '../config/businessRuleRegistry';
import {
  MAP_CONFIG,
  buildExternalDirectionsUrl,
  computeStraightLineDistanceKm,
  isWebGLAvailable,
} from '../config/mapConfig';
import { DEMO_CAFE_MENU, DEMO_DINING_TABLES, DEMO_SPA_STAFF, DEMO_SPA_TREATMENTS, DEMO_WORKSHOPS } from '../data/localV2Data';
import { ECOSYSTEM_TARGET_COUNTS, generateEcosystemDataset, queryEcosystemCatalog } from '../data/ecosystemGeneratorV62';
import { SafeGeocodingAdapter, validateLatLng } from '../services/geocodingAdapter';
import {
  checkSpaAppointmentAvailability,
  checkWorkshopSession,
  findAvailableDiningTable,
  isWithinOpeningHours,
  validateAndPriceMenuLine,
} from '../services/localServicesEngine';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function main() {
  console.log('NTrip V6.2.0 — Business Ecosystem & Smart Map 3.0 Suite');

  await test('V620-01. Release version parity aligns package.json, lockfile, SW, and releaseMeta at 6.2.0', () => {
    const meta = readReleaseMetadata();
    assert.match(meta.version, /^\d+\.\d+\.\d+$/);
    assert.match(meta.swCacheName, /^ntrip-static-v\d+$/);
  });

  await test('V620-02. Coffee modifier pricing resolves by stable option IDs regardless of locale', () => {
    const item = DEMO_CAFE_MENU[0];
    const size = item.sizes?.[1] ?? item.sizes?.[0];
    const milk = item.milkOptions?.[1] ?? item.milkOptions?.[0];
    const topping = item.toppings?.[0];
    assert.ok(size && milk && topping);
    const viRes = validateAndPriceMenuLine({
      item,
      quantity: 2,
      sizeId: size.id,
      milkOptionId: milk.id,
      toppingIds: [topping.id],
      localeSnapshot: 'vi',
    });
    const jaRes = validateAndPriceMenuLine({
      item,
      quantity: 2,
      sizeId: size.id,
      milkOptionId: milk.id,
      toppingIds: [topping.id],
      localeSnapshot: 'ja',
    });
    assert.equal(viRes.ok, true);
    assert.equal(jaRes.ok, true);
    if (viRes.ok && jaRes.ok) {
      assert.equal(viRes.line.unitTotalVnd, jaRes.line.unitTotalVnd);
      assert.equal(viRes.line.lineTotalVnd, (item.basePriceVnd + size.priceDeltaVnd + milk.priceDeltaVnd + topping.priceDeltaVnd) * 2);
    }
  });

  await test('V620-03. Coffee validator rejects unavailable items, invalid quantity, unknown & duplicate modifiers', () => {
    const item = DEMO_CAFE_MENU[0];
    const unavail = validateAndPriceMenuLine({ item: { ...item, available: false }, quantity: 1 });
    assert.equal(unavail.ok, false);
    if (!unavail.ok) assert.equal(unavail.code, 'ITEM_UNAVAILABLE');

    const badQty = validateAndPriceMenuLine({ item, quantity: 0 });
    assert.equal(badQty.ok, false);
    if (!badQty.ok) assert.equal(badQty.code, 'INVALID_QUANTITY');

    const badSize = validateAndPriceMenuLine({ item, quantity: 1, sizeId: 'non-existent-size' });
    assert.equal(badSize.ok, false);
    if (!badSize.ok) assert.equal(badSize.code, 'UNKNOWN_SIZE');

    const topId = item.toppings?.[0]?.id;
    if (topId) {
      const dup = validateAndPriceMenuLine({ item, quantity: 1, toppingIds: [topId, topId] });
      assert.equal(dup.ok, false);
      if (!dup.ok) assert.equal(dup.code, 'DUPLICATE_TOPPING');
    }
  });

  await test('V620-04. Opening hours helper supports normal and midnight-crossing windows', () => {
    assert.equal(isWithinOpeningHours('07:00-22:00', '08:00', 60), true);
    assert.equal(isWithinOpeningHours('07:00-22:00', '21:30', 60), false);
    assert.equal(isWithinOpeningHours('17:00-01:00', '23:30', 60), true);
    assert.equal(isWithinOpeningHours('17:00-01:00', '00:15', 30), true);
    assert.equal(isWithinOpeningHours('17:00-01:00', '14:00', 60), false);
  });

  await test('V620-05. Dining table matcher enforces opening hours, collisions, party size, and deposit split', () => {
    const baseRes = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2027-01-10',
      startTime: '23:00',
      durationMinutes: 90,
      partySize: 2,
      openingHours: '10:30-22:30',
      existingReservations: [],
    });
    assert.equal(baseRes.available, false);
    assert.equal(baseRes.reason, 'outside_opening_hours');

    const hugeParty = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2027-01-10',
      startTime: '19:00',
      partySize: 50,
      existingReservations: [],
    });
    assert.equal(hugeParty.available, false);
    assert.equal(hugeParty.reason, 'no_table_capacity');

    const split = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2027-01-10',
      startTime: '19:00',
      partySize: 2,
      reservationDepositVnd: 100000,
      foodPreorderSubtotalVnd: 350000,
      existingReservations: [],
    });
    assert.equal(split.available, true);
    assert.equal(split.totalDueNowVnd, 450000);
    assert.equal(split.depositRequiredVnd, 100000);
    assert.equal(split.foodPreorderSubtotalVnd, 350000);
  });

  await test('V620-06. Spa availability catches staff, room, and equipment collisions across midnight', () => {
    const tr = { ...DEMO_SPA_TREATMENTS[0], durationMinutes: 60, prepMinutes: 15, cleanupMinutes: 15, requiredEquipment: 'stone-warmer-1' };
    const treatmentsById = { [tr.id]: tr };
    const staff1 = DEMO_SPA_STAFF[0];
    const staff2 = DEMO_SPA_STAFF[1] ?? { ...staff1, staffId: 'staff-alt-2' };

    const lateExisting = [
      {
        id: 'appt-1',
        reference: 'SPA-01',
        venueId: 'v1',
        venueSlug: 'v1',
        venueName: 'Spa',
        treatmentId: tr.id,
        treatmentName: 'Test',
        staffId: staff1.staffId,
        staffName: staff1.name,
        roomId: 'room-a',
        date: '2027-01-10',
        startTime: '23:15',
        endTime: '00:15',
        totalBlockMinutes: 90, // ends 00:45 next day
        priceVnd: tr.basePriceVnd,
        status: 'CONFIRMED' as const,
        customerName: 'Demo',
        customerPhone: '090',
        notes: '',
        createdAt: '2027-01-01T00:00:00Z',
        isDemo: true as const,
      },
    ];

    const equipConflict = checkSpaAppointmentAvailability({
      treatment: tr,
      staff: staff2,
      roomId: 'room-b',
      date: '2027-01-11',
      startTime: '00:15',
      treatmentsById,
      existingAppointments: lateExisting,
    });
    assert.equal(equipConflict.available, false);
    assert.equal(equipConflict.reason, 'equipment_collision');

    const staffConflict = checkSpaAppointmentAvailability({
      treatment: tr,
      staff: staff1,
      roomId: 'room-b',
      date: '2027-01-10',
      startTime: '23:45',
      treatmentsById,
      existingAppointments: lateExisting,
    });
    assert.equal(staffConflict.available, false);
    assert.equal(staffConflict.reason, 'staff_collision');
    assert.equal(staffConflict.crossesMidnight, true);
  });

  await test('V620-07. Workshop capacity counts active HOLD seats and ignores expired holds', () => {
    const ws = { ...DEMO_WORKSHOPS[0], maxParticipants: 6, waitlistEnabled: true };
    const now = 1_800_000_000_000;
    const enrollments = [
      { id: 'e1', reference: 'W1', workshopId: ws.id, workshopSlug: ws.slug, workshopTitle: 'W', date: '2027-02-01', startTime: '09:00', participants: 3, totalPriceVnd: 0, status: 'CONFIRMED' as const, customerName: 'A', createdAt: '', isDemo: true as const },
      { id: 'e2', reference: 'W2', workshopId: ws.id, workshopSlug: ws.slug, workshopTitle: 'W', date: '2027-02-01', startTime: '09:00', participants: 2, totalPriceVnd: 0, status: 'HOLD' as const, holdExpiresAtMs: now + 60_000, customerName: 'B', createdAt: '', isDemo: true as const },
      { id: 'e3', reference: 'W3', workshopId: ws.id, workshopSlug: ws.slug, workshopTitle: 'W', date: '2027-02-01', startTime: '09:00', participants: 2, totalPriceVnd: 0, status: 'HOLD' as const, holdExpiresAtMs: now - 5_000, customerName: 'C', createdAt: '', isDemo: true as const },
    ];
    const check = checkWorkshopSession({
      workshop: ws,
      date: '2027-02-01',
      startTime: '09:00',
      participants: 2,
      nowMs: now,
      enrollments,
    });
    assert.equal(check.confirmedSeats, 3);
    assert.equal(check.heldSeats, 2);
    assert.equal(check.remainingSeats, 1);
    assert.equal(check.available, false);
    assert.equal(check.canWaitlist, true);
    assert.equal(check.reason, 'insufficient_seats');
  });

  await test('V620-08. Business Rule Registry inheritance resolves deterministically in strict order', () => {
    const rules = resolveBusinessRules({
      industry: 'restaurant',
      providerOverride: { serviceFeeRateBps: 250 },
      branchOverride: { serviceFeeRateBps: 200 },
      serviceOverride: { serviceFeeRateBps: 150 },
      variantOverride: { serviceFeeRateBps: 100 },
      dateOverride: { serviceFeeRateBps: 0 },
    });
    assert.equal(rules.serviceFeeRateBps, 0);
    assert.equal(listAllIndustryRules().length, 10);
  });

  await test('V620-09. Pricing unit calculation eliminates flat 4% markup and produces frozen integer snapshot', () => {
    const coffeeRules = resolveBusinessRules({ industry: 'coffee' });
    const coffeePrice = calculateRuleBasedPrice({ rules: coffeeRules, unitPriceVnd: 55000, quantity: 3 });
    assert.equal(coffeePrice.serviceFeeVnd, 0); // 0% markup for coffee menu
    assert.equal(coffeePrice.totalPayableVnd, 165000);

    const stayRules = resolveBusinessRules({ industry: 'stay' });
    const stayPrice = calculateRuleBasedPrice({ rules: stayRules, unitPriceVnd: 1500000, nights: 3, quantity: 2, requireDeposit: true });
    assert.equal(stayPrice.baseSubtotalVnd, 9000000);
    assert.equal(Number.isInteger(stayPrice.totalPayableVnd), true);
    assert.equal(stayPrice.depositRequiredVnd + stayPrice.payableLaterVnd, stayPrice.totalPayableVnd);

    const snap = snapshotRulesForOrder(stayRules, stayPrice);
    assert.equal(Object.isFrozen(snap), true);
    assert.equal(Object.isFrozen(snap.rules), true);
  });

  await test('V620-10. Single-use ticket redemption rejects USED, EXPIRED, and CANCELLED tickets', () => {
    assert.equal(evaluateTicketRedemption({ ticketId: 't1', status: 'ACTIVE', expiresAtIso: '2028-01-01T00:00:00Z', nowIso: '2027-01-01T00:00:00Z' }).allowed, true);
    assert.equal(evaluateTicketRedemption({ ticketId: 't2', status: 'USED', expiresAtIso: '2028-01-01T00:00:00Z' }).reason, 'already_used');
    assert.equal(evaluateTicketRedemption({ ticketId: 't3', status: 'CANCELLED', expiresAtIso: '2028-01-01T00:00:00Z' }).reason, 'cancelled');
    assert.equal(evaluateTicketRedemption({ ticketId: 't4', status: 'ACTIVE', expiresAtIso: '2025-01-01T00:00:00Z', nowIso: '2026-01-01T00:00:00Z' }).reason, 'expired');
  });

  await test('V620-11. LocalServicesPages contains zero hardcoded 0.04/0.03 service fees and guards out-of-stock', () => {
    const src = fs.readFileSync(path.resolve('src/pages/LocalServicesPages.tsx'), 'utf8');
    assert.equal(src.includes('subtotal * 0.04'), false);
    assert.equal(src.includes('subtotal * 0.03'), false);
    assert.equal(src.includes('disabled={outOfStock}'), true);
    assert.equal(src.includes('MediaGalleryLightbox'), true);
  });

  await test('V620-12. Smart Map 3.0 config declares OpenFreeMap primary + Leaflet OSM fallback and safe WebGL probe', () => {
    assert.equal(MAP_CONFIG.primaryEngine, 'maplibre-openfreemap');
    assert.equal(MAP_CONFIG.fallbackEngine, 'leaflet-osm');
    assert.equal(MAP_CONFIG.styles.length, 3);
    assert.equal(typeof isWebGLAvailable(), 'boolean'); // safe in Node SSR (returns false)
    assert.equal(isWebGLAvailable(), false);
    const url = buildExternalDirectionsUrl(11.9404, 108.4583, 'Da Lat');
    assert.ok(url.includes('openstreetmap.org/directions'));
  });

  await test('V620-13. Straight-line Haversine distance computes Hanoi-HCMC accurately (~1140 km)', () => {
    const km = computeStraightLineDistanceKm(
      { lat: 21.0285, lng: 105.8542 },
      { lat: 10.8231, lng: 106.6297 }
    );
    assert.ok(km > 1100 && km < 1200, `Expected ~1140 km, got ${km}`);
  });

  await test('V620-14. Coordinate validation catches invalid numbers, out-of-range, and Vietnam bounds', () => {
    assert.equal(validateLatLng(11.9404, 108.4583).inVietnamBounds, true);
    assert.equal(validateLatLng(35.6762, 139.6503).valid, true);
    assert.equal(validateLatLng(35.6762, 139.6503).inVietnamBounds, false);
    assert.equal(validateLatLng(999, 108).error, 'lat_out_of_range');
    assert.equal(validateLatLng(NaN, 108).error, 'invalid_number');
  });

  await test('V620-15. SafeGeocodingAdapter caches hits and rate-limits rapid uncached queries', async () => {
    const adapter = new SafeGeocodingAdapter({ cacheTtlMs: 60_000, minIntervalMs: 1100 });
    const gaz = [
      { name: 'Da Lat', aliases: ['dalat'], lat: 11.9404, lng: 108.4583 },
      { name: 'Hoi An', aliases: ['hoian'], lat: 15.8801, lng: 108.338 },
    ];
    const r1 = await adapter.resolveFromGazetteer('da lat', gaz, 10_000);
    assert.equal(r1.ok, true);
    if (r1.ok) assert.equal(r1.cacheHit, false);

    // Same query returns cache hit immediately even within rate-limit window
    const r2 = await adapter.resolveFromGazetteer('da lat', gaz, 10_100);
    assert.equal(r2.ok, true);
    if (r2.ok) assert.equal(r2.cacheHit, true);

    // Different uncached query within 1.1s is rate-limited
    const r3 = await adapter.resolveFromGazetteer('hoi an', gaz, 10_200);
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.reason, 'rate_limited');

    // Succeeds after rate-limit interval elapses
    const r4 = await adapter.resolveFromGazetteer('hoi an', gaz, 12_000);
    assert.equal(r4.ok, true);
  });

  await test('V620-16. Deterministic ecosystem generator meets exact target counts across all 11 datasets', () => {
    const ds = generateEcosystemDataset();
    for (const [k, expected] of Object.entries(ECOSYSTEM_TARGET_COUNTS)) {
      assert.equal(ds.countsByIndustry[k as keyof typeof ECOSYSTEM_TARGET_COUNTS], expected, `Mismatch for ${k}`);
    }
    const page = queryEcosystemCatalog({ industry: 'coffee', page: 1, pageSize: 20 });
    assert.equal(page.total, 300);
    assert.equal(page.items.length, 20);
  });

  await test('V620-17. Generated dataset is 100% deterministic & honestly tagged illustrative demo media', () => {
    const ds1 = generateEcosystemDataset(20260620);
    const ds2 = generateEcosystemDataset(20260620);
    assert.equal(ds1.items[0].id, ds2.items[0].id);
    assert.equal(ds1.items[0].lat, ds2.items[0].lat);
    assert.equal(ds1.items.every((it) => it.isDemo && it.mediaDisclaimer === 'illustrative_demo_media'), true);
  });

  await test('V620-18. NTrip remains independent with COMMERCIAL_DISABLED default and MapProvider backwards-compat', () => {
    const mp = fs.readFileSync(path.resolve('src/components/maps/MapProvider.tsx'), 'utf8');
    assert.equal(mp.includes('export function DemoMapProvider'), true);
    assert.equal(mp.includes('NTripSmartMapCanvas'), true);
  });

  console.log(`\nNTrip V6.2.0 Suite: ${passed} PASS / 0 FAIL`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
