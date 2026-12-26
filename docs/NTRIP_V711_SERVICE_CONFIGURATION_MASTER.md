# NTrip V7.1.1 — Service Configuration Master Reference

All 9 services are surfaced interactively inside **Admin → Production Control Center → One-Time Service Activation Wizard** (`src/components/admin/ServiceActivationWizard.tsx`). Zero secret values are ever stored in source code or returned by API responses.

| # | Service | Required? | Status | Official Portal | Exact Environment Variables |
| --- | --- | --- | --- | --- | --- |
| 1 | Vercel Hosting & Runtime | Required | `VERIFIED` (V7.1.0 live; V7.1.1 awaits push) | https://vercel.com/dashboard | `VITE_APP_MODE`, `VITE_DATA_MODE`, `VITE_SITE_URL`, `NTRIP_ENV`, `APP_URL`, `ALLOW_DEMO_DATA` |
| 2 | Supabase PostgreSQL | Required (Staging/Prod) | `NOT_CONFIGURED` | https://supabase.com/dashboard | `ENABLE_REAL_DATABASE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`*, `VITE_SUPABASE_URL` |
| 3 | Supabase Auth & RBAC | Required (Staging/Prod) | `NOT_CONFIGURED` | https://supabase.com/dashboard | `ENABLE_REAL_AUTH`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_ANON_KEY`, `VOUCHER_SIGNING_SECRET`* |
| 4 | PayOS Payments | Required for Live Sales | `NOT_CONFIGURED` | https://my.payos.vn | `ENABLE_REAL_PAYMENTS`, `PAYOS_CLIENT_ID`*, `PAYOS_API_KEY`*, `PAYOS_CHECKSUM_KEY`*, `PAYOS_API_ENDPOINT` |
| 5 | Resend Email | Required for Live Email | `NOT_CONFIGURED` | https://resend.com/domains | `ENABLE_REAL_EMAIL`, `RESEND_API_KEY`*, `EMAIL_FROM`, `EMAIL_API_KEY`*, `EMAIL_WEBHOOK_URL` |
| 6 | Sentry Monitoring | Optional (Recommended) | `OPTIONAL_DISABLED` | https://sentry.io | `SENTRY_DSN`* |
| 7 | Scheduled Cron Jobs | Required (Staging/Prod) | `NOT_CONFIGURED` | https://vercel.com/docs/cron-jobs | `CRON_SECRET`* |
| 8 | Custom Domain, HTTPS & CORS | Required for Launch | `NOT_CONFIGURED` | https://vercel.com/dashboard | `ALLOWED_ORIGINS`, `VITE_ENABLE_INDEXING`, `API_RATE_LIMIT_PER_MINUTE` |
| 9 | Gemini AI (NAVI Optional) | Optional | `OPTIONAL_DISABLED` | https://aistudio.google.com/apikey | `GEMINI_API_KEY`* |

`*` = Server-only secret. Never prefix with `VITE_`.

See `docs/NTRIP_MASTER_SERVICE_SETUP.md` for step-by-step migration ordering (`0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007`, skip `0003` on Staging/Prod) and PayOS webhook endpoint `/api/v5/payments/payos/webhook`.
