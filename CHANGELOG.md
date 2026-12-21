# CHANGELOG — NTrip

## v1.3.1 — NTrip Stay: Flexible Booking & Local Experience (2026-12-21)
### Added
- **Unified Flexible Stay Engine (`src/services/flexibleStayEngine.ts`)**: Half-open UTC interval `[startUtcMs, endUtcMs)` matching (property timezone UTC+7), physical room unit continuity (no stitching across units), turnaround cleaning buffers without double-counting explicit cleaning blocks, conservative mapping of legacy nightly `DemoBooking` intervals, conditional smart 6h saver suggestion (only when hour 6 + turnaround is free), Vietnamese/English NL query parser (`parseStayNaturalQuery`, using HCMC slug `tp-hcm`), Haversine straight-line distance helper, and strict hold verification.
- **Master Data & Store (`src/data/stayMasterData.ts`, `src/stores/useFlexibleStayStore.ts`)**: 26 property types, 24 experience collections, 315+ physical room units, 104 stay add-ons (never preselected), 20 dynamic Flash Sale deals with real expiry timestamps, Demo Smart Lock adapter without real door codes, and persisted store (`ntrip-flexible-stay-v1`, v1) wired to Demo Reset.
- **UI & Lazy Routes (`src/components/stay/`, `src/pages/FlexibleStayPages.tsx`, `src/App.tsx`)**: Added `FlexibleStaySearchWidget` on HomePage (marquee preserved), `StayBookingWidget` + `RoomTimeline24h` on `PropertyDetailPage` (Reel attribution forwarded), and static `/stays/*` routes (`search`, `near-me`, `hourly`, `day-use`, `overnight`, `long-stay`, `staycation`, `deals`, `collections/:slug`, `destination/:slug`, `:slug/rooms/:roomId`) ordered before `/stays/:slug`, plus `/my-bookings` and `/my-bookings/:bookingId`.
- **SPA Config, i18n & Tests**: Added `vercel.json` rewrite, updated `.env.example`, bumped `APP_CONFIG.version`/`package.json` to `1.3.1` and `useNTripStore` persist version to `5`, added 120 `stay.*` keys across `vi`/`en`/`zh`/`ja` (1,147 total keys verified), added 12 tests in `src/tests/flexibleStay.test.ts` (102/102 tests passing), and created `docs/NTRIP_STAY_*.md`.

## Customer Marketplace Extension (2026-12-20)
### Added
- **Multi-Service Marketplace Catalogs (`src/data/`)**: 8 honest demo partner profiles (`partnersData.ts`), 8 tours & local experiences (`toursData.ts`), 6 attraction tickets (`ticketsData.ts`), 8 motorbikes & cars with maintenance blocks (`vehiclesData.ts`), 6 airport/intercity transfers (`transfersData.ts`), 7 restaurants/coffee/spa venues & 4 local products (`diningWellnessData.ts`), and 4 bundled packages (`packagesData.ts`). All assets reuse local `MEDIA_ASSETS`.
- **Independent Domain Engines (`src/services/`)**: `tourAvailabilityService.ts` (slot capacity & refund policy), `vehicleAvailabilityService.ts` (timestamp-based `[startMs, endMs + turnaroundBufferMs)` overlap checks & deposit separation), `ticketTransferService.ts` (timed/open-date validation, transfer capacity/night surcharge, deterministic 21×21 Demo QR matrix), `serviceCartService.ts` (grouping, voucher, deposit separation, time-conflict detection), and `travelOrderService.ts` (strict revalidation refusing partial failures without silently dropping items).
- **Dedicated Store (`src/stores/useMarketplaceStore.ts`)**: Persisted Zustand store (`ntrip-marketplace-store-v1`, v1) preserving `useNTripStore.ts` untouched. Wired to footer Demo Reset.
- **UI Components & Lazy Pages**: `ServiceSearchPanel` (7 service tabs mounted in HomePage hero while preserving blinking category marquee), `ServiceCard`, `DemoQrCode` (`DEMO · NOT VALID FOR ENTRY`), `CrossSellSection` (never preselected; mounted on `PropertyDetailPage`, `CheckoutPage` confirmation, and `DestinationDetailPage`), plus `ToursTicketsPages`, `RentalsTransfersPages`, `LocalServicesPages`, and `CartCheckoutPages`.
- **Routes & Navigation (`src/App.tsx`, `src/layouts/AppLayout.tsx`, `src/pages/AccountPages.tsx`)**: Added all marketplace routes (static `/rentals/motorbikes` and `/rentals/cars` ordered before `/rentals/:slug`), header Smart Cart icon with live count badge, concise desktop nav links, footer links, and quick links in `TripsPage`.
- **Localization & Tests**: Added 179 `mkt.*` keys identically across `vi`, `en`, `zh`, and `ja` (1,027 total keys verified by `check:i18n`). Added `src/tests/marketplace.test.ts` (13 tests passing) and `src/hooks/useCurrency.ts`.

## v1.3.0 (2026-12-20)
### Added
- **Video Discovery, Commerce & Creator Studio**: Upgraded Reels feed/detail/trending/following/saved, Creator profiles & Creator Studio (`analytics`, `upload`, `videos`), WebVTT subtitle parser, Reel-to-booking attribution with cancellation reversal, video-to-trip draft builder, and 25 automated tests in `src/tests/reelsV13.test.ts`.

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
