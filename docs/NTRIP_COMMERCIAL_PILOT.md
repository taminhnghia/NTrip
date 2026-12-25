# NTrip V6.0.0 — Commercial Pilot Plan & Controls (Gate 16)

## Recommended Pilot Scope
**Controlled Closed Pilot — NOT public commercial launch.**

- **Target Destinations**: `da-lat`, `phu-quoc`, `da-nang` (configurable via `PILOT_DESTINATIONS`)
- **Initial Categories**: `stay`, `tour`, `experience`, `transfer`
- **Partner Cohort**: 3–5 verified, contracted partners listed in `PILOT_APPROVED_PROVIDER_IDS`
- **Customer Access**: Allowlist-only (`PILOT_CUSTOMER_ALLOWLIST_ONLY=true`) for internal testers and invited guests
- **Transaction Caps (Default)**:
  - Max single order: `15,000,000 VND` (`PILOT_MAX_SINGLE_ORDER_VND`)
  - Max daily volume: `100,000,000 VND` (`PILOT_MAX_DAILY_VOLUME_VND`)
  - Max cumulative promo discount: `20,000,000 VND` (`PILOT_PROMO_BUDGET_CAP_VND`)
- **Governance Locks Kept OFF**:
  - `ENABLE_MONETARY_REWARDS_REDEMPTION=false`
  - `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`
  - Manual finance sign-off required for all refunds and settlements.

## Emergency Kill-Switch
Set `ENABLE_PILOT_MODE=false` and/or `ENABLE_REAL_PAYMENTS=false` in Vercel Environment Variables and redeploy immediately to halt new commercial pilot orders while keeping `PUBLIC_DEMO` operational.

## Entry Criteria Before Enabling Pilot
1. Dedicated Staging & Production Supabase projects provisioned; migrations `0001`–`0005` applied and RLS verified.
2. Live Playwright desktop/mobile E2E passing in GitHub Actions against deployed `6.0.0`.
3. PayOS sandbox create-link, valid `00` webhook, non-`00` rejection, tamper rejection, amount mismatch, and replay deduplication verified end-to-end.
4. Resend SPF/DKIM domain verified and booking/payment/cancellation templates delivered to test inboxes.
5. Sentry DSN configured with test alert received.
6. Database backup & point-in-time restore drill verified.
7. `/policies` draft legal templates reviewed and signed off by business owner & legal counsel.
