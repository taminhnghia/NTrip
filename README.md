# NTrip v6.1.0 (Commercial Launch Candidate · Public Demo `GO` · Commercial Live `NO-GO`)

Smart short-term travel discovery, local network, and unified multi-service booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **PUBLIC_DEMO** mode without paid API keys or external database credentials (`all 9 ENABLE_REAL_* flags = false`, independent from NTrip Pro).
- `npm ci` — clean deterministic dependency install using synced `package-lock.json` (`6.1.0`).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run check:secrets` — scan `src/`, `api/`, `server/`, and `supabase/` for hardcoded credentials.
- `npm run check:version` — verify single-source-of-truth version parity (`package.json`, lockfile, SW cache `ntrip-static-v610`, config, APIs, UI, and E2E specs).
- `npm run test:run` — run all 25 automated unit & integration suites (**469 assertions**) including `ntripV601.test.ts` and `ntripV610.test.ts`.
- `npm run check:i18n` — verify translation key parity, zero empty values, `{placeholder}` parity, and source `t('...')` key coverage across `vi`, `en`, `zh`, and `ja` (1,521 keys).
- `npm run build` — production Vite build (emits `dist/build-meta.json` with `version: "6.1.0"`).
- `npm run test:smoke` / `npm run test:e2e` / `npm run test:mobile` — `PW_SUITE`-isolated Playwright browser suites (configured in `.github/workflows/ci-e2e.yml`).

## Key Capabilities (v6.1.0)
- **Strict Booking & Pilot Integrity**: Single atomic PostgreSQL checkout + pilot-limit advisory lock RPC (`ntrip_create_order_with_pilot_check_atomic`), hold-required confirmation, overlap exclusion constraints, and idempotent replays.
- **Payment & Refund Settlement**: PayOS HMAC-SHA256 verification, order ownership check, deferred webhook replay cache, reconciliation RPC, and strict refund settlement state machine (`REQUESTED -> APPROVED -> PROCESSING -> COMPLETED | FAILED`) requiring `provider_refund_ref` evidence.
- **Video Discovery, Marketplace & Ecosystem**: Shoppable Reels, multi-service cart, vehicle rentals, Travel DNA, collections, Support Center (DB-backed), Navi AI, offline GEO engine, optional signed NTrip Connect, 4 languages (`vi`, `en`, `zh`, `ja`), and 4 currencies (`VND`, `USD`, `CNY`, `JPY`).
- **Migrations**: Apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` (skip dev-only `0003` on STAGING/PRODUCTION).

## V6.1.0 Documentation
- `docs/NTRIP_V610_MASTER_RELEASE_REPORT.md`
- `docs/NTRIP_V610_CI_EVIDENCE.md`
- `docs/NTRIP_V610_DATABASE_VERIFICATION.md`
- `docs/NTRIP_V610_PAYMENT_VERIFICATION.md`
- `docs/NTRIP_V610_PRODUCTION_SETUP.md`
- `docs/NTRIP_V610_COMMERCIAL_OPERATIONS.md`
- `docs/NTRIP_V610_SECURITY_REPORT.md`
- `docs/NTRIP_V610_GO_LIVE_CHECKLIST.md`
- `docs/NTRIP_V610_REMAINING_BLOCKERS.md`
