# NTrip V5.5 — Environment Setup & Configuration Matrix

## Isolated Environments
- **`PUBLIC_DEMO`** (default Vercel): zero external secrets, all 9 `ENABLE_REAL_* === false`, demo catalog & `localStorage`.
- **`DEVELOPMENT`**: local/preview testing against dedicated dev Supabase project.
- **`STAGING`**: pre-production sandbox with PayOS sandbox, test email, and full E2E checks.
- **`PRODUCTION`**: real Supabase PostgreSQL + Auth, strict secret validation (`src/config/serverEnv.ts`), demo data strictly forbidden, real payments gated on explicit commercial activation.

## Configuration Matrix
| Service Provider | Environment Variable | Where to Obtain | Scope | Status (Workspace) | Verification Method |
| --- | --- | --- | --- | --- | --- |
| App Mode | `VITE_APP_MODE` / `NTRIP_ENV` | Deployment config | Public / Server | `PUBLIC_DEMO` | `/api/v5/health` & `build-meta.json` |
| Site URL | `VITE_SITE_URL` / `APP_URL` | Vercel domain | Public / Server | `https://ntrip-virid.vercel.app` | Canonical / OG URL check |
| Indexing | `VITE_ENABLE_INDEXING` | Deployment config | Public | `false` (`noindex`) | `<meta name="robots">` |
| Supabase DB & Auth | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → Settings → API | Server-only (`VITE_*` for public URL/anon only) | NOT CONFIGURED | `GET /api/v5/health` + migration dry-run |
| PayOS Gateway | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | PayOS Merchant Portal (`my.payos.vn`) | Server-only | NOT CONFIGURED | Sandbox link creation + webhook HMAC test |
| Transactional Email | `RESEND_API_KEY` (or `EMAIL_API_KEY`), `EMAIL_FROM` | Resend Dashboard → API Keys | Server-only | NOT CONFIGURED | Test dispatch to verified recipient |
| QR Voucher Signing | `VOUCHER_SIGNING_SECRET` | Generate 32+ random bytes (`openssl rand -hex 32`) | Server-only | NOT CONFIGURED | `verifyVoucherToken` test |
| NTrip Pro Sync (Optional) | `NTRIP_PRO_API_URL`, `NTRIP_PRO_WEBHOOK_SECRET` | NTrip Pro Admin (optional) | Server-only | DISABLED | `POST /api/v5/pro/sync` HMAC check |
| Feature Flags | `ENABLE_REAL_DATABASE`, `ENABLE_REAL_AUTH`, `ENABLE_REAL_PAYMENTS`, `ENABLE_REAL_EMAIL`, `ENABLE_NTRIP_PRO_SYNC` | Vercel Env Vars | Server-only | All `false` | `GET /api/v5/health` |
| Optional AI | `GEMINI_API_KEY` | Google AI Studio | Server-only | Optional (Navi works offline) | Navi fallback unchanged |
