# AVAILABILITY ENGINE — NTrip v1.1.0

File: `src/services/availabilityService.ts`

## Rules
- **Rolling Horizon:** `buildInitialInventoryMap(PROPERTIES, referenceDate)` generates 90 days forward relative to the current date.
- **Range Semantics:** Check-in date is **inclusive**, check-out date is **exclusive** (`isoDate >= checkIn && isoDate < checkOut`). Same-day turnover never blocks the next guest.
- **Formula (per room, per night):**
  `availableCount = closed ? 0 : max(0, physicalCount - (baseReserved + dynamicConfirmed) - activeHolds - blockedCount - maintenanceCount)`
- **Zero Double Counting:** When a hold converts to a confirmed booking, its status transitions from `ACTIVE` to `CONVERTED` in the same atomic store update that adds the booking.
- **Hold Duration:** `DEFAULT_HOLD_DURATION_MS = 10 * 60 * 1000` (10 minutes). Expired holds are pruned and ignored immediately.
- **Deterministic Demo Scenarios:**
  - **Scenario B:** `prop-2` room 1 day `+5` is sold out.
  - **Scenario J:** `prop-3` room 1 days `+2..+6` has only 1 room remaining.
  - Periodic maintenance (`d === 11`) and closed (`d === 16`) dates.
  - Weekend minimum stay of 2 nights on `villa` and `resort` properties.
