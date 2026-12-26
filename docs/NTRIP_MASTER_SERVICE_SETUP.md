# NTrip V7.0.4 — Master External Service Setup Package (One-Time Configuration)

This single consolidated guide covers every external service used by NTrip using **exact environment variable names extracted from current source code** (`src/`, `api/`, `server/`, `.env.example`). Prior verified live baseline: **V7.0.3** (`ff42bd9edcb22c28657e0f1c3deff01828b74cc6`, CI `51789645447`).

> **Zero secrets are included here.** Never paste server secrets into variables prefixed with `VITE_`. Configure all `SERVER` variables only in Vercel Project Settings (or your host secret manager) separated across Preview, Staging, and Production.
>
> **Important live finding & V7.0.4 fix:** Live V7.0.3 probes returned HTTP `500 FUNCTION_INVOCATION_FAILED` on `/api/v5/health`, `/api/v6/control-center`, `/api/v6/jobs/run`, and `/api/v5/payments/payos/webhook` (`sin1::ts6xp-1798272475194-aa1dc40150fd`). All **99** extensionless relative imports across **31** `api/` & `server/` files have now been updated to explicit `.js` ESM specifiers for Node ESM compatibility (`"type": "module"`). Re-probe `GET /api/v5/health` after deploying **V7.0.4** before activating any live backend integration.

---

## Quick Classification Table

Status taxonomy: `NOT_CONFIGURED` | `CONFIGURED_UNVERIFIED` | `VERIFIED` | `FAILED` | `OPTIONAL_DISABLED`.

| # | Service | Classification | Current Status | Free Tier / Plan Note | Official Dashboard |
| --- | --- | --- | --- | --- | --- |
| 1 | **Vercel** | Required (Hosting & API) | `CONFIGURED_UNVERIFIED` (SPA `VERIFIED`, `/api/*` ESM fix awaiting V7.0.4 deploy) | Hobby free for non-commercial demo; Pro required for commercial SLA / frequent Cron | https://vercel.com/dashboard |
| 2 | **Supabase PostgreSQL** | Required (Staging/Prod) | `NOT_CONFIGURED` | Free tier: 500 MB DB, pauses after inactivity, no PITR; Pro needed for Prod backups | https://supabase.com/dashboard |
| 3 | **Supabase Auth** | Required (Staging/Prod) | `NOT_CONFIGURED` | Free tier: 50k MAU (shared with Supabase project) | https://supabase.com/dashboard |
| 4 | **Supabase Storage** | Optional (uploads) | `NOT_CONFIGURED` | Free tier: 1 GB storage, limited egress | https://supabase.com/dashboard |
| 5 | **PayOS** | Required for live payments | `NOT_CONFIGURED` | Sandbox & merchant account signup; verify bank settlement/fees directly | https://my.payos.vn |
| 6 | **Resend (Email)** | Required for live email | `NOT_CONFIGURED` | Free tier: 3,000 emails/mo (100/day, 1 domain) | https://resend.com |
| 7 | **Sentry** | Recommended (Monitoring) | `NOT_CONFIGURED` | Developer free tier: 5k errors/mo (single user) | https://sentry.io |
| 8 | **Background Job Scheduler (Cron)** | Required (Staging/Prod) | `NOT_CONFIGURED` | Vercel Hobby allows daily crons; Pro or external cron needed for hourly/minutely | https://vercel.com/docs/cron-jobs |
| 9 | **Gemini AI** | Optional | `OPTIONAL_DISABLED` | Free API tier rate-limited; deterministic local NAVI AI works without a key | https://aistudio.google.com/apikey |
| 10 | **NTrip Pro Interoperability** | Optional (disabled by default) | `OPTIONAL_DISABLED` | Self-hosted internal link; zero extra SaaS cost | Internal NTrip Pro deployment |
| 11 | **Domain & DNS** | Required for Prod launch | `NOT_CONFIGURED` | Annual domain registration (~$10–$15/yr); DNS/SSL free via Cloudflare/Vercel | Registrar / Cloudflare / Vercel DNS |
| 12 | **Map Providers** | Free default (no key) | `VERIFIED` | OpenFreeMap vector + Leaflet OSM raster fallback (`$0`, add self-host/CDN before high commercial load) | https://openfreemap.org |
| 13 | **Analytics & Search Console** | Optional | `OPTIONAL_DISABLED` | Google Search Console free; consent-aware analytics only after approval | https://search.google.com/search-console |
| 14 | **Backup & Recovery** | Required (Prod launch) | `NOT_CONFIGURED` | `pg_dump` manual free; automated PITR requires Supabase Pro + add-on | https://supabase.com/pricing |

