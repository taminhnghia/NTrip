# NTrip V5.3.2 — Known Issues & Environment Blockers

## Active Blockers (Preventing `STABLE` Promotion)
1. **Local Playwright Chromium Missing (`BLOCKED`)**: `~/.cache/ms-playwright` does not contain a Chromium binary in this workspace, so `browser_smoke`, `browser_desktop` (Stage A/B), and `browser_mobile` could not be executed locally.
2. **No `.git` Repository / Remote Push Access (`BLOCKED`)**: Commit, push to `main`, remote GitHub Actions CI for `5.3.2`, and live Vercel `5.3.2` deployment metadata verification must be executed from an environment with Git remote credentials.

## Intentional `PUBLIC_DEMO` Limitations
- All 9 `CAPABILITY_FLAGS.ENABLE_REAL_*` flags remain `false` (no real payments, auth, smart-lock codes, live AI APIs, or external databases).
- Persistence uses browser `localStorage` with `safeStorage` memory fallback and `BroadcastChannel` cross-tab sync — not a multi-user PostgreSQL backend.
- NTrip remains completely independent from NTrip Pro; optional interoperability contracts remain disabled.
- `dist/build-meta.json` emits `commit: "local"` during local builds without `GITHUB_SHA` / `VERCEL_GIT_COMMIT_SHA`.

## Non-Blocking Notes
- React 19 suppresses synthetic `onClick` on buttons whose internal fiber `disabled` prop is `true`, even if a user or test strips the raw DOM `disabled` attribute; `J26` verifies both the disabled state and zero state mutations, while `V532-04` verifies Layer 3 direct-call rejection.
