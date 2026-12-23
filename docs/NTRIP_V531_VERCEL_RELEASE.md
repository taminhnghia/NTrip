# NTrip V5.3.1 — Vercel Release Status

- **Live Deployment Baseline**: `https://ntrip-virid.vercel.app/build-meta.json` currently serves `5.3.0` (`4e85212`, `PUBLIC_DEMO`).
- **Target Release**: `5.3.1` (`PUBLIC_DEMO`, `ntrip-static-v531`).
- **Remote Push / Deploy Status**: **`BLOCKED`** — this container does not contain a `.git` repository or deployment credentials.
- **Safety Flags**: All 9 `CAPABILITY_FLAGS.ENABLE_REAL_*` flags remain `false` in `PUBLIC_DEMO`. NTrip remains fully independent from NTrip Pro.

## Release Steps After Pushing `5.3.1`
1. Confirm GitHub Actions run passes all jobs (`static_and_unit`, `browser_smoke`, `browser_desktop`, `browser_mobile`, `release_gate`).
2. Confirm Vercel deploys `5.3.1` and `https://ntrip-virid.vercel.app/build-meta.json` returns `"version": "5.3.1"` and `"environment": "PUBLIC_DEMO"`.
3. Only after both pass should release status be promoted from `PILOT_CANDIDATE` to `PILOT_READY`.
