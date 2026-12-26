# NTrip V7.0.3 — Software Freeze & One-Time Configuration Readiness Report

**Baseline Version:** `7.0.3` (`ntrip-static-v703`)  
**Verified Baseline Commit:** `ff42bd9edcb22c28657e0f1c3deff01828b74cc6`  
**Verified CI Run:** `51789645447` (**8/8** jobs passed, **11/11** deterministic map tests passed, **2/2** live map provider tests passed)  
**Production Demo URL:** https://ntrip-virid.vercel.app/  
**Operating Mode:** `PUBLIC_DEMO` · `COMMERCIAL_DISABLED`

---

## 1. Executive Go / No-Go Decisions

| Track | Decision | Rationale |
| --- | --- | --- |
| **Software Freeze (Overall)** | **NO-GO (pending `/api/*` 500 fix)** | Frontend SPA, 4-locale i18n, and Smart Map 3.0 are verified and ready to freeze, but live Vercel probes discovered all tested serverless `/api/*` routes return `HTTP 500 FUNCTION_INVOCATION_FAILED`. |
| **Public Demo (`PUBLIC_DEMO`)** | **GO** | `build-meta.json` matches `7.0.3` / `ff42bd9`, `/sw.js` serves `ntrip-static-v703`, 20/20 probed SPA routes return `HTTP 200`, and all interactive demo flows run client-side without external secrets. |
| **Commercial Activation** | **NO-GO** | External services (Supabase, Auth, PayOS, Resend, Sentry, Cron, backups) are `NOT_CONFIGURED`, `/api/*` returns `500`, and legal sign-off on `/policies` draft sections is pending. |

---

## 2. Live Vercel Deployment Evidence

Direct HTTP probes executed against `https://ntrip-virid.vercel.app`:

- **`/build-meta.json` (`HTTP 200`):** `{"app":"NTRIP","version":"7.0.3","commit":"ff42bd9","builtAt":"2026-12-25T13:06:01.487Z","environment":"PUBLIC_DEMO"}`
- **`/sw.js`:** `const CACHE_NAME = 'ntrip-static-v703';`
- **Security Headers on `/vi`:** `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: camera=(), microphone=(), geolocation=(self)`.
- **SPA Routes (`20/20 HTTP 200`):** `/vi`, `/en`, `/zh`, `/ja`, `/vi/stays`, `/vi/near-me`, `/vi/stays/near-me`, `/vi/coffee`, `/vi/restaurants`, `/vi/wellness`, `/vi/tours`, `/vi/mobility`, `/vi/workshops`, `/vi/tickets`, `/vi/shopping`, `/vi/search`, `/vi/destinations`, `/vi/pro`, `/vi/admin`, `/vi/partner`.
- **Serverless API Probes (`4/4 HTTP 500 FUNCTION_INVOCATION_FAILED`):**
  - `GET /api/v5/health` → `500` (`sin1::s695l-1798204772638-7aef2320a1dd`)
  - `GET /api/v6/control-center` → `500`
  - `GET /api/v6/jobs/run` → `500`
  - `POST /api/v5/payments/payos/webhook` → `500`
  - **Likely root cause to verify in Vercel Function Logs:** Extensionless relative TS imports inside `api/`/`server/` when `package.json` declares `"type": "module"`, or `readReleaseMetadata()` reading `package.json` via `process.cwd()`.
- **Playwright Live Vercel Screenshots:** Not captured in this container (no Chromium binary installed in `~/.cache/ms-playwright/b`). Prior CI `51789645447` passed 11/11 deterministic + 2/2 live map tests on Chromium.

---

## 3. All-Module Map Coverage Matrix (SMP122)

Smart Map 3.0 (`NTripSmartMapCanvas.tsx` + `MapProvider.tsx`) remains **untouched** at the verified CI `51789645447` baseline. Zero paid map API keys are required (MapLibre GL JS + OpenFreeMap vector primary, Leaflet + OpenStreetMap raster fallback).