---

## 1. Vercel (Hosting, Serverless APIs & Environments)
- **Scope:** Preview (`PUBLIC_DEMO`), Staging (`STAGING`), Production (`PRODUCTION`).
- **Exact Variables:**
  - `VITE_APP_MODE` (`CLIENT`, Public): `PUBLIC_DEMO` | `STAGING` | `PRODUCTION`
  - `VITE_DATA_MODE` (`CLIENT`, Public): `demo` (demo/preview only) | `live` (required for `PRODUCTION`)
  - `VITE_SITE_URL` (`CLIENT`, Public): canonical HTTPS URL (e.g. `https://ntrip-virid.vercel.app`)
  - `VITE_ENABLE_INDEXING` (`CLIENT`, Public): `false` on preview/staging, `true` only on canonical prod domain
  - `NTRIP_ENV` (`SERVER`, Public): `PUBLIC_DEMO` | `STAGING` | `PRODUCTION`
  - `APP_URL` (`SERVER`, Public): canonical HTTPS origin
  - `ALLOWED_ORIGINS` (`SERVER`, Public): comma-separated allowed HTTPS origins
  - `ALLOW_DEMO_DATA` (`SERVER`, Public): **must be `false` in `PRODUCTION`**
  - `API_RATE_LIMIT_PER_MINUTE` (`SERVER`, Public): `10–2000` (default `60`)
  - `VOUCHER_SIGNING_SECRET` (`SERVER`, **SECRET**): generate with `openssl rand -hex 32`
- **Verification:** `GET /api/v6/control-center` returns `ok: true`, `environment`, `validationErrorCodes: []`.

## 2. Supabase PostgreSQL (Independent NTrip Project)
- **Important:** Use a dedicated NTrip Supabase project — **do NOT share with NTrip Pro**.
- **Exact Variables:**
  - `SUPABASE_URL` (`SERVER`, Public)
  - `SUPABASE_ANON_KEY` (`SERVER`, Public)
  - `SUPABASE_SERVICE_ROLE_KEY` (`SERVER`, **SECRET** — never prefix with `VITE_`)
  - `ENABLE_REAL_DATABASE` (`SERVER`, Public): keep `false` until migrations succeed
- **Migration Order:**
  - On `STAGING` / `PRODUCTION` (**skip `0003`** dev seed!):
    1. `supabase/migrations/0001_ntrip_core_schema.sql`
    2. `supabase/migrations/0002_ntrip_rls_and_transactions.sql`
    3. `supabase/migrations/0004_ntrip_v56_storage_and_workflows.sql`
    4. `supabase/migrations/0005_ntrip_v60_commercial_operations.sql`
    5. `supabase/migrations/0006_ntrip_v601_backend_integrity.sql`
    6. `supabase/migrations/0007_ntrip_v610_launch_hardening.sql`
  - `0003_ntrip_seed_dev_only.sql` is strictly for isolated development/test databases.
- **Verification:** Confirm RLS enabled, foreign keys intact, and `ENABLE_REAL_DATABASE=true` returns no `MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION` error.
- **Rollback:** Set `ENABLE_REAL_DATABASE=false` and restore latest Supabase PITR snapshot if needed.

## 3. Supabase Auth (JWT & 8-Role RBAC)
- **Exact Variables:**
  - `VITE_SUPABASE_URL` (`CLIENT`, Public)
  - `VITE_SUPABASE_ANON_KEY` (`CLIENT`, Public — safe only with RLS enabled)
  - `ENABLE_REAL_AUTH` (`SERVER`, Public)
- **Callback URL:** `https://<YOUR_DOMAIN>/auth/callback` (add staging + prod domains in Supabase Auth URL Configuration).
- **Verification:** Unauthenticated requests to protected admin/refund routes return `401`; non-finance customer role calling refund completion returns `403`.

