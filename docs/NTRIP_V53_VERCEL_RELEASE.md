# NTrip V5.3.0 — Vercel Deployment & Release Verification

## Live Production URL Check (Executed During V5.3.0 Audit)
- URL checked: `https://ntrip-virid.vercel.app/build-meta.json`
- HTTP status: **`200 OK`**
- Response observed:
  ```json
  {"app":"NTRIP","version":"5.2.0","commit":"ab22c3d","builtAt":"2026-12-23T09:06:19.839Z","environment":"PUBLIC_DEMO"}
  ```
- Interpretation:
  - Live deployment is healthy and operating in `PUBLIC_DEMO` mode.
  - Because Vercel used `npm install`, it succeeded on `ab22c3d` even though GitHub Actions `npm ci` failed on the stale `1.3.0` lockfile.
  - `5.3.0` has **not yet been pushed/deployed** to GitHub or Vercel from this workspace (no `.git` directory present locally).

## Post-Push Release Checklist (Gate G18)
1. Push V5.3.0 commit to `https://github.com/taminhnghia/NTrip.git`.
2. Confirm GitHub Actions `NTrip CI & E2E` completes green across `static_and_unit`, `browser_smoke`, `browser_desktop`, `browser_mobile`, and `release_gate`.
3. Optionally trigger `workflow_dispatch` with `base_url=https://ntrip-virid.vercel.app` to run `deployment_verification`.
4. Confirm `https://ntrip-virid.vercel.app/build-meta.json` returns `"version":"5.3.0"` and `"environment":"PUBLIC_DEMO"`.
5. Only after G16, G17, and G18 all pass may classification be promoted from `PILOT_CANDIDATE` to `PILOT_READY`.
