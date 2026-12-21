# CHANGELOG — NTrip

## v1.2.0 (2026-12-20)
### Fixed
- **Dependency Resolution (`package.json`, `package-lock.json`)**: Removed conflicting explicit `esbuild: ^0.25.0` so Vite 8 resolves `@esbuild/* 0.28.2` cleanly under `npm install` and `npm ci --dry-run` without `--force` or `--legacy-peer-deps`. Bumped package version to `1.2.0`.
- **Booking Confirmation Integrity (`useNTripStore.ts`, `CheckoutPage.tsx`)**: Enforced strict hold requirement (`hold_required`), active unexpired hold status (`hold_invalid`/`hold_expired`), exact matching of `propertyId`, `checkIn`, `checkOut`, normalized `allocations`, room quantities, `adults`, `children`, `childAges`, `idempotencyKey`, and `checkoutIdentity` (`hold_mismatch`), quote expiration check (`quote_expired`), authoritative `calculatePriceQuote` recalculation (`quote_changed`), and conflicting idempotency payload rejection (`idempotency_conflict`).
- **Voucher Consistency (`pricingService.ts`, `CheckoutPage.tsx`)**: Added single authoritative `evaluateVoucher(...)` shared by quote math and checkout UI. Fixed eligible subtotal mismatch and suppressed voucher success messaging when `appliedVoucherDiscountVnd === 0`.

### Added
- **Travel DNA (`src/pages/TravelDNAPage.tsx`)**: Optional 6-step onboarding persisted locally (`/:locale/travel-dna`) with skip, edit, reset, summary, and live preview matches.
- **Deterministic Recommendation Engine (`src/services/recommendationService.ts`)**: 0–100 score grounded strictly in real property attributes, availability, Travel DNA, and browsing affinity.
- **Curated Collections (`src/data/collectionsData.ts`, `src/pages/CollectionsPages.tsx`)**: 15 curated collections dynamically filtered from real `PROPERTIES` attributes (`/:locale/collections`, `/:locale/collections/:slug`).
- **Destination Guides (`src/data/destinationGuides.ts`, `src/pages/DestinationPages.tsx`)**: 30 destination guides with 2/3/5-day itineraries, region/category/budget filters, coffee/experiences, FAQ, related destinations, and add-to-planner action.
- **Upgraded Homepage (`src/config/homepageConfig.ts`, `src/pages/HomePage.tsx`)**: Declarative CMS-ready ordering for 20 homepage sections with compact scroll search bar in header and safe-area mobile bottom nav.
- **Upgraded Property Detail (`src/pages/PropertyDetailPage.tsx`)**: Multi-image lightbox (keyboard nav, counter, thumbnails, video preview tab), sticky 8-section anchor navigation, **Know Before You Book** structured restrictions surfaced before payment, 7-category structured reviews with traveller-type/photo filters, honest source labels, simulated translation toggle, and location/experiences/FAQ sections.
- **Upgraded Wishlist Collections (`src/pages/AccountPages.tsx`)**: 5 default collections + custom create/rename/delete (inline confirm), move between collections, personal notes, destination filter, sorting, compare, and add to itinerary. Store persist schema migrated to version `3` preserving existing `wishlistIds`.
- **Master Data Expansion (`src/data/propertiesSeed.ts`)**: Expanded from 60 to **105 distinct properties** (315 room types) while preserving `prop-1`..`prop-60`, Scenario B (`prop-2`), and Scenario J (`prop-3`).
- **Design Tokens (`src/config/designTokens.ts`, `src/index.css`)**: Centralized radius/shadow CSS variables and safe-area bottom nav utilities.
- **Test & i18n Hardening**: Expanded `src/tests/bookingIntegrity.test.ts` from 30 to **52 passing tests** and extended `src/tests/checkI18n.ts` to validate missing keys, extra keys, empty/whitespace values, and `{placeholder}` parity across **630 keys** in `vi`, `en`, `zh`, and `ja`.
- **Documentation**: Updated core docs and added `PERSONALIZATION_ENGINE.md`, `COLLECTIONS_GUIDE.md`, and `MEDIA_ASSET_GUIDE.md`.

## v1.1.0 (2026-12-20)
- Added centralized `availabilityService.ts`, 10-minute holds, `roomCombinationService.ts`, `calculatePriceQuote`, URL search sync, `PriceCalendar`, `FlexibleDateBar`, `DemoMapProvider`, 30 business-logic tests, and `checkI18n.ts`.

## v1.0.0
- Initial NTrip Demo application with 50 seeded properties, Navi AI local engine, Reels previews, Trip Planner, Partner onboarding, 4 languages, and 4 independent currencies.
