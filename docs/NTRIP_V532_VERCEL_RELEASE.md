# NTrip V5.3.2 — Vercel Release Verification

## Live Baseline (Verified Before `5.3.2` Push)
- **Production URL**: `https://ntrip-virid.vercel.app/`
- **Metadata Endpoint**: `https://ntrip-virid.vercel.app/build-meta.json`
- **Currently Deployed**: `{"app":"NTRIP","version":"5.3.1","commit":"7e571e7","builtAt":"2026-12-23T10:30:48.237Z","environment":"PUBLIC_DEMO"}`

## Local `5.3.2` Build Artifact
- **File**: `dist/build-meta.json`
- **Contents**: `{"app":"NTRIP","version":"5.3.2","commit":"local","builtAt":"2026-12-24T15:27:13.693Z","environment":"PUBLIC_DEMO"}`
- **Service Worker**: `public/sw.js` → `CACHE_NAME = 'ntrip-static-v532'`

## Automated Deployment Verification (`.github/workflows/ci-e2e.yml`)
- `deployment_verification` runs on `push` to `main` and `workflow_dispatch`.
- Defaults `BASE_URL` to `https://ntrip-virid.vercel.app`.
- Polls `build-meta.json` up to `18 × 10s` (3 minutes) checking:
  - `environment === "PUBLIC_DEMO"`
  - `version === package.json` (`5.3.2`)
  - `commit === GITHUB_SHA.slice(0, 7)`
- `release_gate` includes `deployment_verification` in `needs` and fails if deployment verification fails on `refs/heads/main`.

## Release Status
- **Vercel `5.3.2` Verification**: **`PENDING_PUSH / BLOCKED`** (no `.git` repo or push credentials exist in this workspace).
- **Release Gate**: **`PILOT_CANDIDATE`**. Promote to `STABLE` only after pushing, passing GitHub Actions CI (including Stage A + Stage B desktop, smoke, mobile), and verifying live `build-meta.json` reports `version: "5.3.2"` with the pushed 7-char commit SHA.
