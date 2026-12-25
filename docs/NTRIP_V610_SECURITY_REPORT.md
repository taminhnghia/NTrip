# NTrip V6.1.0 — Security Report

## 1. Verified Safeguards (`PASS`)
- **Secrets Hygiene:** `npm run check:secrets` reports `0` hardcoded credentials across `src/`, `api/`, `server/`, `supabase/`. Service-role key (`SUPABASE_SERVICE_ROLE_KEY`), `PAYOS_*`, `RESEND_API_KEY`, `CRON_SECRET`, and `VOUCHER_SIGNING_SECRET` are strictly server-only.
- **Dependency Audit:** `npm audit` reports `0` known vulnerabilities (`info`/`low`/`moderate`/`high`/`critical` all `0`).
- **Authentication & Authorization:** Server-side Bearer JWT verification + 8-role RBAC across protected routes; resource ownership verified on PayOS create, support tickets, cancellation, and checkout quote sessions.
- **Database Privilege Hardening (`0007`):** `trg_ntrip_users_role_guard` prevents non-service-role role changes; sensitive `SECURITY DEFINER` RPCs revoke `PUBLIC`/`anon`/`authenticated` `EXECUTE` and grant exclusively to `service_role`.
- **Financial & Webhook Integrity:** Timing-safe HMAC-SHA256 verification, positive safe integer VND amounts, DB-authoritative expected totals, deferred replay cache, and mandatory `providerRefundRef` settlement proof before `COMPLETED`.
- **Privacy & Browser Isolation:** Private routes (`/admin`, `/profile`, `/checkout`, `/trips`, `/support`, `/api/*`) excluded from Service Worker cache (`ntrip-static-v610`) and forced `noindex, nofollow`. PII masking enforced in logs/emails.

## 2. Live Security Tests Pending External Infrastructure (`NOT TESTED`)
- Live Supabase RLS cross-tenant penetration tests across all 8 roles.
- Live PayOS webhook replay & rate-limit burst testing on Staging.
- Live Sentry event scrubbing verification.
