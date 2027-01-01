# NTRIP V8.5 UNIFIED — Master Roadmap (Single Source of Truth)

- **Program label**: `V8.5 Unified` (package runtime lock kept at `7.3.0` / `ntrip-static-v730` to preserve existing release integrity tests)
- **Canonical repository**: `https://github.com/taminhnghia/NTrip`
- **Production domains**: `https://ntrip.asia` | `https://www.ntrip.asia` | Fallback: `https://ntrip-virid.vercel.app`
- **Supabase project**: `owocufgyidzxssqkwyad` (`https://owocufgyidzxssqkwyad.supabase.co`)
- **Archive reference**: NTrip Pro (`v1.9.2`, commit `b9fd21c751d5b16f1ff458fd5ff186810f8d108f`) — read-only archive
- **Operating mode**: `LIVE_PILOT` (`PayOS = OFF`, `Real Payments = OFF`, `Commercial Activation = OFF`, `Search Indexing = noindex, nofollow`)

## Execution Philosophy

**Code First → Services Last → One-Time Setup → Final Acceptance → Go Live.**

## Pillar & Milestone Map (M01–M20)

1. **M01–M03 · Identity, RBAC & Multi-Workspace** — Server-authoritative `super_admin` verification via `public.ntrip_users` + `app_metadata`, `HttpOnly` cookie sessions with refresh rotation, CSRF guards, cross-tenant denial, single account switching across **NTrip Travel**, **NTrip Business**, **NTrip Creator**, and **NTrip Admin**.
2. **M04–M05 · Customer Zero (5 Blueprints) & QR Share** — **ROAR Coffee** (`Công ty Cổ phần Đầu tư AG`), **Malay House**, **VIVORA**, **BAKERA**, and **NESTRA** with 6-language copy, OSM coordinates, integer VND pricing, deterministic offline SVG QR preview, share link copy, draft order/booking simulation, strictly `DRAFT_NOT_PUBLISHED`.
3. **M06–M12 · Business Local OS Modules** — Adaptive 50-industry + 100-template workspace (Starter/Growth/branch scoping) with PMS Rooms & Folio, POS & Kitchen KDS/QR, Spa Scheduling, Fleet Rental, Workshops, Finance Ledger with exact VND bill split & formula-safe CSV export.
4. **M13 · TIM Ecosystem Connectors & Extended Adapters** — Canonical 12 `TIM_ECOSYSTEM_CONNECTORS` preserved untouched plus V8.5 companion registry (`BIZBOX`, `NEXA`, `VISTA24`) with honest `UNCONFIGURED` / `CONTRACT_READY` statuses.
5. **M14 · Unified Global Localization & Currency** — Removed duplicate local language/currency `<select>` controls from `UnifiedHubPage` and `BusinessOSPage`; both bind directly to the global header (`useI18n()`): 6 languages (`vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419`) and 8 display currencies (integer `VND` settlement).
6. **M15–M16 · Open Map & Lazy Paginated Master Data** — Zero-cost OpenStreetMap explorer + deterministic lazy paginated generator for 34 provinces, 500 destinations, 1,000 attractions, 300 stays, 500 restaurants/cafés, 300 tours, 200 transport, 200 spas/local services, 100 storefront templates, and 5,000 products/services (all `SYNTHETIC_EXPERIENCE`, `.invalid` contacts, zero bundle bloat).
7. **M17–M18 · Support & 6-Language Wiki** — Existing `/support` ticket/FAQ/CSAT center linked with new `/wiki` role-based Knowledge Center covering Traveler, Business, Staff, Creator, and Super Admin in all 6 languages.
8. **M19–M20 · Hardening, Acceptance & Governance** — Automated suites covering auth/session, Business OS, V8.5 master data/blueprints/Wiki/adapters/tracker, plus honest Single Source of Truth setup & rollback docs.

## Release Gates (Honest Status)

| Gate | Scope | Status | Blocker / Notes |
| --- | --- | --- | --- |
| **Gate A** | Codebase, TypeScript, Build, Secret Scan | **PASS (local)** | Verified in container build & lint |
| **Gate B** | Six-Language Key Parity & No Leaked Strings | **PASS (local)** | `2514/2514` core + `51/51` V8 + `BusinessOS` + `Wiki` |
| **Gate C** | Auth / Session / RBAC Hardening | **PASS (mocked HTTP)** | Live Supabase SQL `01_AUTO_PROFILE_SYNC.sql` not yet executed on Prod |
| **Gate D** | Business OS & 5 Customer Zero Drafts | **PASS (draft/local)** | `DRAFT_NOT_PUBLISHED`, real payments locked OFF |
| **Gate E** | CI, Git Push & Node 24 Remote Runner | **BLOCKED (external)** | Container has no `.git` or GitHub token |
| **Gate F** | Real Device / WebKit / Firefox / Lighthouse | **NOT RUN (external)** | Container has headless Chromium only; no Lighthouse CLI |
| **Gate G** | Commercial Launch / PayOS / Indexing | **LOCKED OFF** | Requires explicit Owner sign-off after One-Time Setup |
