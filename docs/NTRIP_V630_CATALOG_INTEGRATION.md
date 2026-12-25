# NTrip V6.3.0 — Canonical Catalog Integration

## 1. Reconciled Dataset Counts
Authoritative source: `src/data/ecosystemGeneratorV62.ts` bridged by `src/services/canonicalCatalogService.ts` and validated by `scripts/validate-data-quality.ts`.

| Entity | Count | Notes |
| --- | ---: | --- |
| Destinations | 50 | Reconciled across generator, validator, search, admin, partner |
| Coffee | 300 | `advance_food_order` default commerce mode |
| Restaurants | 300 | `free_reservation` default commerce mode |
| Wellness / Spa | 200 | `appointment` default commerce mode |
| Stays | 400 | `deposit_booking` default commerce mode |
| Tours | 200 | `full_prepayment` default commerce mode |
| Mobility | 150 | `deposit_booking` default commerce mode |
| Workshops | 100 | `full_prepayment` default commerce mode |
| Tickets | 150 | `full_prepayment` default commerce mode |
| Local Products | 500 | `product_purchase` default commerce mode |
| Packages | 100 | `multi_use_package` default commerce mode |
| **Catalog Listings Subtotal** | **2,400** | `300+300+200+400+200+150+100+150+500+100` |
| **Total Records** | **2,450** | `50 destinations + 2,400 catalog listings` |

> **Correction from V6.2.0 docs**: Previous narrative text erroneously reported `2,450` listings alongside `50` destinations. Exact arithmetic is **`50 + 2,400 = 2,450` total records**.

## 2. Bridge & Zero-Dead-Link Routing
- `getCanonicalCatalogSummary()` computes live counts for `providers`, `branches`, `services`, `products`, `packages`, `catalogListings`, and `totalRecords` (displayed in `AdminPortalPage` and `PartnerPage`).
- `searchCanonicalCatalog()` provides deterministic, indexed, paginated filtering by `query`, `industry`, `destinationSlug`, price range, and sort order (wired into `UniversalSearchPage` with a Map View toggle).
- `resolveCatalogDetailRoute()` maps every generated item to either its exact curated storefront slug or a valid curated fallback carrying `?ecoRef=<slug>`.
- `VenueDetailPage` (`src/pages/LocalServicesPages.tsx`) reads `?ecoRef=` via `findCanonicalItemBySlug()` and renders an explicit **"Illustrative demo catalog reference"** banner with localized title, destination slug, price, and catalog slug.

## 3. Verification
- `npm run check:data`: **PASS** (`50 destinations + 2400 catalog listings = 2450 total records validated across 6 local media assets (0 errors)`).
- `V630-J24`: Verified all 2,400 generated listings resolve to valid routes starting with `/` and pagination returns 300 coffee items (12 per page).
