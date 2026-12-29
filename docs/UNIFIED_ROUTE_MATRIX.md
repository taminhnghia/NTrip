# NTRIP V8.0 UNIFIED — ROUTE MATRIX

| Workspace | Route | Guard | Source / Purpose |
|-----------|-------|-------|------------------|
| Customer | `/` | Public | Home with Open Map & Storefront quick strip |
| Customer | `/discover`, `/today`, `/reels`, `/search` | Public | Explore & social discovery |
| Customer | `/map` | Public | Single canonical Map Commerce 360 (duplicate removed) |
| Customer | `/store/:slug`, `/partners/:slug` | Public | Partner Storefront 360 |
| Customer | `/planner`, `/multi-service`, `/cart`, `/checkout` | Public / Checkout rules | Trip planning & unified booking |
| Customer | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | Public | Real Supabase Auth flows |
| Customer | `/account`, `/account/settings`, `/account/security`, `/messages` | Authenticated UX | Account center & security |
| Unified | `/unified` | Public | 12 Pillars, 4 Workspaces, 6 Locales, 8 Currencies, 50 Industries, 100 Templates, TIM Connect |
| Business | `/business` | Workspace isolated | NTRIP Business Local OS (PMS, POS/Kitchen, Spa, Fleet, Workshops, NAVI Business) |
| Partner | `/partner`, `/affiliate`, `/creator` | Partner UX | Onboarding, location picker, referrals |
| Admin | `/admin` | `AdminRouteGuard` | Platform administration portal |
| Admin | `/admin/service-health` | `AdminRouteGuard` | Zero-cost infrastructure health |
| Admin | `/admin/testing-center` | `AdminRouteGuard` | Master Data profiles, 520 scenarios, conflict & webhook simulators |
| Admin | `/admin/commercial-activation` | `AdminRouteGuard` | Operating modes, 24 gates, non-destructive dry-run |
| API | `GET /api/v8/platform-status` | Public metadata | Operating mode, capabilities, zero secrets |
| API | `GET/POST /api/v8/integration/v1-2` | Public GET / Admin POST (PROD) | NTrip Pro v1.2.0 contract & envelope validation |
| API | `POST /api/v7/vouchers/verify` | Partner/Admin RBAC (PROD) | Timing-safe HMAC voucher verification |
| API | `GET /api/v7/map/geocode`, `/api/v7/map/route` | Public rate-limited | Zero-cost Nominatim & OSRM proxies |
