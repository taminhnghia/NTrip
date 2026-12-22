# NTrip V5.0.0 — Unified Inventory Engine (Stay 3.0 & Move 3.0)

## Stay 3.0 (`calculateStayOccupancyV50`, `buildStayTimeline24hV50`)
- Supports hourly, day-use (configurable `dayUseDefaultHours`), overnight, full 24h, weekly, calendar-aware `multi_month` clamping, and custom windows.
- Respects property timezone offset, weekday vs. weekend night breakdowns, and policy flags for early check-in / late checkout.
- Visualized via `src/components/v50/StayTimeline24h.tsx` on `/:locale/v5`.
- Uses half-open occupancy intervals `[startMs, endMs)` separated from customer itinerary blocking time.

## Move 3.0 (`calculateMobilityPlanV50`)
- `MOBILITY_ROUTES_V50` defines route-specific durations (40m / 35m / 55m), eliminating the legacy hardcoded 45m airport transfer duration.
- Validates pickup and return operating hours independently and applies cross-branch rules.
- Splits round-trip transfers into 2 distinct legs so return inventory can be tracked separately.
- Computes refundable security deposits and optional add-ons (`MOBILITY_ADDONS_V50`) explicitly.

## Multi-Guest Scheduling (`scheduleMultiGuestExperienceV50`)
- Schedules parallel Guest A / Guest B appointments plus shared slots (e.g., lunch) while surfacing conflict alternatives instead of silently dropping bookings.

## Hold Expiry & Cleanup
- `expireStaleHoldsV50` / `expireStaleHolds` transitions expired holds deterministically without affecting active reservations.
