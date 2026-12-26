# NTrip V7.1.1 (Public Demo `GO` · Commercial Live `NO-GO`)

Smart short-term travel discovery, local network, and unified multi-service booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode without paid API keys or external database credentials (`COMMERCIAL_DISABLED`, independent from NTrip Pro).
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`7.1.1`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run check:version` — verify single-source-of-truth version parity (`package.json`, lockfile, SW cache `ntrip-static-v711`, config, APIs, UI, and E2E specs).
- `npm run check:data` — verify master catalog quality across 50 destinations and 2,400 listings (2,450 records, 0 live-checkout demo records).
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja` (**2,091 keys**).
- `npm run check:hardcoded-i18n` — automated detection of leaked hardcoded Vietnamese UI strings in localized core pages/components (**0 strict violations**).
- `npm run test:run` — run all **36** automated unit & integration suites including `ntripV710.test.ts` and `ntripV711.test.ts`.
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "7.1.1"`).
- `npm run test:smoke` / `npm run test:e2e` / `npm run test:mobile` / `npm run test:map` — `PW_SUITE`-isolated Playwright browser suites (configured in `.github/workflows/ci-e2e.yml`).

## Key Capabilities (V7.1.1)
- **Live Verified Serverless API Baseline (V7.1.0 `ec07b3a`)**: Explicit `.js` ESM relative imports across all `api/` & `server/` modules verified live on Vercel (`GET /api/v5/health` HTTP `200`, `GET /api/v6/control-center` HTTP `200`, unauth/disabled endpoints fail closed with `400`/`401`/`405`/`503`).
- **Complete 4-Language Core System (`vi`, `en`, `zh`, `ja`)**: 2,091 balanced translation keys; `HubPages`, `CommerceV2Pages`, `GrowthV2Pages`, `MobilityV2Pages`, `NaviAIPage`, `EntityStates`, and `DiscoverAroundHotel` fully migrated to `t(...)` with automated `check:hardcoded-i18n` enforcement.
- **10 Business Industries & Booking Acceptance E2E**: Stays, Coffee, Restaurants, Wellness, Tours, Mobility, Workshops, Tickets, Local Retail, and Packages — full customer journey spec in `e2e/ntrip-v711-booking-acceptance.spec.ts` (including transfer cancel/refund request and negative validation checks).
- **One-Time Service Activation Wizard & Demo Reset**: Guided 9-service configuration center inside Admin → Control Center (`Vercel`, `Supabase DB`, `Supabase Auth`, `PayOS`, `Resend`, `Sentry`, `Cron`, `Domain & DNS`, `Optional Gemini AI`) with safe probe buttons and inline-confirmed Demo Reset.
- **Smart Map 3.0**: MapLibre GL JS + OpenFreeMap vector primary with Leaflet + OpenStreetMap raster fallback (zero paid API key required; unmodified working engine).
- **Migrations**: Apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` on a dedicated NTrip Supabase project (skip dev-only `0003` on STAGING/PRODUCTION).

## V7.1.1 Documentation
- `docs/NTRIP_V711_FINAL_RELEASE_REPORT.md`
- `docs/NTRIP_V711_RUNTIME_EVIDENCE.md`
- `docs/NTRIP_V711_LOCALIZATION_REPORT.md`
- `docs/NTRIP_V711_BOOKING_ACCEPTANCE.md`
- `docs/NTRIP_V711_SERVICE_CONFIGURATION_MASTER.md`
- `docs/NTRIP_V711_PRODUCTION_ACTIVATION_CHECKLIST.md`
- `docs/NTRIP_V711_REMAINING_BLOCKERS.md`
- `docs/NTRIP_MASTER_SERVICE_SETUP.md`
- `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`
