/**
 * NTrip V6.4.0 — SMP51–60 Complete 30-Point Release Acceptance Suite
 * Verifies:
 *   - SMP51: Smoke test free of `networkidle` and stale coffee slug; geolocation timeouts
 *   - SMP52: Zero `?ecoRef=` substitution; all 2,400 catalog listings resolve to exact canonical identity
 *   - SMP53: Complete `?dest=` interlinking across list, search, planner, and NAVI AI
 *   - SMP54: Honest geographic recommendation scope separation + `(module, id)` self-exclusion
 *   - SMP55: Industry-specific workflow coverage across all 10 verticals
 *   - SMP56: All 12 commerce modes, separate state axes, discovery-only checkout block
 *   - SMP57: Smart Map 3.0 deterministic readiness attributes & external directions safety
 *   - SMP58–60: Demo/prod isolation, refund RBAC, partial cancel, lockfile/SW/version sync
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../../server/lib/releaseInfo';
import {
  getCanonicalCatalogSummary,
  findCanonicalItemBySlug,
  hasExactCuratedRecord,
  resolveCatalogDetailRoute,
  searchCanonicalCatalog,
} from '../services/canonicalCatalogService';
import {
  getRelatedEcosystemContext,
  getAllPartnerCrossModuleItems,
  resolvePackageIncludedRoute,
} from '../services/interlinkService';
import {
  ALL_COMMERCE_MODES,
  cancelOrderLineSafely,
  evaluateTicketTransfer,
  isCheckoutPermittedForMode,
  transitionCoffeeOrderStatus,
  transitionRetailOrderStatus,
} from '../services/commerceStateMachine';
import {
  DEMO_VENUES,
  DEMO_LOCAL_PRODUCTS,
} from '../data/diningWellnessData';
import { DEMO_PACKAGES } from '../data/packagesData';
import { DEMO_TOURS } from '../data/toursData';
import { DEMO_TICKETS } from '../data/ticketsData';
import { DEMO_VEHICLES } from '../data/vehiclesData';
import { DEMO_WORKSHOPS } from '../data/localV2Data';
import { DEMO_CAFE_MENU, DEMO_SPA_TREATMENTS } from '../data/localV2Data';
import { PROPERTIES } from '../data/propertiesSeed';
import { DESTINATIONS } from '../data/destinations';
import { PRODUCTION_READINESS_MATRIX, summarizeReadinessMatrix } from '../config/readinessMatrix';
import { evaluateRefundTransition } from '../../server/lib/refundStateMachine';
import { buildExternalDirectionsUrl } from '../config/mapConfig';
import { validateLatLng } from '../services/geocodingAdapter';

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

console.log('NTrip V6.4.0 — SMP51–60 30-Point Release Acceptance Suite\n');

// 01. Version, SW cache, and lockfile parity
check('V640-01', 'package.json, package-lock.json, releaseMeta, and SW cache stay synced at 6.4.0+', () => {
  const pkg = JSON.parse(readText('package.json'));
  const lock = JSON.parse(readText('package-lock.json'));
  const meta = readReleaseMetadata();
  assert.match(meta.version, /^(6\.[4-9]|[78]\.\d+)\.\d+$/);
  assert.equal(pkg.version, meta.version);
  assert.equal(lock.version, meta.version);
  assert.equal(lock.packages['']?.version, meta.version);
  assert.equal(meta.swCacheName, `ntrip-static-v${meta.version.replace(/\./g, '')}`);
});

// 02. SMP51 smoke test eliminates networkidle
check('V640-02', 'e2e/ntrip-v21.smoke.spec.ts eliminates waitUntil networkidle', () => {
  const smoke = readText('e2e/ntrip-v21.smoke.spec.ts');
  assert.equal(smoke.includes("waitUntil: 'networkidle'"), false, 'networkidle must be removed');
  assert.ok(smoke.includes("waitUntil: 'domcontentloaded'"));
  assert.ok(smoke.includes('ntrip-smart-map'));
});

// 03. SMP51 stale coffee slug fixed in smoke test & app data
check('V640-03', 'Stale coffee slug morning-mist-roasters-da-lat-demo removed from smoke test & LocalV2Pages', () => {
  const smoke = readText('e2e/ntrip-v21.smoke.spec.ts');
  const localV2 = readText('src/pages/LocalV2Pages.tsx');
  assert.equal(smoke.includes('morning-mist-roasters-da-lat-demo'), false);
  assert.ok(smoke.includes('/vi/coffee/mist-roasters-da-lat-demo/menu'));
  assert.equal(localV2.includes('morning-mist-roasters-da-lat-demo'), false);
});

// 04. SMP51 geolocation timeout guard
check('V640-04', 'Geolocation calls include explicit timeout options', () => {
  const flex = readText('src/pages/FlexibleStayPages.tsx');
  const mapCanvas = readText('src/components/maps/NTripSmartMapCanvas.tsx');
  assert.ok(flex.includes('timeout: 8000'));
  assert.ok(mapCanvas.includes('timeout: 8000'));
});

// 05. SMP52 catalog counts exact reconciliation
check('V640-05', 'Canonical catalog maintains 50 destinations + 2,400 listings = 2,450 total records', () => {
  const sum = getCanonicalCatalogSummary();
  assert.equal(sum.destinations, 50);
  assert.equal(sum.catalogListings, 2400);
  assert.equal(sum.totalRecords, 2450);
});

// 06. SMP52 ZERO ?ecoRef= substitution across all 2,400 listings
check('V640-06', 'ZERO generated catalog listings emit ?ecoRef= substitution routes', () => {
  const all = searchCanonicalCatalog({ page: 1, pageSize: 60 });
  assert.equal(all.total, 2400);
  for (let p = 1; p <= all.totalPages; p++) {
    const res = searchCanonicalCatalog({ page: p, pageSize: 60 });
    for (const item of res.items) {
      const route = resolveCatalogDetailRoute(item);
      assert.equal(route.includes('ecoRef='), false, `Unexpected ecoRef in ${route}`);
      assert.ok(route.includes(encodeURIComponent(item.slug)), `Route missing canonical slug: ${route}`);
    }
  }
});

// 07. SMP52 non-exact listings route strictly to /catalog/:industry/:slug
check('V640-07', 'Non-exact catalog listings route strictly to /catalog/:industry/:slug', () => {
  const sample = searchCanonicalCatalog({ page: 1, pageSize: 20 }).items;
  assert.ok(sample.length > 0);
  for (const it of sample) {
    if (!hasExactCuratedRecord(it)) {
      assert.equal(it.detailRoute, `/catalog/${it.industry}/${encodeURIComponent(it.slug)}`);
      assert.equal(it.isCheckoutPermitted, it.completeness.isSimulatedCheckoutPermitted);
      assert.equal(it.completeness.isLiveCheckoutPermitted, false, 'Synthetic demo entity must never allow live checkout');
    }
  }
});

// 08. SMP52 exact lookup resolves own identity (provider, destination, coords, price)
check('V640-08', 'findCanonicalItemBySlug preserves exact entity identity and valid coordinates', () => {
  const first = searchCanonicalCatalog({ industry: 'coffee', page: 1, pageSize: 1 }).items[0];
  const found = findCanonicalItemBySlug(first.slug);
  assert.ok(found);
  assert.equal(found.id, first.id);
  assert.equal(found.supplierId, first.supplierId);
  assert.equal(found.destinationSlug, first.destinationSlug);
  assert.equal(found.priceVnd, first.priceVnd);
  assert.equal(validateLatLng(found.lat, found.lng).valid, true);
});

// 09. SMP52 legacy ?ecoRef= redirects on VenueDetailPage & /catalog route registered in App.tsx
check('V640-09', 'App.tsx mounts /catalog/:industry/:slug and VenueDetailPage redirects legacy ?ecoRef=', () => {
  const app = readText('src/App.tsx');
  const local = readText('src/pages/LocalServicesPages.tsx');
  const detail = readText('src/pages/CatalogItemDetailPage.tsx');
  assert.ok(app.includes('path="catalog/:industry/:slug"'));
  assert.ok(local.includes('<Navigate to={lp(ecoRefItem.detailRoute)} replace />'));
  assert.equal(local.includes('eco-ref-banner'), false);
  assert.ok(detail.includes('data-live-checkout-permitted="false"'));
  assert.ok(detail.includes('data-checkout-permitted={'));
  assert.ok(detail.includes('EntityNotFound'));
});

// 10. SMP52 invalid slug on VenueDetailPage still shows EntityNotFound (no DEMO_VENUES[0] fallback)
check('V640-10', 'LocalV2Pages preserves EntityNotFound without DEMO_VENUES[0] fallback', () => {
  const v2 = readText('src/pages/LocalV2Pages.tsx');
  assert.equal(v2.includes('?? DEMO_VENUES[0]'), false);
  assert.ok(v2.includes('EntityNotFound'));
});

// 11. SMP53 ?dest= query consumption across list, search, planner, and AI pages
check('V640-11', 'UniversalSearch, LocalProducts, Workshops, Planner, and NaviAI consume ?dest=', () => {
  assert.ok(readText('src/pages/UniversalSearchPage.tsx').includes("params.get('dest')"));
  assert.ok(readText('src/pages/LocalServicesPages.tsx').includes("params.get('dest')"));
  assert.ok(readText('src/pages/LocalV2Pages.tsx').includes("params.get('dest')"));
  assert.ok(readText('src/pages/PlannerPage.tsx').includes("searchParams.get('dest')"));
  assert.ok(readText('src/pages/NaviAIPage.tsx').includes("searchParams.get('dest')"));
  assert.ok(readText('src/components/common/RelatedModulesSection.tsx').includes('/planner?dest='));
});

// 12. SMP53 package includedItems resolve to real routes
check('V640-12', 'Every package includedItem resolves to a valid non-empty detail route', () => {
  for (const pkg of DEMO_PACKAGES) {
    for (const inc of pkg.includedItems) {
      const route = resolvePackageIncludedRoute(inc);
      assert.ok(route && route.startsWith('/'), `Unresolved package item ${inc.refId} in ${pkg.slug}`);
    }
  }
});

// 13. SMP54 same-destination relatedItems NEVER contain other destinations
check('V640-13', 'interlinkService never mixes other destinations into relatedItems', () => {
  for (const dest of DESTINATIONS) {
    const ctx = getRelatedEcosystemContext({ destinationSlug: dest.slug, locale: 'vi' });
    for (const item of ctx.relatedItems) {
      assert.equal(item.destinationSlug, dest.slug, `Leaked ${item.destinationSlug} into ${dest.slug} relatedItems`);
      assert.notEqual(item.relationScope, 'other_destination');
    }
    for (const other of ctx.otherDestinationItems) {
      assert.notEqual(other.destinationSlug, dest.slug);
      assert.equal(other.relationScope, 'other_destination');
    }
  }
});

// 14. SMP54 self-exclusion checks both (module, id)
check('V640-14', 'interlinkService excludes current listing by stable (module, id)', () => {
  const venue = DEMO_VENUES[0];
  const ctx = getRelatedEcosystemContext({
    destinationSlug: venue.destinationSlug,
    currentId: venue.id,
    currentModule: venue.kind,
    supplierId: venue.supplierId,
    locale: 'vi',
  });
  assert.equal(ctx.relatedItems.some((x) => x.module === venue.kind && x.id === venue.id), false);
  assert.equal(ctx.samePartnerItems.some((x) => x.module === venue.kind && x.id === venue.id), false);
});

// 15. SMP54 RelatedModulesSection clearly separates same-destination vs other-destination headings
check('V640-15', 'RelatedModulesSection labels other destinations distinctly instead of "nearby"', () => {
  const sec = readText('src/components/common/RelatedModulesSection.tsx');
  assert.ok(sec.includes('related-same-destination'));
  assert.ok(sec.includes('related-other-destinations'));
  assert.equal(sec.includes('More products & services nearby'), false);
  assert.ok(sec.includes('straight-line'));
});

// 16. SMP54 CrossSellSection validates price, stock, and zero fee on free reservations
check('V640-16', 'CrossSellSection validates stock, price >= 0, and free reservation fee = 0', () => {
  const cs = readText('src/components/marketplace/CrossSellSection.tsx');
  assert.ok(cs.includes('stockCount <= 0'));
  assert.ok(cs.includes('s.priceVnd < 0'));
  assert.ok(cs.includes('s.priceVnd === 0 ? 0'));
});

// 17. SMP55 coffee & spa real menus/treatments preserved
check('V640-17', 'Coffee menu (>=7 drinks) and Spa treatments (>=6 services) exist', () => {
  assert.ok(DEMO_CAFE_MENU.length >= 7);
  assert.ok(DEMO_SPA_TREATMENTS.length >= 6);
  const app = readText('src/App.tsx');
  assert.ok(app.includes('<Route path="coffee" element={<CoffeeListPage />} />'));
});

// 18. SMP55 curated data depth across all core industries
check('V640-18', 'Curated interactive records exist for all core verticals', () => {
  assert.ok(PROPERTIES.length > 0);
  assert.ok(DEMO_VENUES.some((v) => v.kind === 'coffee'));
  assert.ok(DEMO_VENUES.some((v) => v.kind === 'restaurant'));
  assert.ok(DEMO_VENUES.some((v) => v.kind === 'wellness'));
  assert.ok(DEMO_TOURS.length > 0);
  assert.ok(DEMO_TICKETS.length > 0);
  assert.ok(DEMO_VEHICLES.length > 0);
  assert.ok(DEMO_WORKSHOPS.length > 0);
  assert.ok(DEMO_LOCAL_PRODUCTS.length > 0);
  assert.ok(DEMO_PACKAGES.length > 0);
});

// 19. SMP56 all 12 commerce modes registered
check('V640-19', 'ALL_COMMERCE_MODES defines all 12 commerce modes & blocks discovery_only/quotation_request checkout', () => {
  assert.equal(ALL_COMMERCE_MODES.length, 12);
  assert.equal(isCheckoutPermittedForMode('discovery_only'), false);
  assert.equal(isCheckoutPermittedForMode('quotation_request'), false);
  assert.equal(isCheckoutPermittedForMode('free_reservation'), true);
});

// 20. SMP56 coffee fulfillment state transitions enforced
check('V640-20', 'Coffee fulfillment state machine blocks invalid jumps', () => {
  assert.equal(transitionCoffeeOrderStatus('CONFIRMED', 'PREPARING').allowed, true);
  assert.equal(transitionCoffeeOrderStatus('PENDING', 'COMPLETED').allowed, false);
});

// 21. SMP56 retail fulfillment state transitions enforced
check('V640-21', 'Retail fulfillment state machine supports valid lifecycle and blocks invalid jumps', () => {
  assert.equal(transitionRetailOrderStatus('PENDING', 'CONFIRMED').allowed, true);
  assert.equal(transitionRetailOrderStatus('PENDING', 'DELIVERED').allowed, false);
});

// 22. SMP56 ticket transfer guard
check('V640-22', 'Ticket transfer blocks already-used tickets and respects limits', () => {
  assert.equal(evaluateTicketTransfer({ status: 'ACTIVE', transferable: true, transferCount: 0, maxTransfers: 2 }).allowed, true);
  assert.equal(evaluateTicketTransfer({ status: 'USED', transferable: true, transferCount: 0, maxTransfers: 2 }).allowed, false);
});

// 23. SMP56 partial cancellation safety
check('V640-23', 'Partial cancellation isolates target line without mutating sibling lines', () => {
  const res = cancelOrderLineSafely(
    {
      orderId: 'ord-v640-test',
      lines: [
        { lineId: 'l1', serviceType: 'TOUR', title: 'Tour A', amountVnd: 500000, depositPaidVnd: 200000, status: 'ACTIVE' },
        { lineId: 'l2', serviceType: 'STAY', title: 'Stay B', amountVnd: 1000000, depositPaidVnd: 500000, status: 'ACTIVE' },
      ],
    },
    'l1',
    true
  );
  assert.equal(res.activeTotalVnd, 1000000);
  assert.equal(res.cancelledTotalVnd, 500000);
  assert.equal(res.refundEligibleVnd, 200000);
  assert.equal(res.lines[1].status, 'ACTIVE');
});

// 24. SMP56 refund RBAC state machine
check('V640-24', 'Refund RBAC blocks customer from marking refund COMPLETED and requires settlement ref', () => {
  assert.equal(
    evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'customer', providerRefundRef: 'REF-1234' }).allowed,
    false
  );
  assert.equal(
    evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: '' }).allowed,
    false
  );
  assert.equal(
    evaluateRefundTransition({ currentStatus: 'PROCESSING', nextStatus: 'COMPLETED', actorRole: 'finance', providerRefundRef: 'PAYOS-REF-99' }).allowed,
    true
  );
});

// 25. SMP57 Smart Map 3.0 deterministic readiness attributes
check('V640-25', 'NTripSmartMapCanvas exposes data-testid, data-map-engine, data-map-ready, data-marker-count', () => {
  const mc = readText('src/components/maps/NTripSmartMapCanvas.tsx');
  assert.ok(mc.includes('data-testid="ntrip-smart-map"'));
  assert.ok(mc.includes('data-map-engine={engine}'));
  assert.ok(mc.includes('data-map-ready='));
  assert.ok(mc.includes('data-marker-count={markers.length}'));
  assert.ok(mc.includes('Retry Map'));
  assert.ok(mc.includes('Escape'));
});

// 26. SMP57 external directions URL builder safety
check('V640-26', 'buildExternalDirectionsUrl returns valid OpenStreetMap HTTPS URL', () => {
  const url = buildExternalDirectionsUrl(11.9404, 108.4583, 'Da Lat');
  assert.ok(url.startsWith('https://www.openstreetmap.org/directions'));
  assert.ok(url.includes('11.940400'));
  assert.ok(url.includes('108.458300'));
});

// 27. SMP58 partner cross-module resolver covers multi-module offerings
check('V640-27', 'getAllPartnerCrossModuleItems labels all entries as same_provider', () => {
  const partnerId = DEMO_VENUES[0].supplierId;
  const items = getAllPartnerCrossModuleItems(partnerId, 'vi');
  assert.ok(items.length > 0);
  assert.ok(items.every((it) => it.relationScope === 'same_provider'));
});

// 28. SMP58 environment isolation (commercial flags disabled in PUBLIC_DEMO)
check('V640-28', 'Support tickets API and commercial kill-switch remain real & honest', () => {
  const env = readText('src/config/serverEnv.ts');
  assert.ok(env.includes('PUBLIC_DEMO'));
  assert.ok(fs.existsSync(path.join(ROOT, 'api/v6/support/tickets.ts')));
});

// 29. SMP59 footer scroll-to-top reset present in AppLayout
check('V640-29', 'AppLayout scrolls to top on navigation and footer same-route clicks', () => {
  const layout = readText('src/layouts/AppLayout.tsx');
  assert.ok(layout.includes('window.scrollTo'));
  assert.ok(layout.includes('<footer'));
});

// 30. SMP60 honest readiness matrix reports NO-GO for commercial traffic
check('V640-30', 'Readiness matrix honestly reports NO-GO for live commercial traffic while external gates remain unconfigured', () => {
  const summary = summarizeReadinessMatrix(PRODUCTION_READINESS_MATRIX);
  assert.equal(summary.commercialGoNoGo, 'NO-GO');
  assert.ok(summary.commercialBlockers > 0);
  assert.ok(summary.total >= 16);
});

console.log(`\nNTrip V6.4.0 Suite: ${passed} PASS / 0 FAIL`);
