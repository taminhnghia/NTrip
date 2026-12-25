# NTrip V6.0.1 — Production Environment Setup Guide (SMP17)

**Golden Rule:** NTrip MUST use an **independent** Supabase project, PayOS channel, email domain, and Vercel environment — never shared with NTrip Pro.  
**Default Safe State:** `PUBLIC_DEMO` keeps all `ENABLE_REAL_*=false` and `ENABLE_PILOT_MODE=false`.

## 1. Exact `.env.example` Variable Reference

All 27 operator-managed checklist entries are mirrored in **Admin → Control Center → Environment Configuration Wizard** (`src/config/envWizard.ts`, verified by `V601-13` with zero secret values).

### Public Client Variables (`VITE_*` — safe for browser bundle; NEVER put secrets here)
- `VITE_APP_MODE` (`PUBLIC_DEMO` | `DEVELOPMENT` | `STAGING` | `PRODUCTION`)
- `VITE_DATA_MODE` (`demo` for demo; `live` for production)
- `VITE_SITE_URL` (`https://ntrip-virid.vercel.app` or production HTTPS domain)
- `VITE_ENABLE_INDEXING` (`false` until production launch sign-off)
- `VITE_API_BASE_URL` (optional; blank uses same-origin `/api/*`)
- `VITE_NTRIP_PRO_URL` (optional; blank keeps standalone NTrip)
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (public client auth settings)
- `VITE_MAP_PROVIDER` (`demo` default) / `VITE_MAP_PUBLIC_KEY` (optional)
- `VITE_ANALYTICS_PROVIDER` (`none` default) / `VITE_ANALYTICS_SITE_ID` (consent-gated)

### Server-Side Variables (NEVER prefix with `VITE_` or `NEXT_PUBLIC_`)
- **Core & Security:** `NTRIP_ENV`, `APP_URL`, `ALLOWED_ORIGINS` (HTTPS comma-separated), `ALLOW_DEMO_DATA` (`false` in prod), `API_RATE_LIMIT_PER_MINUTE` (`60`), `VOUCHER_SIGNING_SECRET` (`openssl rand -hex 32`), **`CRON_SECRET`** (`openssl rand -hex 32`, protects `POST /api/v6/jobs/run`).
- **Feature Flags (all `false` in `PUBLIC_DEMO`):** `ENABLE_REAL_DATABASE`, `ENABLE_REAL_AUTH`, `ENABLE_REAL_PAYMENTS`, `ENABLE_REAL_EMAIL`, `ENABLE_NTRIP_PRO_SYNC`.
- **Governance Locks:** `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`.
- **Supabase:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret).
- **PayOS:** `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (secrets), `PAYOS_API_ENDPOINT` (`https://api-merchant.payos.vn`).
- **Email:** `RESEND_API_KEY` (secret), `EMAIL_API_KEY` (optional compat secret), `EMAIL_FROM` (SPF/DKIM-verified sender).
- **Optional Integrations:** `NTRIP_PRO_API_URL`, `NTRIP_PRO_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `SENTRY_DSN`, `GOOGLE_MAPS_SERVER_API_KEY`.
- **Commercial Pilot Controls:** `ENABLE_PILOT_MODE=false`, `PILOT_APPROVED_PROVIDER_IDS`, `PILOT_APPROVED_CATEGORIES`, `PILOT_DESTINATIONS`, `PILOT_CUSTOMER_ALLOWLIST_ONLY=true`, `PILOT_MAX_SINGLE_ORDER_VND=15000000`, `PILOT_MAX_DAILY_VOLUME_VND=100000000`, `PILOT_PROMO_BUDGET_CAP_VND=20000000`.

## 2. Database Migration Execution Order

Execute against a **fresh, dedicated NTrip Supabase PostgreSQL database** in this exact sequence:

1. `supabase/migrations/0001_ntrip_core_schema.sql`
2. `supabase/migrations/0002_ntrip_rls_and_transactions.sql`
3. *(SKIP `0003_ntrip_seed_dev_only.sql` on STAGING/PRODUCTION — dev only!)*
4. `supabase/migrations/0004_ntrip_v56_storage_and_workflows.sql`
5. `supabase/migrations/0005_ntrip_v60_commercial_operations.sql`
6. `supabase/migrations/0006_ntrip_v601_backend_integrity.sql`

## 3. Safe Staging-to-Pilot Rollout Sequence

1. Push V6.0.1 commit to GitHub; confirm CI executes `check:secrets`, `check:i18n`, `lint`, `test:run`, `build`, and Playwright (`smoke`, `desktop`, `mobile`).
2. Provision **Staging** Supabase, apply migrations `0001 -> 0002 -> 0004 -> 0005 -> 0006`, enable `ENABLE_REAL_DATABASE` + `ENABLE_REAL_AUTH`, run RLS/concurrency/cancellation tests.
3. Configure **Staging** `CRON_SECRET` and wire an external scheduler to `POST /api/v6/jobs/run` (`expire_stale_holds`, `reconcile_unapplied_payments`, `escalate_stale_support_tickets`).
4. Configure **Staging** PayOS sandbox credentials + Resend verified domain + Sentry DSN; verify signed/tampered/replay/retry webhook flows and durable email logs.
5. Complete legal sign-off on `/policies` (remove `DRAFT` labels only after sign-off) and run Supabase backup/restore drill.
6. Only then consider enabling `ENABLE_PILOT_MODE=true` with strict allowlists and caps — keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`.
