# NTRIP V8.5 UNIFIED — Final Booking Closure Report

- **Baseline commit**: `f81f3cfa2a2e29660c9af81d5611dab8723980db` | **CI `53113611676`**: `SUCCESS 9/9` (reported externally)
- **Live Supabase status (IT-verified)**: `owocufgyidzxssqkwyad` has 57 tables (100% RLS), `ntrip_organizations` and `ntrip_branches` exist, and the 6 `ntrip_bos_*` tables + BOS RPCs are not yet installed. **No SQL was executed on Production.**
- **Safety locks**: `PayOS live = OFF`, `Real Payments = OFF`, `Commercial = OFF`, `Real Email = OFF`, `Search Indexing = noindex, nofollow`, `Operating Mode = LIVE_PILOT`, `package.json = 7.3.0`, `TIM_ECOSYSTEM_CONNECTORS = 12`.

## Completed Closure Fixes (Strictly 3 Requested Groups)

1. **Live Partner Operational Tabs + Customer Storefront Booking**
   - `BusinessOSPage.tsx`: Removed the `isExperience` lock hiding `overview`, `pms`, `kitchen`, `spa`, `fleet`, `workshops`, and `finance` from authorized operators in `LIVE_PILOT`; wired them to the new server-backed `LiveBusinessOpsSection.tsx` (zero fake local Zustand mutations in `LIVE_PILOT`).
   - `PartnerDetailPage` (`/store/:slug` in `LocalServicesPages.tsx`): Mounted the new customer-facing `StorefrontBookingPanel.tsx` backed by zero-PII `GET /api/v8/business-os?mode=availability` (`ntrip_bos_get_availability`) so customers can inspect live free time slots and submit multi-service bookings directly from storefronts.
2. **Migration `0012` Mandatory Time Windows, Anti-Oversell & Final Bundle**
   - Final SHA-256: `1f3fd255ace14ddffdef0ef7df0aec03e26b95dd951ae82878f899c47eeae0ec` (`supabase/V85_BUSINESS_OS_UPGRADE/SHA256SUMS.txt`).
   - Enforced non-null `[start_at, end_at)` with `end_at > start_at` for all schedulable kinds (`ROOM`, `TABLE`, `SPA_ROOM`, `STAFF`, `VEHICLE`, `TOUR`, `WORKSHOP`) at **API layer, RPC (`BOOKING_TIME_WINDOW_REQUIRED`), AND table `CHECK` constraint**.
   - Added `pg_advisory_xact_lock(org_id:idempotency_key)` to serialize concurrent identical retries cleanly without `23505` races, plus `MENU_ITEM` intra-booking capacity guard and zero-PII `ntrip_bos_get_availability` (4 args).
   - Added staging-only true multi-connection harness `supabase/V85_BUSINESS_OS_UPGRADE/04_CONCURRENCY_TEST.mjs` and updated `01_PREFLIGHT_CHECK.sql`, `02_ACCEPTANCE_CHECK.sql`, and `03_ROLLBACK_SAFE.sql` (revokes all 3 RPCs).
3. **End-to-End Retry Idempotency (UI + Server) & Customer Zero Verification**
   - Added `src/utils/bookingIdempotency.ts` (canonical payload signature + `sessionStorage` persistence) wired into `MultiServiceBookingPanel.tsx`, `StorefrontBookingPanel.tsx`, and live KDS/ledger actions in `LiveBusinessOpsSection.tsx`.
   - Lost responses / `NETWORK_ERROR` / `5xx` keep the exact same idempotency key and show a clear retry notice; `duplicate: true` displays recovered confirmation without creating duplicates; changing payload or receiving confirmed success rotates/clears the key.

## Verification & Honest Container Limits

- **Local container (Node `v22.24.0`)**: `compile_applet`, `tsc --noEmit`, `check:secrets`, `check:version`, 6-locale parity, `check:data`, `npm run test:run` (`V8Auth 12/12`, `V8BusinessOs 7/7`, `V85Master 10/10` including zero-PII availability, all 7 schedulable kinds missing-window `400`, persistent idempotency key tests, and `pngjs`+`jsqr` QR pixel decode).
- **Isolated real PostgreSQL (`@electric-sql/pglite` in `/tmp`, cleaned up)**: Verified double-run idempotency, `BOOKING_TIME_WINDOW_REQUIRED`, DB `CHECK` blocking direct NULL `ROOM` insert, Customer Zero ROAR Coffee multi-service (`147,000 VND`), `MENU_ITEM` oversell guard, lost-response retry recovery (`duplicate: true`), zero-PII `ntrip_bos_get_availability`, and `03_ROLLBACK_SAFE.sql` revoking all 3 RPCs.
- **Not runnable in container (honest limit)**: No PostgreSQL server daemon (`psql`/`initdb`/`postgres`/`docker`) is installed, so **true multi-connection parallel race testing** must be run by IT on a disposable staging DB using `04_CONCURRENCY_TEST.mjs`; no `.git`/GitHub/Supabase tokens exist here to push or run remote CI/Production SQL.
