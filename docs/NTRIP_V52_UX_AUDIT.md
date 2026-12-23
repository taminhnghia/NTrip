# NTrip V5.2.0 — UX & Navigation Audit

- **Consumer vs Operator Separation**: `AppLayout.tsx` places operator tools (Partner, Creator, Affiliate, Concierge, Admin, Diagnostics, `/v5`) cleanly under the footer operator section (`v51.operatorToolsHeading`).
- **Mobile Bottom Navigation**: 5 consumer tabs (`Discover`, `Nearby`, `Plan`, `Bookings`, `Account`) at `390x844` and zero-overflow checks at `320x640` (authored in `e2e/ntrip-v52.mobile.spec.ts`; live Chromium check **`BLOCKED`** locally).
- **Transaction Clarity**:
  - `MultiServicePage.tsx` displays explicit lock-first guidance (`ms-lock-hint`), live 1s quote/hold countdowns (`ms-quote-countdown`), conflict alerts (`ms-lock-conflict`), and disables confirm cleanly until valid active quote & hold exist.
  - `TransferDetailPage` displays dual-leg breakdown (`transfer-legs-box` / `transfer-leg-row`) immediately upon toggling round-trip.
  - `PassPage` exposes interactive gift issuance & redemption decrement (`gift-pass-remaining`).
- **Stable Test Hooks**: Added semantic `data-testid` hooks across `MultiServicePage`, `PassPage`, `RentalsTransfersPages`, and `LocalServicesPages`.
