# NTrip V5.3.0 — E2E Verification Report

**Local Browser Execution Status:** `BLOCKED` (Playwright Chromium binaries are not installed in `~/.cache/ms-playwright` in this environment).  
**Honesty Statement:** No Playwright Chromium E2E test was claimed as passed locally.

## Authored Suites Ready for CI Execution
1. **Desktop Suite (`e2e/ntrip-v53.transactions.spec.ts`, 30 journeys)**
   - Run command: `npm run test:e2e` (`PW_SUITE=desktop`)
   - Isolated outputs: `playwright-report/desktop/`, `test-results/desktop/`
   - Upgrades over V5.2:
     - `addInitScript` clears storage once before initial hydration so `page.reload()` genuinely tests persistence.
     - Asserts real persisted IDs (`masterOrderId`, `quoteId`, `holdId`, `inviteCode`, gift pass `code`, `maintenanceBlocks`, `supportRequests`) from `ntrip-v35-store-v1`.
     - Verifies exact numeric totals: `order.totalChargesVnd === activeQuote.finalPayableVnd` and `sum(subOrders.allocatedChargeVnd) === order.totalChargesVnd`.
     - Uses `page.clock.install()` + `fastForward(16 * 60 * 1000)` for deterministic quote/hold expiry in `J13`.
     - Verifies atomic hold replacement releases old hold blocks and creates a distinct new hold ID in `J14`.
     - Verifies double-click idempotency (`J25`), DOM tampering protection (`J26`), offline guard (`J21`), and `NTrip v5.3.0` footer (`J30`).
     - Zero `if (await ...)` silent skips.

2. **Smoke Suite (`e2e/ntrip-v21.smoke.spec.ts`)**
   - Run command: `npm run test:smoke` (`PW_SUITE=smoke`)
   - Isolated outputs: `playwright-report/smoke/`, `test-results/smoke/`

3. **Legacy Suites (`e2e/ntrip-v(25|45|50|51|52).*.spec.ts`)**
   - Excluded from default CI gate to prevent duplicate execution.
   - Available on demand via `npm run test:e2e:legacy`.

## How to Run in CI / Browser-Capable Environment
```bash
npm ci
npx playwright install --with-deps chromium
npm run build
npm run test:smoke
npm run test:e2e
npm run test:mobile
```
