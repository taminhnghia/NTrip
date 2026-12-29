# NTrip V9.0 — Travel Super App (Release Baseline `7.3.0` · Commercial Live `NO-GO` pending external verification)

Smart short-term travel discovery, open-map commerce, partner storefronts, and unified multi-service booking web application. **See it. Love it. Go.**

> **Historical Compatibility Baseline**: Package version stays at `7.3.0` (`ntrip-static-v730`) to maintain strict compatibility with existing automated release parity checks, built on top of the verified **V7.1.2** (`ntrip-static-v712`) localization/browser closure baseline. NTRIP is strictly independent from NTrip Pro (`Supabase Project: owocufgyidzxssqkwyad`).

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode locally without paid API keys or external database credentials (`COMMERCIAL_DISABLED`).
- In **PRODUCTION** (`ALLOW_DEMO_DATA=false`), demo accounts, demo rewards, demo reset controls, role switchers, and demo data fallbacks are strictly disabled.
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`7.3.0`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run check:version` — verify single-source-of-truth version parity (`package.json`, lockfile, SW cache `ntrip-static-v730`, config, APIs, UI, and E2E specs).
- `npm run check:data` — verify master catalog quality across 50 destinations and 2,400 listings (2,450 records).
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja`.
- `npm run check:hardcoded-i18n` — strict global detection across TSX files in `src/pages/` and `src/components/` (0 leaked violations).
- `npm run test:run` — run all **40** automated unit & integration suites including `ntripV730.test.ts`, `ntripV732.test.ts`, and `ntripV90.test.ts`.
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "7.3.0"`).

## Key Capabilities (NTRIP V9.0 Travel Super App)
- **Production Cleanup & Real Supabase Auth (`V7.3.0` / `V7.3.1` / `V9.0`)**: Unified frontend/backend environment flags, selective demo storage purge (preserving real Supabase sessions), `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/account`, `/account/settings`, `/account/security`, and fail-closed `AdminRouteGuard`.
- **Server-Side Voucher Hardening & Verification (`V9.0`)**: `POST /api/v5/orders/checkout` fails closed (`503 SERVICE_NOT_CONFIGURED`) if `VOUCHER_SIGNING_SECRET` is missing in Production; new `POST /api/v7/vouchers/verify` verifies HMAC-SHA256 tokens server-side with timing-safe comparison and Partner/Admin RBAC.
- **Open Map Commerce 360 (`V7.3.2` / `V9.0`)**: Zero-cost OpenStreetMap / OpenFreeMap + Nominatim geocode proxy (`/api/v7/map/geocode`) + OSRM routing proxy (`/api/v7/map/route`). Removed duplicate legacy `/map` route shadowing. Added `sessionStorage` state persistence, max price filter, Partner Storefront vs Reference Place badges, Wishlist toggle, Add to My Trip action, and direct Storefront links.
- **Partner Storefront 360 (`V9.0`)**: Canonical `/store/:slug` route (alongside `/partners/:slug`) with hero banner, verified/demo badge gated by `APP_CONFIG.allowDemoData`, Share Storefront link, View on Map action, rating/policy/branch summary, embedded `NTripSmartMapCanvas`, and category tabs.
- **Header, Messages & Mobile Super-App Navigation (`V9.0`)**: Clear Sign In / Sign Up CTAs when signed out; real avatar menu + Sign Out + Messages shortcut when signed in; mobile bottom bar updated to **Home · Discover · Map · Trips · Account**.
- **Zero-Cost Infrastructure Policy**: No Google Maps, Google Places, Mapbox, paid Gemini, or automatic infra billing. Commercial live payments (`ENABLE_REAL_PAYMENTS=false`) and real emails (`ENABLE_REAL_EMAIL=false`) remain disabled pending live verification.
- **Migrations**: Apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007 -> 0008` (Auth/RBAC/RPC lock) and optional `0009` (checks `pg_available_extensions` for PostGIS safely) on Supabase project `owocufgyidzxssqkwyad`. Skip dev-only `0003` on STAGING/PRODUCTION.

## NTRIP V9.0 Master Documentation
- `docs/NTRIP_V9_MASTER_REPORT.md`
- `docs/NTRIP_V9_SECURITY_AUDIT.md`
- `docs/NTRIP_V9_ACCEPTANCE_TEST.md`
- `docs/NTRIP_V9_SERVICE_SETUP.md`
- `docs/NTRIP_V9_GO_LIVE_CHECKLIST.md`

## Prior Release Documentation
- `docs/NTRIP_V732_OPEN_MAP_INFRASTRUCTURE.md`
- `docs/NTRIP_V73_ROOT_CAUSE_ANALYSIS.md`
- `docs/NTRIP_V73_AUTH_AND_RBAC.md`
- `docs/NTRIP_V73_SERVICE_STATUS.md`
- `docs/NTRIP_V73_SECURITY_REPORT.md`
- `docs/NTRIP_V73_GO_LIVE_CHECKLIST.md`
- `docs/NTRIP_V712_FINAL_CLOSURE_REPORT.md`
