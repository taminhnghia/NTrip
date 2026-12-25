/**
 * NTrip V6.3.0 Canonical Catalog Service
 * Authoritative single bridge between curated rich demo records and the deterministic
 * 2,450-record ecosystem dataset (50 destinations + 2,400 catalog listings).
 *
 * Reconciles V6.2.0 count discrepancy explicitly:
 *   - destinations: 50
 *   - catalogListings: 2,400 (300 coffee + 300 restaurants + 200 wellness + 400 stays
 *     + 200 tours + 150 mobility + 100 workshops + 150 tickets + 500 localProducts + 100 packages)
 *   - totalRecords: 2,450
 */

import {
  ECOSYSTEM_TARGET_COUNTS,
  generateEcosystemDataset,
  type EcosystemCatalogRecord,
  type EcosystemDestinationRecord,
} from '@/data/ecosystemGeneratorV62';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '@/data/diningWellnessData';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { PROPERTIES } from '@/data/propertiesSeed';
import type { BusinessIndustryKey } from '@/config/businessRuleRegistry';
import {
  evaluateListingCompleteness,
  summarizeCatalogCompleteness,
  type CatalogCompletenessSummary,
  type ListingCompletenessResult,
  type ListingEligibilityState,
} from '@/services/listingCompletenessEngine';
import { normalizeVi } from '@/services/globalSearchV2';
import type { Locale } from '@/types';

export interface CanonicalCatalogSummary {
  destinations: number;
  providers: number;
  branches: number;
  services: number;
  products: number;
  packages: number;
  variantsEstimate: number;
  catalogListings: number;
  totalRecords: number;
  byIndustry: Record<Exclude<keyof typeof ECOSYSTEM_TARGET_COUNTS, 'destinations'>, number>;
  curatedSeedCounts: {
    properties: number;
    venues: number;
    tours: number;
    tickets: number;
    vehicles: number;
    workshops: number;
    localProducts: number;
    packages: number;
  };
  isDemo: true;
}

export interface CanonicalCatalogSearchParams {
  query?: string;
  industry?: BusinessIndustryKey;
  destinationSlug?: string;
  listingState?: ListingEligibilityState;
  maxPriceVnd?: number;
  minPriceVnd?: number;
  sort?: 'recommended' | 'price_asc' | 'price_desc';
  locale?: Locale;
  page?: number;
  pageSize?: number;
}

export interface ResolvedCatalogItem extends EcosystemCatalogRecord {
  detailRoute: string;
  storefrontRoute: string;
  isCuratedExact: boolean;
  /** True ONLY when completeness engine approves simulated demo checkout (NEVER live money in PUBLIC_DEMO). */
  isCheckoutPermitted: boolean;
  completeness: ListingCompletenessResult;
  commerceMode:
    | 'free_reservation'
    | 'deposit_booking'
    | 'full_prepayment'
    | 'advance_food_order'
    | 'product_purchase'
    | 'appointment'
    | 'multi_use_package'
    | 'supplier_confirmed';
  dataSource: 'canonical_ecosystem_demo';
}

function defaultDetailRouteForIndustry(industry: BusinessIndustryKey, slug: string): string {
  switch (industry) {
    case 'coffee':
      return `/coffee/${slug}`;
    case 'restaurant':
      return `/restaurants/${slug}`;
    case 'wellness':
      return `/wellness/${slug}`;
    case 'stay':
      return `/stays/${slug}`;
    case 'tour':
      return `/tours/${slug}`;
    case 'mobility':
      return `/rentals/${slug}`;
    case 'workshop':
      return `/workshops/${slug}`;
    case 'ticket':
      return `/tickets/${slug}`;
    case 'local_retail':
      return `/local-products/${slug}`;
    case 'package':
      return `/packages/${slug}`;
  }
}

/**
 * Checks whether an exact curated interactive record exists matching `(industry, slug)`.
 */
