# NTrip V7.0.0 — Release Acceptance Report (SMP71–90)

**Version:** `7.0.0`  
**Service Worker Cache:** `ntrip-static-v700`  
**Runtime Environment Mode:** `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)  
**Baseline:** `NTrip V6.5.0` (`ntrip-static-v650`)

---

## Final Release Gate Verdicts

| Gate | Verdict | Evidence / Notes |
| --- | --- | --- |
| **GATE 1 — Software Complete** | **GO** | Near Me CI root cause fixed, authoritative branch/commerce-mode completeness validation implemented, industry fulfillment state machines completed, source-extracted Env Wizard ready, and all **30/30** automated unit/integration suites pass with exit code `0`. |
| **GATE 2 — Public Demo Ready** | **GO (Local) / Pending Remote CI** | Production build, strict TypeScript (`tsc --noEmit`), secret scan, version/SW/lockfile sync, 4-locale i18n parity, and `check:data` pass locally. Remote Git push, Vercel deploy, and live Chromium smoke/desktop/mobile CI runs require pushing to GitHub. |
| **GATE 3 — Configuration Ready** | **GO** | Exact source-extracted env var inventory synchronized across `.env.example`, `src/config/envWizard.ts`, and Admin → Production Control Center (with 5 standardized service statuses: `NOT_CONFIGURED`, `CONFIGURED_UNVERIFIED`, `VERIFIED`, `FAILED`, `OPTIONAL_DISABLED`). One-time setup package ready at `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`. |
| **GATE 4 — Commercial Activation** | **NO-GO** | Reserved for the project owner's final configuration session. Live Supabase PostgreSQL/Auth, PayOS, Resend, Sentry, cron runner, backup/restore drill, legal policy sign-off, and staging concurrency tests remain unconfigured/unverified. |

---

## Resolved Defects & Key Upgrades (SMP71–90)

1. **SMP71 — Fixed `/vi/near-me` CI Smoke Failure (`e2e/ntrip-v21.smoke.spec.ts:66`)**
   - **Root Cause:** `/vi/near-me` mounted `NearMeV2Page` (`src/pages/LocalV2Pages.tsx`), which did not render `NTripSmartMapCanvas`, lacked `timeout: 8000` and `unavailable`/`timeout` geolocation states, only offered 7 hardcoded cities, and had no explicit empty state.
   - **Fix:** Upgraded `NearMeV2Page` to render the shared `NTripSmartMapCanvas` with canonical catalog coordinates, full `DESTINATIONS` selector, radius filter, honest straight-line distance labels, complete geolocation state handling (`idle`, `locating`, `granted`, `denied`, `timeout`, `unavailable`), and explicit empty state (`data-testid="near-me-empty-state"`). Upgraded `NearMePage` (`/vi/stays/near-me`) with matching `unavailable`/`timeout` handling and empty state. Updated Playwright smoke tests with page-specific deterministic assertions and a geolocation-denied fallback test.
2. **SMP72 — Authoritative Completeness & 6-Dimension Separation**
   - Upgraded `src/services/listingCompletenessEngine.ts` to validate explicit `branchId` ownership, support legitimate `0 VND` pricing strictly for `free_reservation`, `discovery_only`, and `quotation_request`, enforce integer capacity/price checks, and expose `operationalAvailability` separately alongside `completenessScore`, `providerVerificationStatus`, `publicationStatus`, `isSimulatedCheckoutPermitted`, and `isLiveCheckoutPermitted`.
   - Updated `src/services/canonicalCatalogService.ts` to pass authoritative `branchId` and `commerceMode`.
   - Verified baseline counts unchanged: `50 destinations + 2,400 catalog listings = 2,450 total records` (`1,077 TRANSACTION_READY` simulated, `601 DISCOVERY_ONLY`, `434 PROFILE_INCOMPLETE`, `169 TEMPORARILY_UNAVAILABLE`, `119 SUSPENDED`, **`0` live-checkout eligible**).
3. **SMP73–79 — Industry Fulfillment State Machines & Single-Use Ticket Guard**
   - Extended `src/services/commerceStateMachine.ts` with `NEW → ACCEPTED → PREPARING → READY → COLLECTED → COMPLETED` for Coffee (retaining `PENDING → CONFIRMED` backwards compatibility), plus authoritative pure transitions for **Restaurant**, **Spa**, **Stay**, **Mobility**, and duplicate-blocking **`redeemTicketSafely()`**.
4. **SMP80–90 — Unified Service Configuration Package**
   - Extracted every real env var name from `api/`, `server/`, and `src/` into `src/config/envWizard.ts` and `.env.example` (zero invented names, zero secrets).
   - Added standardized 5-state `ServiceConfigStatus` to `server/lib/v6Commercial.ts` and upgraded Admin → Production Control Center with status badges and a group filter dropdown.
   - Authored consolidated guides: `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`.

---

## Verification Evidence

### PASS (Executed & Verified Locally)
- `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` — exit `0`
- `compile_applet` (Vite build) — **PASS**
- `lint_applet` (`tsc --noEmit`) — **PASS** (0 errors)
- `npm run check:secrets` — **PASS** (0 hardcoded credentials)
- `npm run check:version` — **PASS** (`v7.0.0`, `ntrip-static-v700`)
- `npm run check:i18n` — **PASS** (1,521 keys across `vi`, `en`, `zh`, `ja`)
- `npm run check:data` — **PASS** (50 destinations + 2,400 listings = 2,450 records)
- `npm run test:run` — **PASS** (all **30/30** unit & integration suites exit `0`, including `V6.4.0: 30/30`, `V6.5.0: 17/17`, `V7.0.0: 15/15`)

### NOT TESTED (Requires Remote Browser CI / Live Infrastructure)
- Playwright Chromium browser execution (`smoke`, `desktop`, `mobile`) — Chromium binary unavailable in this container
- Live OpenFreeMap / Leaflet OSM tile loads in real Chromium browsers
- Live PostgreSQL concurrency, double-booking race, and backup/restore drill
- `bun.lock` synchronization (`bun` runtime unavailable in this container)
- Direct comparison against `https://github.com/taminhnghia/NESTRA.git` (no repository access in this container)

