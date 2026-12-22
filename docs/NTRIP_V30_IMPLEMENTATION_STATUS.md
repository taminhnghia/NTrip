# NTrip V3.0.0 Implementation Status

Environment: `PUBLIC_DEMO` (default, commercial production disabled)  
Target version: `3.0.0`

| Module | Status | Notes |
| --- | --- | --- |
| Media Asset Delivery & `SmartImage` Fix | TESTED | Web-optimized progressive JPEGs served from `/public/images/` (6.3 MB → 1.4 MB), legacy path auto-migration (`resolveMediaSrc`), fixed `SmartImage` `opacity-0` + skeleton cache race condition, replaced distorted `image_181f7ecb.png` combo thumbnail, fixed `CartCheckoutPages` flex sizing, updated `vercel.json` `/images/` exclusion. |
| Unified Booking & Financial Engine (`unifiedBookingEngine.ts`) | TESTED | Confirmation mode guards, multi-resource half-open intervals, integer-VND financials, idempotent checkout guard, partial supplier rejection handling. |
| Multi-Service Scheduler (`multiServiceScheduler.ts` + `/multi-service`) | TESTED | Sequential/parallel guest overlap guard, resource collision detection, midnight crossing flag, reordering, 15-min alternative lookup, 4 demo bundles. |
| NTrip Today (`/today` + `ntripTodayService.ts`) | TESTED | 14 local collections, honest opening-hours check (`isOpenAtHour`), editable 1-day Smart Plan with add-to-cart. |
| NTrip Pass (`/pass` + `ntripPassService.ts`) | TESTED | 7 simulated passes with strict idempotent redemption (`redeemPassUsage`). |
| Unified Timeline (`/timeline`) | IMPLEMENTED | Chronological view across stays, flexible stays, service bookings, food orders, tables, spa, rentals, and transfers. |
| Navi Concierge Multi-Turn Context (`naviConciergeV25.ts`) | TESTED | `mergeNaviContext` preserves destination, guests, budget, services, timeOfDay across turns; `local_rule_based` only (`EXTERNAL_NAVI_ADAPTER.configured === false`). |
| Mobile Booking Sheet Accessibility | IMPLEMENTED | Initial focus, Tab/Shift+Tab focus trap, focus restore, body scroll lock, Escape close, 44px close touch target, safe-area inset bottom. |
| Service Worker `ntrip-static-v300` | TESTED | Scoped cache cleanup strictly to `ntrip-*` keys; excludes `/api/*`, checkout, and personal order routes. |
| NTrip Pro Contracts (`ntripProContracts.ts`) | TESTED | Schema `3.0.0`, 26 entities, 9 canonical events, remote sync disabled in `PUBLIC_DEMO`. |
| Playwright Chromium Browser E2E | BLOCKED | Spec (`e2e/ntrip-v25.journeys.spec.ts`) and GitHub Actions workflow (`.github/workflows/ci-e2e.yml`) are implemented; Chromium browser binaries are not installed in this container sandbox. |
| Real Payments / Auth / DB / Live AI / NTrip Pro Sync | PRODUCTION_ONLY | Intentionally disabled in `PUBLIC_DEMO`. |
