# NTrip V5.4 — Server-Authoritative API Contracts (`api/v5/*`)

All routes share `api/_utils.ts` (security headers, strict CORS allowlist, `X-Correlation-Id`, 1MB body cap, sliding-window rate limiter, consistent `{ ok: false, error: { code, message, correlationId } }` error envelope).

| Method | Path | Auth / Gate | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v5/health` | Public | Version, environment mode, integration booleans (zero secrets) |
| `GET`/`POST` | `/api/v5/auth/session` | Bearer JWT (`enableRealAuth`) | Verifies Supabase JWT and returns user role/orgs |
| `POST` | `/api/v5/quotes` | Zod validated | Computes integer-VND quote totals & 15-min expiry |
| `POST`/`DELETE` | `/api/v5/holds` | Zod validated / sessionId | Creates/releases inventory hold contracts |
| `POST` | `/api/v5/orders/checkout` | Zod + idempotencyKey | Blocks `demo_simulated` in `PRODUCTION`, blocks `payos` when disabled, issues `NTR-YYYYMMDD-XXXXXX` + signed voucher |
| `POST` | `/api/v5/payments/payos/create` | `enableRealPayments` | Creates PayOS v2 payment link (fails closed when unconfigured) |
| `POST` | `/api/v5/payments/payos/webhook` | HMAC-SHA256 + DB guard | Timing-safe PayOS webhook verification + idempotency replay guard |
| `POST` | `/api/v5/bookings/[id]/cancel` | Bearer JWT + RBAC | Server-computed cancellation refund policy + audit record |
| `GET` | `/api/v5/admin/reconcile` | `admin`/`finance`/`super_admin` | Returns append-only ledger reconciliation report |
| `POST` | `/api/v5/pro/sync` | `enableNtripProSync` + HMAC | Optional NTrip Pro interoperability (disabled by default) |
| `POST` | `/api/v5/notifications/send` | Privileged RBAC when live email ON | Sends escaped multilingual email or returns `FALLBACK_LOGGED` |
