# NTrip V2.5.0 Implementation Status

- **Repository**: `taminhnghia/NTrip`
- **Public Demo**: `https://ntrip-virid.vercel.app/`
- **Default Environment**: `PUBLIC_DEMO` (commercial production remains disabled)
- **Version**: `2.5.0`

| Module | Feature Scope | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 03A | V2.1 Stability Completion (`safeStorage` stale-read fix, all 4 stores wired, `@playwright/test`, `playwright.config.ts`, `vercel.json`) | TESTED | Unit tests pass (`ntripV21` 12/12, `ntripV25` 9/9). `safeStorage` returns authoritative memory state after failed persistent write. |
| 03B | Navi AI Travel Concierge 2.0 (`naviConciergeV25.ts`, `NaviAIPage.tsx`) | TESTED | Local rule-based NL parser verified against 10 Vietnamese queries; `EXTERNAL_NAVI_ADAPTER.configured === false`; zero auto-booking. |
| 03C | Smart Search & Personalization (`universalSearchService.ts`, `/search`) | TESTED | Cross-vertical search across 12 categories with city alias normalization, shareable URLs, and organic reasons. |
| 03D | Map & Nearby Discovery (`DiscoverAroundHotel` mounted on `PropertyDetailPage`, `/near-me`) | IMPLEMENTED | Straight-line distance disclaimer included; no forced GPS permission. Live road routing is `PRODUCTION_ONLY`. |
| 03E | Smart Trip Planner & Centralized Budget Engine (`tripBudgetEngine.ts`, `PlannerPage.tsx`) | TESTED | 9 categories, linked booking deduplication, adjustable contingency %, Smart Auto-Build (1–7 days), JSON clipboard export. |
| 03F | Fast Booking & Repeat Booking (structured coffee modifiers on `FoodOrderLine`, Repeat Order flow, `MobileBookingSheet`) | TESTED | `calculateMenuLinePrice` preserves `strength`, `branchName`, `localeSnapshot`. Repeat Order pre-fills menu for confirmation. |
| 03G | Multi-Service Partner Ecosystem (`PartnerDetailPage` ownership badges) | IMPLEMENTED | Distinguishes partner-operated vs direct-venue & public access; NTrip Pro backend stays separate (`PRODUCTION_ONLY`). |
| 03H | Safe PWA Support (PNG icons, `manifest.webmanifest`, `sw.js` `ntrip-static-v250`, `usePWAUpdate`) | TESTED | Assets generated and verified on disk; `SKIP_WAITING` update prompt wired; `/api/*` and `/checkout` excluded from cache. |
| E2E | Browser Playwright Execution (`test:smoke`, `test:e2e`) | BLOCKED | `@playwright/test` and specs are ready, but Chromium browser binaries are not installed in this container (`~/.cache/ms-playwright` empty). Run locally or in CI after `npx playwright install chromium`. |
| PROD | Real Payments, Auth, Live DB, Live AI, NTrip Pro Sync | PRODUCTION_ONLY | All 9 `ENABLE_REAL_*` flags remain `false` in `PUBLIC_DEMO`. |
