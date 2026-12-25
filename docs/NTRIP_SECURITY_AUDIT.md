# NTrip V6.0.0 — Security Audit & Remediation Summary

## SMP16 Audit Findings Resolved in `V6.0.0`
- **P0 Fixed — PayOS Payment Link Auth, Origin Allowlist & Authoritative Amount (`api/v5/payments/payos/create.ts`)**: Added Supabase Bearer JWT verification + RBAC when auth/PayOS enabled, strict HTTPS + `ALLOWED_ORIGINS` validation for `returnUrl`/`cancelUrl`, and PostgreSQL `ntrip_payments` lookup rejecting missing, already-settled, or tampered `amountVnd` requests.
- **P0 Fixed — PayOS Webhook `orderCode` & Non-`00` Settlement Guard (`api/v5/payments/payos/webhook.ts`, `server/lib/payos.ts`)**: Validates `orderCode` as a positive safe integer before DB lookup, skips the atomic `PAID` RPC whenever `result.accepted` is `false`, and avoids caching non-`00` events in the replay cache.
- **P1 Fixed — Serverless Outbound Timeout (`server/lib/payos.ts`)**: Added `AbortSignal.timeout(10_000)` to both outbound PayOS API calls.
- **P1 Fixed — Booking Cancellation Fail-Closed (`api/v5/bookings/[id]/cancel.ts`)**: Validates `bookingId` format (`/^[a-zA-Z0-9_-]{3,80}$/`) and fails closed (`503`) in `PRODUCTION` or real-DB mode instead of trusting client-supplied refund inputs.

## Prior SMP14 Audit Findings Preserved
- **PayOS Webhook Authoritative Amount Lookup**: Queries `amount_vnd` from `ntrip_payments` via `server/lib/supabaseDb.ts` and records idempotently via `ntrip_record_payment_webhook_atomic`.
- **Raw-Byte HMAC Verification**: `api/v5/pro/sync.ts` verifies HMAC-SHA256 over exact received UTF-8 bytes via `readRawAndJsonBody(req)`.
- **Server Auth & Authoritative Voucher Total**: `api/v5/quotes.ts`, `api/v5/holds.ts`, and `api/v5/orders/checkout.ts` enforce auth and sign QR vouchers against real `final_payable_vnd`.
- **Identifier Allowlist on PostgREST/RPC Client**: `server/lib/supabaseDb.ts` validates column and RPC identifiers against `/^[a-z_][a-z0-9_]*$/i`.
- **Privacy-Safe Sentry Scrubbing**: `server/lib/monitoring.ts` redacts sensitive keys (`email`, `phone`, `token`, `secret`, `apikey`, `checksum`, `authorization`, `cookie`).

## Baseline Controls
- `npm run check:secrets`: **0 hardcoded credentials** across `src/`, `api/`, `server/`, `supabase/`.
- `npm audit`: **0 known vulnerabilities**.
- RLS enabled across migrations `0002`, `0004`, and `0005` (**40 tables total**).
- Timing-safe HMAC-SHA256 (`crypto.timingSafeEqual`) on PayOS webhooks, NTrip Pro sync, and QR vouchers.
- In-memory browser access token handling in `src/services/supabaseAuthClient.ts`.
- Consent-aware PII-stripped analytics (`src/services/analyticsService.ts`).
