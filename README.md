# NTrip v1.0.0

Smart short-term travel discovery and booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **DEMO** mode without paid API keys or external database credentials.
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run build` — production build.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npx tsx src/tests/businessLogic.test.ts` — run automated business logic tests.

## Core Modules
- Multilingual (`vi`, `en`, `zh`, `ja`) URL-prefixed routes (`/:locale/...`) with state-preserving switcher.
- Independent multi-currency (`VND` base, `USD`, `CNY`, `JPY` demo FX rates).
- 30 Vietnamese tourism destinations + deterministic generator for 60 properties & 180 room types.
- Search & Filters (accent-insensitive Vietnamese matching, Grid / List / Demo SVG Map views).
- Property Detail, Wishlist, Compare, Simulated Booking Engine (VND settlement, vouchers, cancellation).
- NTrip Reels (honest high-resolution 9:16 image previews), Navi AI (deterministic local engine), Trip Planner.
- Demo Customer Account, Role Switcher, Partner Registration (NTrip Pro contract ready), PWA manifest & offline fallback.