## 4. Supabase Storage (Optional Partner Media Uploads)
- **Setup:** Uses the same Supabase project configured above (bucket policies defined in `0004_ntrip_v56_storage_and_workflows.sql`).
- **Permissions:** Public read only for approved listing media; authenticated write scoped to partner/admin roles.

## 5. PayOS (Payments & Webhooks)
- **Dashboard:** https://my.payos.vn
- **Exact Variables (all `SERVER`, never `VITE_`):**
  - `ENABLE_REAL_PAYMENTS` (`false` until sandbox tests pass)
  - `PAYOS_CLIENT_ID` (**SECRET**)
  - `PAYOS_API_KEY` (**SECRET**)
  - `PAYOS_CHECKSUM_KEY` (**SECRET** — HMAC-SHA256 verification)
  - `PAYOS_API_ENDPOINT` (default `https://api-merchant.payos.vn`)
- **Webhook URL:** `https://<YOUR_DOMAIN>/api/v5/payments/payos/webhook` (verified against `api/v5/payments/payos/webhook.ts`).
- **Verification (Sandbox first):** Valid webhook settles once; duplicate replay is idempotent; mismatched amount is rejected; invalid HMAC signature is rejected.
- **Pilot Safety Controls (all `SERVER`):**
  - `ENABLE_PILOT_MODE` (`false` in `PUBLIC_DEMO`)
  - `PILOT_APPROVED_PROVIDER_IDS`, `PILOT_APPROVED_CATEGORIES`, `PILOT_DESTINATIONS`
  - `PILOT_CUSTOMER_ALLOWLIST_ONLY` (keep `true` for closed pilot)
  - `PILOT_MAX_SINGLE_ORDER_VND` (default `15000000`)
  - `PILOT_MAX_DAILY_VOLUME_VND` (default `100000000`)
  - `PILOT_PROMO_BUDGET_CAP_VND` (default `20000000`)
- **Governance Locks (keep `false` until finance/legal sign-off):**
  - `ENABLE_MONETARY_REWARDS_REDEMPTION=false`
  - `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`

## 6. Resend & Transactional Email
- **Dashboard:** https://resend.com
- **Exact Variables (all `SERVER`):**
  - `ENABLE_REAL_EMAIL` (`false` until domain SPF/DKIM verified)
  - `RESEND_API_KEY` (**SECRET**)
  - `EMAIL_FROM` (e.g. `no-reply@ntrip.vn`)
  - Optional webhook alternative: `EMAIL_API_KEY` (**SECRET**), `EMAIL_WEBHOOK_URL`
- **DNS:** Add Resend SPF, DKIM, and DMARC records on your sending domain.
- **Verification:** Send 1 test email per template group and confirm delivery row persists in `ntrip_email_deliveries` with `messageId`.

## 7. Sentry (Error Monitoring)
- **Dashboard:** https://sentry.io
- **Exact Variables:**
  - `SENTRY_DSN` (`SERVER`, **SECRET**)
- **Privacy:** PII-scrubbing adapter is already implemented. Keep disabled in `PUBLIC_DEMO` if not desired.

## 8. Background Job Scheduler (Cron)
- **Endpoint:** `GET` / `POST /api/v6/jobs/run`
- **Exact Variables:**
  - `CRON_SECRET` (`SERVER`, **SECRET** — sent as `Authorization: Bearer <CRON_SECRET>`)
- **Verification:** Missing/wrong bearer token returns `401`; valid call processes queued jobs cleanly.

## 9. Optional Gemini AI (`NAVI AI`)
- **Dashboard:** https://aistudio.google.com/apikey
- **Exact Variables:**
  - `GEMINI_API_KEY` (`SERVER`, **SECRET**)
- **Fallback:** When unset, NAVI AI runs purely on the deterministic local catalog recommendation engine with zero fabricated live prices or availability.

