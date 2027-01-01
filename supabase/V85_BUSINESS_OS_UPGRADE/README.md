# NTRIP V8.5 — Business OS Additive Upgrade Package

- **Do NOT re-run migrations `0001`–`0011`** if they already exist in `owocufgyidzxssqkwyad`.
- This package adds only the transactional Business OS tables & atomic RPCs required for server-backed multi-service bookings (`0012_ntrip_v85_business_os_transactions.sql`).

## Safe Execution Steps (Owner Only)

1. Run `01_PREFLIGHT_CHECK.sql` (read-only). If all 6 `ntrip_bos_*` tables and both RPCs (`ntrip_bos_create_booking_atomic` with 14 args, `ntrip_bos_transition_booking_atomic` with 6 args) already match, **skip step 2**.
2. Otherwise, run `../migrations/0012_ntrip_v85_business_os_transactions.sql` inside Supabase SQL Editor (transactional, idempotent, server-authoritative pricing, deterministic row locking, scoped idempotency + payload fingerprint, intra-booking capacity guard, and strict RLS).
3. Run `02_ACCEPTANCE_CHECK.sql` (read-only) and verify:
   - `rls_enabled = true` on all 6 tables.
   - `anon_can_insert = false`, `auth_can_insert = false`, `service_role_can_insert = true`.
   - `anon_can_execute = false`, `auth_can_execute = false`, `service_role_can_execute = true`.

## Non-Destructive Rollback

Never drop populated tables. If writes need to be paused during triage:
1. Run `03_ROLLBACK_SAFE.sql` inside Supabase SQL Editor (revokes `EXECUTE` on both 14-arg & 6-arg RPCs from `service_role` without touching any table data).
2. Switch `VITE_APP_MODE=READ_ONLY` on Vercel if full read-only freeze is needed.
