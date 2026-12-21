# FEATURE MATRIX — NTrip v1.2.0

| Area | Feature | Status | Notes |
| --- | --- | --- | --- |
| Foundation | React 19, Vite 8, TS, Tailwind v4, Zustand, Zod, Router | Done | Clean `npm install` & `npm ci --dry-run` |
| Booking Integrity | Hold-required confirmation & full field matching | Done | `hold_required`, `hold_invalid`, `hold_expired`, `hold_mismatch` |
| Booking Integrity | Idempotency replay vs conflict rejection | Done | `idempotency_conflict` rejects mismatched retries |
| Booking Integrity | Quote TTL expiry & authoritative recalculation | Done | `quote_expired`, `quote_changed` require review |
| Pricing | Single `evaluateVoucher` shared by quote & checkout | Done | Zero false success when discount is `0` |
| Discovery | 20-section CMS-ready Homepage | Done | Configured in `src/config/homepageConfig.ts` |
| Discovery | Compact scroll search summary header | Done | `AppLayout.tsx` |
| Personalization | 6-step optional Travel DNA onboarding | Done | Persisted locally in Zustand |
| Personalization | Deterministic 0–100 recommendation engine | Done | Excludes unavailable stays when required |
| Collections | 15 dynamically filtered curated collections | Done | Derived strictly from real property attributes |
| Destinations | 30 destinations + 30 guides w/ 2/3/5-day itineraries | Done | Region/category/budget filters & add to planner |
| Property Detail | Multi-image lightbox (keyboard, counter, thumbs, video tab) | Done | `PropertyDetailPage.tsx` |
| Property Detail | Sticky 8-section anchor navigation | Done | Overview, Rooms, Amenities, Reviews, Location, Experiences, Policies, FAQ |
| Property Detail | Know Before You Book + pre-checkout warnings | Done | Highlighted in sticky sidebar before Reserve |
| Reviews | 7-category scores, filters, honest source tags, translation toggle | Done | Demo/partner/sponsored labels clearly disclosed |
| Wishlist | 5 default + custom collections CRUD, move, notes, filter, sort | Done | Safe migration preserves existing `wishlistIds` |
| Master Data | 30 dests, 105 properties, 315 rooms | Done | Preserves `prop-1`..`prop-60`, Scenarios B & J |
| i18n | `vi`, `en`, `zh`, `ja` (1,027 keys) | Done | Verified empty-check & `{placeholder}` parity |
| Reels & Creator (v1.3) | Shoppable Reels, Creator Studio, WebVTT, Attribution | Done | 25/25 passing in `src/tests/reelsV13.test.ts` |
| Marketplace Search | Tabbed 7-service search panel in HomePage hero | Done | Preserves shared destination/dates/guests across tabs |
| Tours & Tickets | Departure slot capacity, timed/open-date tickets, Demo QR | Done | QR explicitly stamped invalid for real-world entry |
| Vehicle Rentals | Independent timestamp overlap + turnaround + maintenance | Done | No hotel night math; refundable deposit separated |
| Transfers & Local | Airport/hourly transfers, restaurants, coffee, spa, products | Done | Passenger/luggage limits & night surcharge enforced |
| Travel Packages | Bundled multi-service packages with standalone comparison | Done | `src/data/packagesData.ts` |
| Smart Cart & Orders | Grouping, conflict warnings, strict revalidation, child cancel | Done | Never silently drops unavailable items |
| Cross-Sell | Optional destination-matched suggestions | Done | Never preselected; standalone stay checkout preserved |
| Testing | Automated business-logic & regression tests | Done | 52 + 25 + 13 passing across 3 test suites |
| Production | Real DB/auth, server-side hold locks, live payments | Out of Scope (Demo) | Tracked in `PRODUCTION_CHECKLIST.md` |
