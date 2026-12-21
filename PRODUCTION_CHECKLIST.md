# PRODUCTION CHECKLIST — NTrip

- [ ] Replace `localStorage` Zustand inventory/hold persistence with PostgreSQL/Cloud SQL transactional locking (`SELECT ... FOR UPDATE` or serializable hold table) via backend API.
- [ ] Move booking confirmation, voucher redemption, loyalty point deductions, and idempotency key uniqueness constraints to server-side database transactions.
- [ ] Integrate real payment gateway (VNPay/Stripe/etc.) with signed webhooks and server-authoritative refund execution.
- [ ] Replace static demo FX rates with a cached, timestamped exchange-rate API.
- [ ] Swap `DemoMapProvider` for a live Map SDK (Google Maps Platform / Mapbox) with real tile clustering and geocoding.
- [ ] Connect real media CDN / video streaming adapter for Reels.
- [ ] Integrate real authentication, RBAC enforcement, rate limiting, and audit logs.
- [ ] Wire NTrip Pro partner sync endpoints per `NTRIP_PRO_API_CONTRACT.md`.
- [ ] Enable search-engine indexing (`VITE_ENABLE_INDEXING="true"`) only after replacing demo seed listings with verified inventory.
