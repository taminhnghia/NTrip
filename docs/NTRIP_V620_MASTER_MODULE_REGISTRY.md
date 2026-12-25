# NTrip V6.2.0 — Master Module Registry

Release Candidate: `NTrip v6.2.0` (`SW = ntrip-static-v620`, `PUBLIC_DEMO` / `COMMERCIAL_DISABLED`).

Status taxonomy: `DISCOVERY_ONLY` | `DEMO_FUNCTIONAL` | `STAGING_VERIFIED` | `PRODUCTION_VERIFIED` | `PARTIAL` | `BLOCKED` | `NOT_IMPLEMENTED`.

| Module | Routes / Entry Points | Key Source Files | Status | Notes |
| --- | --- | --- | --- | --- |
| Stays & Flexible Stays | `/stays`, `/stays/:slug`, `/search` | `src/pages/StaysPage.tsx`, `src/pages/PropertyDetailPage.tsx`, `src/services/flexibleStay*` | `DEMO_FUNCTIONAL` | Atomic SQL RPCs authored (`0002–0007`), live DB `NOT CONFIGURED`. |
| Specialty Coffee & Digital Menu | `/coffee`, `/coffee/:slug`, `/coffee/:slug/menu` | `src/pages/LocalServicesPages.tsx`, `src/pages/LocalV2Pages.tsx`, `src/services/localServicesEngine.ts` | `DEMO_FUNCTIONAL` | Hardened stable modifier IDs, invalid/duplicate/unavailable validation, 0% pickup fee rule. |
| Restaurants & Table Reservation | `/restaurants`, `/restaurants/:slug`, `/restaurants/:slug/menu` | `src/pages/LocalServicesPages.tsx`, `src/pages/LocalV2Pages.tsx`, `src/services/localServicesEngine.ts` | `DEMO_FUNCTIONAL` | Opening-hours check (incl. midnight wrap), collision guard, deposit vs. food order split. |
| Spa & Wellness Scheduler | `/wellness`, `/wellness/:slug`, `/wellness/:slug/treatments` | `src/pages/LocalServicesPages.tsx`, `src/pages/LocalV2Pages.tsx`, `src/services/localServicesEngine.ts` | `DEMO_FUNCTIONAL` | Staff + room + requiredEquipment collisions across midnight with prep/cleanup buffers. |
| Workshops & Craft Classes | `/workshops`, `/workshops/:slug` | `src/pages/LocalV2Pages.tsx`, `src/services/localServicesEngine.ts` | `DEMO_FUNCTIONAL` | Counts both `CONFIRMED` and unexpired `HOLD` seats; waitlist support. |
| Tours & Experiences | `/tours`, `/tours/:slug` | `src/data/toursData.ts`, `src/pages/LocalServicesPages.tsx` | `DEMO_FUNCTIONAL` | Reuses shared cart and checkout pipeline. |
| Mobility & Vehicle Rentals | `/rentals`, `/rentals/:slug`, `/my-rentals`, `/my-transfers` | `src/data/vehiclesData.ts`, `src/types/v2.ts` | `DEMO_FUNCTIONAL` | Handover/return model preserved; live fleet backend `NOT CONFIGURED`. |
| Attraction Tickets & Passes | `/tickets`, `/tickets/:slug`, `/my-tickets` | `src/data/ticketsData.ts`, `src/config/businessRuleRegistry.ts` | `DEMO_FUNCTIONAL` | Single-use redemption guard (`evaluateTicketRedemption`). |
| Local Products & Retail | `/local-products`, `/local-products/:slug` | `src/pages/LocalServicesPages.tsx` | `DEMO_FUNCTIONAL` | `stockCount === 0` checkout disabled; pickup vs. local delivery; rule-based fee. |
| Travel Packages / Bundles | `/packages`, `/packages/:slug` | `src/pages/LocalServicesPages.tsx`, `src/data/packagesData.ts` | `DEMO_FUNCTIONAL` | Gallery + rule-based pricing & deposit split. |
| Universal Business Rule Registry | Engine | `src/config/businessRuleRegistry.ts` | `DEMO_FUNCTIONAL` | Deterministic 6-layer inheritance + frozen order snapshots. |
| Smart Map 3.0 (Geo Engine) | `/stays` map view, `/restaurants`, `/coffee`, `/wellness` | `src/config/mapConfig.ts`, `src/components/maps/NTripSmartMapCanvas.tsx`, `src/components/maps/MapProvider.tsx`, `src/components/maps/PropertyLocationPicker.tsx`, `src/services/geocodingAdapter.ts` | `PARTIAL` | MapLibre+OpenFreeMap & Leaflet+OSM implemented; live browser tile rendering `NOT TESTED` in headless container. |
| Deterministic Master Data | Engine + CLI | `src/data/ecosystemGeneratorV62.ts`, `scripts/validate-data-quality.ts` | `DEMO_FUNCTIONAL` | 50 destinations + 2,450 catalog records validated by `npm run check:data`. |
| Payments (PayOS) | `/api/v5/payments/*` | `server/lib/payos.ts` | `BLOCKED` | Code hardened & unit-tested; live credentials `NOT CONFIGURED`. |
| Email Outbox (Resend) | `/api/v5/notifications/send` | `server/lib/email.ts` | `BLOCKED` | Idempotency-Key & delivery status ready; `RESEND_API_KEY` `NOT CONFIGURED`. |
| Supabase Postgres & Auth | `/api/v5/*`, `/api/v6/*` | `supabase/migrations/0001–0007`, `server/lib/supabaseDb.ts` | `BLOCKED` | Live Supabase project `NOT CONFIGURED`. |
| NTrip Pro Interop | Independent contract | `server/lib/v6Commercial.ts` | `DEMO_FUNCTIONAL` | NTrip remains independent from NTrip Pro; HMAC webhook contract ready. |
