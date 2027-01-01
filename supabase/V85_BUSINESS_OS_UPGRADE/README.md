# NTRIP V8.5 — Final Business OS Upgrade Package (Migration `0012`)

- **Do NOT re-run migrations `0001`–`0011`** (`owocufgyidzxssqkwyad` already has 57 tables with 100% RLS, `ntrip_organizations`, and `ntrip_branches`).
- **SHA-256 of final `0012_ntrip_v85_business_os_transactions.sql`**: `1f3fd255ace14ddffdef0ef7df0aec03e26b95dd951ae82878f899c47eeae0ec` (see `SHA256SUMS.txt`).

## Safe Execution Steps (Owner / IT Only — Do NOT Run Until Approved)

1. Run `01_PREFLIGHT_CHECK.sql` (read-only). Confirm the 6 `ntrip_bos_*` tables and 3 RPCs (`ntrip_bos_create_booking_atomic` 14 args, `ntrip_bos_transition_booking_atomic` 6 args, `ntrip_bos_get_availability` 4 args) are absent.
2. Verify checksum: `sha256sum -c supabase/V85_BUSINESS_OS_UPGRADE/SHA256SUMS.txt`.
3. Execute `../migrations/0012_ntrip_v85_business_os_transactions.sql` in Supabase SQL Editor (transactional, idempotent, zero drops).
4. Run `02_ACCEPTANCE_CHECK.sql` (read-only) and verify:
   - `rls_enabled = true`, `anon_can_insert = false`, `auth_can_insert = false`, `service_role_can_insert = true` on all 6 tables.
   - `anon_can_execute = false`, `auth_can_execute = false`, `service_role_can_execute = true` on all 3 RPCs.
   - Mandatory time-window `CHECK` constraints exist on `public.ntrip_bos_booking_items`.
5. **Optional Staging Concurrency Test (multi-connection PostgreSQL)**:
   Run `DATABASE_URL="postgres://..." node supabase/V85_BUSINESS_OS_UPGRADE/04_CONCURRENCY_TEST.mjs` against a disposable staging DB (never Production) to verify true parallel multi-connection locking (`8` competing requests on `capacity=2` → `2` OK / `6` conflict, and `6` simultaneous identical retries → `1` created / `5` `duplicate=true`).

## Non-Destructive Rollback

Run `03_ROLLBACK_SAFE.sql` inside Supabase SQL Editor to revoke `EXECUTE` from `service_role` on all 3 RPCs without dropping any table or data, and optionally set `VITE_APP_MODE=READ_ONLY` on Vercel.
