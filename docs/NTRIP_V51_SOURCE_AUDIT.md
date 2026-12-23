# NTrip V5.1.0 — Source Audit & Module Classification

**Baseline:** `5.0.0` → **Target:** `5.1.0` (`PUBLIC_DEMO`, independent from NTrip Pro)

## Module Classification

| Module | Classification | Notes |
|---|---|---|
| `src/services/v50SuperCoreService.ts` | `AUTHORITATIVE` | Pricing (`BigInt`), strict quote/hold binding, Stay 3.0, Move 3.0, 21 storefronts, 12 packages, Navi 5.0 |
| `src/services/v45OneCoreService.ts` | `AUTHORITATIVE` | Quote/hold lifecycle, `reconcilePlatformFinancials`, largest-remainder helper |
| `src/stores/useNTripV35Store.ts` | `AUTHORITATIVE` | `submitAuthoritativeOrderV50` (UI entry point, zero bypass flags), atomic `replaceHoldForQuote`, `schemaVersion: 3` |
| `submitStructuredOrder` (in `useNTripV35Store.ts`) | `COMPATIBILITY_ADAPTER` | Preserved for legacy V3.5/V4.0/V4.5 unit tests; public UI calls `submitAuthoritativeOrderV50` only |
| `src/services/v50CloudContracts.ts` | `PRODUCTION_ONLY` | 13 disabled server adapters, 13 `/api/v5/*` contracts, 22 independent `ntrip_*` tables |
| `src/components/v50/IndustryStorefrontView.tsx` | `UI_COMPONENT` | Now mounted in real customer detail routes (`LocalServicesPages.tsx`, `RentalsTransfersPages.tsx`) |
| `src/components/stay/StayBookingWidget.tsx` + `RoomTimeline24h.tsx` | `UI_COMPONENT` | Mounted on `PropertyDetailPage.tsx` |
| `src/pages/SuperPlatformV5Page.tsx` (`/v5`) | `DEMO_PREVIEW` | Preserved as internal capability showcase linked under Operator & Diagnostics |

## Confirmed Defects Fixed in V5.1.0
1. **`allocateExactBigIntV50` (`src/services/v50SuperCoreService.ts`)**: Previously returned `{ ok: true, allocations: [0, ...] }` / `[]` when `totalAmountVnd > 0` and weights were empty or summed to zero. Now rejects with `EMPTY_ALLOCATION_WEIGHTS` / `ZERO_TOTAL_WEIGHT_FOR_POSITIVE_AMOUNT` and validates safe integer bounds and exact sum invariant.
2. **`MultiServicePage.tsx` Hold Release Ordering & Silent Regeneration**: Previously called `releaseHoldById(activeHoldId)` before creating the replacement hold and silently regenerated missing quotes/holds on confirm. Now uses atomic `replaceHoldForQuote`, live 1-second quote/hold countdowns, conflict banner, and refuses silent regeneration.
3. **Hardcoded Footer Version Drift in E2E Specs**: Updated brittle version assertions in `e2e/ntrip-v21.smoke.spec.ts`, `e2e/ntrip-v25.journeys.spec.ts`, and `e2e/ntrip-v45.journeys.spec.ts`.
4. **CI Preview Server Readiness (`.github/workflows/ci-e2e.yml`)**: Replaced blind `sleep 3` with HTTP readiness polling, `set -euo pipefail`, `trap` cleanup, and step summary metadata.
