# NTrip V6.5.0 — Release Acceptance Report (SMP61–70)

**Version:** `6.5.0`  
**Service Worker Cache:** `ntrip-static-v650`  
**Runtime Environment Mode:** `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)  
**Baseline:** `NTrip V6.4.0` (`ntrip-static-v640`)

---

## Executive Verdicts (Honest Gate Separation)

| Track | Verdict | Summary |
| --- | --- | --- |
| **Public Demo** | **GO** | Build, strict TypeScript (`tsc --noEmit`), secret scan, version/SW/lockfile sync, 4-locale i18n parity, master data validation, and all **29/29** automated unit/integration suites pass with exit code `0`. Synthetic demo data is clearly disclosed and live checkout is strictly blocked (`0` live-checkout eligible records). |
| **Commercial Pilot** | **NO-GO** | External production gates remain unconfigured or blocked in this container: Supabase PostgreSQL, Supabase Auth, PayOS credentials, Resend email API, Sentry DSN, legal/policy sign-off, live Playwright Chromium E2E, remote Git push/Vercel deploy, and DB backup/restore drill. |
| **Commercial Launch** | **NO-GO** | Same external production blockers as Commercial Pilot, plus staging concurrency testing and live map tile verification in real Chromium browsers. |

---

## SMP61–70 Summary of Changes

- **SMP61 — Baseline & CI Consistency:** Preserved V6.4.0 fixes (`networkidle` removed from Playwright smoke test, stale coffee slug removed, geolocation timeouts enforced, `?ecoRef=` substitution eliminated, `?dest=` propagation intact, honest recommendation scoping, and dynamic version consistency across `package.json`, `package-lock.json`, `public/sw.js`, `releaseMeta.ts`, and footer). Updated `V640-07` and `V640-09` assertions to reflect the upgraded 5-state listing completeness model while enforcing `isLiveCheckoutPermitted === false`.
- **SMP62 — Master Data 360 & 5-State Listing Completeness:** Added `src/services/listingCompletenessEngine.ts` separating three orthogonal dimensions:
  1. `providerVerificationStatus` (`synthetic_demo | unverified | pending_review | verified_partner`)
  2. `publicationStatus` (`published | draft | hidden`)
  3. `listingState` (`TRANSACTION_READY | DISCOVERY_ONLY | PROFILE_INCOMPLETE | TEMPORARILY_UNAVAILABLE | SUSPENDED`)
  - Enforces 16 weighted completeness checks (`completenessScore` 0–100 + `missingFields[]`).
  - `isSimulatedCheckoutPermitted` is `true` **only** for published `TRANSACTION_READY` listings.
  - `isLiveCheckoutPermitted` is strictly `false` for **every** synthetic demo listing (`isDemo === true`).
  - Added the **Catalog Completeness** dashboard tab inside `src/pages/AdminPortalPage.tsx` (`data-testid="admin-catalog-completeness"`).
  - Updated `scripts/validate-data-quality.ts` so empty `openingHours` is permitted exclusively on intentionally incomplete records and fails if any such record ever evaluates as `TRANSACTION_READY`.
- **SMP63 — Rich Industry Storefronts:** Upgraded `src/pages/CatalogItemDetailPage.tsx` into a 4-locale (`vi`, `en`, `zh`, `ja`) canonical storefront displaying a cover + 3-image gallery (`MediaGalleryLightbox`), localized descriptions, address, opening hours, coordinate precision badge (`listing_coordinates` vs `destination_center`), OpenStreetMap directions link, amenities, industry-specific highlights, booking policies, `.invalid` demo contact stubs, completeness score bar, missing-field list, and simulated-only booking vs disabled state notice.
- **SMP64 — Business Rules & Commerce Integrity:** Verified all 12 commerce modes, coffee and retail fulfillment state transitions, ticket transfer guards, partial order line cancellation isolation, and finance-only refund RBAC with settlement references (reusing existing engines with zero duplication).
- **SMP65 — Smart Map 3.0 Readiness:** Verified `NTripSmartMapCanvas` deterministic attributes (`data-testid="ntrip-smart-map"`, `data-map-engine`, `data-map-ready`, `data-marker-count`), retry/Escape controls, straight-line distance labeling, and OpenStreetMap HTTPS directions builder.
- **SMP66 — Vietnamese Accent-Insensitive Search & 4-Locale UI:** Reused `normalizeVi` from `src/services/globalSearchV2.ts` in `canonicalCatalogService.ts`; verified accent-insensitive queries (`ca phe`, `da lat`, `phu quoc`, `nha hang`) and `listingState` filter in `UniversalSearchPage.tsx`.
- **SMP67–68 — Operations & Environment Isolation:** Confirmed NTrip remains independent from NTrip Pro, `PUBLIC_DEMO` isolation holds via `src/config/serverEnv.ts`, and `src/config/readinessMatrix.ts` honestly reports `NO-GO` for commercial traffic.
- **SMP69–70 — Acceptance Suite & Release Docs:** Added `src/tests/ntripV650.test.ts` (`test:v650`, registered in `test:integration`), synced `package-lock.json` (`npm ci --dry-run` exit `0`), and recorded verified results below.

---

## Verified Catalog Completeness Snapshot (Live Generator Output)

- **Total Master Records:** `50 destinations + 2,400 catalog listings = 2,450 total records`
- **Verification Separation:** `synthetic_demo = 2,400` | `unverified = 0` | `pending_review = 0` | `verified_partner = 0`
- **Live-Checkout Eligible Records:** **`0`** (strictly blocked across all 2,400 synthetic listings)
- **Publication Status:** `published = 2,281` | `draft = 0` | `hidden = 119` (all `SUSPENDED`)
- **Listing Eligibility Totals:**
  - `TRANSACTION_READY` (simulated-only): `1,077`
  - `DISCOVERY_ONLY`: `601`
  - `PROFILE_INCOMPLETE`: `434`
  - `TEMPORARILY_UNAVAILABLE`: `169`
  - `SUSPENDED`: `119`
- **Average Completeness Score:** `96 / 100`

| Industry | Total | Transaction Ready (Sim) | Discovery Only | Profile Incomplete | Temp Unavailable | Suspended | Avg Score |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `coffee` | 300 | 135 | 75 | 54 | 21 | 15 | 96 |
| `restaurant` | 300 | 135 | 75 | 54 | 21 | 15 | 96 |
| `wellness` | 200 | 90 | 50 | 36 | 14 | 10 | 96 |
| `stay` | 400 | 180 | 100 | 72 | 28 | 20 | 96 |
| `tour` | 200 | 90 | 50 | 36 | 14 | 10 | 96 |
| `mobility` | 150 | 66 | 38 | 28 | 11 | 7 | 96 |
| `workshop` | 100 | 45 | 25 | 18 | 7 | 5 | 96 |
| `ticket` | 150 | 66 | 38 | 28 | 11 | 7 | 96 |
| `local_retail` | 500 | 225 | 125 | 90 | 35 | 25 | 96 |
| `package` | 100 | 45 | 25 | 18 | 7 | 5 | 96 |
| **Total** | **2,400** | **1,077** | **601** | **434** | **169** | **119** | **96** |

---

## Verification Evidence Matrix

### PASS (Executed & Verified Locally)
- `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` — exit `0`
- `compile_applet` (Vite production build) — **PASS**
- `lint_applet` (`tsc --noEmit`) — **PASS** (0 errors)
- `npm run check:secrets` — **PASS** (0 hardcoded credentials)
- `npm run check:version` — **PASS** (`v6.5.0 | SW=ntrip-static-v650 | footer="NTrip v6.5.0"`)
- `npm run check:i18n` — **PASS** (1,521 keys across `vi`, `en`, `zh`, `ja`; 1,220 static `t('...')` keys)
- `npm run check:data` — **PASS** (50 destinations + 2,400 listings = 2,450 records validated)
- `npm run test:run` — **PASS** (all **29** unit/integration suites exit `0`, including `V6.3.0: 23 PASS / 0 FAIL`, `V6.4.0: 30 PASS / 0 FAIL`, `V6.5.0: 17 PASS / 0 FAIL`)

### NOT TESTED (Requires Real Browser / External Infrastructure)
- Playwright Chromium browser E2E (`smoke`, `desktop`, `mobile`) — Chromium binary unavailable in container
- Live OpenFreeMap / Leaflet OSM tile rendering in real browsers
- Real PostgreSQL concurrency, booking atomicity, and backup/restore drill
- `bun.lock` synchronization (`bun` runtime not installed in container)
- Direct source comparison against `https://github.com/taminhnghia/NESTRA.git` (no repository access in container)

