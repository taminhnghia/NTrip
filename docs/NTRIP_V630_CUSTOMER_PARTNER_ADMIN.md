# NTrip V6.3.0 — Customer, Partner & Admin Workflows

## 1. Customer Experience
- **Universal Search (`UniversalSearchPage.tsx`)**: Connected to `searchCanonicalCatalog()` with pagination, industry/destination filters, and Map View toggle.
- **Storefront Reference Resolution (`LocalServicesPages.tsx`)**: `VenueDetailPage` resolves `?ecoRef=<slug>` via `findCanonicalItemBySlug()` and renders an explicit **"Illustrative demo catalog reference"** banner (title, destination slug, price, slug) — zero dead links for all 2,400 generated listings.
- **Support Center (`SupportCenterPage.tsx` + `api/v6/support/tickets.ts`)**: Never fabricates `persistedToDatabase`; operates honestly in demo mode without live DB.
- **Localization**: 1,521 keys across `vi`, `en`, `zh`, and `ja` verified with 0 missing/empty entries and placeholder parity (`check:i18n`).

## 2. Partner Portal (`PartnerPage.tsx`)
- Preserves independent NTrip onboarding and operational portal tabs (`Owner`, `Manager`, `Reception`, `Staff`, `Finance` roles, resource inventory, maintenance blocks, incoming sub-orders, referral links).
- Displays a concise reconciled demo ecosystem banner: `50 destinations · 2,400 listings (2,450 total records)`, plus live provider and branch counts from `getCanonicalCatalogSummary()`.
- Strictly independent from NTrip Pro (optional HMAC v1.0 contract only).

## 3. Admin Portal & Production Control Center (`AdminPortalPage.tsx`)
- **Control Center text updated**:
  - `Migrations 0001–0007 ready; inactive in PUBLIC_DEMO.`
  - `10 escaped multilingual templates + Idempotency-Key ready; sending disabled.`
  - `Smart Map 3.0 (OpenFreeMap / Leaflet OSM)` noting live browser rendering pending CI verification.
  - `GET/POST Vercel Cron job runner ready (hold expiry, reconciliation).`
- **Canonical Ecosystem Catalog Summary Card**: Added to the `overview` tab displaying `50` Destinations, `2,400` Catalog Listings, `2,450` Total Records, Providers, Branches, Services, Products, and Packages computed directly from `getCanonicalCatalogSummary()`.
- **Production Readiness Matrix & Env Wizard**: Displays honest `COMMERCIAL_DISABLED` / `NO-GO` status for commercial traffic while external gates remain open; zero secret values exposed.