| Module | Direct Embedded Map Canvas | Unified Map / Near Me / Detail Coverage |
| --- | --- | --- |
| Stays (`/stays`, `/stays/near-me`) | Yes (`StaysPage.tsx`, `FlexibleStayPages.tsx`) | Yes (`UniversalSearchPage`, `CatalogItemDetailPage`) |
| Coffee (`/coffee`) | Via `/near-me` & `/map` (`LocalV2Pages.tsx`, `LocalServicesPages.tsx`) | Yes (`CatalogItemDetailPage`, `UniversalSearchPage`) |
| Restaurants (`/restaurants`) | Via `/near-me` & `/map` | Yes (`CatalogItemDetailPage`, `UniversalSearchPage`) |
| Wellness / Spa (`/wellness`) | Via `/near-me` & `/map` | Yes (`CatalogItemDetailPage`, `UniversalSearchPage`) |
| Tours (`/tours`) | No standalone list map | Yes (`UniversalSearchPage`, `CatalogItemDetailPage`, `/near-me`) |
| Mobility / Rentals / Transfers (`/mobility`, `/rentals`, `/transfers`) | No standalone list map | Yes (`UniversalSearchPage`, `CatalogItemDetailPage`, `/near-me`) |
| Workshops (`/workshops`) | Via `/near-me` & `/map` | Yes (`CatalogItemDetailPage`, `UniversalSearchPage`) |
| Tickets (`/tickets`) | No standalone list map | Yes (`UniversalSearchPage`, `CatalogItemDetailPage`, `/near-me`) |
| Shopping / Local Products (`/local-products`) | Via `/near-me` & `/search` | Yes (`CatalogItemDetailPage`, `UniversalSearchPage`) |
| Destination Discovery (`/destinations`, `/near-me`, `/search`) | Yes (`UniversalSearchPage.tsx`, `LocalV2Pages.tsx`) | Yes (50 destinations, 2,400 catalog listings) |

---

## 4. Business, Account, Partner & Admin Acceptance Summary (SMP123–124)

- **Catalog Integrity:** 50 destinations + 2,400 canonical listings = 2,450 records (`liveCheckoutCount === 0` for synthetic demo records). Discovery-only (`DISCOVERY_ONLY`, `PROFILE_INCOMPLETE`) vs transaction-ready demo (`TRANSACTION_READY`) eligibility states enforced by `check:data` and `ntripV650.test.ts`.
- **Industry Operations:** Coffee/food customization & queue state machine, dining table conflict prevention, spa staff/room buffer scheduling, workshop capacity/waitlist, flexible stay pricing & holds, ticket duplicate-redemption guard, and 12 commerce modes verified across 33 automated suites.
- **Roles & Independence:** Customer profile/bookings/favorites/support, partner storefront/menus/resources/orders, and admin moderation/control center routes return `200` on Vercel. NTrip remains 100% independent of NTrip Pro (`ENABLE_NTRIP_PRO_SYNC=false`).

---

## 5. Localization & UX Freeze Fix Applied (SMP125)

- **Defect Found & Fixed:** `NearMeV2Page` (`src/pages/LocalV2Pages.tsx`) contained hardcoded Vietnamese strings including the `near-me-geo-granted` confirmation banner, `near-me-geo-notice` fallbacks, geolocation button labels, radius/area controls, empty state, and card distance labels.
- **Resolution:** Added 25 `nearMeV2.*` keys across `src/locales/vi.ts`, `en.ts`, `zh.ts`, and `ja.ts` while preserving the exact Vietnamese strings in `vi` so existing `D7a–D7d` assertions remain valid. Verified with `npm run check:i18n`.

---

## 6. Backend & Security Readiness Audit (SMP126)

