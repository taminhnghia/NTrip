# NTrip V4.0.0 — Known Issues & Production Activation

## Known Limitations (`PUBLIC_DEMO`)
- Browser-local `localStorage` persistence only (no multi-device sync, no cross-user locking).
- Playwright Chromium browser E2E suite is `BLOCKED` locally in this container (runs in GitHub Actions CI).
- Demo payments, refunds, rewards points, and commissions are simulated with zero real financial liability.
- Navi 4.0 runs deterministically in the browser without external LLM APIs.
- Travel buffers between venues are labeled as estimates (`isEstimatedTravelTime: true`).
