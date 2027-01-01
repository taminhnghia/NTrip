# NTRIP V8.5 UNIFIED — Rollback & Recovery Runbook

## 1. Application Rollback (Vercel)

1. Open the existing Vercel project for `ntrip.asia`.
2. Navigate to **Deployments** → pick the last known healthy deployment.
3. Click **Promote to Production** (instant edge rollback, zero data loss).
4. Verify `/api/health` and `/en/diagnostics` return healthy `LIVE_PILOT` state with payments and indexing **OFF**.

## 2. Emergency Kill-Switches (Environment Only)

- Set `VITE_APP_MODE=READ_ONLY` (or `MAINTENANCE`) and redeploy to freeze mutations safely without touching database records.
- Confirm commercial flags remain `false` so PayOS and indexing stay disabled during incident triage.

## 3. Database Rollback (Supabase `owocufgyidzxssqkwyad`)

- **Never** run destructive `DROP TABLE` commands on Production.
- `01_AUTO_PROFILE_SYNC.sql` is idempotent and transactional (`BEGIN ... COMMIT`); on any error it rolls back automatically.
- If a trigger needs to be paused temporarily, disable only the newly added trigger inside a transaction after confirming with Owner, keeping `public.ntrip_users` rows and `super_admin` privileges untouched.

## 4. Verification After Rollback

1. Confirm `taminhnghia.com@gmail.com` can sign in and retains `super_admin`.
2. Verify RLS is still enabled on every `public.*` table via `02_ACCEPTANCE_CHECK.sql`.
3. Record incident root cause, timestamp, and recovery deployment ID before resuming changes.
