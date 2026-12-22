# NTrip V5.0.0 — Domain Ownership & Independence

## Strict Product Separation
**NTrip** and **NTrip Pro** are completely independent products.

NTrip owns its own:
- Customer web application (`src/pages/`, `src/components/`)
- Partner portal (`/:locale/partner`)
- Administration portal (`/:locale/admin`)
- Catalog & storefronts (`src/services/v50SuperCoreService.ts`, 21 industries)
- Inventory, holds, and availability engine (`useNTripV35Store.ts`, `v50SuperCoreService.ts`)
- Orders, checkout policies, and pricing engine
- Financial ledger & commission control tower (`AdminPortalPage.tsx`)
- Future PostgreSQL database design (22 independent `ntrip_*` tables)
- Future authentication, API contracts (`/api/v5/*`), and deployment

## Operating Mode (`PUBLIC_DEMO`)
- Default environment is `PUBLIC_DEMO`.
- All 9 `ENABLE_REAL_*` feature flags remain `false`.
- All 13 server adapter descriptors in `UNCONFIGURED_SERVER_ADAPTERS_V50` and `UNCONFIGURED_NAVI_AI_ADAPTER_V50` explicitly report `realEnabled: false`.
- External interoperability with NTrip Pro remains disabled by default.
