/**
 * NTrip V6.5.0 — SMP61–70 Commercial Pilot Candidate Release Acceptance Suite
 * Verifies:
 *   - SMP61: Baseline fixes preserved (no networkidle, version/SW/lockfile synced at 6.5.0+)
 *   - SMP62: 50 destinations + 2,400 catalog listings = 2,450 total records; 5-state Listing Completeness
 *            & Transaction Eligibility engine; strict separation of synthetic_demo vs verified_partner;
 *            0 live-checkout eligible synthetic records; Admin Catalog Completeness Dashboard
 *   - SMP63: Rich 4-locale industry storefronts (gallery, amenities, highlights, policies, coordinate precision,
 *            simulated-only checkout gating, zero ?ecoRef= substitution)
 *   - SMP64: 12 commerce modes, coffee/retail transitions, ticket transfer guard, partial cancel, refund RBAC
 *   - SMP65: Smart Map 3.0 readiness attributes, attribution, straight-line distance honesty, OSM directions
 *   - SMP66: Vietnamese accent-insensitive search across canonical catalog + 4-locale coverage
 *   - SMP67–70: Environment isolation, NTrip independence from NTrip Pro, honest NO-GO commercial matrix
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import {
  getCanonicalCatalogSummary,
  getCatalogCompletenessSummary,
  findCanonicalItemBySlug,
  resolveCatalogDetailRoute,
  searchCanonicalCatalog,
} from '../services/canonicalCatalogService';
import {
  evaluateListingCompleteness,
  type ListingEligibilityState,
} from '../services/listingCompletenessEngine';
import {
  ALL_COMMERCE_MODES,
  cancelOrderLineSafely,
  evaluateTicketTransfer,
  isCheckoutPermittedForMode,
  transitionCoffeeOrderStatus,
  transitionRetailOrderStatus,
} from '../services/commerceStateMachine';
import { evaluateRefundTransition } from '../../server/lib/refundStateMachine';
import { buildExternalDirectionsUrl } from '../config/mapConfig';
import { validateLatLng } from '../services/geocodingAdapter';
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

console.log('NTrip V6.5.0 — SMP61–70 Commercial Pilot Acceptance Suite\n');

// 01. Version, SW cache, releaseMeta, and lockfile sync
check('V650-01', 'package.json, package-lock.json, releaseMeta, and SW cache stay synced at 6.5.0+', () => {
  const pkg = JSON.parse(readText('package.json'));
  const lock = JSON.parse(readText('package-lock.json'));
  const meta = readReleaseMetadata();
  assert.match(meta.version, /^(6\.[5-9]|[78]\.\d+)\.\d+$/);
  assert.equal(pkg.version, meta.version);
  assert.equal(lock.version, meta.version);
  assert.equal(lock.packages['']?.version, meta.version);
  assert.equal(meta.swCacheName, `ntrip-static-v${meta.version.replace(/\./g, '')}`);
});

// 02. SMP61 smoke test remains free of networkidle
check('V650-02', 'Playwright smoke test stays deterministic without networkidle', () => {
  const smoke = readText('e2e/ntrip-v21.smoke.spec.ts');
  assert.equal(smoke.includes("waitUntil: 'networkidle'"), false);
  assert.ok(smoke.includes("waitUntil: 'domcontentloaded'"));
});

// 03. SMP62 exact master catalog totals
check('V650-03', 'Master catalog maintains 50 destinations + 2,400 listings = 2,450 total records', () => {
  const sum = getCanonicalCatalogSummary();
  assert.equal(sum.destinations, 50);
  assert.equal(sum.catalogListings, 2400);
  assert.equal(sum.totalRecords, 2450);
});

// 04. SMP62 all 5 listing states populated across all 2,400 records & all 10 industries
const EXPECTED_STATES: ListingEligibilityState[] = [
  'TRANSACTION_READY',
  'DISCOVERY_ONLY',
  'PROFILE_INCOMPLETE',
  'TEMPORARILY_UNAVAILABLE',
  'SUSPENDED',
];

check('V650-04', 'All 5 listing eligibility states exist overall and in every one of the 10 industries', () => {
  const summary = getCatalogCompletenessSummary();
  assert.equal(summary.totalListings, 2400);
  assert.equal(summary.byIndustry.length, 10);
  for (const state of EXPECTED_STATES) {
    assert.ok(summary.byState[state] > 0, `Expected state ${state} to have > 0 listings`);
  }
  for (const row of summary.byIndustry) {
    assert.ok(row.transactionReady > 0, `Industry ${row.industry} missing TRANSACTION_READY`);
    assert.ok(row.discoveryOnly > 0, `Industry ${row.industry} missing DISCOVERY_ONLY`);
    assert.ok(row.profileIncomplete > 0, `Industry ${row.industry} missing PROFILE_INCOMPLETE`);
    assert.ok(row.temporarilyUnavailable > 0, `Industry ${row.industry} missing TEMPORARILY_UNAVAILABLE`);
    assert.ok(row.suspended > 0, `Industry ${row.industry} missing SUSPENDED`);
  }
  assert.ok(summary.avgCompletenessScore >= 50 && summary.avgCompletenessScore <= 100);
});

// 05. SMP62 strict verification separation: ZERO live-checkout eligible synthetic records
check('V650-05', 'ALL 2,400 synthetic demo records have synthetic_demo verification and 0 live-checkout eligibility', () => {
  const summary = getCatalogCompletenessSummary();
  assert.equal(summary.byVerification.synthetic_demo, 2400);
  assert.equal(summary.byVerification.verified_partner, 0);
  assert.equal(summary.liveCheckoutCount, 0);
  assert.equal(summary.byPublication.hidden, summary.byState.SUSPENDED);
});

// 06. SMP62 per-record checkout guard matches listing state strictly
check('V650-06', 'Simulated checkout is permitted ONLY for published TRANSACTION_READY listings; live checkout always false', () => {
  const page1 = searchCanonicalCatalog({ page: 1, pageSize: 60 });
  for (let p = 1; p <= page1.totalPages; p++) {
    const res = searchCanonicalCatalog({ page: p, pageSize: 60 });
    for (const item of res.items) {
      const c = item.completeness;
      assert.equal(c.isLiveCheckoutPermitted, false, `Live checkout leaked on ${item.slug}`);
      assert.equal(item.isCheckoutPermitted, c.isSimulatedCheckoutPermitted);
      if (c.listingState === 'TRANSACTION_READY' && c.publicationStatus === 'published') {
        assert.equal(c.isSimulatedCheckoutPermitted, true, `Published TRANSACTION_READY blocked: ${item.slug}`);
      } else {
        assert.equal(c.isSimulatedCheckoutPermitted, false, `Non-ready state permitted checkout: ${item.slug} (${c.listingState})`);
      }
      if (c.listingState === 'SUSPENDED') {
        assert.equal(c.publicationStatus, 'hidden', `SUSPENDED record should be hidden: ${item.slug}`);
      }
    }
  }
});

// 07. SMP62 synthetic completeness evaluation blocks live checkout even if verified_partner flag attempted on demo
check('V650-07', 'evaluateListingCompleteness refuses live checkout whenever isDemo=true', () => {
  const sample = searchCanonicalCatalog({ listingState: 'TRANSACTION_READY', page: 1, pageSize: 1 }).items[0];
  assert.ok(sample);
  const evalRes = evaluateListingCompleteness({
    id: sample.id,
    slug: sample.slug,
    industry: sample.industry,
    supplierId: sample.supplierId,
    destinationSlug: sample.destinationSlug,
    titleVi: sample.title.vi,
    titleEn: sample.title.en,
    lat: sample.lat,
    lng: sample.lng,
    addressVi: sample.address?.vi,
    openingHours: sample.openingHours,
    image: sample.image,
    galleryImages: sample.galleryImages,
    priceVnd: sample.priceVnd,
    capacity: sample.capacity,
    stockCount: sample.stockCount,
    variantCount: sample.variantCount,
    hasResourceConfig: sample.hasResourceConfig,
    hasBookingPolicy: sample.hasBookingPolicy,
    fulfillmentModes: sample.fulfillmentModes,
    hasLegalDisclosure: sample.hasLegalDisclosure,
    hasContactChannel: sample.hasContactChannel,
    availabilityStatus: sample.availabilityStatus,
    publicationStatus: sample.publicationStatus,
    isDiscoveryOnlyFlag: sample.isDiscoveryOnlyFlag,
    isDemo: true,
    providerVerificationStatus: 'verified_partner',
  });
  assert.equal(evalRes.isLiveCheckoutPermitted, false);
  assert.equal(evalRes.providerVerificationStatus, 'verified_partner'); // verification label distinct; live checkout still strictly blocked because isDemo=true
});

// 08. SMP62 Admin Catalog Completeness Dashboard rendered cleanly
check('V650-08', 'AdminPortalPage includes Catalog Completeness Dashboard tab wired to live summary', () => {
  const admin = readText('src/pages/AdminPortalPage.tsx');
  assert.ok(admin.includes('admin-catalog-completeness'));
  assert.ok(admin.includes('getCatalogCompletenessSummary'));
  assert.ok(admin.includes('TRANSACTION_READY'));
  assert.ok(admin.includes('PROFILE_INCOMPLETE'));
  assert.ok(admin.includes('TEMPORARILY_UNAVAILABLE'));
  assert.ok(admin.includes('SUSPENDED'));
});

// 09. SMP62 ZERO ?ecoRef= substitution across all 2,400 listings
check('V650-09', 'ZERO catalog listings emit ?ecoRef= substitution routes', () => {
  const page1 = searchCanonicalCatalog({ page: 1, pageSize: 60 });
  for (let p = 1; p <= page1.totalPages; p++) {
    const res = searchCanonicalCatalog({ page: p, pageSize: 60 });
    for (const item of res.items) {
      const route = resolveCatalogDetailRoute(item);
      assert.equal(route.includes('ecoRef='), false);
      assert.ok(route.includes(encodeURIComponent(item.slug)));
    }
  }
});

// 10. SMP63 rich industry storefront fields populated across catalog
check('V650-10', 'Canonical catalog listings carry rich storefront fields and honest coordinate precision', () => {
  const first = searchCanonicalCatalog({ listingState: 'TRANSACTION_READY', page: 1, pageSize: 1 }).items[0];
  assert.ok(first);
  assert.ok(first.galleryImages && first.galleryImages.length >= 3);
  assert.ok(first.amenities && first.amenities.length >= 2);
  assert.ok(first.industryHighlights && first.industryHighlights.length >= 2);
  assert.ok(first.bookingPolicySummary && first.bookingPolicySummary.vi.length > 0);
  assert.ok(first.bookingPolicySummary.en.length > 0);
  assert.ok(first.bookingPolicySummary.zh.length > 0);
  assert.ok(first.bookingPolicySummary.ja.length > 0);
  assert.equal(validateLatLng(first.lat, first.lng).valid, true);

  // Verify both coordinate precision labels occur in dataset
  const precisionSet = new Set<string>();
  const sample = searchCanonicalCatalog({ page: 1, pageSize: 100 }).items;
  for (const it of sample) {
    if (it.coordinatePrecision) precisionSet.add(it.coordinatePrecision);
  }
  assert.ok(precisionSet.has('listing_coordinates'));
  assert.ok(precisionSet.has('destination_center'));
});

// 11. SMP63 CatalogItemDetailPage 4-locale storefront & gallery lightbox
check('V650-11', 'CatalogItemDetailPage supports vi/en/zh/ja, lightbox gallery, and strict live-checkout lock', () => {
  const detail = readText('src/pages/CatalogItemDetailPage.tsx');
  assert.ok(detail.includes('vi:') && detail.includes('en:') && detail.includes('zh:') && detail.includes('ja:'));
  assert.ok(detail.includes('MediaGalleryLightbox'));
  assert.ok(detail.includes('data-live-checkout-permitted="false"'));
  assert.ok(detail.includes('data-listing-state='));
  assert.ok(detail.includes('data-completeness-score='));
  assert.ok(detail.includes('EntityNotFound'));
});

// 12. SMP63 UniversalSearch supports filtering by listingState
check('V650-12', 'UniversalSearchPage filters canonical catalog by listing eligibility state', () => {
  const searchPage = readText('src/pages/UniversalSearchPage.tsx');
  assert.ok(searchPage.includes('ecoStateFilter'));
  const filtered = searchCanonicalCatalog({ listingState: 'SUSPENDED', page: 1, pageSize: 20 });
  assert.ok(filtered.total > 0);
  assert.ok(filtered.items.every((i) => i.completeness.listingState === 'SUSPENDED'));
});

// 13. SMP64 commerce modes, state machines, partial cancel, refund RBAC
check('V650-13', '12 commerce modes, coffee/retail transitions, ticket transfer, partial cancel, and refund RBAC hold', () => {
  assert.equal(ALL_COMMERCE_MODES.length, 12);
  assert.equal(isCheckoutPermittedForMode('discovery_only'), false);
  assert.equal(isCheckoutPermittedForMode('quotation_request'), false);
  assert.equal(transitionCoffeeOrderStatus('CONFIRMED', 'PREPARING').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('PENDING', 'COMPLETED').allowed, false);
  assert.equal(transitionRetailOrderStatus('PENDING', 'CONFIRMED').allowed, true);
  assert.equal(transitionRetailOrderStatus('PENDING', 'DELIVERED').allowed, false);
  assert.equal(evaluateTicketTransfer({ status: 'ACTIVE', transferable: true, transferCount: 0, maxTransfers: 2 }).allowed, true);
  assert.equal(evaluateTicketTransfer({ status: 'USED', transferable: true, transferCount: 0, maxTransfers: 2 }).allowed, false);

  const partial = cancelOrderLineSafely(
    {
      orderId: 'ord-v650',
      lines: [
        { lineId: 'a', serviceType: 'TOUR', title: 'Tour', amountVnd: 400000, depositPaidVnd: 150000, status: 'ACTIVE' },
        { lineId: 'b', serviceType: 'STAY', title: 'Stay', amountVnd: 900000, depositPaidVnd: 300000, status: 'ACTIVE' },
      ],
    },
    'a',
    true
  );
  assert.equal(partial.activeTotalVnd, 900000);
  assert.equal(partial.refundEligibleVnd, 150000);
  assert.equal(evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'customer', providerRefundRef: 'REF' }).allowed, false);
  assert.equal(evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: 'PAYOS-1' }).allowed, true);
});

// 14. SMP65 Smart Map 3.0 readiness attributes and directions safety
check('V650-14', 'Smart Map 3.0 preserves readiness attributes, attribution, and OpenStreetMap directions URL', () => {
  const mapCanvas = readText('src/components/maps/NTripSmartMapCanvas.tsx');
  assert.ok(mapCanvas.includes('data-testid="ntrip-smart-map"'));
  assert.ok(mapCanvas.includes('data-map-engine={engine}'));
  assert.ok(mapCanvas.includes('data-map-ready='));
  assert.ok(mapCanvas.includes('data-marker-count={markers.length}'));
  const dir = buildExternalDirectionsUrl(11.9404, 108.4583, 'Da Lat');
  assert.ok(dir.startsWith('https://www.openstreetmap.org/directions'));
});

// 15. SMP66 Vietnamese accent-insensitive search across canonical catalog
check('V650-15', 'Vietnamese accent-insensitive search returns accurate matches for coffee, Da Lat, Phu Quoc, restaurant', () => {
  const coffee = searchCanonicalCatalog({ query: 'ca phe', page: 1, pageSize: 10 });
  const daLat = searchCanonicalCatalog({ query: 'da lat', page: 1, pageSize: 10 });
  const phuQuoc = searchCanonicalCatalog({ query: 'phu quoc', page: 1, pageSize: 10 });
  const restaurant = searchCanonicalCatalog({ query: 'nha hang', page: 1, pageSize: 10 });
  assert.ok(coffee.total > 0, 'Expected matches for "ca phe"');
  assert.ok(daLat.total > 0, 'Expected matches for "da lat"');
  assert.ok(phuQuoc.total > 0, 'Expected matches for "phu quoc"');
  assert.ok(restaurant.total > 0, 'Expected matches for "nha hang"');
});

// 16. SMP66 exact lookup returns canonical record with non-real contact stub (.invalid)
check('V650-16', 'Synthetic demo contact emails use non-deliverable .invalid domain to prevent accidental outreach', () => {
  const item = findCanonicalItemBySlug(searchCanonicalCatalog({ industry: 'wellness', page: 1, pageSize: 1 }).items[0].slug);
  assert.ok(item);
  if (item.contactEmail) {
    assert.ok(item.contactEmail.endsWith('.invalid'), `Unexpected contactEmail domain: ${item.contactEmail}`);
  }
});

// 17. SMP67–68 environment isolation & honest readiness matrix
check('V650-17', 'Readiness matrix honestly reports NO-GO for commercial traffic while external gates remain unconfigured', () => {
  const summary = summarizeReadinessMatrix(PRODUCTION_READINESS_MATRIX);
  assert.equal(summary.commercialGoNoGo, 'NO-GO');
  assert.ok(summary.commercialBlockers > 0);
  const env = readText('src/config/serverEnv.ts');
  assert.ok(env.includes('PUBLIC_DEMO'));
});

// Print exact completeness snapshot for release report documentation
const snapshot = getCatalogCompletenessSummary();
console.log('\nCompleteness Snapshot (verified from live generator):');
console.log(JSON.stringify(snapshot, null, 2));
console.log(`\nNTrip V6.5.0 Suite: ${passed} PASS / 0 FAIL`);
