# NTrip V6.3.0 — Business Rule & 25-Journey Automated Tests

Executed via `npm run test:v630` (`src/tests/ntripV630.test.ts`): **22 PASS / 0 FAIL** (covering lockfile parity + all 25 numbered business journeys, some combined in one test case).

| Test ID | Journey / Contract Covered | Result |
| --- | --- | --- |
| `J00-LOCK` | `package-lock.json` contains `maplibre-gl`, `leaflet`, `@types/leaflet`, `@types/geojson` matching `package.json` | PASS |
| `V630-J01` | Coffee menu customization by stable option IDs & pickup fulfillment | PASS |
| `V630-J02` | Coffee table reservation with zero markup rule | PASS |
| `V630-J03` | Restaurant table booking checks opening hours and collisions | PASS |
| `V630-J04` | Restaurant advance food ordering separates deposit and food subtotal | PASS |
| `V630-J05` | Spa appointment blocks staff and room incl. prep + cleanup buffers | PASS |
| `V630-J06` | Spa rescheduling rejects overlapping room slot | PASS |
| `V630-J07` | Hourly accommodation pricing computes `per_hour` integer VND | PASS |
| `V630-J08` | Multi-room accommodation computes `nights × rooms` with deposit split | PASS |
| `V630-J09` | Tour booking computes `per_person` pricing and immutable snapshot | PASS |
| `V630-J10` | Vehicle rental computes `per_vehicle` deposit booking | PASS |
| `V630-J11` | Airport transfer distance pricing uses integer VND `per_distance_km` | PASS |
| `V630-J12-13` | Workshop enrollment counts active holds and enables waitlist when full | PASS |
| `V630-J14` | Ticket transfer & single-use redemption reject invalid states | PASS |
| `V630-J15-16` | Local retail fulfillment supports pickup, delivery, and return transitions | PASS |
| `V630-J17-18` | Partial cancellation updates only target line without corrupting siblings | PASS |
| `V630-J19` | Refund state machine enforces `COMPLETED`, `providerRefundRef`, and `finance` RBAC | PASS |
| `V630-J20` | All 12 commerce modes defined; `discovery_only` & `quotation_request` block checkout | PASS |
| `V630-J21` | `SupportCenterPage.tsx` and `api/v6/support/tickets.ts` exist with no fake DB claims | PASS |
| `V630-J22-23` | Smart Map 3.0 OpenFreeMap + Leaflet OSM fallback, fullscreen toggle, retry control | PASS |
| `V630-J24` | Canonical catalog reconciles `50 + 2,400 = 2,450` with 0 dead routes | PASS |
| `V630-J25` | Refund RBAC rejects unauthorized `customer` role with `INSUFFICIENT_ROLE` | PASS |

## Regression Suite Status
- `npm run test:run` (all 27 unit/integration suites): **EXIT CODE 0**.
- `ntripV620.test.ts`: **18 PASS / 0 FAIL** (updated `V620-01` to dynamic semver regex so future version bumps do not break historical suites).
- Browser E2E (`playwright`): **NOT TESTED** in this container (Chromium binary not installed).
