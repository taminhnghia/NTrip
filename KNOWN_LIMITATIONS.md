# KNOWN LIMITATIONS — NTrip v1.2.0

- **Client-Side Demo Persistence**: All bookings, holds, Travel DNA profiles, wishlist collections, and notifications persist in browser `localStorage` (`ntrip-demo-store-v2`, schema v3). There is no server-side database or multi-user lock.
- **Same-Browser Cross-Tab Sync Only**: Inventory holds synchronize best-effort via browser `storage` events across tabs on the same device, not across separate devices or users.
- **Simulated Payments & Reviews**: Checkout collects no real payment info; reviews are clearly labeled as Demo/Partner/Sponsored sample entries and review translation is simulated locally from pre-authored localized strings.
- **Static Video Previews**: NTrip Reels and the property lightbox video tab render honest high-resolution preview cards and links rather than streaming external video files.
- **Deterministic Local Navi AI**: Navi operates offline using deterministic rules grounded in seeded properties without requiring external LLM API keys.
- **Demo Map Coordinates**: Map pins use representative coordinates rendered in a provider-agnostic SVG component (`DemoMapProvider`).
- **Node Warning on Build**: `vite.config.ts` uses `__dirname`, which triggers a Vite 8 future-default informational warning during build without failing compilation.
- **Bundle Size Advisory**: The main entry chunk (`dist/assets/index-*.js`) exceeds 500 kB minified; further manual chunk splitting can be added when optimizing for production.
- **Customer Marketplace Demo Scope**: Multi-service orders, carts, tour slots, and vehicle rentals persist locally in `localStorage` (`ntrip-marketplace-store-v1`, v1). All partner profiles are simulated (`verifiedPartnership: false`), supplier approvals are manually simulated for demo inspection, and electronic QR codes are explicitly stamped invalid for real-world admission.
