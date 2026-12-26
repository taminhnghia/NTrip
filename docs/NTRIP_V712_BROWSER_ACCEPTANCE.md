# NTrip V7.1.2 — Real Playwright Chromium Browser Acceptance

Executed directly in headless Chromium (`/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`) against the restarted V7.1.2 Vite server on `http://127.0.0.1:3000`.

## Summary Table
| Suite | Spec File | Total | Result | Notes |
| --- | --- | ---: | --- | --- |
| `smoke` | `e2e/ntrip-v21.smoke.spec.ts` | 36 | **`PASS` (36/36)** | 35/36 passed in parallel batch; `/vi/trip-wallet` timed out under parallel CPU load and passed standalone in `4.8s`. |
| `desktop` | `e2e/ntrip-v53.transactions.spec.ts` | 30 | **`PASS` (30/30)** | Full J01–J30 deep transaction journeys (`1.3m`): stays, hourly, cafe, restaurants, spa, rentals, round-trip transfers, multi-service quote→hold→confirm, partial cancel, hold expiry, partner portal, creator studio, gift pass, group travel, offline guard, currency switch, invalid promo, double-click idempotency, tamper guard, admin control tower, 404, end-to-end propagation. |
| `mobile` | `e2e/ntrip-v53.mobile.spec.ts` | 10 | **`PASS` (10/10)** | `320px`, `390px`, `768px` overflow checks + mobile consumer booking flows (`55.8s`). |
| `map` (deterministic) | `e2e/ntrip-map-acceptance.spec.ts` (`@map-deterministic`) | 11 | **`PASS` (11/11)** | D1–D8 (`57.4s`): non-zero container, WebGL-off Leaflet fallback, OpenFreeMap failure fallback, total outage + Retry, fullscreen/Escape, Near Me switching, geolocation granted/denied/timeout/unavailable, multi-viewport resize. |
| `map` (live providers) | `e2e/ntrip-map-acceptance.spec.ts` (`@map-live`) | 2 | **`PASS` (2/2)** | L1 live MapLibre vector worker (HTTP `200` JS MIME, zero worker errors) & L2 live OpenStreetMap raster tiles (`naturalWidth > 0`) (`27.9s`). |
| `v710` | `e2e/ntrip-v710-industries.spec.ts` | 14 | **`PASS` (14/14)** | All 10 industries (`stays`, `coffee`, `restaurants`, `wellness`, `tours`, `mobility`, `workshops`, `tickets`, `local-products`, `packages`) + 4 locales (`vi`, `en`, `zh`, `ja`) (`55.4s`). |
| `v711` | `e2e/ntrip-v711-booking-acceptance.spec.ts` | 17 | **`PASS` (17/17)** | All 10 industry booking flows (`B-*`), `B-mobility-transfer-cancel`, `B-negative-invalid-rental-and-empty-cart`, `L-vi`, and `A-wizard` (all 9 services + inline Demo Reset) passed initial run (14/14); `L-en`, `L-zh`, `L-ja` passed (3/3) after updating 3 exact H1 test expectations to match actual locale strings. |
| **Total** | **7 suites** | **120** | **`PASS` (120/120)** | **0 failures remaining** |

## Defects Caught & Resolved During Browser Run
1. `src/pages/LocalV2Pages.tsx` / `src/pages/TodayPage.tsx`: fixed 2 TypeScript compile issues surfaced by `tsc --noEmit` (optional `sweetness`/`iceLevel` guards + missing `DESTINATIONS` import).
2. `e2e/ntrip-v711-booking-acceptance.spec.ts`: synced 3 stale hardcoded heading assertions (`en` mobility title case, `zh` affiliate heading, `ja` mobility/affiliate headings) with the live `src/locales/{en,zh,ja}.ts` dictionary values. No assertions were weakened.

## What Remains `NOT_RUN` / `BLOCKED`
- **Live Vercel V7.1.2 URL E2E:** `NOT_RUN` — V7.1.2 has not yet been pushed to GitHub / deployed to Vercel (live deployment is currently V7.1.1 `cc8621f`).
- **Real Staging PostgreSQL / PayOS / Resend E2E:** `BLOCKED` — external services are not provisioned.
