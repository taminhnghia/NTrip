# NTrip V5.3.0 — Implementation Status

**Release Classification:** `PILOT_CANDIDATE` (NOT `PILOT_READY`)  
**Baseline:** `V5.2.0` (commit `ab22c3d3e8339b6d115a49440d64fb393c2055ac`)  
**Target Version:** `5.3.0`  
**Operating Mode:** `PUBLIC_DEMO` (all 9 `ENABLE_REAL_*` flags strictly `false`)  
**Product Independence:** NTrip is fully independent from NTrip Pro. NTrip Pro was not modified.

## Completed in Mega Sprint 11
1. **11A — Failed GitHub Actions Root Cause (PROVEN & FIXED)**
   - Run `51293772472`, Job `158451305729` (`verify`) failed at Step 4 `Install dependencies` (`npm ci`).
   - Root cause: `package-lock.json` was stuck at version `1.3.0` while `package.json` was `5.2.0`, missing `@playwright/test@1.66.1`, `playwright@1.66.1`, and `playwright-core@1.66.1` (`npm error code EUSAGE`).
   - Fix: Regenerated single authoritative `package-lock.json` via `npm install --package-lock-only`. Verified `npm ci --dry-run` exits `0` cleanly.
   - See `docs/NTRIP_V53_CI_ROOT_CAUSE.md`.

2. **11B — CI & Playwright Release Engineering**
   - Updated `playwright.config.ts` with `PW_SUITE`-isolated output/report directories (`test-results/${SUITE}`, `playwright-report/${SUITE}`) and separated `smoke`, `desktop`, `mobile`, and `legacy` projects.
   - Updated `.github/workflows/ci-e2e.yml` into `static_and_unit`, `browser_smoke`, `browser_desktop`, `browser_mobile`, optional `deployment_verification`, and aggregate `release_gate` with zero `continue-on-error`.
   - Split `package.json` scripts into `test:unit`, `test:integration`, `test:v53`, `test:e2e:legacy`, and `PW_SUITE`-isolated browser scripts.

3. **11C — Unconditional Legacy Bypass Closure**
   - Hardened `submitStructuredOrder` in `src/stores/useNTripV35Store.ts` to unconditionally derive quote/hold requirements from `state.unifiedCatalog` via `deriveCheckoutPolicyV50` (and enforce them for non-catalog resource items).
   - Missing `validationContext` or omitted `requireQuoteAndHold` can no longer bypass validation.
   - Explicit `requireQuoteAndHold: false` returns `CLIENT_BYPASS_FORBIDDEN`.
   - Structural input checks (`INVALID_PRICE`, `INVALID_QUANTITY`, `INVALID_GUEST_ASSIGNMENT`, `INVALID_INTERVAL`) run prior to quote price matching.
   - Quote price check compares `qi.basePriceVnd * qi.quantity` and `qi.finalPayableVnd` against `item.priceSnapshotVnd`.
   - Migrated legacy order tests in `src/tests/ntripV35.test.ts`, `src/tests/ntripV40.test.ts`, and `src/tests/ntripV45.test.ts` to issue real authoritative quotes & holds (zero bypass flags in `src/`).

4. **11D–11M — New V5.3.0 Suites & Version Bump**
   - Added `src/tests/ntripV53.test.ts` (32 tests covering CI/lockfile invariants, complete 11C bypass matrix, domain completeness 11D–11M, financial reconciliation, CSV sanitization, 4-locale parity, and release gate).
   - Added `e2e/ntrip-v53.transactions.spec.ts` (30 deep deterministic journeys checking persisted IDs, reload persistence, clock expiry, and atomic hold replacement).
   - Added `e2e/ntrip-v53.mobile.spec.ts` (`320px`, `390px`, `768px` responsive & booking flows).
   - Bumped `package.json`, `package-lock.json`, `src/config/appConfig.ts` to `5.3.0` and `public/sw.js` to `ntrip-static-v530`.

## Current Blockers Keeping Status at `PILOT_CANDIDATE`
- **Local Playwright Chromium (`BLOCKED`)**: `~/.cache/ms-playwright` does not contain Chromium binaries in this container, so `test:smoke`, `test:e2e`, and `test:mobile` cannot execute locally (Gates G16–G17).
- **Remote CI & Vercel 5.3.0 Deploy (`BLOCKED`)**: Workspace snapshot has no `.git` directory; changes must be pushed to GitHub so Actions run cleanly on `5.3.0` and Vercel updates `build-meta.json` from `ab22c3d` (`5.2.0`) to `5.3.0` (Gate G18).
- **Real Commercial Backends (`PRODUCTION_ONLY`)**: Live DB, payments, auth, SMS/email, real supplier APIs remain disabled by design in `PUBLIC_DEMO`.
