# NTrip V3.0.0 Known Issues & Release Notes

## Media Asset Fix Summary
- Moved & web-optimized 6 core travel images from `/src/assets/images/*.jpg` (6.3 MB total) to `/public/images/*.jpg` (1.4 MB total progressive JPEGs).
- Added `resolveMediaSrc()` in `src/config/media.ts` to auto-migrate legacy `/src/assets/images/*` URLs stored in existing browser `localStorage` carts/bookings.
- Fixed `SmartImage` (`src/components/common/SmartImage.tsx`) race condition where cached/fast-loaded images stayed hidden at `opacity-0` behind `.ntrip-skeleton`.
- Replaced tiny 1777×77 banner screenshot (`/assets/aistudio/image_181f7ecb.png`) on custom combos with `MEDIA_ASSETS.dalatMist`.
- Wrapped cart item `<SmartImage>` inside a fixed `w-24 h-20` container.

## Known Limitations (`PUBLIC_DEMO`)
- All bookings, payments, passes, rewards, and schedules run locally in browser memory/`localStorage`.
- Cross-device atomic inventory locking requires commercial backend integration (`PRODUCTION_ONLY`).
- Currently 6 distinct photographic base scenes are reused across seeded demo items; partner photography upload is `PRODUCTION_ONLY`.
- Playwright Chromium browser E2E must be run in CI (`.github/workflows/ci-e2e.yml`) because Chromium binaries are absent in this sandbox.
