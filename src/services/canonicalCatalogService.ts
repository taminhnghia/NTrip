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
 * Resolves any generated catalog record to a guaranteed valid detail route
 * (falling back to curated interactive storefront slugs carrying `?ecoRef=<slug>`
 * so zero generated catalog items produce 404 dead links in demo mode).
 */
export function resolveCatalogDetailRoute(item: EcosystemCatalogRecord): string {
  switch (item.industry) {
    case 'coffee': {
      const exact = DEMO_VENUES.find((v) => v.kind === 'coffee' && v.slug === item.slug);
      const fallback = DEMO_VENUES.find((v) => v.kind === 'coffee') ?? DEMO_VENUES[0];
      return exact ? `/coffee/${exact.slug}` : `/coffee/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'restaurant': {
      const exact = DEMO_VENUES.find((v) => v.kind === 'restaurant' && v.slug === item.slug);
      const fallback = DEMO_VENUES.find((v) => v.kind === 'restaurant') ?? DEMO_VENUES[0];
      return exact ? `/restaurants/${exact.slug}` : `/restaurants/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'wellness': {
      const exact = DEMO_VENUES.find((v) => v.kind === 'wellness' && v.slug === item.slug);
      const fallback = DEMO_VENUES.find((v) => v.kind === 'wellness') ?? DEMO_VENUES[0];
      return exact ? `/wellness/${exact.slug}` : `/wellness/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'stay': {
      const exact = PROPERTIES.find((p) => p.slug === item.slug);
      const fallback = PROPERTIES[0];
      return exact ? `/stays/${exact.slug}` : `/stays/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'tour': {
      const exact = DEMO_TOURS.find((t) => t.slug === item.slug);
      const fallback = DEMO_TOURS[0];
      return exact ? `/tours/${exact.slug}` : `/tours/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'mobility': {
      const exact = DEMO_VEHICLES.find((v) => v.slug === item.slug);
      const fallback = DEMO_VEHICLES[0];
      return exact ? `/rentals/${exact.slug}` : `/rentals/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'workshop': {
      const exact = DEMO_WORKSHOPS.find((w) => w.slug === item.slug);
      const fallback = DEMO_WORKSHOPS[0];
      return exact ? `/workshops/${exact.slug}` : `/workshops/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'ticket': {
      const exact = DEMO_TICKETS.find((t) => t.slug === item.slug);
      const fallback = DEMO_TICKETS[0];
      return exact ? `/tickets/${exact.slug}` : `/tickets/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'local_retail': {
      const exact = DEMO_LOCAL_PRODUCTS.find((p) => p.slug === item.slug);
      const fallback = DEMO_LOCAL_PRODUCTS[0];
      return exact
        ? `/local-products/${exact.slug}`
        : `/local-products/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
    case 'package': {
      const exact = DEMO_PACKAGES.find((p) => p.slug === item.slug);
      const fallback = DEMO_PACKAGES[0];
      return exact ? `/packages/${exact.slug}` : `/packages/${fallback.slug}?ecoRef=${encodeURIComponent(item.slug)}`;
    }
  }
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

function getResolvedItems(): ResolvedCatalogItem[] {
  if (cachedResolvedItems) return cachedResolvedItems;
  const ds = generateEcosystemDataset();
  cachedResolvedItems = ds.items.map((it) => ({
    ...it,
    detailRoute: resolveCatalogDetailRoute(it),
    storefrontRoute: defaultDetailRouteForIndustry(it.industry, it.slug),
    commerceMode: defaultCommerceModeForIndustry(it.industry),
    dataSource: 'canonical_ecosystem_demo',
  }));
  return cachedResolvedItems;
}

export function getCanonicalDestinations(): EcosystemDestinationRecord[] {
  return generateEcosystemDataset().destinations;
}

export function findCanonicalItemBySlug(slug: string | null | undefined): ResolvedCatalogItem | undefined {
  if (!slug) return undefined;
  return getResolvedItems().find((it) => it.slug === slug);
}

/** Indexed, paginated search over all 2,400 canonical ecosystem catalog listings */
export function searchCanonicalCatalog(params: CanonicalCatalogSearchParams): {
  items: ResolvedCatalogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const loc = params.locale ?? 'vi';
  const q = (params.query ?? '').trim().toLowerCase();
  const minPrice = params.minPriceVnd ?? 0;
  const maxPrice = params.maxPriceVnd ?? Number.POSITIVE_INFINITY;

  const filtered = getResolvedItems().filter((it) => {
    if (params.industry && it.industry !== params.industry) return false;
    if (params.destinationSlug && it.destinationSlug !== params.destinationSlug) return false;
    if (it.priceVnd < minPrice || it.priceVnd > maxPrice) return false;
    if (q) {
      const hay = `${it.title[loc]} ${it.title.en} ${it.title.vi} ${it.destinationSlug} ${it.categoryLabel} ${it.slug}`.toLowerCase();
      if (!hay.includes(q)) return false;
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
