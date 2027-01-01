# NTRIP V8.5 UNIFIED — Rollback & Recovery Runbook

## 1. Application Rollback (Vercel)

1. Open the existing Vercel project for `https://ntrip.asia`.
2. Promote the last known healthy deployment (`8401c7645f1369ee10f6b46a280142d69cbcebc8` or newer verified SHA) via **Deployments → Promote to Production**.
3. Confirm `/api/v5/health`, `/api/v8/platform-status`, and root HTML keep `noindex, nofollow`, `commercialActivated: false`, `realPaymentsEnabled: false`, and `realEmailEnabled: false`.

## 2. Emergency Mutation Freeze

- Set `VITE_APP_MODE=READ_ONLY` (or `MAINTENANCE`) in Vercel environment variables and redeploy to block new mutations immediately with zero data loss.

## 3. Database Recovery (`owocufgyidzxssqkwyad`)

- **Never** run `DROP TABLE` or `TRUNCATE` on Production.
- Migration `0012_ntrip_v85_business_os_transactions.sql` is wrapped in `BEGIN ... COMMIT` so any precheck or SQL error rolls back automatically.
- To temporarily pause Business OS writes without touching stored rows, revoke `EXECUTE` from `service_role` on `ntrip_bos_create_booking_atomic` and `ntrip_bos_transition_booking_atomic` inside a transaction (causing `/api/v8/business-os` to fail closed cleanly with `502/503`).
- Restore `GRANT EXECUTE ... TO service_role` only after incident verification.

## 4. Post-Rollback Verification

1. Confirm `taminhnghia.com@gmail.com` retains `super_admin` in both Auth `app_metadata` and `public.ntrip_users`.
2. Re-run `supabase/V85_BUSINESS_OS_UPGRADE/02_ACCEPTANCE_CHECK.sql` (read-only) to confirm RLS remains enabled on all tables.
3. Verify `ntrip.asia` loads cleanly without stale Service Worker errors (hard refresh / clear site cache if needed).
