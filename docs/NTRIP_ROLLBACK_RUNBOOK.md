# NTRIP V8.5 UNIFIED — Rollback & Recovery Runbook

## 1. Application Rollback (Vercel)

Promote the last known healthy deployment (`f81f3cfa2a2e29660c9af81d5611dab8723980db` or newer verified SHA) via **Deployments → Promote to Production**. Confirm `noindex, nofollow`, `commercialActivated: false`, `realPaymentsEnabled: false`, and `realEmailEnabled: false`.

## 2. Emergency Mutation Freeze

Set `VITE_APP_MODE=READ_ONLY` in Vercel environment variables and redeploy to freeze mutations cleanly with zero data loss.

## 3. Database Recovery (`owocufgyidzxssqkwyad`)

- **Never** run `DROP TABLE` or `TRUNCATE` on Production.
- Migration `0012_ntrip_v85_business_os_transactions.sql` (SHA-256: `1f3fd255ace14ddffdef0ef7df0aec03e26b95dd951ae82878f899c47eeae0ec`) is wrapped in `BEGIN ... COMMIT`.
- To pause Business OS writes and storefront availability lookups immediately without dropping data, execute **`supabase/V85_BUSINESS_OS_UPGRADE/03_ROLLBACK_SAFE.sql`** (SHA-256: `29de5678421dd94590b64cbea75a4f322f634b1a851a4e57d3bdeaeb891f135c`). It revokes `EXECUTE` from `service_role` on all **3** RPCs:
  - `public.ntrip_bos_create_booking_atomic` (14 args)
  - `public.ntrip_bos_transition_booking_atomic` (6 args)
  - `public.ntrip_bos_get_availability` (4 args)
- Re-run `supabase/V85_BUSINESS_OS_UPGRADE/02_ACCEPTANCE_CHECK.sql` after any rollback or recovery to confirm RLS and privileges remain intact.
