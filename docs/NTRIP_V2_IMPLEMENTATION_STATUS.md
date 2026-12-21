# NTrip V2.0 Implementation Status (DEMO Mode)

- **Version**: `2.0.0` (verified in `package.json` and `src/config/appConfig.ts`, footer displays `NTrip V2.0`)
- **Mode**: Standalone `VITE_APP_MODE=DEMO` with local browser persistence (`localStorage`) — no mandatory external paid APIs.
- **Verification**:
  - `npm run check:i18n`: Passed across 4 locales (`vi`, `en`, `zh`, `ja`) including `v2.*` namespace.
  - `npm run lint` (`tsc --noEmit`): 0 errors.
  - `npm run test:run`: **141/141 passing** (`bookingIntegrity`: 52, `reelsV13`: 25, `marketplace`: 13, `flexibleStay`: 12, `phase04c`: 17, `ntripV2`: 22).
  - `npm run build` (`vite v8.4.4`): Built cleanly in ~1.17s with lazy-loaded V2 chunks.

## Completed Modules
- **Phase 04C.1 (Core Integrity)**: Pending-refund truthfulness (`REFUND_PENDING` / `REQUESTED`), duplicate cart line availability accumulation, contextual property service routing, shared sweep-line half-open interval availability engine, removed 4 raw prompt files from `/public/assets/aistudio/` (preserved `image_181f7ecb.png`).
- **Phase 04D (Mobility V2)**: `/mobility`, `/rentals/{bicycles,electric,with-driver}`, `/rentals/:slug/{availability,checkout}`, `/my-rentals/:id`, `/transfers/{airport,private,intercity}`, `/my-transfers`, `/my-transfers/:id`, physical `VehicleUnit` separation, handover state machine, separated refundable deposit, simulated route estimator.
- **Phase 04E (Local Multi-Service V2)**: `/local`, `/near-me`, `/venues`, `/venues/:slug`, `/partners/:slug/services/:serviceSlug`, `/coffee/:slug/menu` (7 Vietnamese coffee items with full customization), `/restaurants/:slug/menu` (table collision prevention), `/wellness/:slug/treatments` (staff + room collision prevention with prep/cleanup buffers), `/workshops` & `/workshops/:slug` (capacity & waitlist), `/activities`, `/coworking`, `/luggage-storage`, `/laundry`, `/events`, `/my-appointments`, `/my-reservations`, `/my-food-orders`, dynamic capability tabs on `/partners/:slug`.
- **Phase 04F (Commerce V2)**: `/combo-builder` (deterministic exact integer-VND discount allocation), `/group-travel` (members, voting, integer-VND expense balance split), `/trip-wallet`, travel-buffer conflict detection.
- **Phase 05 (NTrip Pro Contracts & Notifications V2)**: 24-event local demonstration event bus (`schemaVersion: 2.0.0`), `remoteNTripProAdapters` returning explicit `NOT_CONFIGURED` when `VITE_NTRIP_PRO_URL` is absent, upgraded `/notifications` center with category filters and preferences.
- **Phase 06 (Affiliate, Rewards & Vouchers)**: `/affiliate` & sub-routes (`/register`, `/dashboard`, `/links`, `/products`, `/orders`, `/commissions`, `/payouts`, `/reports` with CSV export), open-redirect guard (`/referral`), `/rewards` (`/history`, `/tiers`), `/vouchers`.
- **Global Search V2 & i18n**: Accent-insensitive Vietnamese intent parser integrated into homepage hero search bar, `v2.*` keys synced across `vi`, `en`, `zh`, `ja`.

## DEMO Limitations (Honest Scope)
- Payments, refunds, deposits, payouts, and loyalty point redemptions are local browser simulations (`DEMO`).
- Inventory locks, group trip collaboration, and notifications are local-only (not cross-device or real-time).
- Route distance/duration estimates are deterministic synthetic estimates (no live GPS, traffic, or flight tracking).
- Partner profiles, menus, and commission rates are illustrative demo data (not verified commercial contracts).
- Remote NTrip Pro adapters explicitly return `NOT_CONFIGURED` until a real server endpoint is configured.