### BLOCKED / NOT CONFIGURED (Reserved for Owner's One-Time Setup Session)
- Remote Git push & Vercel deployment verification
- Supabase PostgreSQL, Auth & Storage
- PayOS Sandbox & Live credentials
- Resend transactional email & DNS verification
- Sentry error monitoring (`SENTRY_DSN`)
- Cron runner secret (`CRON_SECRET`)
- Optional Gemini AI & NTrip Pro interoperability
- Legal & business-owner sign-off on `/policies` draft templates

---

## Files Changed in V7.0.0
- `src/pages/LocalV2Pages.tsx`
- `src/pages/FlexibleStayPages.tsx`
- `e2e/ntrip-v21.smoke.spec.ts`
- `src/services/listingCompletenessEngine.ts`
- `src/services/canonicalCatalogService.ts`
- `src/services/commerceStateMachine.ts`
- `src/config/envWizard.ts`
- `server/lib/v6Commercial.ts`
- `src/pages/AdminPortalPage.tsx`
- `src/config/readinessMatrix.ts`
- `src/config/releaseMeta.ts`
- `public/sw.js`
- `package.json` & `package-lock.json`
- `.env.example`
- `src/tests/ntripV630.test.ts`, `src/tests/ntripV640.test.ts`, `src/tests/ntripV650.test.ts`
- `src/tests/ntripV700.test.ts` (new)
- `docs/NTRIP_MASTER_SERVICE_SETUP.md` (new)
- `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md` (new)
- `docs/NTRIP_V700_RELEASE_ACCEPTANCE.md` (new)
