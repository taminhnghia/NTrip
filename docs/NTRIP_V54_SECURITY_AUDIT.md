# NTrip V5.4 — Security Audit & Safeguards

## Verified Controls
- **Zero Hardcoded Secrets**: `npm run check:secrets` (`scripts/scan-secrets.ts`) passed with **0 findings** across `src/`, `api/`, `server/`, and `supabase/`.
- **Dependency Health**: `npm audit` reported **0 vulnerabilities**.
- **Environment & Secret Separation**: Server-only secrets live exclusively in `process.env` via `src/config/serverEnv.ts` (never prefixed with `VITE_`). Public health endpoint leaks zero secret values (`V54-03`).
- **Authentication & Authorization**: `server/lib/auth.ts` verifies Supabase Bearer JWTs server-side (fails closed when unconfigured) and enforces RBAC (`assertAuthorized`) + cross-tenant ownership (`assertTenantAccess`). Privileged auth is required on `admin/reconcile`, `bookings/[id]/cancel`, and live `notifications/send` (preventing open-relay abuse).
- **In-Memory Browser Token Handling**: `src/services/supabaseAuthClient.ts` keeps real access tokens in JS memory rather than `localStorage`.
- **Database Protection**: RLS enabled across 20 tables; GiST exclusion constraint prevents double-booking; append-only triggers protect `ntrip_ledger_entries` and `ntrip_audit_logs`.
- **Cryptographic Verification**: PayOS webhooks, NTrip Pro sync envelopes, and QR booking vouchers use HMAC-SHA256 verified with `crypto.timingSafeEqual`.
- **Input, XSS, Rate Limit & PII Hygiene**: Zod validation on API inputs, HTML escaping in transactional email templates, sliding-window rate limiting (`api/_utils.ts`), CSV formula sanitization (`src/utils/csv.ts`), and PII masking in audit logs (`maskEmail`, `maskPhone`, `maskIp`).
- **HTTP Headers**: `vercel.json` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`.
- **Privacy & Consent**: `analyticsService.ts` blocks all events until consent is granted and strips PII keys (`email`, `phone`, `token`, `password`, `address`, `card`, `name`).
