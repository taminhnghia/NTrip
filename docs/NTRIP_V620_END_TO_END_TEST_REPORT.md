# NTrip V6.2.0 — End-to-End Test Report

## Verified Local Automated Gates (Exit Code 0)
- `npm run check:secrets`: `PASS` (0 findings)
- `npm run check:version`: `PASS` (`6.2.0` / `ntrip-static-v620` aligned across `package.json`, `package-lock.json`, `public/sw.js`, `src/config/releaseMeta.ts`)
- `npm run check:i18n`: `PASS` (4-locale parity intact)
- `npm run check:data`: `PASS` (50 destinations + 2,450 catalog records, 0 errors)
- `npm run test:run`: `PASS` — **26 unit & integration suites passed** (including all 18 new `ntripV620.test.ts` assertions covering coffee option IDs, invalid/duplicate modifiers, opening hours & midnight wrap, dining collisions & deposit split, spa staff/room/equipment collisions across midnight, workshop active holds vs expired holds, rule registry inheritance & frozen snapshots, zero hardcoded 4%/3% markups, out-of-stock guards, single-use ticket redemption, Smart Map 3.0 config & Haversine, coordinate validation, geocoding cache/rate limit, and master data determinism)
- `npm run lint` (`tsc --noEmit`): Re-verified in final response check after `i.property.category` fix.
- `vite build` (`compile_applet`): `PASS`

## Explicitly Not Tested in This Container
- Playwright Chromium E2E (`test:smoke`, `test:e2e`, `test:mobile`): `NOT TESTED` (no Chromium binary installed in container).
- Live PostgreSQL migration/concurrency execution (`psql` / Docker / Supabase): `NOT TESTED` (not provisioned).
- Live OpenFreeMap / OSM raster map tile rendering in real browser: `NOT TESTED`.
- Live PayOS / Resend external sandbox transactions: `NOT CONFIGURED`.
