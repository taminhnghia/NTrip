# NTrip Stay (V1.3.1) — Feature Summary

- **Unified Flexible Stay Modes**: Hourly (`1–12h`), Day Use (`10:00–16:00`), Overnight (`22:00–10:00` next day), Nightly (existing default), and Long Stay (weekly/monthly discounts).
- **Physical Room Unit Tracking**: 315+ physical units generated from the 105 seeded properties (`generateRoomUnits`) with single-unit continuity and turnaround cleaning buffers.
- **24-Hour Unit Timeline**: Visual slot bar (`Available`, `Held`, `Reserved`, `Occupied`, `Cleaning`, `Maintenance`, `Blocked`, `Out of Service`) on property flexible widgets and room detail pages.
- **Smart Package Suggestion**: Recommends 6-hour saver pack (`320,000đ` on `prop-1` vs `350,000đ` for 5h) **only** when the entire 6-hour window plus turnaround buffer is free on the same unit.
- **Stay Add-ons**: 104 deterministic add-ons (never preselected), supporting instant or supplier-confirmation statuses, post-booking addition, and independent single-item cancellation without cancelling the room.
- **AI Stay Natural-Language Search**: Vietnamese and English rule-based parser (`parseStayNaturalQuery`) extracting mode, duration, start time, budget, guests, destination (including HCMC `tp-hcm`), amenities, and near-me flags.
- **Near Me Discovery**: Browser Geolocation with `0.5–50 km` radius selector, clean permission-denied destination fallback, `DemoMapProvider` clustering, and explicit Haversine straight-line distance disclosure.
- **Dynamic Flash Deals**: 20 Flash Hour / Tonight / Last Minute / Long Stay deals with real-timestamp expiry countdowns (no artificial timer resets).
- **Experience Collections & Property Types**: 26 property type definitions and 24 experience collections with dedicated locale-prefixed routes (`/stays/collections/:slug`).
- **Room Comparison & Price Alerts**: Compare up to 4 room types side-by-side and manage demo target-price alerts inside `/stays/:slug/rooms/:roomId`.
- **My Stays (`/my-bookings` & `/my-bookings/:bookingId`)**: Status-tabbed management for flexible and legacy nightly stays, demo QR voucher explicitly stamped invalid for real entry, stay extension with conflict rejection, Demo Smart Lock adapter without real door codes, housekeeping/support requests, and `Verified Stay` reviews strictly gated to `status === 'COMPLETED'`.
- **SPA Deployment Prep**: Added `vercel.json` rewrite for deep-link refresh support across all `/:locale/...` routes and updated `.env.example` demo configuration flags.
