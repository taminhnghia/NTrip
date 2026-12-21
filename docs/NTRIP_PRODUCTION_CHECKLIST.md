# NTrip Production Readiness Checklist

Before moving from `VITE_APP_MODE=DEMO` to live production:

- [ ] Replace local `useFlexibleStayStore` / `BroadcastChannel` holds with server-authoritative transactional database locking (PostgreSQL exclusion constraints or Redis distributed locks) to prevent cross-device double booking.
- [ ] Connect real payment gateway webhooks (idempotent signature verification) and real bank/card refund processors.
- [ ] Connect real smart-lock providers (never expose real PINs/codes in client `localStorage` or logs).
- [ ] Implement authenticated server-side audit logging and role-based access control (RBAC) via NTrip Pro (`src/integrations/ntripProContracts.ts`).
- [ ] Replace simulated property capabilities marked `coming_soon` with verified supplier inventory APIs.
- [ ] Configure real FX rate feeds and tax/invoice compliance for VND, USD, CNY, and JPY.
- [ ] **Exclude raw prompt/attachment files** (`public/assets/aistudio/*.txt` and pasted spec files) from production deployment artifacts.
- [ ] Optimize Vite bundle splitting (`rolldownOptions.output.codeSplitting`) to reduce chunks above 500 kB.
