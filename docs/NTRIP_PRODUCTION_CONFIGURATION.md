# NTrip V6.0.0 — Production Configuration Guide

NTrip isolates four environments: **`PUBLIC_DEMO`**, **`DEVELOPMENT`**, **`STAGING`**, and **`PRODUCTION`**. Never share credentials, databases, or user records across environments or with NTrip Pro.

## 1. Public Client Variables (`VITE_*`, safe for browser bundle)
| Variable | `PUBLIC_DEMO` | `PRODUCTION` | Notes |
| --- | --- | --- | --- |
| `VITE_APP_MODE` | `PUBLIC_DEMO` | `PRODUCTION` | Server rejects demo data when `PRODUCTION` |
| `VITE_DATA_MODE` | `demo` | `live` | `demo` is rejected in `PRODUCTION` |
| `VITE_SITE_URL` | `https://ntrip-virid.vercel.app` | Production origin | Used for canonical & `hreflang` |
| `VITE_ENABLE_INDEXING` | `false` | `true` | Private/account/checkout/admin routes always stay `noindex` |
| `VITE_SUPABASE_URL` | empty | Project URL | Public URL only |
| `VITE_SUPABASE_ANON_KEY` | empty | Anon key | Protected by PostgreSQL RLS |

## 2. Server-Side Only Variables (NEVER prefix with `VITE_`)
| Variable | Required in `PRODUCTION` | Purpose |
| --- | --- | --- |
| `NTRIP_ENV` | Yes (`PRODUCTION`) | Authoritative server environment |
| `ALLOW_DEMO_DATA` | Yes (`false`) | Blocks simulated records in production |
| `SUPABASE_URL` | Yes | Independent NTrip PostgreSQL URL |
| `SUPABASE_ANON_KEY` | Yes | Verifies Bearer JWTs |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only PostgREST/RPC access |
| `VOUCHER_SIGNING_SECRET` | Yes | HMAC-SHA256 signing for booking QR vouchers |
| `PAYOS_CLIENT_ID` / `PAYOS_API_KEY` / `PAYOS_CHECKSUM_KEY` | For real payments | Verified against stored DB `amount_vnd` |
| `RESEND_API_KEY` / `EMAIL_FROM` | For live emails | 10 multilingual templates |
| `SENTRY_DSN` | Recommended | PII-scrubbed error monitoring |
| `GOOGLE_MAPS_SERVER_API_KEY` | Optional | Offline geo engine works without it |
| `GEMINI_API_KEY` | Optional | Navi uses grounded local catalog without it |
| `NTRIP_PRO_API_URL` / `NTRIP_PRO_WEBHOOK_SECRET` | Optional | Disabled by default; HMAC raw-body signed |
| `ENABLE_MONETARY_REWARDS_REDEMPTION` | Keep `false` | Locked until finance approves liabilities |
| `ENABLE_AUTO_AFFILIATE_PAYOUTS` | Keep `false` | Locked until settlement controls pass |
| `ENABLE_REAL_DATABASE` / `ENABLE_REAL_AUTH` / `ENABLE_REAL_PAYMENTS` / `ENABLE_REAL_EMAIL` / `ENABLE_NTRIP_PRO_SYNC` | Explicit toggle | Always forced `false` in `PUBLIC_DEMO` |

## 3. Supabase Migration Order
1. `0001_ntrip_core_schema.sql`
2. `0002_ntrip_rls_and_transactions.sql`
3. `0003_ntrip_seed_dev_only.sql` (**DEVELOPMENT/STAGING only — DO NOT run in PRODUCTION**)
4. `0004_ntrip_v56_storage_and_workflows.sql`
5. `0005_ntrip_v60_commercial_operations.sql`