## 10. Optional NTrip Pro Interoperability
- **Default:** Disabled (`NTrip` runs 100% independently).
- **Exact Variables:**
  - `ENABLE_NTRIP_PRO_SYNC` (`SERVER`, default `false`)
  - `NTRIP_PRO_API_URL` (`SERVER`)
  - `NTRIP_PRO_WEBHOOK_SECRET` (`SERVER`, **SECRET** — HMAC-SHA256)
  - `VITE_NTRIP_PRO_URL` (`CLIENT`, Public optional portal link)

## 11. Domain & DNS
- Point production custom domain to Vercel (CNAME/A records per Vercel dashboard).
- Update `VITE_SITE_URL`, `APP_URL`, `ALLOWED_ORIGINS`, Supabase Auth callbacks, and PayOS webhook URL to the HTTPS custom domain.

## 12. Map Providers (Zero Paid Key Required)
- **Default:** MapLibre GL JS + OpenFreeMap vector tiles primary, Leaflet + OpenStreetMap raster fallback (no paid API key required).
- **Optional overrides (all `CLIENT`, Public):**
  - `VITE_MAP_STYLE_LIBERTY_URL`
  - `VITE_MAP_STYLE_BRIGHT_URL`
  - `VITE_MAP_STYLE_POSITRON_URL`
  - `VITE_MAP_OSM_TILE_URL`
- **Optional server key (`SERVER`, SECRET):**
  - `GOOGLE_MAPS_SERVER_API_KEY`

## 13. Analytics & Search Indexing
- Set `VITE_ENABLE_INDEXING=true` only on the canonical production domain.
- Respect user consent before loading any analytics provider.

## 14. Backup & Recovery
- Enable Supabase automated daily backups / Point-in-Time Recovery before accepting real customer orders.
- Run and record at least one restore drill on Staging before clearing Gate 4.
- Keep `ENABLE_REAL_PAYMENTS=false` and `ENABLE_PILOT_MODE=false` as instant emergency kill-switches.

---

## 15. Dependency-Aware One-Time Activation Order

1. **Phase 0 — Deploy V7.0.4 & Confirm `/api/v5/health` Returns `200`:** Push V7.0.4 (which adds explicit `.js` ESM extensions to all 99 relative imports in `api/` & `server/`), verify `build-meta.json` reports `7.0.4`, and confirm `GET /api/v5/health` returns `200` (if still `500`, inspect Vercel Function Logs).
2. **Phase 1 — Domain, Core Flags & Signing Secrets:** Configure custom domain, `VITE_SITE_URL`, `APP_URL`, `ALLOWED_ORIGINS`, `VOUCHER_SIGNING_SECRET`, `CRON_SECRET` (`ALLOW_DEMO_DATA=false`, `ENABLE_REAL_PAYMENTS=false`).
3. **Phase 2 — Supabase Database & Storage:** Provision a **dedicated NTrip** Supabase project (independent of NTrip Pro). Run migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` (skip `0003`). Set `SUPABASE_*` and `ENABLE_REAL_DATABASE=true`.
4. **Phase 3 — Supabase Auth & RBAC:** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_REAL_AUTH=true`. Add `/auth/callback` URLs and verify `401`/`403` enforcement.
5. **Phase 4 — Monitoring & Scheduled Jobs:** Set `SENTRY_DSN` and schedule `/api/v6/jobs/run` (`expire_stale_holds`, `reconcile_unapplied_payments`, `escalate_stale_support_tickets`) with `Authorization: Bearer <CRON_SECRET>`.
6. **Phase 5 — Transactional Email (Resend):** Verify DNS SPF/DKIM/DMARC, set `RESEND_API_KEY`, `EMAIL_FROM`, `ENABLE_REAL_EMAIL=true`, verify persisted `messageId`.
7. **Phase 6 — PayOS Sandbox → Closed Pilot:** Register `https://<YOUR_DOMAIN>/api/v5/payments/payos/webhook`, run HMAC/replay/amount-mismatch/refund checks in sandbox, enable `ENABLE_PILOT_MODE=true` with allowlists & caps before any live traffic.
8. **Phase 7 — Optional Services (Last):** Only if approved: `GEMINI_API_KEY`, Google Search Console (`VITE_ENABLE_INDEXING=true`), consent-aware analytics, self-hosted map tiles, or NTrip Pro HMAC sync (`ENABLE_NTRIP_PRO_SYNC=false` by default).