### BLOCKED / NOT CONFIGURED (External Commercial Gates)
- Remote Git push & Vercel deployment (`build-meta.json` live check)
- Live Supabase PostgreSQL instance & migrations `0001–0007`
- Live Supabase Auth & JWT/RBAC verification
- PayOS Sandbox & Live credentials / webhook settlement
- Resend transactional email API key (`RESEND_API_KEY`)
- Sentry error monitoring (`SENTRY_DSN`) & alert routing
- Legal/business-owner sign-off on `/policies` draft templates

---

## Files Updated in V6.5.0
- `src/services/listingCompletenessEngine.ts` (new)
- `src/data/ecosystemGeneratorV62.ts`
- `src/services/canonicalCatalogService.ts`
- `src/pages/CatalogItemDetailPage.tsx`
- `src/pages/UniversalSearchPage.tsx`
- `src/pages/AdminPortalPage.tsx`
- `src/config/releaseMeta.ts`
- `src/config/readinessMatrix.ts`
- `public/sw.js`
- `package.json` & `package-lock.json`
- `scripts/validate-data-quality.ts`
- `src/tests/ntripV640.test.ts`
- `src/tests/ntripV650.test.ts` (new)
- `docs/NTRIP_V650_RELEASE_ACCEPTANCE.md` (new)
