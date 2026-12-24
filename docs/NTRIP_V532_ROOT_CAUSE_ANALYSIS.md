# NTrip V5.3.2 — Root Cause Analysis (`J02`, `J10`, `J26`)

Baseline failure source: GitHub Actions Run `51309991062` / Desktop job `158506825349` on commit `7e571e760ec515a667d3ebcaedc4843e9f6a1e7d` (`5.3.1`).

## 1. `J02` — Hourly Stay Discovery & Detail Handoff
- **Symptom**: Desktop E2E failed locating `property-card-link` on `/vi/stays/hourly`.
- **Root Cause**: `FlexibleStaysPage` (`src/pages/FlexibleStayPages.tsx`) rendered custom `<Link>` cards without `data-testid="property-card-link"` (only `PropertyCard.tsx` carried the attribute). Catalog data itself was healthy: **43/105** properties are hourly-capable and **43/43** are continuously available for the default `2026-12-23 14:00 3h` window. Related gaps: stale persisted dates `< todayIso` were not clamped, the empty state had no reset-filters action, and hourly query parameters were not forwarded to `StayBookingWidget`.
- **Fix**: Added `data-testid="property-card-link"` on `FlexibleStaysPage`, `NearMePage`, and `StayCollectionDetailPage`; added `todayIso` clamping + `min={todayIso}`; added `stay.resetFilters` (all 4 locales) and `stay-reset-filters-btn`; added `stay-date-input`, `stay-start-time-input`, and `stay-duration-select`; forwarded `?mode=&date=&startTime=&dur=` to `StayBookingWidget`.
- **Verification**: `V532-01` (43/43 availability), `V532-02` (card hooks, URL context, reset button), `V532-09` (i18n parity). Browser confirmation pending Stage A CI.

## 2. `J10` — Multi-Service Add Service & Exact Reconciliation
- **Symptom**: Desktop E2E failed counting initial builder items on `/vi/multi-service`.
- **Root Cause**: `e2e/ntrip-v53.transactions.spec.ts` called `await slotItems.count()` immediately after `page.goto('/vi/multi-service')` without a web-first visibility wait. Because `/vi/multi-service` is lazy-loaded via `React.lazy`, `.count()` returned `0` before the route chunk mounted.
- **Fix**: Waited deterministically with `await expect(slotItems.first()).toBeVisible()` prior to reading `.count()`, then verified exact `+1` count delta, disabled confirm button, `'RELEASED'` status on the invalidated hold, re-lock, exact flattened `subOrders.items` count, `order.totalChargesVnd === activeQuote.finalPayableVnd`, `CONFIRMED` blocks `>= 1`, and reload persistence.
- **Verification**: `V532-03` (combo + added catalog service flattened reconciliation). Browser confirmation pending Stage A CI.

## 3. `J26` — Forced Disabled Button Bypass Attempt
- **Symptom**: Desktop E2E removed the DOM `disabled` attribute on the confirm button and expected `ms-lock-conflict` to render immediately after clicking.
- **Root Cause**: React 19 tracks `disabled: true` on its internal fiber props and suppresses synthetic `onClick` dispatch even when the raw DOM `disabled` attribute is stripped externally. Thus the handler did not run to mount `ms-lock-conflict`, even though checkout remained strictly blocked.
- **Fix**: Hardened Layer 2 (`draftKey` guard in `handleConfirmStructuredOrder`) and Layer 3 (`submitAuthoritativeOrderV50` upfront guards for empty `idempotencyKey`/`sessionId`/`checkoutIntentId` and invalid `guestCount`). Updated `J26` to verify disabled UI state, URL stays on `/vi/multi-service`, conditional `ms-lock-conflict` alert if React dispatches the click, and strict zero-mutation assertions on `structuredOrders`, `ledgerEntries`, `commissionLedger`, and `CONFIRMED` `resourceBlocks`.
- **Verification**: `V532-04` (direct Layer 3 store rejection with zero state mutations). Browser confirmation pending Stage A CI.

## 4. Related Audit Findings Fixed
- Abandoned holds were previously leaked on `MultiServicePage` draft invalidation and unmount, and `destinationSlug`/`paymentMode` edits skipped invalidation.
- `releaseHoldById` lacked `ACTIVE`-status and `sessionId` ownership guards and `CONFIRMED`-block preservation.
- `replaceHoldForQuote` lacked `OLD_HOLD_ALREADY_CONVERTED` and `SESSION_MISMATCH` guards.
- See `docs/NTRIP_V532_QUOTE_HOLD_AUDIT.md` for full details.
