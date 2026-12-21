# KNOWN LIMITATIONS — NTrip Demo v1.1.0

1. **Client-Side Inventory Only:** Inventory, holds, bookings, and cancellations are stored in `localStorage` (`ntrip-demo-store-v2`). Same-browser tabs sync via the `storage` event (best-effort), which does **not** provide production-grade multi-user transactional locking across devices or concurrent browsers.
2. **Simulated Payments & Refunds:** Checkout calculates totals in VND and displays converted estimates in USD/CNY/JPY using static demo rates. No real payment processor or bank card data is used.
3. **Demo Map Provider:** `DemoMapProvider` renders a relative SVG coordinate plot of Vietnam with lightweight clustering and zoom. It does not render street-level vector tiles or routing.
4. **Seeded Media & Reviews:** All 50 properties, reviews, creators, and demo reels are synthetic demonstration data.
5. **Local Navi AI:** Navi runs deterministically on local seeded data without external LLM calls or paid API keys.
6. **Test Runner Choice:** Uses `tsx` + `node:assert/strict` rather than Vitest to avoid Vite 8 peer dependency conflicts while keeping fast native TS execution.
