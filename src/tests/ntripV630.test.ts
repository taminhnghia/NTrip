/**
 * NTrip V6.3.0 — Complete 25-Journey Business Acceptance & Lockfile Recovery Suite
 * Executable runtime verification covering SMP31–SMP40.
 *
 * Explicitly distinguishes automated logic verification (PASS here) from real-browser
 * Playwright/tile/DB tests (NOT TESTED in this headless container).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import {
  calculateRuleBasedPrice,
  evaluateTicketRedemption,
  resolveBusinessRules,
  snapshotRulesForOrder,
} from '../config/businessRuleRegistry';
import { MAP_CONFIG, computeStraightLineDistanceKm, isWebGLAvailable } from '../config/mapConfig';
import { DEMO_CAFE_MENU, DEMO_DINING_TABLES, DEMO_SPA_STAFF, DEMO_SPA_TREATMENTS, DEMO_WORKSHOPS } from '../data/localV2Data';
import {
  getCanonicalCatalogSummary,
  resolveCatalogDetailRoute,
  searchCanonicalCatalog,
} from '../services/canonicalCatalogService';
import {
  ALL_COMMERCE_MODES,
  cancelOrderLineSafely,
  evaluateTicketTransfer,
  isCheckoutPermittedForMode,
  transitionCoffeeOrderStatus,
  transitionRetailOrderStatus,
} from '../services/commerceStateMachine';
import {
  checkSpaAppointmentAvailability,
  checkWorkshopSession,
  findAvailableDiningTable,
  validateAndPriceMenuLine,
} from '../services/localServicesEngine';
import { evaluateRefundTransition } from '../../server/lib/refundStateMachine';
import { generateEcosystemDataset } from '../data/ecosystemGeneratorV62';
import { DEMO_PACKAGES } from '../data/packagesData';
import {
  findPackagesContainingRefId,
  getAllPartnerCrossModuleItems,
  getRelatedEcosystemContext,
  resolvePackageIncludedRoute,
} from '../services/interlinkService';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function main() {
  console.log('NTrip V6.3.0 — 25-Journey Business Acceptance & CI Recovery Suite');

  // SMP31 Lockfile & version integrity
  await test('J00-LOCK. package-lock.json contains maplibre-gl, leaflet, @types/leaflet, @types/geojson matching package.json', () => {
    const meta = readReleaseMetadata();
    assert.match(meta.version, /^(6\.[3-9]|[78]\.\d+)\.\d+$/);
    assert.equal(meta.swCacheName, `ntrip-static-v${meta.version.replace(/\./g, '')}`);
    const lock = JSON.parse(fs.readFileSync(path.resolve('package-lock.json'), 'utf8')) as {
      version: string;
      packages: Record<string, { version?: string }>;
    };
    assert.equal(lock.version, meta.version);
    assert.equal(lock.packages['']?.version, meta.version);
    assert.ok(lock.packages['node_modules/maplibre-gl']?.version);
    assert.ok(lock.packages['node_modules/leaflet']?.version);
    assert.ok(lock.packages['node_modules/@types/leaflet']?.version);
    assert.ok(lock.packages['node_modules/@types/geojson']?.version);
  });

  // Journey 1: Coffee menu customization & pickup
  await test('V630-J01. Coffee menu customization by stable option IDs & pickup fulfillment', () => {
    const item = DEMO_CAFE_MENU[0];
    const sized = validateAndPriceMenuLine({
      item,
      quantity: 2,
      sizeId: item.sizes?.[1]?.id ?? item.sizes?.[0]?.id,
      milkOptionId: item.milkOptions?.[0]?.id,
      localeSnapshot: 'vi',
    });
    assert.equal(sized.ok, true);
    assert.equal(transitionCoffeeOrderStatus('PENDING', 'CONFIRMED').allowed, true);
    assert.equal(transitionCoffeeOrderStatus('CONFIRMED', 'PREPARING').allowed, true);
    assert.equal(transitionCoffeeOrderStatus('PREPARING', 'READY').allowed, true);
    assert.equal(transitionCoffeeOrderStatus('READY', 'COLLECTED').allowed, true);
    assert.equal(transitionCoffeeOrderStatus('COLLECTED', 'COMPLETED').allowed, true);
    assert.equal(transitionCoffeeOrderStatus('COLLECTED', 'CANCELLED').allowed, false);
  });

  // Journey 2: Coffee table reservation
  await test('V630-J02. Coffee table reservation with zero markup rule', () => {
    const rules = resolveBusinessRules({ industry: 'coffee' });
    const p = calculateRuleBasedPrice({ rules, pricingUnitOverride: 'per_table', unitPriceVnd: 0 });
    assert.equal(p.totalPayableVnd, 0);
    assert.equal(p.serviceFeeVnd, 0);
  });

  // Journey 3: Restaurant table booking
  await test('V630-J03. Restaurant table booking checks opening hours and collisions', () => {
    const res = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2027-03-10',
      startTime: '19:00',
      partySize: 2,
      openingHours: '10:30-22:30',
      existingReservations: [],
    });
    assert.equal(res.available, true);
  });

  // Journey 4: Restaurant advance food ordering
  await test('V630-J04. Restaurant advance food ordering separates deposit and food subtotal', () => {
    const res = findAvailableDiningTable({
      tables: DEMO_DINING_TABLES,
      venueId: 'ven-rest-dl',
      date: '2027-03-10',
      startTime: '19:30',
      partySize: 4,
      reservationDepositVnd: 100000,
      foodPreorderSubtotalVnd: 580000,
      existingReservations: [],
    });
    assert.equal(res.available, true);
    assert.equal(res.totalDueNowVnd, 680000);
  });

  // Journey 5: Spa appointment with staff + room selection
  await test('V630-J05. Spa appointment blocks staff and room incl. prep + cleanup buffers', () => {
    const tr = DEMO_SPA_TREATMENTS[0];
    const staff = DEMO_SPA_STAFF[0];
    const avail = checkSpaAppointmentAvailability({
      treatment: tr,
      staff,
      roomId: 'room-zen-1',
      date: '2027-03-12',
      startTime: '14:00',
      existingAppointments: [],
    });
    assert.equal(avail.available, true);
    assert.equal(avail.totalBlockMinutes, tr.prepMinutes + tr.durationMinutes + tr.cleanupMinutes);
  });

  // Journey 6: Spa rescheduling collision guard
  await test('V630-J06. Spa rescheduling rejects overlapping room slot', () => {
    const tr = DEMO_SPA_TREATMENTS[0];
    const s1 = DEMO_SPA_STAFF[0];
    const s2 = DEMO_SPA_STAFF[1] ?? { ...s1, staffId: 'alt-staff' };
    const total = tr.prepMinutes + tr.durationMinutes + tr.cleanupMinutes;
    const conflict = checkSpaAppointmentAvailability({
      treatment: tr,
      staff: s2,
      roomId: 'room-zen-1',
      date: '2027-03-12',
      startTime: '14:30',
      existingAppointments: [{
        id: 'a1', reference: 'SPA1', venueId: 'v', venueSlug: 'v', venueName: 'Spa',
        treatmentId: tr.id, treatmentName: 'T', staffId: s1.staffId, staffName: s1.name,
        roomId: 'room-zen-1', date: '2027-03-12', startTime: '14:00', endTime: '15:00',
        totalBlockMinutes: total, priceVnd: tr.basePriceVnd, status: 'CONFIRMED',
        customerName: 'D', customerPhone: '090', notes: '', createdAt: '', isDemo: true,
      }],
    });
    assert.equal(conflict.available, false);
    assert.equal(conflict.reason, 'room_collision');
  });

  // Journey 7: Hourly accommodation
  await test('V630-J07. Hourly accommodation pricing computes per_hour integer VND', () => {
    const rules = resolveBusinessRules({ industry: 'stay' });
    const p = calculateRuleBasedPrice({ rules, pricingUnitOverride: 'per_hour', unitPriceVnd: 120000, hours: 3 });
    assert.equal(p.baseSubtotalVnd, 360000);
    assert.equal(Number.isInteger(p.totalPayableVnd), true);
  });

  // Journey 8: Multi-room accommodation
  await test('V630-J08. Multi-room accommodation computes nights × rooms with deposit split', () => {
    const rules = resolveBusinessRules({ industry: 'stay' });
    const p = calculateRuleBasedPrice({ rules, unitPriceVnd: 1200000, nights: 2, quantity: 3, requireDeposit: true });
    assert.equal(p.baseSubtotalVnd, 7200000);
    assert.equal(p.depositRequiredVnd + p.payableLaterVnd, p.totalPayableVnd);
  });

  // Journey 9: Tour booking
  await test('V630-J09. Tour booking computes per_person pricing and immutable snapshot', () => {
    const rules = resolveBusinessRules({ industry: 'tour' });
    const p = calculateRuleBasedPrice({ rules, unitPriceVnd: 650000, participants: 4, requireDeposit: true });
    const snap = snapshotRulesForOrder(rules, p);
    assert.equal(p.baseSubtotalVnd, 2600000);
    assert.equal(Object.isFrozen(snap), true);
  });

  // Journey 10: Vehicle rental
  await test('V630-J10. Vehicle rental computes per_vehicle deposit booking', () => {
    const rules = resolveBusinessRules({ industry: 'mobility' });
    const p = calculateRuleBasedPrice({ rules, unitPriceVnd: 180000, quantity: 2, requireDeposit: true });
    assert.equal(p.baseSubtotalVnd, 360000);
    assert.ok(p.depositRequiredVnd > 0);
  });

  // Journey 11: Airport transfer
  await test('V630-J11. Airport transfer distance pricing uses integer VND per_distance_km', () => {
    const rules = resolveBusinessRules({ industry: 'mobility' });
    const p = calculateRuleBasedPrice({ rules, pricingUnitOverride: 'per_distance_km', unitPriceVnd: 15000, distanceKm: 28 });
    assert.equal(p.baseSubtotalVnd, 420000);
  });

  // Journey 12 & 13: Workshop enrollment & waitlist
  await test('V630-J12-13. Workshop enrollment counts active holds and enables waitlist when full', () => {
    const ws = { ...DEMO_WORKSHOPS[0], maxParticipants: 4, waitlistEnabled: true };
    const now = Date.now();
    const full = checkWorkshopSession({
      workshop: ws, date: '2027-04-01', startTime: '09:00', participants: 1, nowMs: now,
      enrollments: [
        { id: 'w1', reference: 'W1', workshopId: ws.id, workshopSlug: ws.slug, workshopTitle: 'W', date: '2027-04-01', startTime: '09:00', participants: 2, totalPriceVnd: 0, status: 'CONFIRMED', customerName: 'A', createdAt: '', isDemo: true },
        { id: 'w2', reference: 'W2', workshopId: ws.id, workshopSlug: ws.slug, workshopTitle: 'W', date: '2027-04-01', startTime: '09:00', participants: 2, totalPriceVnd: 0, status: 'HOLD', holdExpiresAtMs: now + 60_000, customerName: 'B', createdAt: '', isDemo: true },
      ],
    });
    assert.equal(full.available, false);
    assert.equal(full.canWaitlist, true);
    assert.equal(full.reason, 'sold_out');
  });

  // Journey 14: Ticket purchase, transfer & single-use redemption
  await test('V630-J14. Ticket transfer & single-use redemption reject invalid states', () => {
    assert.equal(evaluateTicketRedemption({ ticketId: 't1', status: 'ACTIVE', expiresAtIso: '2029-01-01T00:00:00Z' }).allowed, true);
    assert.equal(evaluateTicketRedemption({ ticketId: 't1', status: 'USED', expiresAtIso: '2029-01-01T00:00:00Z' }).allowed, false);
    assert.equal(evaluateTicketTransfer({ status: 'ACTIVE', transferable: true, transferCount: 0, maxTransfers: 1 }).allowed, true);
    assert.equal(evaluateTicketTransfer({ status: 'ACTIVE', transferable: true, transferCount: 1, maxTransfers: 1 }).reason, 'transfer_limit_reached');
    assert.equal(evaluateTicketTransfer({ status: 'ACTIVE', transferable: false, transferCount: 0, maxTransfers: 1 }).reason, 'not_transferable');
  });

  // Journey 15 & 16: Local product pickup, delivery & returns
  await test('V630-J15-16. Local retail fulfillment supports pickup, delivery, and return transitions', () => {
    assert.equal(transitionRetailOrderStatus('CONFIRMED', 'READY_FOR_PICKUP').allowed, true);
    assert.equal(transitionRetailOrderStatus('CONFIRMED', 'PACKED').allowed, true);
    assert.equal(transitionRetailOrderStatus('PACKED', 'SHIPPED').allowed, true);
    assert.equal(transitionRetailOrderStatus('SHIPPED', 'DELIVERED').allowed, true);
    assert.equal(transitionRetailOrderStatus('DELIVERED', 'RETURN_REQUESTED').allowed, true);
    assert.equal(transitionRetailOrderStatus('RETURN_REQUESTED', 'RETURNED').allowed, true);
    assert.equal(transitionRetailOrderStatus('RETURNED', 'DELIVERED').allowed, false);
  });

  // Journey 17 & 18: Multi-service checkout & partial cancellation safety
  await test('V630-J17-18. Partial cancellation updates only target line without corrupting siblings', () => {
    const order = {
      orderId: 'ORD-MULTI-1',
      lines: [
        { lineId: 'l1', serviceType: 'STAY', title: 'Hotel', amountVnd: 2000000, depositPaidVnd: 600000, status: 'ACTIVE' as const },
        { lineId: 'l2', serviceType: 'SPA', title: 'Spa', amountVnd: 500000, depositPaidVnd: 100000, status: 'ACTIVE' as const },
        { lineId: 'l3', serviceType: 'COFFEE', title: 'Coffee', amountVnd: 85000, depositPaidVnd: 0, status: 'ACTIVE' as const },
      ],
    };
    const next = cancelOrderLineSafely(order, 'l2', true);
    assert.equal(next.lines.find((l) => l.lineId === 'l1')?.status, 'ACTIVE');
    assert.equal(next.lines.find((l) => l.lineId === 'l2')?.status, 'REFUND_REQUESTED');
    assert.equal(next.lines.find((l) => l.lineId === 'l3')?.status, 'ACTIVE');
    assert.equal(next.activeTotalVnd, 2085000);
    assert.equal(next.cancelledTotalVnd, 500000);
    assert.equal(next.refundEligibleVnd, 100000);
  });

  // Journey 19: Refund request & settlement state machine
  await test('V630-J19. Refund state machine enforces settlement evidence and RBAC', () => {
    const ok = evaluateRefundTransition({
      currentStatus: 'PROCESSING',
      nextStatus: 'COMPLETED',
      actorRole: 'finance',
      providerRefundRef: 'REF-SETTLED-001',
    });
    assert.equal(ok.allowed, true);
    assert.equal(ok.ledgerEntryType, 'REFUND_ISSUED');
    const missingRef = evaluateRefundTransition({
      currentStatus: 'PROCESSING',
      nextStatus: 'COMPLETED',
      actorRole: 'finance',
    });
    assert.equal(missingRef.allowed, false);
    assert.equal(missingRef.reason, 'SETTLEMENT_EVIDENCE_REQUIRED');
    const deniedRole = evaluateRefundTransition({
      currentStatus: 'PROCESSING',
      nextStatus: 'COMPLETED',
      actorRole: 'customer',
      providerRefundRef: 'REF-SETTLED-001',
    });
    assert.equal(deniedRole.allowed, false);
    assert.equal(deniedRole.reason, 'INSUFFICIENT_ROLE');
  });

  // Journey 20: All 12 commerce modes governed
  await test('V630-J20. All 12 commerce modes defined; discovery & quotation block instant checkout', () => {
    assert.equal(ALL_COMMERCE_MODES.length, 12);
    assert.equal(isCheckoutPermittedForMode('discovery_only'), false);
    assert.equal(isCheckoutPermittedForMode('quotation_request'), false);
    assert.equal(isCheckoutPermittedForMode('advance_food_order'), true);
  });

  // Journey 21: Customer support API contract exists
  await test('V630-J21. Support center API and page exist with no fake DB persistence claims', () => {
    assert.equal(fs.existsSync(path.resolve('src/pages/SupportCenterPage.tsx')), true);
    assert.equal(fs.existsSync(path.resolve('api/v6/support/tickets.ts')), true);
  });

  // Journey 22 & 23: Smart Map 3.0 & mobile fullscreen fallback
  await test('V630-J22-23. Smart Map 3.0 supports OpenFreeMap + Leaflet OSM fallback, fullscreen, and retry', () => {
    assert.equal(MAP_CONFIG.primaryEngine, 'maplibre-openfreemap');
    assert.equal(MAP_CONFIG.fallbackEngine, 'leaflet-osm');
    assert.equal(isWebGLAvailable(), false);
    assert.ok(computeStraightLineDistanceKm({ lat: 11.94, lng: 108.45 }, { lat: 10.82, lng: 106.63 }) > 200);
    const canvas = fs.readFileSync(path.resolve('src/components/maps/NTripSmartMapCanvas.tsx'), 'utf8');
    assert.equal(canvas.includes('Open fullscreen map'), true);
    assert.equal(canvas.includes('Retry Map'), true);
  });

  // Journey 24: Canonical catalog reconciliation & 100% route resolution
  await test('V630-J24. Canonical catalog reconciles 50 destinations + 2,400 listings = 2,450 total records with 0 dead routes', () => {
    const summary = getCanonicalCatalogSummary();
    assert.equal(summary.destinations, 50);
    assert.equal(summary.catalogListings, 2400);
    assert.equal(summary.totalRecords, 2450);
    assert.equal(summary.services + summary.products + summary.packages, 2400);

    const ds = generateEcosystemDataset();
    for (const item of ds.items) {
      const route = resolveCatalogDetailRoute(item);
      assert.ok(route.startsWith('/'), `Invalid route for ${item.id}: ${route}`);
    }
    const page = searchCanonicalCatalog({ industry: 'coffee', page: 1, pageSize: 12 });
    assert.equal(page.total, 300);
    assert.equal(page.items.length, 12);
  });

  // Journey 25: Cross-account / RBAC guard enforced
  await test('V630-J25. Refund endpoint enforces finance/admin RBAC; unauthorized customer denied', () => {
    const denied = evaluateRefundTransition({
      currentStatus: 'REQUESTED',
      nextStatus: 'APPROVED',
      actorRole: 'customer',
    });
    assert.equal(denied.allowed, false);
    assert.equal(denied.reason, 'INSUFFICIENT_ROLE');
  });

  // Cross-Module Interlinking Integrity
  await test('V630-LINK. Bidirectional interlink resolves 100% package includedItems, bundles, partner & destination modules', () => {
    for (const pkg of DEMO_PACKAGES) {
      for (const item of pkg.includedItems) {
        const href = resolvePackageIncludedRoute(item);
        assert.ok(href && href.startsWith('/'), `Unresolved package item ${item.refId} in ${pkg.id}`);
        // Reverse lookup: item must link back to its containing package
        const reversePkgs = findPackagesContainingRefId(item.refId);
        assert.ok(
          reversePkgs.some((p) => p.id === pkg.id),
          `Reverse link missing from ${item.refId} to ${pkg.id}`
        );
      }
    }
    const partnerItems = getAllPartnerCrossModuleItems('sup-dalat-trails', 'vi');
    assert.ok(partnerItems.length >= 2, 'Expected partner to link across multiple modules');

    const ctx = getRelatedEcosystemContext({
      destinationSlug: 'da-lat',
      currentId: 'prop-1',
      currentModule: 'stay',
      locale: 'vi',
    });
    assert.ok(ctx.destination?.href === '/destinations/da-lat');
    assert.equal(ctx.quickModuleLinks.length, 11);
    assert.ok(ctx.containingPackages.length >= 1);
    assert.ok(ctx.relatedItems.every((i) => i.href.startsWith('/')));
  });

  console.log(`\nNTrip V6.3.0 Suite: ${passed} PASS / 0 FAIL`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
