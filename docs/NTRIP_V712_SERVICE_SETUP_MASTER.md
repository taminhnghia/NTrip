# NTrip V7.1.2 — One-Time Service Setup Master Reference

Mirror of the upgraded **One-Time Service Activation Wizard** inside **Admin → Production Control Center** (`src/components/admin/ServiceActivationWizard.tsx`) and full env inventory in `docs/NTRIP_MASTER_SERVICE_SETUP.md`.

> **Security Rule:** Zero production secrets are stored in code, documentation, or browser `localStorage`. All `*` variables are strictly server-only (`Vercel Environment Variables`) and must NEVER use a `VITE_` prefix.

## All 9 Services (Activation Order)
| # | Service | Launch | Official Portal | Exact Env Vars (`*` = server secret) | Required Values & Where to Obtain | Where to Configure & Env Separation | Safe Check / Recovery |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Vercel Hosting & Runtime** | REQUIRED | https://vercel.com/dashboard | `VITE_APP_MODE`, `VITE_DATA_MODE`, `VITE_SITE_URL`, `NTRIP_ENV`, `APP_URL`, `ALLOW_DEMO_DATA` | `PUBLIC_DEMO`/`demo`/`true` for Preview; `PRODUCTION`/`live`/`false` for Prod; canonical `https://` URLs from Vercel Domains tab. | Vercel → Project → Settings → Environment Variables. Scope Preview vs Production separately. | `GET /api/v5/health`; redeploy with cleared build cache on 404/500. |
| 2 | **Supabase PostgreSQL** | REQUIRED | https://supabase.com/dashboard | `ENABLE_REAL_DATABASE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY *`, `VITE_SUPABASE_URL` | Project HTTPS URL & `service_role` key from Supabase → Settings → API. Keep flag `false` until migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` succeed (skip `0003`). | Vercel Server env only for `service_role`. Separate NTrip Staging & Prod projects — NEVER share with NTrip Pro. | `GET /api/v6/control-center`; verify `https://` URL & server-only scope. |
| 3 | **Supabase Auth & RBAC** | REQUIRED | https://supabase.com/dashboard | `ENABLE_REAL_AUTH`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_ANON_KEY`, `VOUCHER_SIGNING_SECRET *` | Anon key from Supabase → Settings → API; 64-hex secret from `openssl rand -hex 32`. | Vercel env + Supabase Auth → URL Configuration (`/auth/callback`). Distinct callback URLs & secrets per env. | `GET /api/v5/auth/session` returns `401` unauthenticated; check JWT expiry on valid session 401. |
| 4 | **PayOS Payments** | REQUIRED | https://my.payos.vn | `ENABLE_REAL_PAYMENTS`, `PAYOS_CLIENT_ID *`, `PAYOS_API_KEY *`, `PAYOS_CHECKSUM_KEY *`, `PAYOS_API_ENDPOINT` | Client ID, API Key, HMAC Checksum Key from PayOS Merchant Dashboard → Channels. Keep `ENABLE_REAL_PAYMENTS=false` until sandbox tests pass. | Vercel Server env only + register `https://<domain>/api/v5/payments/payos/webhook`. Sandbox for Staging; Live only on approved Prod. | `POST /api/v5/payments/payos/webhook` returns `503` while disabled; `401`/`400` indicates HMAC mismatch. |
| 5 | **Resend Transactional Email** | REQUIRED | https://resend.com/domains | `ENABLE_REAL_EMAIL`, `RESEND_API_KEY *`, `EMAIL_FROM`, `EMAIL_API_KEY *`, `EMAIL_WEBHOOK_URL` | Verified sender address + Sending API key from Resend Dashboard + SPF/DKIM/DMARC DNS records. | Vercel Server env + DNS provider. Disabled in `PUBLIC_DEMO`; test inbox in Staging; verified domain in Prod. | Verify all 10 escaped templates (`vi`/`en`/`zh`/`ja`) in `server/lib/email.ts`. Confirm DNS on `403`/bounce. |
| 6 | **Sentry Monitoring** | OPTIONAL | https://sentry.io | `SENTRY_DSN *` | Node/Serverless DSN from Sentry → Project → Settings → Client Keys. Leave blank to keep disabled. | Vercel Server env. Separate projects/tags for Staging vs Prod. | PII scrubbing built in; stays `OPTIONAL_DISABLED` if blank. |
| 7 | **Scheduled Cron Jobs** | REQUIRED | https://vercel.com/docs/cron-jobs | `CRON_SECRET *` | Random 32-byte hex generated via `openssl rand -hex 32`. | Vercel Server env + scheduler `Authorization: Bearer <CRON_SECRET>` targeting `/api/v6/jobs/run`. Distinct secrets per env. | Unauth `GET /api/v6/jobs/run` MUST return `401`. Rotate both ends on mismatch. |
| 8 | **Custom Domain, HTTPS & CORS** | REQUIRED | https://vercel.com/dashboard | `ALLOWED_ORIGINS`, `VITE_ENABLE_INDEXING`, `API_RATE_LIMIT_PER_MINUTE` | Exact comma-separated `https://` origins (no `*`), numeric rate limit (default `60`). | DNS provider (A/CNAME) + Vercel Domains & Env. `VITE_ENABLE_INDEXING=false` on Preview/Staging, `true` on canonical Prod only. | Check browser Origin matches `ALLOWED_ORIGINS` exactly on CORS failures. |
| 9 | **Gemini AI (Optional NAVI)** | OPTIONAL | https://aistudio.google.com/apikey | `GEMINI_API_KEY *` | Optional AI Studio key with quota/billing alerts. Deterministic planner works without any key. | Vercel Server env only (NEVER `VITE_`). Keep unset in `PUBLIC_DEMO`. | Unset keeps NAVI AI safely deterministic with zero cost. |

## Database Migration Order (`supabase/migrations/`)
1. `0001_ntrip_core_schema.sql`
2. `0002_ntrip_rls_and_transactions.sql`
3. *(SKIP `0003_ntrip_seed_dev_only.sql` on Staging and Production)*
4. `0004_ntrip_v56_storage_and_workflows.sql`
5. `0005_ntrip_v60_commercial_operations.sql`
6. `0006_ntrip_v601_backend_integrity.sql`
7. `0007_ntrip_v610_launch_hardening.sql`

## Transactional Email Templates (`server/lib/email.ts`)
All **10** templates exist with `vi`/`en`/`zh`/`ja` localization and `escapeHtml` sanitization:
`registration_confirmation`, `password_recovery`, `booking_confirmation`, `payment_confirmation`, `booking_reminder`, `booking_cancellation`, `refund_status`, `service_voucher`, `customer_support`, `partner_notification`.
