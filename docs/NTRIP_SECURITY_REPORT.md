# NTrip V6.0.0 — Security & Privacy Report

## 1. Automated Verification Summary
- **Secret Scan (`npm run check:secrets`)**: **0** hardcoded credentials in `src/`, `api/`, `server/`, and `supabase/`.
- **Dependency Audit (`npm audit --audit-level=moderate`)**: **0** vulnerabilities.
- **TypeScript (`tsc --noEmit`)**: Re-verified after adding least-privilege `support` role in `server/lib/auth.ts`.

## 2. Safeguards Enforced
- **Secrets & Credential Boundaries**: Service-role DB key, PayOS keys, Resend API key, Sentry DSN, Google Maps server key, Gemini key, and voucher signing secret are read exclusively server-side (`process.env`) and never exposed in client bundles, `/api/v5/health`, or `/api/v6/control-center`.
- **Database & RLS**: PostgreSQL migrations `0001`–`0005` enforce Row Level Security across all user, booking, ledger, reward, affiliate, support, survey, companion, marketing, sync-log, and job tables. Query identifiers in `server/lib/supabaseDb.ts` are validated against an allowlist and filtered via `URLSearchParams`.
- **Authentication & Authorization**: Protected routes verify Supabase Bearer JWTs when `ENABLE_REAL_AUTH=true` and enforce least-privilege RBAC (`customer`, `creator`, `partner_staff`, `partner_owner`, `support`, `finance`, `admin`, `super_admin`).
- **Payment & Webhook Integrity**: PayOS webhooks verify HMAC-SHA256 signatures and compare incoming amounts against stored `ntrip_payments.amount_vnd` inside the atomic `ntrip_record_payment_webhook_atomic` RPC. NTrip Pro sync verifies HMAC-SHA256 against exact raw UTF-8 request bytes.
- **PWA Cache Isolation**: `public/sw.js` (`ntrip-static-v600`) excludes `/api/`, `/admin`, `/profile`, `/checkout`, `/service-checkout`, `/cart`, `/trips`, `/bookings`, `/my-*`, `/service-bookings`, `/trip-wallet`, `/pass`, `/vouchers`, `/rewards`, `/affiliate`, `/creator`, `/notifications`, `/messages`, `/support`, and `/diagnostics`, and never caches or replays non-GET mutations.
- **SEO Privacy**: `src/hooks/useRouteSeo.ts` forces `noindex, nofollow` on private/account/checkout/admin routes even when `VITE_ENABLE_INDEXING=true`.
- **Privacy & GDPR**: Account export/deletion APIs (`/api/v5/account/export`, `/api/v5/account/delete`) require Bearer auth and `DELETE MY ACCOUNT` confirmation. Sentry monitoring scrubs PII fields before dispatch. Marketing automation respects consent and unsubscribe flags.

## 3. Remaining Security Actions (Pre-Production)
- Run live Supabase RLS negative tests (cross-tenant read/write attempts) once staging database is provisioned.
- Configure Vercel WAF / edge rate limiting and rotate `VOUCHER_SIGNING_SECRET` on a scheduled basis.
