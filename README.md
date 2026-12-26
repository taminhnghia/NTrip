# NTrip V7.1.2 (Public Demo `GO` · Commercial Live `NO-GO`)

Smart short-term travel discovery, local network, and unified multi-service booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode without paid API keys or external database credentials (`COMMERCIAL_DISABLED`, independent from NTrip Pro).
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`7.1.2`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run check:version` — verify single-source-of-truth version parity (`package.json`, lockfile, SW cache `ntrip-static-v712`, config, APIs, UI, and E2E specs).
- `npm run check:data` — verify master catalog quality across 50 destinations and 2,400 listings (2,450 records, 0 live-checkout demo records).
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja` (**2,244 keys**, **1,914 static usage keys**).
- `npm run check:hardcoded-i18n` — strict global detection across ALL **82** TSX files in `src/pages/` and `src/components/` (**0 leaked violations**; structural 4-locale dictionary exemptions only).
- `npm run test:run` — run all **37** automated unit & integration suites including `ntripV710.test.ts`, `ntripV711.test.ts`, and `ntripV712.test.ts`.
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "7.1.2"`).
- `npm run test:smoke` / `npm run test:e2e` / `npm run test:mobile` / `npm run test:map` — `PW_SUITE`-isolated Playwright browser suites (**120/120** PASS verified locally in Chromium against V7.1.2).

## Key Capabilities (V7.1.2 Closure Release)
- **Live Verified Serverless API Baseline (V7.1.1 `cc8621f`)**: Explicit `.js` ESM relative imports across all `api/` & `server/` modules verified live on Vercel (`GET /api/v5/health` HTTP `200`, `GET /api/v6/control-center` HTTP `200`, unauth/disabled endpoints fail closed with `400`/`401`/`405`/`503`).
- **Zero Localization Debt (`vi`, `en`, `zh`, `ja`)**: **2,244** balanced translation keys; ALL **82** TSX files across `src/pages/` and `src/components/` pass strict global hardcoded-Vietnamese detection with **0 leaked violations**.
- **120/120 Real Chromium Browser Acceptance**: `smoke` (36/36), `desktop` J01–J30 (30/30), `mobile` 320/390/768px (10/10), `map` D1–D8 + L1/L2 live (13/13), `v710` industries & locales (14/14), and `v711` booking acceptance (17/17).
- **Enhanced One-Time Service Activation Wizard**: Guided 9-service configuration center inside Admin → Control Center (`Vercel`, `Supabase DB`, `Supabase Auth`, `PayOS`, `Resend`, `Sentry`, `Cron`, `Domain & DNS`, `Optional Gemini AI`) with required values, where to obtain, where to configure, Preview vs Production separation, safe probe buttons, and inline-confirmed Demo Reset (zero secrets in `localStorage`).
- **Smart Map 3.0**: MapLibre GL JS + OpenFreeMap vector primary with Leaflet + OpenStreetMap raster fallback (zero paid API key required; unmodified working engine; **13/13** Chromium tests passing including live L1/L2).
- **Migrations**: Apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` on a dedicated NTrip Supabase project (skip dev-only `0003` on STAGING/PRODUCTION).

## V7.1.2 Closure Documentation
- `docs/NTRIP_V712_FINAL_CLOSURE_REPORT.md`
- `docs/NTRIP_V712_LOCALIZATION_EVIDENCE.md`
- `docs/NTRIP_V712_BROWSER_ACCEPTANCE.md`
- `docs/NTRIP_V712_RUNTIME_EVIDENCE.md`
- `docs/NTRIP_V712_SERVICE_SETUP_MASTER.md`
- `docs/NTRIP_V712_GO_LIVE_CHECKLIST.md`
- `docs/NTRIP_V712_REMAINING_BLOCKERS.md`
- `docs/NTRIP_MASTER_SERVICE_SETUP.md`
- `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`
