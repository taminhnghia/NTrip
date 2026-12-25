# NTrip V6.4.0 — Release Acceptance Report (SMP51–60)

- **Target Release**: `NTrip V6.4.0` (`SW = ntrip-static-v640`, footer `NTrip v6.4.0`)
- **Environment Mode**: `PUBLIC_DEMO / COMMERCIAL_DISABLED` (all 9 real-commerce flags remain `false`)
- **Commercial Launch Verdict**: **NO-GO** (external DB/Auth/PayOS/Resend/Sentry/legal/Playwright Chromium gates remain open)
- **Public Demo RC Verdict**: **GO** (local build, TypeScript strict check, secret/version/i18n/data checks, lockfile `npm ci --dry-run`, and 28/28 unit+integration suites verified)

## Summary of Changes (SMP51–60)

| Workstream | Resolution | Key Files |
|---|---|---|
| **SMP51** CI & Near-Me Recovery | Removed `waitUntil: 'networkidle'` from Playwright smoke checks (replaced with `domcontentloaded` + deterministic heading/map/card visibility checks), fixed stale coffee route `/vi/coffee/morning-mist-roasters-da-lat-demo/menu` -> `/vi/coffee/mist-roasters-da-lat-demo/menu`, and added `{ timeout: 8000, maximumAge: 60000 }` to geolocation calls. | `e2e/ntrip-v21.smoke.spec.ts`, `src/pages/FlexibleStayPages.tsx`, `src/components/maps/NTripSmartMapCanvas.tsx` |
| **SMP52** Canonical Catalog Identity | Eliminated `?ecoRef=` substitution of unrelated curated venues across all 2,400 catalog listings (2,450 total records incl. 50 destinations). Added dedicated `/catalog/:industry/:slug` route preserving exact entity ID, slug, provider ID, branch code, coordinates, opening hours, pricing, and honest discovery-only checkout block (`data-checkout-permitted="false"`). Legacy `?ecoRef=` links redirect to canonical `/catalog/:industry/:slug`. | `src/services/canonicalCatalogService.ts`, `src/pages/CatalogItemDetailPage.tsx`, `src/App.tsx`, `src/pages/LocalServicesPages.tsx` |
| **SMP53** Cross-Module Interlinking | Wired `?dest=` query parameter consumption across `UniversalSearchPage`, `LocalProductsListPage`, `WorkshopsListPage`, `PlannerPage`, and `NaviAIPage`. Passed `?dest=` from `RelatedModulesSection` to Planner, AI, Map Search, and module hubs. Verified 100% of package `includedItems` resolve to valid detail routes. | `src/pages/UniversalSearchPage.tsx`, `src/pages/LocalServicesPages.tsx`, `src/pages/LocalV2Pages.tsx`, `src/pages/PlannerPage.tsx`, `src/pages/NaviAIPage.tsx`, `src/components/common/RelatedModulesSection.tsx` |
| **SMP54** Geographic Recommendation Accuracy | Added explicit `RelationScope` (`same_branch`, `same_provider`, `same_destination`, `nearby_verified_coords`, `other_destination`, `general_recommendation`). Separated `relatedItems` (strictly same destination) from `otherDestinationItems` (never labeled "nearby"). Fixed self-exclusion to match `(module, id)`. Straight-line Haversine distance shown only when verified coordinates exist. Added stock/price/free-reservation validation to `CrossSellSection`. | `src/services/interlinkService.ts`, `src/components/common/RelatedModulesSection.tsx`, `src/components/marketplace/CrossSellSection.tsx` |
| **SMP55–56** Verticals & Commerce Modes | Verified coffee (7 menu items, `/coffee` interactive list), spa (6 treatments), dining, stay, tour, ticket, vehicle, transfer, workshop, local retail, and combo workflows; all 12 commerce modes in `commerceStateMachine.ts`, partial cancellation isolation, ticket transfer guards, and refund RBAC. | `src/services/commerceStateMachine.ts`, `server/lib/refundStateMachine.ts`, `src/tests/ntripV640.test.ts` |
| **SMP57** Smart Map 3.0 Readiness | Exposed deterministic `data-testid="ntrip-smart-map"`, `data-map-engine`, `data-map-ready`, and `data-marker-count` attributes on `NTripSmartMapCanvas` alongside fullscreen (`Escape`) and `Retry Map`. External directions link uses OpenStreetMap HTTPS URL safely. | `src/components/maps/NTripSmartMapCanvas.tsx` |
| **SMP58–60** Acceptance & Release Meta | Updated `package.json`, `package-lock.json` (`npm ci --dry-run` exit 0), `public/sw.js`, `src/config/releaseMeta.ts`, and `src/config/readinessMatrix.ts` to `6.4.0` / `ntrip-static-v640`. Added 30-point `src/tests/ntripV640.test.ts` and updated `ntripV630.test.ts` lockfile check to compare dynamically against `readReleaseMetadata()`. | `package.json`, `package-lock.json`, `public/sw.js`, `src/config/releaseMeta.ts`, `src/config/readinessMatrix.ts`, `src/tests/ntripV640.test.ts`, `src/tests/ntripV630.test.ts` |

## Canonical Catalog Integrity

- **50 destinations + 2,400 catalog listings = 2,450 total records** (`check:data` PASS, 0 errors).
- **0 / 2,400** generated catalog listings emit `?ecoRef=` substitution routes (`V640-06` PASS).
- **0** unrelated provider/venue substitutions on canonical detail resolution (`V640-07`, `V640-08`, `V640-09` PASS).

## Honest Verification & Environment Limits

- **PASS (Executed Locally)**: `npm ci --dry-run`, `vite build`, `tsc --noEmit`, `check:secrets`, `check:version`, `check:i18n` (1,521 keys across `vi`/`en`/`zh`/`ja`), `check:data` (2,450 records), and all **28 unit/integration suites** (incl. V6.3.0 23/23 and V6.4.0 30/30).
- **NOT TESTED (Container Limits)**: Live Playwright Chromium execution (smoke/desktop/mobile specs), live OpenFreeMap/OSM vector & raster tile rendering in a browser, and live Staging PostgreSQL concurrency/backup drills.
- **BLOCKED / NOT CONFIGURED**: Remote Git push / Vercel deployment token, `bun.lock` sync (Bun unavailable in container), live Supabase project/Auth, PayOS credentials, Resend API key, Sentry DSN, and legal sign-off on draft policies.
- **NESTRA Reference Note**: No public/authenticated access to `https://github.com/taminhnghia/NESTRA.git` exists in this runtime; no external repo code was copied or claimed verified.