| Control | Static Source Status | Live Runtime Status |
| --- | --- | --- |
| Secret Scanning (`check:secrets`) | `PASS` (0 findings) | N/A |
| PostgreSQL Schema & Migrations (`0001`–`0007`, skip `0003` on Staging/Prod) | `PASS` (45 `ENABLE ROW LEVEL SECURITY` statements) | `NOT_CONFIGURED` |
| Auth & 8-Role RBAC (`server/lib/auth.ts`) | `PASS` (Bearer JWT verification + role checks) | `NOT_CONFIGURED` |
| PayOS Webhook (`api/v5/payments/payos/webhook.ts`) | `PASS` (`timingSafeEqual` HMAC-SHA256, DB-authoritative `expectedAmountVnd`, deferred replay cache) | `FAILED` (HTTP 500 on Vercel) |
| Refund State Machine (`server/lib/refundStateMachine.ts`) | `PASS` (`finance` / `admin` / `super_admin` guards) | `NOT_CONFIGURED` |
| Background Jobs (`api/v6/jobs/run.ts`) | `PASS` (`CRON_SECRET` timing-safe Bearer auth, atomic claim RPC) | `FAILED` (HTTP 500 on Vercel) |
| Setup Guide Webhook Accuracy | **Fixed** (`/api/payos/webhook` → `/api/v5/payments/payos/webhook`) | Verified against route file |

---

## 7. Remaining Defects & External Dependencies

1. **Defect #1 (Internal — Backend Deploy):** All 4 probed Vercel `/api/*` endpoints return `HTTP 500 FUNCTION_INVOCATION_FAILED`. Inspect Vercel Function Logs before activating any server-side integration.
2. **Defect #2 (External — Push Post-Freeze I18n Fix):** Push the `nearMeV2` localization patch and re-run GitHub Actions CI + Playwright (since this container has no Chromium binary or Git remote).
3. **External Dependencies:** See `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md` for the unified status table (`NOT_CONFIGURED`, `CONFIGURED_UNVERIFIED`, `VERIFIED`, `FAILED`, `OPTIONAL_DISABLED`) and exact dependency-aware activation order (Phase 0 → Phase 7).

---

## 8. Estimated Recurring Costs (Free-Tier First)

| Service | Demo / Staging Cost | Small Commercial Prod Estimate | Key Free-Tier Restriction |
| --- | --- | --- | --- |
| Vercel | `$0` (Hobby) | `$20/mo` (Pro) | Hobby prohibits commercial use & sub-daily Cron |
| Supabase (DB + Auth + Storage) | `$0` (Free) | `$25/mo` (Pro) | Free pauses on inactivity, 500 MB DB, no PITR |
| Resend Email | `$0` (Free) | `$0–$20/mo` | 3,000 emails/mo (100/day, 1 domain) free |
| Sentry | `$0` (Dev Free) | `$0–$26/mo` | 5k errors/mo single-user free |
| OpenFreeMap + Leaflet OSM | `$0` | `$0` (+ CDN/self-host later) | Public community endpoints; self-host for high traffic |
| Custom Domain | `~$10–$15/yr` | `~$10–$15/yr` | Annual renewal |
| PayOS | `$0` signup | Per-transaction/contract fee | Confirm current merchant rates in `my.payos.vn` |

---

## 9. Rollback Procedure

1. **Instant Commercial Kill-Switch:** Set `ENABLE_REAL_PAYMENTS=false` and `ENABLE_PILOT_MODE=false` in Vercel Environment Variables and redeploy.
2. **Frontend / Deployment Rollback:** In Vercel Deployments, promote previous known-good deployment (`V7.0.3` commit `ff42bd9`) to Production alias.
3. **Database Rollback:** Set `ENABLE_REAL_DATABASE=false` to halt writes; restore latest verified Supabase PITR snapshot / `pg_dump` backup on Staging first before promoting.
4. **Client Cache Reset:** Bump `CACHE_NAME` in `public/sw.js` and `package.json` version so stale Service Worker caches invalidate cleanly.
