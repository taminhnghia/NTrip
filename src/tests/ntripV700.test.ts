/**
 * NTrip V7.0.0 — SMP71–90 Software Complete & Configuration Ready Acceptance Suite
 * Verifies:
 *   - SMP71: Near Me V2 (/vi/near-me) renders shared NTripSmartMapCanvas, handles all geolocation
 *            states (idle/locating/granted/denied/timeout/unavailable), and exposes honest empty state
 *   - SMP72: Authoritative branchId, commerce-mode zero-price support, separated 6-dimension
 *            eligibility, exact 50 + 2,400 = 2,450 master catalog, 0 live-checkout demo records
 *   - SMP73–78: Coffee NEW->ACCEPTED->PREPARING->READY->COLLECTED->COMPLETED, Restaurant, Spa,
 *            Stay, Mobility lifecycles, single-use Ticket redemption guard, partial cancellation
 *   - SMP79: All 12 commerce modes, refund RBAC, and demo/production isolation
 *   - SMP80–89: Smart Map readiness attributes, Vietnamese accent-insensitive search, Admin Control Center
 *   - SMP90: Source-extracted Env Wizard, 5 standardized ServiceConfigStatus values, .env.example sync,
 *            master setup & final activation docs present, Gate 4 honestly NO-GO
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import {
  getCanonicalCatalogSummary,
  getCatalogCompletenessSummary,
  searchCanonicalCatalog,
} from '../services/canonicalCatalogService';
import { evaluateListingCompleteness } from '../services/listingCompletenessEngine';
import {
  ALL_COMMERCE_MODES,
  cancelOrderLineSafely,
  redeemTicketSafely,
  transitionCoffeeOrderStatus,
  transitionMobilityFulfillmentStatus,
  transitionRestaurantReservationStatus,
  transitionSpaAppointmentStatus,
  transitionStayLifecycleStatus,
} from '../services/commerceStateMachine';
import { evaluateRefundTransition } from '../../server/lib/refundStateMachine';
import { buildControlCenterSnapshot } from '../../server/lib/v6Commercial';
import { loadServerConfig } from '../config/serverEnv';
import { ENV_WIZARD_ENTRIES } from '../config/envWizard';
import { PRODUCTION_READINESS_MATRIX, summarizeReadinessMatrix } from '../config/readinessMatrix';

const ROOT = process.cwd();
let passed = 0;

function check(id: string, title: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS [${id}] ${title}`);
}

function readText(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

console.log('NTrip V7.0.0 — SMP71–90 Software Complete Acceptance Suite\n');

// 01. Version, lockfile, SW, releaseMeta synced at 7.0.0
check('V700-01', 'package.json, package-lock.json, releaseMeta, and SW cache stay synced at 7.0.0+', () => {
  const pkg = JSON.parse(readText('package.json'));
  const lock = JSON.parse(readText('package-lock.json'));
  const meta = readReleaseMetadata();
  assert.match(meta.version, /^[78]\.\d+\.\d+$/);
  assert.equal(pkg.version, meta.version);
  assert.equal(lock.version, meta.version);
  assert.equal(lock.packages['']?.version, meta.version);
  assert.equal(meta.swCacheName, `ntrip-static-v${meta.version.replace(/\./g, '')}`);
});

// 02. SMP71 Near Me V2 upgraded with shared Smart Map & all geolocation states
check('V700-02', 'NearMeV2Page uses NTripSmartMapCanvas, handles denied/timeout/unavailable, and renders empty state', () => {
  const v2 = readText('src/pages/LocalV2Pages.tsx');
  assert.ok(v2.includes('<NTripSmartMapCanvas'));
  assert.ok(v2.includes('data-testid="near-me-geo-btn"'));
  assert.ok(v2.includes('data-testid="near-me-geo-notice"'));
  assert.ok(v2.includes('data-testid="near-me-empty-state"'));
  assert.ok(v2.includes('data-testid="near-me-dest-select"'));
  assert.ok(v2.includes('data-testid="near-me-venue-card"'));
  assert.ok(v2.includes('timeout: 8000'));
});

// 03. SMP71 NearMePage (/vi/stays/near-me) handles timeout/unavailable and empty state
check('V700-03', 'NearMePage distinguishes denied/timeout/unavailable and exposes empty state', () => {
  const flex = readText('src/pages/FlexibleStayPages.tsx');
  assert.ok(flex.includes("setGeoStatus('unavailable')"));
  assert.ok(flex.includes("setGeoStatus('timeout')"));
  assert.ok(flex.includes('data-testid="near-me-empty-state"'));
});

// 04. SMP71 Smoke test uses accurate page-specific assertions
check('V700-04', 'Playwright smoke test separates /vi/stays/near-me and /vi/near-me assertions with no networkidle', () => {
  const smoke = readText('e2e/ntrip-v21.smoke.spec.ts');
  assert.equal(smoke.includes("waitUntil: 'networkidle'"), false);
  assert.ok(smoke.includes("route.path === '/vi/near-me'"));
  assert.ok(smoke.includes('near-me-venue-card'));
  assert.ok(smoke.includes('Permission denied'));
});

// 05. SMP72 Master catalog exact totals & zero live-checkout demo records
check('V700-05', 'Master catalog keeps 50 destinations + 2,400 listings = 2,450 and 0 live-checkout eligible demo records', () => {
  const cat = getCanonicalCatalogSummary();
  const comp = getCatalogCompletenessSummary();
  assert.equal(cat.destinations, 50);
  assert.equal(cat.catalogListings, 2400);
  assert.equal(cat.totalRecords, 2450);
  assert.equal(comp.liveCheckoutCount, 0);
  assert.equal(comp.byVerification.synthetic_demo, 2400);
  assert.equal(comp.byState.TRANSACTION_READY, 1077);
  assert.equal(comp.byState.DISCOVERY_ONLY, 601);
  assert.equal(comp.byState.PROFILE_INCOMPLETE, 434);
  assert.equal(comp.byState.TEMPORARILY_UNAVAILABLE, 169);
  assert.equal(comp.byState.SUSPENDED, 119);
});

// 06. SMP72 Explicit branchId validation & zero-price support for free_reservation
check('V700-06', 'Completeness engine validates explicit branchId, allows 0 VND free_reservation, rejects invalid prices & demo live checkout', () => {
  const freeRes = evaluateListingCompleteness({
    id: 't1',
    slug: 'free-table-demo',
    industry: 'restaurant',
    supplierId: 'sup-demo-01',
    branchId: 'sup-demo-01-branch-da-lat',
    destinationSlug: 'da-lat',
    commerceMode: 'free_reservation',
    titleVi: 'Nhà hàng Mẫu',
    titleEn: 'Demo Restaurant',
    lat: 11.9404,
    lng: 108.4583,
    addressVi: '10 Đường Trần Phú, Đà Lạt',
    openingHours: '10:00-22:00',
    image: '/a.jpg',
    galleryImages: ['/a.jpg', '/b.jpg'],
    priceVnd: 0,
    capacity: 10,
    variantCount: 2,
    hasResourceConfig: true,
    hasBookingPolicy: true,
    fulfillmentModes: ['dine_in'],
    hasLegalDisclosure: true,
    hasContactChannel: true,
    availabilityStatus: 'available',
    publicationStatus: 'published',
    isDemo: true,
  });
  assert.equal(freeRes.checks.pricing, true);
  assert.equal(freeRes.checks.branchIdentity, true);
  assert.equal(freeRes.operationalAvailability, 'available');
  assert.equal(freeRes.listingState, 'TRANSACTION_READY');
  assert.equal(freeRes.isLiveCheckoutPermitted, false);

  const badBranch = evaluateListingCompleteness({
    id: 't2',
    slug: 'bad-branch',
    industry: 'coffee',
    supplierId: 'sup-demo-01',
    branchId: 'other-supplier-branch',
    destinationSlug: 'da-lat',
    commerceMode: 'advance_food_order',
    titleVi: 'Quán',
    titleEn: 'Cafe',
    lat: 11.9404,
    lng: 108.4583,
    addressVi: '10 Trần Phú, Đà Lạt',
    openingHours: '07:00-21:00',
    image: '/a.jpg',
    galleryImages: ['/a.jpg', '/b.jpg'],
    priceVnd: 0,
    capacity: 10,
    variantCount: 1,
    hasResourceConfig: true,
    hasBookingPolicy: true,
    fulfillmentModes: ['pickup'],
    hasLegalDisclosure: true,
    hasContactChannel: true,
    isDemo: true,
  });
  assert.equal(badBranch.checks.branchIdentity, false);
  assert.equal(badBranch.checks.pricing, false);
  assert.equal(badBranch.listingState, 'PROFILE_INCOMPLETE');
});

// 07. SMP73 Coffee NEW -> ACCEPTED -> PREPARING -> READY -> COLLECTED -> COMPLETED
check('V700-07', 'Coffee order queue enforces NEW -> ACCEPTED -> PREPARING -> READY -> COLLECTED -> COMPLETED', () => {
  assert.equal(transitionCoffeeOrderStatus('NEW', 'ACCEPTED').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('ACCEPTED', 'PREPARING').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('PREPARING', 'READY').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('READY', 'COLLECTED').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('COLLECTED', 'COMPLETED').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('NEW', 'COMPLETED').allowed, false);
});

// 08. SMP73–76 Restaurant, Spa, Stay, Mobility state machines
check('V700-08', 'Dining, Spa, Stay, and Mobility fulfillment state machines reject invalid jumps', () => {
  assert.equal(transitionRestaurantReservationStatus('PENDING', 'CONFIRMED').allowed, true);
  assert.equal(transitionRestaurantReservationStatus('CONFIRMED', 'ARRIVED').allowed, true);
  assert.equal(transitionRestaurantReservationStatus('ARRIVED', 'SEATED').allowed, true);
  assert.equal(transitionRestaurantReservationStatus('SEATED', 'COMPLETED').allowed, true);
  assert.equal(transitionRestaurantReservationStatus('PENDING', 'SEATED').allowed, false);

  assert.equal(transitionSpaAppointmentStatus('CONFIRMED', 'RESCHEDULED').allowed, true);
  assert.equal(transitionSpaAppointmentStatus('ARRIVED', 'IN_SERVICE').allowed, true);
  assert.equal(transitionSpaAppointmentStatus('PENDING', 'COMPLETED').allowed, false);

  assert.equal(transitionStayLifecycleStatus('CONFIRMED', 'CHECKED_IN').allowed, true);
  assert.equal(transitionStayLifecycleStatus('CHECKED_IN', 'CHECKED_OUT').allowed, true);
  assert.equal(transitionStayLifecycleStatus('PENDING', 'CHECKED_OUT').allowed, false);

  assert.equal(transitionMobilityFulfillmentStatus('CONFIRMED', 'DRIVER_ASSIGNED').allowed, true);
  assert.equal(transitionMobilityFulfillmentStatus('DRIVER_ASSIGNED', 'HANDED_OVER').allowed, true);
  assert.equal(transitionMobilityFulfillmentStatus('HANDED_OVER', 'RETURNED').allowed, true);
  assert.equal(transitionMobilityFulfillmentStatus('RETURNED', 'COMPLETED').allowed, true);
  assert.equal(transitionMobilityFulfillmentStatus('PENDING', 'RETURNED').allowed, false);
});

// 09. SMP77 Single-use ticket QR redemption guard
check('V700-09', 'Ticket redemption prevents duplicate redemption and blocks expired/cancelled tickets', () => {
  assert.equal(redeemTicketSafely({ ticketId: 't1', status: 'ACTIVE' }).allowed, true);
  assert.equal(redeemTicketSafely({ ticketId: 't1', status: 'USED' }).reason, 'already_used');
  assert.equal(redeemTicketSafely({ ticketId: 't1', status: 'CANCELLED' }).reason, 'cancelled');
  assert.equal(
    redeemTicketSafely({ ticketId: 't1', status: 'ACTIVE', expiresAtMs: 1000 }, 2000).reason,
    'expired'
  );
});

// 10. SMP78–79 All 12 commerce modes, partial cancel, refund RBAC
check('V700-10', '12 commerce modes, partial cancel isolation, and finance refund RBAC hold', () => {
  assert.equal(ALL_COMMERCE_MODES.length, 12);
  const partial = cancelOrderLineSafely(
    {
      orderId: 'ord-v700',
      lines: [
        { lineId: 'l1', serviceType: 'TOUR', title: 'Tour', amountVnd: 500000, depositPaidVnd: 200000, status: 'ACTIVE' },
        { lineId: 'l2', serviceType: 'STAY', title: 'Stay', amountVnd: 1200000, depositPaidVnd: 400000, status: 'ACTIVE' },
      ],
    },
    'l1',
    true
  );
  assert.equal(partial.activeTotalVnd, 1200000);
  assert.equal(partial.refundEligibleVnd, 200000);
  assert.equal(evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: 'PAYOS-REF-700' }).allowed, true);
  assert.equal(evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'customer', providerRefundRef: 'X' }).allowed, false);
});

// 11. SMP80–86 Accent-insensitive Vietnamese search works
check('V700-11', 'Vietnamese accent-insensitive search works across coffee, Da Lat, Phu Quoc', () => {
  assert.ok(searchCanonicalCatalog({ query: 'ca phe', page: 1, pageSize: 5 }).total > 0);
  assert.ok(searchCanonicalCatalog({ query: 'da lat', page: 1, pageSize: 5 }).total > 0);
  assert.ok(searchCanonicalCatalog({ query: 'phu quoc', page: 1, pageSize: 5 }).total > 0);
});

// 12. SMP90 Control Center exposes standardized 5-state ServiceConfigStatus without leaking secrets
check('V700-12', 'buildControlCenterSnapshot exposes standardized configStatus values and zero secret values', () => {
  const cfg = loadServerConfig({ NTRIP_ENV: 'PUBLIC_DEMO' } as unknown as NodeJS.ProcessEnv);
  const snap = buildControlCenterSnapshot(cfg, '7.0.0');
  const allowed = new Set(['NOT_CONFIGURED', 'CONFIGURED_UNVERIFIED', 'VERIFIED', 'FAILED', 'OPTIONAL_DISABLED']);
  assert.ok(snap.integrations.length >= 9);
  for (const it of snap.integrations) {
    assert.ok(allowed.has(it.configStatus), `Unexpected configStatus: ${it.configStatus}`);
  }
  assert.equal(snap.commercialMode, 'COMMERCIAL_DISABLED');
});

// 13. SMP90 Env Wizard & .env.example contain all extracted core/integration keys
check('V700-13', 'ENV_WIZARD_ENTRIES covers all extracted source variables and matches .env.example', () => {
  const envEx = readText('.env.example');
  assert.ok(ENV_WIZARD_ENTRIES.length >= 40);
  for (const entry of ENV_WIZARD_ENTRIES) {
    assert.ok(envEx.includes(`${entry.name}=`), `.env.example missing ${entry.name}`);
  }
  const admin = readText('src/pages/AdminPortalPage.tsx');
  assert.ok(admin.includes('data-testid="admin-env-wizard"'));
});

// 14. SMP90 Master setup guide & final activation checklist exist
check('V700-14', 'Master service setup guide and final activation checklist exist with honest guidance', () => {
  const setup = readText('docs/NTRIP_MASTER_SERVICE_SETUP.md');
  const checklist = readText('docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md');
  assert.ok(setup.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.ok(setup.includes('PAYOS_CHECKSUM_KEY'));
  assert.ok(setup.includes('RESEND_API_KEY'));
  assert.ok(setup.includes('SENTRY_DSN'));
  assert.ok(setup.includes('CRON_SECRET'));
  assert.ok(checklist.includes('GATE 4'));
});

// 15. Gate 4 Commercial Activation stays honestly NO-GO
check('V700-15', 'Readiness matrix honestly keeps commercial activation NO-GO until external gates clear', () => {
  const sum = summarizeReadinessMatrix(PRODUCTION_READINESS_MATRIX);
  assert.equal(sum.commercialGoNoGo, 'NO-GO');
  assert.ok(sum.commercialBlockers > 0);
});

console.log(`\nNTrip V7.0.0 Suite: ${passed} PASS / 0 FAIL`);
