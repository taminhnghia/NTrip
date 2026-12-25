# NTrip V6.1.0 — Production Setup Guide

**Independent Infrastructure Rule:** Separate Supabase project, PayOS channel, Resend verified domain, Sentry DSN, and Vercel projects (`PUBLIC_DEMO`, `STAGING`, `PRODUCTION`) — never shared with NTrip Pro.

## 1. Environment Variables (Exact `.env.example` Match)

Mirrored in **Admin → Control Center → Environment Configuration Wizard** (`src/config/envWizard.ts`, 27 entries, zero secret values):
- **Client (`VITE_*`):** `VITE_APP_MODE`, `VITE_DATA_MODE`, `VITE_SITE_URL`, `VITE_ENABLE_INDEXING`, `VITE_API_BASE_URL`, `VITE_NTRIP_PRO_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MAP_PROVIDER`, `VITE_MAP_PUBLIC_KEY`, `VITE_ANALYTICS_PROVIDER`, `VITE_ANALYTICS_SITE_ID`.
- **Server-Only:** `NTRIP_ENV`, `APP_URL`, `ALLOWED_ORIGINS`, `ALLOW_DEMO_DATA` (`false` in prod), `API_RATE_LIMIT_PER_MINUTE`, `VOUCHER_SIGNING_SECRET`, `CRON_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_API_ENDPOINT`, `RESEND_API_KEY`, `EMAIL_API_KEY`, `EMAIL_FROM`, `NTRIP_PRO_API_URL`, `NTRIP_PRO_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `SENTRY_DSN`, `GOOGLE_MAPS_SERVER_API_KEY`, `ENABLE_REAL_*` flags, `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`, `ENABLE_PILOT_MODE=false`, and `PILOT_*` limits.

## 2. Database Migration Execution Order

Apply against a fresh dedicated NTrip PostgreSQL database:
`0001` → `0002` → *(skip `0003` on STAGING/PROD)* → `0004` → `0005` → `0006` → `0007`.

## 3. Background Jobs Scheduler Setup

`/api/v6/jobs/run` supports **both** `GET ?jobName=...` (Vercel Cron compatible) and `POST { "jobName": "..." }` with `Authorization: Bearer <CRON_SECRET>` (or `admin`/`super_admin` JWT).
- Supported jobs: `expire_stale_holds`, `reconcile_unapplied_payments`, `escalate_stale_support_tickets`.
- External scheduler recommended (Supabase `pg_cron`+`pg_net`, GitHub Actions cron, or Upstash QStash) for sub-daily frequency regardless of Vercel hosting plan limits.
