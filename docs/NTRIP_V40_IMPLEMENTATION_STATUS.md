# NTrip V4.0.0 — Implementation Status

- **Baseline**: `3.5.0`
- **Target**: `4.0.0`
- **Operating mode**: `PUBLIC_DEMO` (all `ENABLE_REAL_*` flags remain `false`)
- **Independence**: Standalone NTrip application; zero modifications to NTrip Pro.

| Module | Scope | Status |
|---|---|---|
| 06A | Authoritative reservation intervals (`1320`m hotel, `1440`m 24h vehicle, `blocksGuest: false`), pre-checkout validation against live inventory/ownership/kind/capacity/quote/hold/offline/guest-overlap | TESTED |
| 06B | Proportional integer-VND deposit allocation, `RECEIVABLE_CANCELLED`, `RefundRecordV40`, multi-step partial commission reversal (`reverseCommissionAllocation`) | TESTED |
| 06C | Single `UnifiedCatalogService` source of truth (`src/services/v40CatalogService.ts`) | TESTED |
| 06D | Live Partner Portal inventory capacity & pause toggle + immediate catalog publishing | IMPLEMENTED / TESTED (store) |
| 06E | Discover 2.0 (`/discover`) driven directly from `unifiedCatalog` | IMPLEMENTED (Chromium E2E BLOCKED locally) |
| 06F | Smart Combo Engine (`src/services/v40SmartComboService.ts`) with estimated travel notes | TESTED |
| 06G | Deterministic Navi 4.0 matcher (`src/services/v40NaviService.ts`) against live inventory | TESTED |
| 06H | Promotion engine (10 kinds, 7 demo rules, expiry/spend/cap/limit guards) | TESTED |
| 06I | Customer Experience Center (`/center`) with simulated zero-liability points, refunds, saves, support | IMPLEMENTED (Chromium E2E BLOCKED locally) |
| 06J | Admin Portal conversion funnel, `receivableCancelledVnd`, detailed `commissionLedger`, `auditLogs` | IMPLEMENTED / TESTED (ledger reconciliation) |
| 06K | 4-locale parity (`vi`, `en`, `zh`, `ja`) including `v40` namespace | TESTED |
| 06O | Deleted unreferenced prompt/image files from `public/assets/aistudio/` | TESTED |
| CI/E2E | Playwright Chromium E2E tests | BLOCKED locally (no Chromium binary); configured in `.github/workflows/ci-e2e.yml` |
| Prod | Real payments, auth, external DB, live AI, SMS/email/push | PRODUCTION_ONLY |
