# NTrip V4.5.0 Implementation Status

Baseline: `4.0.0` → Target: `4.5.0` (`PUBLIC_DEMO`, standalone from NTrip Pro).

| Module | Status | Notes |
| --- | --- | --- |
| 07A P0 Audit & Hygiene Fixes | IMPLEMENTED | Deleted unreferenced prompt file in `public/assets/aistudio/`; fixed `branchId`, `cancellationPolicy`, `guestCount`, integer qty/guestIndex, mandatory resources, `catalogRevision` |
| 07B One NTrip 13-Repo Core | IMPLEMENTED | Typed contracts in `src/types/v45.ts`, core helpers in `src/services/v45OneCoreService.ts`, disabled server adapter stubs |
| 07C Quote & Hold Lifecycle | IMPLEMENTED | 15m quote TTL, 10m hold TTL, `issueQuote`, `createHoldForQuote`, `releaseHoldById`, `replaceHoldForQuote`, strict `requireQuoteAndHold` |
| 07E Dynamic Stay & Mobility Intervals | IMPLEMENTED | Calendar-aware stay modes (`hourly`/`day_use`/`overnight`/`daily`/`multi_night`/`weekly`/`monthly`) & UTC+7 mobility pickup checks |
| 07F Exact-Sum Discount Allocation | IMPLEMENTED | Largest-remainder integer VND allocation across sub-orders & ledger entries |
| Personal Day Planner (`/personal-day`) | IMPLEMENTED | `Today/Tomorrow/Weekend/Custom` buckets, add from catalog, Up/Down reorder, remove |
| Discover 3.0 (`/discover`) | IMPLEMENTED | Accent-insensitive Vietnamese search, occasion chips, List/Distance view toggle |
| Partner Center V4.5 (`/partner`) | IMPLEMENTED | Safe resource archiving, maintenance blocks, local referral link generator |
| One Experience Center (`/center`) | IMPLEMENTED | Unified read model across all booking stores + `resetPersonalization` |
| Admin Control Tower (`/admin`) | IMPLEMENTED | Live `reconcilePlatformFinancials()` banner & referral tracking |
| Automated Unit/Regression Tests | TESTED | `src/tests/ntripV45.test.ts` (50 tests) + full prior suites |
| Playwright Chromium E2E (`e2e/ntrip-v45.journeys.spec.ts`) | BLOCKED | Chromium binary not present locally in container; configured for CI |
| Commercial Production / Payments / DB | PRODUCTION_ONLY | All 9 `ENABLE_REAL_*` flags remain `false` |
