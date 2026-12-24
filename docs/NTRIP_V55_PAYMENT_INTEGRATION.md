# NTrip V5.5 — PayOS Payment Integration

## Adapter Implementation (`server/lib/payos.ts`)
- Targets official PayOS v2 endpoint (`https://api-merchant.payos.vn/v2/payment-requests`).
- Canonical alphabetically sorted `key=value` HMAC-SHA256 request signing and timing-safe webhook signature verification (`crypto.timingSafeEqual`).
- Enforces positive safe-integer VND amounts (`assertValidPayOSAmountVnd`).
- Rejects amount mismatches (`PAYMENT_AMOUNT_MISMATCH`), invalid signatures (`PAYMENT_SIGNATURE_INVALID`), and safely deduplicates webhook replays via idempotency key (`payos:<orderCode>:<reference>`).
- Includes payment link cancellation (`cancelPayOSPaymentLink`) and expiration (`expiredAt`, default 15 minutes).
- **Fail-Closed Guarantee**: `ENABLE_REAL_PAYMENTS` is strictly `false` in `PUBLIC_DEMO`, and `api/v5/payments/payos/webhook.ts` refuses processing unless `ENABLE_REAL_DATABASE` is also configured to verify authoritative order amounts from PostgreSQL.

## Live Verification Status
- **Fixture & Unit Tests (`V55-01`..`V55-03`)**: **PASS** (disabled guard, signature tamper, amount mismatch, replay dedup).
- **Live Sandbox / Production PayOS**: **`BLOCKED`** (requires `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` and Supabase DB).
