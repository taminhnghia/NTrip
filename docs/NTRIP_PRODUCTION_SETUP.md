# NTrip V6.0.0 — Production Setup Guide

## Environments
| Environment | Purpose | Required Env Vars | Demo Data |
| --- | --- | --- | --- |
| `PUBLIC_DEMO` | Default public showcase (`https://ntrip-virid.vercel.app/`) | None (all 9 real flags `false`, `ENABLE_PILOT_MODE=false`) | Enabled |
| `DEVELOPMENT` | Local/preview dev with isolated dev Supabase project | Dev Supabase keys | Optional |
| `STAGING` | Pre-prod sandbox (PayOS sandbox, test email, CI verification) | Staging Supabase, PayOS sandbox, Resend, `VOUCHER_SIGNING_SECRET` | Optional |
| `PRODUCTION` | Commercial launch | Prod Supabase, PayOS live, Resend, `VOUCHER_SIGNING_SECRET`, `SENTRY_DSN`, `PILOT_*` | **Forbidden** |

## Step-by-Step Provider Configuration
1. **Supabase (Independent NTrip project)**: Create a new project in Supabase Dashboard → copy `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only!). Run `supabase/migrations/0001_ntrip_core_schema.sql`, `0002_ntrip_rls_and_transactions.sql`, `0004_ntrip_v56_storage_and_workflows.sql`, and `0005_ntrip_v60_commercial_operations.sql` (**never** run `0003` on production). Enable Email & Google OAuth providers under Auth → Providers.
2. **PayOS (`my.payos.vn`)**: Register merchant channel → copy `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` (server-only!). Configure webhook URL `https://<your-domain>/api/v5/payments/payos/webhook`. Set `ALLOWED_ORIGINS` to your exact HTTPS origins. Keep `ENABLE_REAL_PAYMENTS=false` until sandbox verification passes.
3. **Resend**: Verify sender domain → copy `RESEND_API_KEY` and set `EMAIL_FROM` (e.g. `no-reply@ntrip.vn`). Set `ENABLE_REAL_EMAIL=true` when ready.
4. **Google Maps (Optional)**: Enable Maps/Routes APIs restricted by domain/IP → set `GOOGLE_MAPS_SERVER_API_KEY` server-side. Built-in `DemoMapProvider` + `geoService.ts` works offline with zero keys.
5. **Gemini AI (Optional)**: Set `GEMINI_API_KEY` server-side if enabling live AI responses later; Navi currently runs deterministic local catalog rules with zero external calls.
6. **Sentry (Optional)**: Create Node/Browser project → set `SENTRY_DSN` (server-side; PII scrubbed via `server/lib/monitoring.ts`).
7. **Voucher Signing**: Generate `openssl rand -hex 32` and store as `VOUCHER_SIGNING_SECRET`.
8. **Pilot Controls (Gate 16)**: Configure `PILOT_APPROVED_PROVIDER_IDS`, `PILOT_APPROVED_CATEGORIES`, `PILOT_DESTINATIONS`, and VND caps in `src/config/pilotConfig.ts` before enabling `ENABLE_PILOT_MODE=true`.
9. **NTrip Connect (Optional)**: Leave `ENABLE_NTRIP_PRO_SYNC=false` unless explicitly integrating with NTrip Pro via `NTRIP_PRO_API_URL` + `NTRIP_PRO_WEBHOOK_SECRET`.
