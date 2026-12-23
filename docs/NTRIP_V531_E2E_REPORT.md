# NTrip V5.3.1 — E2E Report

- **Status**: **Updated & Ready for CI — Local Chromium Execution `BLOCKED`**
- **Reason**: Playwright Chromium binary is not installed in `~/.cache/ms-playwright` inside this workspace container. No unexecuted browser test is claimed as passed.

## Desktop Transaction Suite (`e2e/ntrip-v53.transactions.spec.ts`)
- All 30 journeys (`J01`–`J30`) preserved with zero weakened assertions and zero `continue-on-error` flags.
- Updated brittle/locale-mismatched selectors to deterministic `data-testid` attributes (`property-card-link`, `property-book-now-btn`, `service-checkout-confirm-btn`, `ms-slot-item`, `ms-add-service-btn`, `tl-cancel-suborder-btn`, `partner-tab-portal`, `partner-submit-btn`, `partner-maint-*`, `group-create-btn`, `group-invite-code`, `group-member-input`, `group-add-member-btn`, `partner-suborder-row`).
- Corrected VI locale assertions (`Tiệm Rang Sương Sớm`, `Bếp Thông Đỏ`) and Group Travel store key (`ntrip-v2-store-v1`).
- Strengthened `J26` to wait for `ms-lock-hint` hydration and test force-enabling `ms-confirm-order-btn`, confirming zero orders created and `ms-lock-conflict` displayed.
- Strengthened `J30` to verify `masterOrderId` propagation across `/vi/timeline`, `/vi/center`, `/vi/partner`, and `/vi/admin` (with `NTrip v5.3.1` footer).

## Required Verification Command (in CI or Chromium-enabled host)
```bash
npx playwright install chromium
npm run test:smoke
npm run test:e2e
```
