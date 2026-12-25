# NTrip V6.0.0 — Environment Variables Reference

Never commit real secrets. All `VITE_*` variables are bundled into browser JavaScript and **must never contain secrets**.

## Public Client Variables (`VITE_*`)

| Variable | Required in `PUBLIC_DEMO` | Required in `PRODUCTION` | Purpose |
|---|---|---|---|
| `VITE_APP_MODE` | Optional (`PUBLIC_DEMO`) | Yes (`PRODUCTION`) | Client environment mode |
| `VITE_DATA_MODE` | Optional (`demo`) | Yes (must not be `demo`) | Data source selector |
| `VITE_SITE_URL` | Yes | Yes | Canonical URL base for SEO/hreflang |
| `VITE_ENABLE_INDEXING` | No (`false`) | Business decision | Enables search indexing on public routes only (private routes stay `noindex, nofollow`) |
| `VITE_API_BASE_URL` | No | Optional | API origin override |
| `VITE_SUPABASE_URL` | No | Yes (with real auth) | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | No | Yes (with real auth) | Public Supabase anon key (RLS enforced) |
| `VITE_MAP_PROVIDER` | No (`demo`) | Optional | `demo` uses offline Haversine/clustering provider |
| `VITE_MAP_PUBLIC_KEY` | No | Optional | Optional restricted public maps key |
| `VITE_ANALYTICS_PROVIDER` | No (`none`) | Optional | Consent-gated analytics adapter |
| `VITE_ANALYTICS_SITE_ID` | No | Optional | Site ID (loaded only after user consent) |
| `VITE_NTRIP_PRO_URL` | No | Optional | Independent NTrip Pro storefront link (optional) |

## Server-Only Variables (Vercel Project Settings)

| Variable | Secret | Required in `PRODUCTION` | Default / Demo | Purpose |
|---|---|---|---|---|
| `NTRIP_ENV` | No | Yes (`PRODUCTION`) | `PUBLIC_DEMO` | Authoritative server environment |
| `APP_URL` | No | Yes | `https://ntrip-virid.vercel.app` | Base URL |
| `ALLOWED_ORIGINS` | No | Yes | `APP_URL` | Comma-separated CORS & PayOS redirect origin allowlist |
| `ALLOW_DEMO_DATA` | No | Must be `false` | `false` | Prevents demo contamination in production |
| `API_RATE_LIMIT_PER_MINUTE` | No | Recommended (`60`) | `60` | Per-IP rate limit |
| `ENABLE_REAL_DATABASE` | No | Yes (`true`) | `false` | Activates Supabase PostgREST/RPC layer |
| `ENABLE_REAL_AUTH` | No | Yes (`true`) | `false` | Activates Supabase JWT verification |
| `ENABLE_REAL_PAYMENTS` | No | Only after PayOS gate | `false` | Activates PayOS live links & webhooks |
| `ENABLE_REAL_EMAIL` | No | Only after Resend gate | `false` | Activates Resend delivery |
| `ENABLE_NTRIP_PRO_SYNC` | No | No (`false`) | `false` | Optional HMAC-signed sync (independent) |
| `ENABLE_MONETARY_REWARDS_REDEMPTION` | No | Locked `false` | `false` | Requires finance sign-off before enabling |
| `ENABLE_AUTO_AFFILIATE_PAYOUTS` | No | Locked `false` | `false` | Requires manual payout governance sign-off |
| `SUPABASE_URL` | No | Yes | Empty | Independent NTrip Supabase URL |
| `SUPABASE_ANON_KEY` | Low | Yes | Empty | Used for server-side JWT lookup |
| `SUPABASE_SERVICE_ROLE_KEY` | **YES** | Yes | Empty | Server-only PostgREST/RPC admin key |
| `PAYOS_CLIENT_ID` | **YES** | If payments ON | Empty | PayOS merchant client ID |
| `PAYOS_API_KEY` | **YES** | If payments ON | Empty | PayOS API key |
| `PAYOS_CHECKSUM_KEY` | **YES** | If payments ON | Empty | PayOS HMAC-SHA256 signing/webhook secret |
| `PAYOS_API_ENDPOINT` | No | Optional | `https://api-merchant.payos.vn` | PayOS v2 base URL |
| `RESEND_API_KEY` | **YES** | If email ON | Empty | Resend API key |
| `EMAIL_API_KEY` | **YES** | Alternative | Empty | Compatible webhook email key |
| `EMAIL_FROM` | No | If email ON | `no-reply@ntrip.vn` | Verified sender address |
| `NTRIP_PRO_API_URL` | No | Optional | Empty | Optional Pro endpoint |
| `NTRIP_PRO_WEBHOOK_SECRET` | **YES** | If Pro sync ON | Empty | HMAC secret for raw UTF-8 body verification |
| `VOUCHER_SIGNING_SECRET` | **YES** | Yes | Empty | Signs QR booking vouchers |
| `GEMINI_API_KEY` | **YES** | Optional | Empty | Optional server-side AI proxy |
| `SENTRY_DSN` | **YES** | Recommended | Empty | Server-side PII-scrubbed monitoring |
| `GOOGLE_MAPS_SERVER_API_KEY` | **YES** | Optional | Empty | Optional server geo lookup |

## Commercial Pilot Controls (`src/config/pilotConfig.ts`)

| Variable | Default | Purpose |
|---|---|---|
| `ENABLE_PILOT_MODE` | `false` | Emergency kill-switch (always forced `false` in `PUBLIC_DEMO`) |
| `PILOT_APPROVED_PROVIDER_IDS` | Empty (deny all) | Comma-separated allowlisted partner IDs |
| `PILOT_APPROVED_CATEGORIES` | `stay,tour,experience,transfer` | Approved pilot service categories |
| `PILOT_DESTINATIONS` | `da-lat,phu-quoc,da-nang` | Approved pilot destination slugs |
| `PILOT_CUSTOMER_ALLOWLIST_ONLY` | `true` | Restricts pilot checkout to allowlisted customers |
| `PILOT_MAX_SINGLE_ORDER_VND` | `15000000` | Single-order integer VND cap |
| `PILOT_MAX_DAILY_VOLUME_VND` | `100000000` | Daily cumulative integer VND cap |
| `PILOT_PROMO_BUDGET_CAP_VND` | `20000000` | Cumulative promotional discount budget cap |