export function hasExactCuratedRecord(item: Pick<EcosystemCatalogRecord, 'industry' | 'slug'>): boolean {
  switch (item.industry) {
    case 'coffee':
      return DEMO_VENUES.some((v) => v.kind === 'coffee' && v.slug === item.slug);
    case 'restaurant':
      return DEMO_VENUES.some((v) => v.kind === 'restaurant' && v.slug === item.slug);
    case 'wellness':
      return DEMO_VENUES.some((v) => v.kind === 'wellness' && v.slug === item.slug);
    case 'stay':
      return PROPERTIES.some((p) => p.slug === item.slug);
    case 'tour':
      return DEMO_TOURS.some((t) => t.slug === item.slug);
    case 'mobility':
      return DEMO_VEHICLES.some((v) => v.slug === item.slug);
    case 'workshop':
      return DEMO_WORKSHOPS.some((w) => w.slug === item.slug);
    case 'ticket':
      return DEMO_TICKETS.some((t) => t.slug === item.slug);
    case 'local_retail':
      return DEMO_LOCAL_PRODUCTS.some((p) => p.slug === item.slug);
    case 'package':
      return DEMO_PACKAGES.some((p) => p.slug === item.slug);
  }
}

/**
 * Resolves any generated catalog record strictly preserving its canonical identity.
 * - If an exact curated interactive record matches `slug`, routes to that curated detail page.
 * - Otherwise routes to `/catalog/<industry>/<slug>` (ZERO `?ecoRef=` substitution of another provider/venue).
 */
export function resolveCatalogDetailRoute(item: EcosystemCatalogRecord): string {
  if (hasExactCuratedRecord(item)) {
    return defaultDetailRouteForIndustry(item.industry, item.slug);
  }
  return `/catalog/${item.industry}/${encodeURIComponent(item.slug)}`;
}

function defaultCommerceModeForIndustry(industry: BusinessIndustryKey): ResolvedCatalogItem['commerceMode'] {
  switch (industry) {
    case 'coffee':
      return 'advance_food_order';
    case 'restaurant':
      return 'free_reservation';
    case 'wellness':
      return 'appointment';
    case 'local_retail':
      return 'product_purchase';
    case 'package':
      return 'multi_use_package';
    case 'stay':
    case 'mobility':
      return 'deposit_booking';
    case 'ticket':
    case 'tour':
    case 'workshop':
    default:
      return 'full_prepayment';
  }
}

export function getCanonicalCatalogSummary(): CanonicalCatalogSummary {
  const ds = generateEcosystemDataset();
  const providerSet = new Set(ds.items.map((it) => it.supplierId));
  const branchSet = new Set(ds.items.map((it) => `${it.supplierId}::${it.destinationSlug}`));
  const { destinations: destCount, ...byIndustry } = ds.countsByIndustry;
  const catalogListings = ds.items.length;
  const products = byIndustry.localProducts;
  const packages = byIndustry.packages;
  const services = catalogListings - products - packages;

  return {
    destinations: destCount,
    providers: providerSet.size,
    branches: branchSet.size,
    services,
    products,
    packages,
    variantsEstimate: catalogListings * 2, // deterministic average 2 options/tiers modeled in demo
    catalogListings,
    totalRecords: destCount + catalogListings,
    byIndustry,
    curatedSeedCounts: {
      properties: PROPERTIES.length,
      venues: DEMO_VENUES.length,
      tours: DEMO_TOURS.length,
      tickets: DEMO_TICKETS.length,
      vehicles: DEMO_VEHICLES.length,
      workshops: DEMO_WORKSHOPS.length,
      localProducts: DEMO_LOCAL_PRODUCTS.length,
      packages: DEMO_PACKAGES.length,
    },
    isDemo: true,
  };
}

let cachedResolvedItems: ResolvedCatalogItem[] | null = null;
let cachedCompletenessSummary: CatalogCompletenessSummary | null = null;

