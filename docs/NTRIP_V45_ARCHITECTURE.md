# NTrip V4.5.0 Architecture

NTrip V4.5.0 ("One NTrip") consolidates core domain contracts without replacing existing Zustand stores or breaking independence from NTrip Pro.

## Core Layers
- **Contracts (`src/types/v45.ts`, `src/types/v40.ts`)**: Defines Quote/Hold records, dynamic Stay/Mobility occupancy modes, maintenance blocks, local referral links/attributions, Personal Day items, travel preferences, reconciliation report, and all 13 `OneNTripCoreRepositories` interfaces.
- **Core Service (`src/services/v45OneCoreService.ts`)**: Pure deterministic functions for Quote/Hold creation & validation, dynamic calendar-aware occupancy intervals, largest-remainder discount allocation, maintenance conflict checks, legacy snapshot migration (`schemaVersion: 2`), `BroadcastChannel` sync, and `reconcilePlatformFinancials()`.
- **Authoritative Store (`src/stores/useNTripV35Store.ts`)**: Persisted under `ntrip-v35-store-v1` (`version: 2`, migrated via `migratePersistedV35ToV45`). Coordinates inventory checks, quote/hold conversion, exact-sum discount allocation, append-only ledger writes, commission reversals, and referral attributions.
- **Public Demo Boundary**: All 9 `ENABLE_REAL_*` flags are locked `false` in `PUBLIC_DEMO`, and `UNCONFIGURED_SERVER_ADAPTERS_V45` explicitly marks server adapters inactive.
