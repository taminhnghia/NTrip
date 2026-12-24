# NTrip V5.3.2 — Known Issues & Environment Blockers

## Reconciled Status (2026-12-24)
- **RESOLVED — Remote CI & Vercel `5.3.2` Verified**: Commit `ca3f4cc86b6dc8692b224d165ca4329b69034251` passed all 6/6 jobs in GitHub Actions Run [`51616666663`](https://github.com/taminhnghia/NTrip/actions/runs/51616666663) (`static_and_unit`, `browser_smoke`, `browser_desktop`, `browser_mobile`, `deployment_verification`, `release_gate`), and `https://ntrip-virid.vercel.app/build-meta.json` serves `version: "5.3.2"`, `commit: "ca3f4cc"`, `environment: "PUBLIC_DEMO"`. **`V5.3.2 PUBLIC_DEMO` is promoted to `STABLE`.**
- **Remaining Local Workspace Notes (for `V5.5.0`)**: `~/.cache/ms-playwright` lacks a Chromium binary and this workspace has no `.git` remote; `5.5.0` browser E2E runs in GitHub Actions after push. See `docs/NTRIP_V55_KNOWN_ISSUES.md`.

## Intentional `PUBLIC_DEMO` Limitations
- All 9 `CAPABILITY_FLAGS.ENABLE_REAL_*` flags remain `false` (no real payments, auth, smart-lock codes, live AI APIs, or external databases).
- Persistence uses browser `localStorage` with `safeStorage` memory fallback and `BroadcastChannel` cross-tab sync — not a multi-user PostgreSQL backend.
- NTrip remains completely independent from NTrip Pro; optional interoperability contracts remain disabled.
- `dist/build-meta.json` emits `commit: "local"` during local builds without `GITHUB_SHA` / `VERCEL_GIT_COMMIT_SHA`.

## Non-Blocking Notes
- React 19 suppresses synthetic `onClick` on buttons whose internal fiber `disabled` prop is `true`, even if a user or test strips the raw DOM `disabled` attribute; `J26` verifies both the disabled state and zero state mutations, while `V532-04` verifies Layer 3 direct-call rejection.
