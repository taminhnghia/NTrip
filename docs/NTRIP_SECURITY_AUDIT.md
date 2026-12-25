# NTrip V5.6 — Security Audit & Remediation Summary

## SMP14 Audit Findings Resolved in `V5.6.0`
- **P0 Fixed — PayOS Webhook Authoritative Amount Lookup**: Previously compared webhook amount against itself (`body.data.amount`). Fixed in `api/v5/payments/payos/webhook.ts` to query authoritative `amount_vnd` from `ntrip_payments` via `server/lib/supabaseDb.ts` and record idempotently via `ntrip_record_payment_webhook_atomic`.
- **P0 Fixed — Raw-Byte HMAC Verification**: `api/v5/pro/sync.ts` previously re-serialized parsed JSON via `JSON.stringify(body)`. Fixed using `readRawAndJsonBody(req)` to verify HMAC-SHA256 over exact received UTF-8 bytes.
- **P0 Fixed — Server Auth & Authoritative Voucher Total**: Added `enableRealAuth` guards to `api/v5/quotes.ts`, `api/v5/holds.ts`, and `api/v5/orders/checkout.ts`. Checkout now verifies the quote from PostgreSQL and signs the QR voucher with the real `final_payable_vnd`.
- **P1 Added — Identifier Allowlist on PostgREST/RPC Client**: `server/lib/supabaseDb.ts` validates column and RPC function identifiers against `/^[a-z_][a-z0-9_]*$/i` and builds filter strings via `URLSearchParams`.
- **P1 Added — Privacy-Safe Sentry Scrubbing**: `server/lib/monitoring.ts` redacts sensitive keys (`email`, `phone`, `token`, `secret`, `apikey`, `checksum`, `authorization`, `cookie`).

## Verified Baseline Controls
- `npm run check:secrets`: **0 hardcoded credentials** across `src/`, `api/`, `server/`, `supabase/`.
- `npm audit`: **0 vulnerabilities**.
- RLS enabled across **25 tables** (migrations `0002` + `0004`).
- Timing-safe HMAC-SHA256 (`crypto.timingSafeEqual`) on PayOS webhooks, NTrip Pro sync, and QR vouchers.
- In-memory browser access token handling in `src/services/supabaseAuthClient.ts`.
- Consent-aware PII-stripped analytics (`src/services/analyticsService.ts`).
