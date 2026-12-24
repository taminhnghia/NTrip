# NTrip V5.3.2 — E2E Report

## Execution Status
- **Local Playwright Chromium Execution**: **`BLOCKED`** — `~/.cache/ms-playwright` contains no Chromium binary in this container. No browser run is claimed as passed.
- **Remote GitHub Actions CI (`5.3.2`)**: **`PENDING_PUSH`** — workspace has no `.git` repository or push credentials to trigger remote CI.

## Suite Updates Applied
- **`e2e/ntrip-v53.transactions.spec.ts`** (30 desktop journeys, `NTrip V5.3.2`):
  - `J02`: Asserts `stay-date-input`, `stay-start-time-input`, `stay-duration-select`, visible `property-card-link`, `href` contains `/vi/stays/` & `mode=hourly`, clicks through and verifies URL retains `mode=hourly`.
  - `J10`: Waits with `await expect(slotItems.first()).toBeVisible()` before `.count()`, locks hold, adds service, checks `+1` delta, disabled confirm button, `'RELEASED'` old hold, re-lock, confirm, exact flattened `subOrders.items` count, `order.totalChargesVnd === activeQuote.finalPayableVnd`, `CONFIRMED` blocks `>= 1`, and reload persistence.
  - `J26`: Checks disabled button, removes DOM `disabled` attribute, clicks, verifies URL stays on `/vi/multi-service`, checks `ms-lock-conflict` only if rendered (React 19 fiber prop handling), and asserts zero `structuredOrders`, zero `ledgerEntries`, zero `commissionLedger`, and zero `CONFIRMED` `resourceBlocks`.
  - `J30`: Updated footer assertion to `NTrip v5.3.2`.
  - `PersistedV35Snapshot`: Added `commissionLedger`.
- **`e2e/ntrip-v53.mobile.spec.ts`**: Updated header and `describe` labels to `NTrip V5.3.2`.

## CI Pipeline Verification Structure (`.github/workflows/ci-e2e.yml`)
1. `browser_desktop` runs **Stage A** first:
   `PW_SUITE=desktop-stage-a npx playwright test e2e/ntrip-v53.transactions.spec.ts --project=desktop --grep "J02:|J10:|J26:" --retries=0`
2. Followed by **Stage B**: `npm run test:e2e` (all 30 desktop journeys).
3. `browser_smoke` and `browser_mobile` run independently with isolated `PW_SUITE` reports.
4. No `continue-on-error` flags are used.
