# PRODUCTION CHECKLIST — NTrip v1.2.0

Before moving beyond Demo mode:

- [ ] Replace `localStorage` state with a hosted transactional database (e.g., PostgreSQL) and row-level security.
- [ ] Move inventory hold creation, expiration jobs, and `confirmBookingFromHold` checks to atomic server-side transactions.
- [ ] Integrate real authentication and verify `checkoutIdentity` against server-verified user/session tokens.
- [ ] Replace simulated checkout with a PCI-compliant payment provider and signed webhooks.
- [ ] Connect verified booking review pipelines so only completed stays receive `verified_booking` badges.
- [ ] Connect live video CDN/transcoding for Reels and property video tabs.
- [ ] Replace `DemoMapProvider` with a licensed live mapping SDK.
- [ ] Migrate static `src/config/media.ts` assets to optimized CDN variants (`AVIF`/`WebP`, responsive `srcset`).
- [ ] Configure server-side translation API for user-generated reviews.
- [ ] Enable automated CI runs of `npm ci`, `npm run lint`, `npm run test:run`, `npm run check:i18n`, and `npm run build`.
- [ ] Tune Vite `rolldownOptions.output.codeSplitting` to keep entry chunks under 500 kB.
