# NTrip V3.5.0 — Implementation Status

**Baseline**: 3.0.0 → **Target**: 3.5.0  
**Mode**: `PUBLIC_DEMO` (no real payments, auth, DB, live AI, paid APIs, or NTrip Pro dependency)

| Module | Area | Status | Notes |
| --- | --- | --- | --- |
| P0-1 | Authoritative 12-state booking lifecycle | TESTED | `validateBookingTransition()` in `unifiedBookingEngine.ts` |
| P0-2 | `WALK_IN_ONLY` advance booking block | TESTED | Blocked in engine and `useNTripV35Store.submitStructuredOrder` |
| P0-3 | Duplicate `resourceId` aggregation & ownership checks | TESTED | `aggregateResourceRequirements()`, `expectedSupplierId`, `expectedKind` |
| P0-4 | Pre-service `prepMinutes` vs post-service `cleanupMinutes` | TESTED | `[startMs - prepMs, endMs + cleanupMs)` across engine & scheduler |
| P0-5 | Append-only integer-VND financial ledger | TESTED | `summarizeLedger()`, `appendLedgerEntry()` with idempotency & refund/deposit caps |
| P0-6 | Journey 07 refund cap (1,000,000 / 200,000 deposit) | TESTED | Refunds strictly `200,000`, cancels `800,000` receivable, `netRetainedVnd = 0` |
| P1-1 | Dynamic Multi-Service builder & complete presets | IMPLEMENTED | Zero hardcoded `2026-12-23`, real `useNTripV35Store` inventory/blocks, all 3 components present |
| P1-2 | Multi-Service & Timeline full i18n (`v35.*`) | TESTED | Added identical `v35.*` keys to `vi`, `en`, `zh`, `ja` |
| P1-3 | Expandable Timeline + sub-order actions | IMPLEMENTED | Accept / Reject / Complete / Cancel per provider sub-order |
| P2-1 | Standalone Local Concierge (`/:locale/concierge`) | IMPLEMENTED | Works without stay booking, QR deep links, partner pick toggle |
| P2-2 | Partner Self-Service Portal (`/:locale/partner`) | IMPLEMENTED | 12 categories onboarding + standalone demo operations tab |
| P2-3 | Operational Admin Portal (`/:locale/admin`) | IMPLEMENTED | Real browser-state metrics, append-only ledger viewer, formula-safe CSV export |
| P2-4 | Exact-sum integer group split bill | TESTED | Remainder distributed cleanly so sum equals total VND |
| QA | Automated unit/regression tests (`ntripV35.test.ts`) | TESTED | 12/12 assertions written and chained in `npm run test:run` |
| QA | Playwright Chromium E2E | BLOCKED | Chromium binary absent in container (`~/.cache/ms-playwright`); configured for GitHub Actions CI |
