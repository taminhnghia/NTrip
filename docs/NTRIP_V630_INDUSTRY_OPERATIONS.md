# NTrip V6.3.0 — Industry Operations

## 1. Universal 12-Mode Commerce Governance
Defined in `src/services/commerceStateMachine.ts` (`ALL_COMMERCE_MODES`):
- Instant/controlled checkout permitted only for transactional modes (e.g., `advance_food_order`, `deposit_booking`, `full_prepayment`, `product_purchase`, `appointment`, `multi_use_package`).
- Non-transactional modes (`discovery_only`, `quotation_request`) explicitly block instant checkout via `isCheckoutPermittedForMode()`.

## 2. Industry Workflow Coverage

| Industry | Pricing Unit / Rules | Key Operational Engine |
| --- | --- | --- |
| Coffee | Stable modifier option IDs (locale-independent); zero markup for table reserve | `validateAndPriceMenuLine`, `transitionCoffeeOrderStatus` (`PENDING -> CONFIRMED -> PREPARING -> READY -> COLLECTED -> COMPLETED \| CANCELLED`) |
| Restaurants | Opening hours incl. midnight wrap; separated deposit vs. advance food subtotal | `findAvailableDiningTable`, `businessRuleRegistry` |
| Wellness / Spa | Prep + cleanup buffers; staff, room, equipment collision checks | `checkSpaAppointmentAvailability` |
| Stays | `per_hour` and `nights × rooms` integer VND calculations with deposit split | `calculateRuleBasedPrice` |
| Tours | `per_person` with immutable order rule snapshot | `calculateRuleBasedPrice`, `snapshotRulesForOrder` |
| Mobility & Transfers | `per_vehicle` deposit booking; `per_distance_km` integer VND transfer pricing | `calculateRuleBasedPrice`, `computeStraightLineDistanceKm` |
| Workshops | Active `HOLD` counting (ignores expired holds); waitlist trigger when full | `checkWorkshopSession` |
| Tickets | Single-use redemption; rejects `USED`, `EXPIRED`, `CANCELLED`; transfer checks | `evaluateTicketRedemption`, `evaluateTicketTransfer` |
| Local Retail | Pickup, delivery, and return lifecycle transitions; stock guards | `transitionRetailOrderStatus` |
| Packages | Multi-use package modeling and linked storefront routing | `canonicalCatalogService`, `resolveCatalogDetailRoute` |

## 3. Safe Partial Cancellation & Refunds
- `cancelOrderLineSafely()` cancels only the targeted order line, recalculates `activeTotalVnd`, `cancelledTotalVnd`, and `refundEligibleVnd`, and preserves sibling order lines intact.
- `server/lib/refundStateMachine.ts` enforces strict transitions (`REQUESTED -> APPROVED -> PROCESSING -> COMPLETED | FAILED`), requires lowercase finance/admin RBAC (`finance`, `admin`, `super_admin`), and blocks `COMPLETED` without a `providerRefundRef` (`SETTLEMENT_EVIDENCE_REQUIRED`).
