# NTrip V6.3.0 — Master Audit

- **Target Release**: `NTrip V6.3.0` (`SW = ntrip-static-v630`)
- **Baseline**: `NTrip V6.2.0` (GitHub commit `a6a8ebe7d397a29ca995582caf9f7ca34823fa21`, failed CI run `51711434785`)
- **Environment Mode**: `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (all 9 `ENABLE_REAL_* === false`)
- **Platform Boundary**: NTrip remains strictly independent from NTrip Pro (optional HMAC v1.0 contract only).

## 1. Verified Findings & Resolutions

| ID | Severity | Area | Finding | Resolution | Status |
| --- | --- | --- | --- | --- | --- |
| AUD-630-01 | P0 | CI / Dependencies | GitHub Actions run `51711434785` failed `npm ci` (`EUSAGE`): `package-lock.json` lacked `maplibre-gl`, `leaflet`, `@types/leaflet`, and `@types/geojson` after `bun.lock` was updated. | Regenerated `package-lock.json` via `npm install --package-lock-only --no-audit --no-fund` under Node 22 / npm 10.9.9; verified `npm ci --dry-run` exits 0. Added `npm run check:data` to `.github/workflows/ci-e2e.yml`. | PASS (`bun.lock` not re-synced in container because `bun` is not installed) |
| AUD-630-02 | P1 | Data Integrity | V6.2.0 documentation stated `50 + 2,450 = 2,500`, whereas generator sums to `300+300+200+400+200+150+100+150+500+100 = 2,400` catalog listings + `50` destinations = `2,450` total records. | Reconciled in `scripts/validate-data-quality.ts`, `src/services/canonicalCatalogService.ts`, `UniversalSearchPage.tsx`, `AdminPortalPage.tsx`, and `PartnerPage.tsx`. | PASS |
| AUD-630-03 | P1 | Navigation / Catalog | Generated ecosystem listings had no unified bridge to interactive storefront routes. | Built `src/services/canonicalCatalogService.ts` with `resolveCatalogDetailRoute()` (exact match or curated storefront with `?ecoRef=<slug>` banner in `VenueDetailPage`). Zero dead routes across all 2,400 listings. | PASS |
| AUD-630-04 | P1 | Commerce Integrity | Industry fulfillment transitions (coffee pickup, retail pickup/delivery/returns, ticket transfers, partial line cancellation) needed a single authoritative engine. | Created `src/services/commerceStateMachine.ts` governing all 12 commerce modes and safe partial cancellations. | PASS |
| AUD-630-05 | P2 | Maps / UX | `NTripSmartMapCanvas` lacked fullscreen toggle and retry control on `unavailable` state. | Added `Maximize2`/`Minimize2` fullscreen toggle, `Escape` handler, and `Retry Map` button (`retryNonce`). | PASS (code/logic; live browser tiles `NOT TESTED`) |
| AUD-630-06 | P2 | Admin & Partner Portals | Control Center referenced outdated migration/map/job text and lacked canonical catalog totals. | Updated `AdminPortalPage.tsx` Control Center text (`Migrations 0001–0007`, `Idempotency-Key`, `Smart Map 3.0`, `GET/POST Vercel Cron`) and added reconciled Canonical Ecosystem Catalog summary card; added compact summary line in `PartnerPage.tsx`. | PASS |
| AUD-630-07 | P2 | Automated Tests | `ntripV630.test.ts` needed canonical refund status (`COMPLETED`), lowercase role (`finance` / `customer`), and exact support API path (`api/v6/support/tickets.ts`). | Fixed test contract assertions; `test:v630` passes `22 PASS / 0 FAIL` covering lockfile parity and all 25 business journeys. | PASS |

## 2. Explicit Scope Boundaries
- No fabrication of live PostgreSQL execution, PayOS sandbox/live webhooks, Resend delivery, private `NESTRA` repository access, or headless Chromium Playwright runs.
- `PUBLIC_DEMO` remains safe and isolated with zero hardcoded secrets (`check:secrets` = 0 findings).
