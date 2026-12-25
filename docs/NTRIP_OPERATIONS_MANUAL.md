# NTrip V6.0.0 — Operations Manual

## Daily Operational Checks (Commercial Pilot / Production)
1. Open `/admin` → **Production Control Center** tab and refresh health checks.
2. Verify `/api/v5/health` returns `status: "ok"` with expected environment flags.
3. Review **Financial Ledger & Ops** reconciliation banner: confirm `Balanced` with zero delta between sub-orders and ledger charges.
4. Check Sentry (once `SENTRY_DSN` is configured) for new 5xx errors or payment webhook mismatches.
5. Monitor open tickets in `/support` and dispute rows in `ntrip_disputes`.

## Refund & Cancellation SOP
1. Verify booking ID and payment settlement status in PayOS merchant portal and `ntrip_payments`.
2. Confirm cancellation policy window (`FREE_24H`, `FLEXIBLE_50`, `NON_REFUNDABLE`).
3. Obtain manual finance approval before executing bank/PayOS refund.
4. Record refund ledger entry and proportional commission reversal.
5. Notify traveler via verified email template and update support ticket status.

## Partner Onboarding SOP
1. Collect business registration, bank account verification, contact phone/email, and cancellation policy acceptance.
2. Create isolated partner organization (`ntrip_organizations`).
3. Confirm pricing in integer VND and inventory counts.
4. Add partner ID to `PILOT_APPROVED_PROVIDER_IDS` only after review completes.

## Affiliate & Rewards Governance
- Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` until finance approves point liability accounting.
- Keep `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`; export CSV (formula-sanitized) and approve payouts manually monthly after verifying non-cancelled orders.

## Data Privacy Requests
- Export & deletion requests are supported through authenticated `/api/v5/account/export` and `/api/v5/account/delete` endpoints (requiring confirmation phrase `DELETE MY ACCOUNT`).
- Retain legally mandated financial ledger records while anonymizing personal identifiers as approved by legal counsel.
