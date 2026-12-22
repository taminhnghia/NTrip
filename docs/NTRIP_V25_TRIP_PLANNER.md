# NTrip V2.5.0 Smart Trip Planner & Budget Engine

- **Engine**: `src/services/tripBudgetEngine.ts`.
- **UI**: `src/pages/PlannerPage.tsx` with List, Timeline, and Budget tabs, contingency % slider, duplicate day, move-to-day selector, and sanitized JSON clipboard export.
- **Categories (9)**: `accommodation`, `transportation`, `meals`, `coffee`, `activities`, `tickets`, `shopping`, `additional`, `contingency`.
- **Deduplication**: Activities referencing a confirmed booking via `linkedPropertyId` or matching `id` are excluded from `estimatedUnbookedVnd` so expenses are never double-counted.
- **Smart Auto-Build**: Generates 1–7 day itineraries (`daysCount` clamped to `[1, 7]`) grounded strictly in seeded NTrip inventory.
