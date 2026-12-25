# NTrip V6.2.0 — Business Rule Registry

Source of truth: `src/config/businessRuleRegistry.ts` (`ruleVersion: 2026.06.20-v620`).

## Deterministic Inheritance Order
```
industry -> provider -> branch -> service -> variant -> dateOverride
```
Later layers override earlier layers without mutating defaults. Historical orders receive a deeply frozen immutable copy via `snapshotRulesForOrder()`.

## Default Industry Rule Parameters

| Industry | Pricing Unit | Capacity Unit | Prep / Cleanup (min) | Deposit (bps / fixed VND) | Service Fee (bps / cap VND) | Tax (bps, incl.) | Free Cancel (h) | Confirmation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `stay` | `per_night` | `room` | 60 / 120 | 3000 / 0 | 500 / 500,000 | 800 (true) | 48 | `INSTANT` |
| `coffee` | `per_item` | `seat` | 5 / 5 | 0 / 0 | 0 / 0 | 800 (true) | 1 | `INSTANT` |
| `restaurant` | `per_table` | `table` | 15 / 15 | 0 / 100,000 | 300 / 150,000 | 800 (true) | 4 | `SUPPLIER_CONFIRM` |
| `wellness` | `per_session` | `staff_room_equipment` | 10 / 15 | 2000 / 0 | 350 / 200,000 | 800 (true) | 24 | `SUPPLIER_CONFIRM` |
| `tour` | `per_person` | `seat` | 30 / 30 | 2500 / 0 | 400 / 250,000 | 800 (true) | 48 | `INSTANT` |
| `mobility` | `per_vehicle` | `vehicle` | 30 / 60 | 3000 / 0 | 350 / 300,000 | 800 (true) | 24 | `SUPPLIER_CONFIRM` |
| `workshop` | `per_person` | `seat` | 15 / 20 | 5000 / 0 | 300 / 150,000 | 800 (true) | 24 | `WAITLIST_ELIGIBLE` |
| `ticket` | `per_person` | `quota` | 0 / 0 | 0 / 0 | 250 / 100,000 | 800 (true) | 24 | `INSTANT` |
| `local_retail` | `per_quantity` | `stock` | 15 / 0 | 0 / 0 | 200 / 80,000 | 800 (true) | 24 | `INSTANT` |
| `package` | `per_package` | `bundle` | 60 / 60 | 3000 / 0 | 300 / 400,000 | 800 (true) | 72 | `SUPPLIER_CONFIRM` |

All currency math rounds to non-negative integer VND. Hardcoded `subtotal * 0.04` and `subtotal * 0.03` markups in `LocalServicesPages.tsx` have been completely removed and verified absent by test `V620-11`.
