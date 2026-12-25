# NTrip v6.0.0 (Commercial Release Candidate · Public Demo `READY`)

Smart short-term travel discovery, local network, and unified multi-service booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode without paid API keys or external database credentials (`all 9 ENABLE_REAL_* flags = false`, independent from NTrip Pro).
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`6.0.0`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run test:run` — run all 23 automated unit & integration suites (**443 tests**) including `ntripV54.test.ts`, `ntripV55.test.ts`, `ntripV56.test.ts`, `ntripV60.test.ts`, and `ntripV60Hardening.test.ts`.
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja` (1,521 keys).
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "6.0.0"`).
- `npm run test:smoke` / `npm run test:e2e` / `npm run test:mobile` — `PW_SUITE`-isolated Playwright browser suites (requires `npx playwright install chromium`; configured in `.github/workflows/ci-e2e.yml`).

## Key Capabilities (v1.3.0 & Customer Marketplace)
- **Strict Booking Integrity**: Hold-required confirmation, exact validation of dates/allocations/guest counts/child ages/identity/idempotency key, quote expiration and recalculation checks, and conflict rejection.
- **Unified Voucher Engine**: Single authoritative `evaluateVoucher` function shared by pricing and checkout; never displays success when actual discount is `0`.
- **Video Discovery & Commerce (v1.3.0)**: Shoppable Reels, creator profiles & Creator Studio, subtitle WebVTT parsing, Reel attribution & commission reversal on cancellation, and video-to-trip draft builder.
- **Customer Multi-Service Marketplace**: Discover and book standalone or combined Accommodation, Local Tours, Attraction Tickets, Motorbike & Car Rentals, Airport Transfers, Restaurants, Specialty Coffee, Spa & Wellness, Local Experiences, Local Products, and Travel Packages.
- **Independent Vehicle Rental Engine**: Timestamp-based `[startMs, endMs + turnaroundBufferMs)` overlap checks and maintenance blocks (never accommodation night math), hourly/daily/weekly billing, and separated refundable security deposits.
- **Smart Cart & Travel Orders**: Multi-service cart with destination/date/supplier grouping, activity time-conflict warnings, voucher validation, strict partial-failure refusal (never silently drops unavailable items), independent child cancellation, and Demo QR vouchers explicitly stamped invalid for real-world entry.
- **Personalized Discovery**: Optional 6-step **Travel DNA** onboarding (`/:locale/travel-dna`) and deterministic 0–100 **Recommendation Engine** grounded strictly in real property attributes and availability.
- **Curated Collections**: 15 dynamically filtered collections (`/:locale/collections`, `/:locale/collections/:slug`).
- **Upgraded Property Detail**: Multi-image lightbox with keyboard navigation/counter/thumbnails/video preview tab, sticky 8-section anchor nav, **Know Before You Book** structured restrictions, optional non-preselected **Complete your trip** cross-sell, and 7-category structured reviews.
- **Wishlist Collections**: 5 default collections plus custom create/rename/delete (with inline confirm), move between collections, personal notes, destination filter, sorting, compare, and add to itinerary.
- **Master Data**: 30 destinations, 105 distinct properties, 315 room types, 15 curated collections, 30 destination guides, 12 Reels, 6 creators, 8 demo partners, 8 tours, 6 tickets, 8 vehicles, 6 transfers, 7 dining/coffee/wellness venues, 4 local products, and 4 travel packages.
- **4 Languages & 4 Currencies**: `vi`, `en`, `zh`, `ja` (1,027 parity-verified keys) with independent `VND`, `USD`, `CNY`, `JPY` display conversion.

## Documentation (V6.0.0 Gate 18)
- `docs/NTRIP_FINAL_AUDIT.md`, `docs/NTRIP_PRODUCTION_SETUP.md`, `docs/NTRIP_ENVIRONMENT_VARIABLES.md`
- `docs/NTRIP_INTEGRATION_MATRIX.md`, `docs/NTRIP_COMMERCIAL_PILOT.md`, `docs/NTRIP_SECURITY_AUDIT.md`
- `docs/NTRIP_TEST_EVIDENCE.md`, `docs/NTRIP_GO_LIVE_CHECKLIST.md`, `docs/NTRIP_ROLLBACK_PLAN.md`
- `docs/NTRIP_OPERATIONS_MANUAL.md`, `docs/NTRIP_RELEASE_NOTES_V600.md`
- Core architecture docs: `CHANGELOG.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `BOOKING_ENGINE.md`, `PRICING_RULES.md`
