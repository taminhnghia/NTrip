# NTrip V5.3.2 — Implementation Status

- **Product**: NTrip (completely independent from NTrip Pro)
- **Version**: `5.3.2`
- **Service Worker Cache**: `ntrip-static-v532`
- **Operating Mode**: `PUBLIC_DEMO` (all 9 `ENABLE_REAL_* === false`)
- **Release Gate Status**: **`PILOT_CANDIDATE`** (not `STABLE` until remote GitHub Actions CI for `5.3.2` and live Vercel `5.3.2` deployment verification pass)
- **Baseline**: `5.3.1` (`7e571e760ec515a667d3ebcaedc4843e9f6a1e7d`, Run `51309991062` / desktop job `158506825349`)
- **Current Commit**: `local` (workspace has no `.git` repository; commit & push required externally)

## Scope Completed
1. **J02 Hourly Stay Catalog & Context Fix** (`src/pages/FlexibleStayPages.tsx`, `src/components/stay/StayBookingWidget.tsx`, `src/locales/{vi,en,zh,ja}.ts`):
   - Added `data-testid="property-card-link"` to real property card `<Link>` elements in `FlexibleStaysPage`, `NearMePage`, and `StayCollectionDetailPage`.
   - Clamped stale persisted `staySearch.date < todayIso` to `todayIso` (`min={todayIso}`).
   - Added `stay.resetFilters` across `vi`/`en`/`zh`/`ja` and wired `handleResetFilters()` inside `data-testid="stay-empty-state"`.
   - Added `data-testid`s: `stay-date-input`, `stay-start-time-input`, `stay-duration-select`, `stay-reset-filters-btn`.
   - Passed hourly query context (`?mode=&date=&startTime=&dur=`) from listing card links to `StayBookingWidget` via `useSearchParams()`.
2. **J10 Deterministic Mount & Exact Reconciliation** (`e2e/ntrip-v53.transactions.spec.ts`):
   - Replaced bare `.count()` immediately after navigating to lazy-loaded `/vi/multi-service` with web-first `await expect(slotItems.first()).toBeVisible()`.
   - Verifies `+1` item delta, disabled confirm button after edit, `'RELEASED'` status on invalidated hold, re-lock, exact flattened `subOrders.items` count, `order.totalChargesVnd === activeQuote.finalPayableVnd`, `CONFIRMED` blocks `>= 1`, and reload persistence.
3. **J26 Security & Zero-Mutation Integrity** (`e2e/ntrip-v53.transactions.spec.ts`, `src/stores/useNTripV35Store.ts`, `src/pages/MultiServicePage.tsx`):
   - Preserved UI disabled lock, Layer 2 `draftKey` rejection (`INVALID_CHECKOUT_INTENT`), and Layer 3 `submitAuthoritativeOrderV50` upfront guards (empty `idempotencyKey`, `sessionId`, `checkoutIntentId`, non-integer/`< 1` `guestCount`).
   - Updated `J26` to verify disabled state, DOM-attribute bypass attempt staying on `/vi/multi-service`, conditional `ms-lock-conflict` check (React 19 fiber `disabled` prop may suppress synthetic click), and strict zero-mutation assertions on `structuredOrders`, `ledgerEntries`, `commissionLedger`, and `CONFIRMED` `resourceBlocks`.
4. **Quote & Hold Invalidation Hardening** (`src/stores/useNTripV35Store.ts`, `src/pages/MultiServicePage.tsx`):
   - Hardened `releaseHoldById(holdId, { sessionId })`: idempotent, never releases `CONVERTED` holds, validates optional `sessionId` ownership, and preserves `CONFIRMED` blocks.
   - Hardened `replaceHoldForQuote`: rejects `OLD_HOLD_ALREADY_CONVERTED` and `SESSION_MISMATCH`, only marks `ACTIVE` holds as `REPLACED`, and preserves `CONFIRMED` blocks.
   - `MultiServicePage`: `invalidateDraftLock()` now releases abandoned active holds before rotating `draftKey`; unmount cleanup releases any abandoned `ACTIVE` hold; `destinationSlug` and `paymentMode` changes now call `invalidateDraftLock()`; successful confirmation clears `activeHoldRef.current` prior to navigation.
5. **CI Stage A & Vercel Verification Gate** (`.github/workflows/ci-e2e.yml`):
   - Added Stage A (`J02`, `J10`, `J26`, `--retries=0`) before full Stage B `npm run test:e2e`.
   - Enabled `deployment_verification` on `push` to `main` and `workflow_dispatch`, polling `https://ntrip-virid.vercel.app/build-meta.json` (18 × 10s) for `environment=PUBLIC_DEMO`, `version=5.3.2`, and `commit=GITHUB_SHA.slice(0,7)`.
   - `release_gate` requires `deployment_verification` on pushes to `refs/heads/main`.
6. **Version, Cache, Tests & Lockfile**:
   - Bumped `package.json`, `package-lock.json`, `src/config/appConfig.ts` to `5.3.2` and `public/sw.js` to `ntrip-static-v532`.
   - Added `src/tests/ntripV532.test.ts` (10 tests; **18 suites / 383 tests passing**).
