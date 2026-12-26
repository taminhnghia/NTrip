# NTrip V7.1.0 (Public Demo `GO` · Commercial Live `NO-GO`)

Smart short-term travel discovery, local network, and unified multi-service booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode without paid API keys or external database credentials (`COMMERCIAL_DISABLED`, independent from NTrip Pro).
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`7.1.0`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run check:version` — verify single-source-of-truth version parity (`package.json`, lockfile, SW cache `ntrip-static-v710`, config, APIs, UI, and E2E specs).
- `npm run check:data` — verify master catalog quality across 50 destinations and 2,400 listings (2,450 records, 0 live-checkout demo records).
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja`.
- `npm run test:run` — run all **35** automated unit & integration suites including `ntripV704.test.ts` and `ntripV710.test.ts`.
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "7.1.0"`).
- `npm run test:smoke` / `npm run test:e2e` / `npm run test:mobile` / `npm run test:map` — `PW_SUITE`-isolated Playwright browser suites (configured in `.github/workflows/ci-e2e.yml`).

## Key Capabilities (V7.1.0)
- **Live Verified Serverless API Baseline (V7.0.4 `c8e57c8`)**: Explicit `.js` ESM relative imports across all `api/` & `server/` modules verified live on Vercel (`GET /api/v5/health` HTTP `200`, `GET /api/v6/control-center` HTTP `200`, unauth/disabled endpoints fail closed with `400`/`401`/`405`/`503`).
- **10 Business Industries**: Stays, Coffee, Restaurants, Wellness, Tours, Mobility, Workshops, Tickets, Local Retail, and Packages — all powered by modular client/server engines and deterministic demo data.
- **4-Language System (`vi`, `en`, `zh`, `ja`)**: Full parity across core discovery, search, local services, Today, NTrip Pass, and Trip Planner UIs (remaining secondary demo copy documented transparently in `docs/NTRIP_V710_REMAINING_BLOCKERS.md`).
- **Smart Map 3.0**: MapLibre GL JS + OpenFreeMap vector primary with Leaflet + OpenStreetMap raster fallback (zero paid API key required).
- **Strict Booking & Pilot Integrity**: Single atomic PostgreSQL checkout + pilot-limit advisory lock RPC, PayOS HMAC-SHA256 webhook verification, durable refund settlement state machine, and server-side kill-switches.
- **Migrations**: Apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` on a dedicated NTrip Supabase project (skip dev-only `0003` on STAGING/PRODUCTION).

## V7.1.0 Documentation
- `docs/NTRIP_V710_RELEASE_REPORT.md`
- `docs/NTRIP_V710_RUNTIME_EVIDENCE.md`
- `docs/NTRIP_V710_E2E_ACCEPTANCE_MATRIX.md`
- `docs/NTRIP_V710_REMAINING_BLOCKERS.md`
- `docs/NTRIP_MASTER_SERVICE_SETUP.md`
- `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`
