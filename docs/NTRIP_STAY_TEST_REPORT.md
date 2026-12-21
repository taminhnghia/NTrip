# NTrip Stay (V1.3.1) — Verification Report

Verified on `2026-12-21` using `npm run check:i18n && npm run lint && npm run test:run && npm run build`:

- **i18n Check (`check:i18n`)**: PASS — 1,147 keys × 4 locales (`vi`, `en`, `zh`, `ja`), 0 empty strings, placeholder parity verified.
- **TypeScript (`tsc --noEmit`)**: PASS — 0 errors.
- **Automated Tests (`test:run`)**: PASS — 102/102 total:
  - `src/tests/bookingIntegrity.test.ts`: 52/52 PASS (baseline preserved)
  - `src/tests/reelsV13.test.ts`: 25/25 PASS (baseline preserved)
  - `src/tests/marketplace.test.ts`: 13/13 PASS (baseline preserved)
  - `src/tests/flexibleStay.test.ts`: 12/12 PASS (turnaround buffer, no cleaning double-count, overnight overlap, no unit stitching, legacy nightly overlap, conditional 6h smart suggestion, strict hold binding, hold expiry/idempotency/payment-failure/single add-on cancel/review gating, extension conflict check, Vietnamese NL query parser with `tp-hcm`, Haversine distance, master data minimums & `vercel.json`).
- **Production Build (`vite build`)**: PASS — `vite v8.4.4`, 2,174 modules transformed, clean build in 1.02s.

## Known Demo Limitations
- Payments, QR confirmation vouchers, Smart Lock access windows, supplier confirmations, and inventory locking run locally in browser `localStorage` (`DEMO` mode) and are not connected to live production servers or real door hardware.
- Near-me distances are straight-line Haversine values, not turn-by-turn road driving times.
