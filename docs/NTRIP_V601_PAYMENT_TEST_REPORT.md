# NTrip V6.0.1 — Payment Integration & Integrity Test Report (SMP17)

**Gateway:** PayOS (`https://api-merchant.payos.vn`)  
**Commercial Payment State:** `ENABLE_REAL_PAYMENTS=false` (`COMMERCIAL_DISABLED`)  
**PayOS Sandbox / Live Credentials:** `NOT CONFIGURED`  
**Live End-to-End PayOS Transfer Test:** `NOT TESTED`  
**Automated Unit & Contract Tests:** `PASS` (`V55-01..03`, `V56-01`, `V60H-01..04`, `V601-03..05`)

## 1. Security & Integrity Controls Verified in Code

| Control | Implementation Location | Automated Coverage | Status |
|---|---|---|---|
| Fail-closed when disabled/unconfigured | `server/lib/payos.ts`, `api/v5/payments/payos/create.ts`, `webhook.ts` | `V55-01` | `PASS` |
| Auth + HTTPS/origin allowlist on redirect URLs | `api/v5/payments/payos/create.ts` (`assertAllowedRedirectUrl`) | `V60H-01` | `PASS` |
| Master order ownership check for non-admin/finance users | `api/v5/payments/payos/create.ts` (`db.getMasterOrderById`) | `V601-05` | `PASS` |
| DB-authoritative expected amount (create & webhook) | `api/v5/payments/payos/create.ts`, `webhook.ts` | `V56-01`, `V60H-01` | `PASS` |
| Reject already-paid orders on link creation | `api/v5/payments/payos/create.ts` (`status === 'PAID'` -> `409`) | Code verified | `PASS` |
| Positive safe integer `orderCode` validation | `api/v5/payments/payos/create.ts`, `webhook.ts` | `V60H-02` | `PASS` |
| HMAC-SHA256 webhook signature verification | `server/lib/payos.ts` | `V55-02` | `PASS` |
| Non-`00` webhook codes do not trigger PAID RPC or poison replay cache | `api/v5/payments/payos/webhook.ts`, `server/lib/payos.ts` | `V60H-02`, `V60H-03` | `PASS` |
| Deferred replay cache prevents losing valid payment after transient DB failure | `server/lib/payos.ts` (`deferCache: true`, `markWebhookProcessed`), `webhook.ts` | `V601-03`, `V601-04` | `PASS` |
| Durable cross-instance webhook idempotency | `ntrip_record_payment_webhook_atomic` (`0004`) | `V56-05` | `PASS` (SQL) / `NOT TESTED` (live PG) |
| Outbound HTTP timeout (serverless safety) | `server/lib/payos.ts` (`AbortSignal.timeout(10_000)`) | `V60H-04` | `PASS` |
| Unapplied valid webhook repair / reconciliation | `ntrip_reconcile_unapplied_payments` (`0006`) + `api/v5/admin/reconcile.ts` + job runner | `V601-09` | `PASS` (code) / `NOT TESTED` (live PG) |
| Atomic refund request & hash-chained ledger entry | `ntrip_cancel_booking_atomic` (`0006`) | `V601-02` | `PASS` (code) / `NOT TESTED` (live PG) |

## 2. Live Sandbox Testing Requirements (Before Pilot Activation)

1. Configure `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` in **Staging** (`NOT CONFIGURED`).
2. Execute a real sandbox payment link creation for an owned order and confirm `403` for a different customer's order (`NOT TESTED`).
3. Send a valid signed `00` webhook, a tampered-signature webhook, a wrong-amount webhook, a duplicate replay webhook, and a simulated transient DB failure followed by retry (`NOT TESTED`).
4. Confirm `ntrip_reconcile_unapplied_payments` repairs an unapplied signed webhook event (`NOT TESTED`).
5. Confirm refund workflow status transitions (`REQUESTED` -> finance approval -> provider payout reference `provider_refund_ref`) — note automated gateway refund payout is intentionally NOT enabled; finance executes/verifies payout manually.