function getResolvedItems(): ResolvedCatalogItem[] {
  if (cachedResolvedItems) return cachedResolvedItems;
  const ds = generateEcosystemDataset();
  cachedResolvedItems = ds.items.map((it) => {
    const isCuratedExact = hasExactCuratedRecord(it);
    const commerceMode = defaultCommerceModeForIndustry(it.industry);
    const branchId = `${it.supplierId}-branch-${it.destinationSlug}`;
    const completeness = evaluateListingCompleteness({
      id: it.id,
      slug: it.slug,
      industry: it.industry,
      supplierId: it.supplierId,
      branchId,
      destinationSlug: it.destinationSlug,
      commerceMode,
      titleVi: it.title.vi,
      titleEn: it.title.en,
      lat: it.lat,
      lng: it.lng,
      addressVi: it.address.vi,
      openingHours: it.openingHours,
      image: it.image,
      galleryImages: it.galleryImages,
      priceVnd: it.priceVnd,
      capacity: it.capacity,
      stockCount: it.stockCount,
      variantCount: it.variantCount,
      hasResourceConfig: it.hasResourceConfig,
      hasBookingPolicy: it.hasBookingPolicy,
      fulfillmentModes: it.fulfillmentModes,
      hasLegalDisclosure: it.hasLegalDisclosure,
      hasContactChannel: it.hasContactChannel,
      availabilityStatus: it.availabilityStatus,
      publicationStatus: it.publicationStatus,
      isDiscoveryOnlyFlag: it.isDiscoveryOnlyFlag,
      isDemo: it.isDemo,
    });
    return {
      ...it,
      detailRoute: resolveCatalogDetailRoute(it),
      storefrontRoute: defaultDetailRouteForIndustry(it.industry, it.slug),
      isCuratedExact,
      isCheckoutPermitted: completeness.isSimulatedCheckoutPermitted,
      completeness,
      commerceMode,
      dataSource: 'canonical_ecosystem_demo',
    };
  });
  return cachedResolvedItems;
}

export function getCatalogCompletenessSummary(): CatalogCompletenessSummary {
  if (cachedCompletenessSummary) return cachedCompletenessSummary;
  cachedCompletenessSummary = summarizeCatalogCompleteness(getResolvedItems());
  return cachedCompletenessSummary;
}

export function getCanonicalDestinations(): EcosystemDestinationRecord[] {
  return generateEcosystemDataset().destinations;
}

export function findCanonicalItemBySlug(slug: string | null | undefined): ResolvedCatalogItem | undefined {
  if (!slug) return undefined;
  return getResolvedItems().find((it) => it.slug === slug);
}

/** Indexed, paginated, Vietnamese accent-insensitive search over all 2,400 canonical catalog listings */
export function searchCanonicalCatalog(params: CanonicalCatalogSearchParams): {
  items: ResolvedCatalogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const loc = params.locale ?? 'vi';
  const rawQ = (params.query ?? '').trim();
  const nq = normalizeVi(rawQ);
  const minPrice = params.minPriceVnd ?? 0;
  const maxPrice = params.maxPriceVnd ?? Number.POSITIVE_INFINITY;

  const filtered = getResolvedItems().filter((it) => {
    if (params.industry && it.industry !== params.industry) return false;
    if (params.destinationSlug && it.destinationSlug !== params.destinationSlug) return false;
    if (params.listingState && it.completeness.listingState !== params.listingState) return false;
    if (it.priceVnd < minPrice || it.priceVnd > maxPrice) return false;
    if (nq) {
      const hay = normalizeVi(
        `${it.title[loc]} ${it.title.en} ${it.title.vi} ${it.destinationSlug} ${it.categoryLabel} ${it.slug}`
      );
      if (!hay.includes(nq)) return false;
    }
    return true;
  });

  if (params.sort === 'price_asc') {
    filtered.sort((a, b) => a.priceVnd - b.priceVnd);
  } else if (params.sort === 'price_desc') {
    filtered.sort((a, b) => b.priceVnd - a.priceVnd);
  }

  const pageSize = Math.max(1, Math.min(60, params.pageSize ?? 24));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, params.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}
