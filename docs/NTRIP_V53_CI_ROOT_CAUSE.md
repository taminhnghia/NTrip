# NTrip V5.3.0 — Failed GitHub Actions Root Cause Analysis

## Baseline Failure Evidence (Commit `ab22c3d3e8339b6d115a49440d64fb393c2055ac`)
- **Workflow:** `NTrip CI & E2E` (run **#7**)
- **Run ID:** `51293772472`
- **Job ID:** `158451305729` (`verify`)
- **Job URL:** `https://github.com/taminhnghia/NTrip/actions/runs/51293772472/job/158451305729`
- **Duration:** `2026-12-23T09:06:12Z` → `2026-12-23T09:06:28Z` (conclusion: `failure`)
- **Step Breakdown:**
  - Step 1 (`Set up job`): `success`
  - Step 2 (`Checkout`): `success`
  - Step 3 (`Setup Node.js`): `success`
  - **Step 4 (`Install dependencies` / `npm ci`): `failure`** (8s)
  - Steps 5–11 (`Record build metadata`, `i18n`, `lint`, `test:run`, `build`, `Install Playwright`, `Run Playwright`): `skipped`
- **Raw Log Endpoint Access:** GitHub API raw job log download returned HTTP **`403`** (`Must have admin rights to Repository`).

### How to Retrieve Full Raw Logs (for Repo Admin)
```bash
gh run view 51293772472 --repo taminhnghia/NTrip --log-failed
# or via REST API with admin token:
curl -L -H "Authorization: Bearer <TOKEN>" \
  https://api.github.com/repos/taminhnghia/NTrip/actions/jobs/158451305729/logs
```

## Exact Root Cause Reproduced Locally
Running `npm ci --dry-run` on the baseline snapshot reproduced the exact failure:
- `package-lock.json` was stuck at version **`1.3.0`** while `package.json` was **`5.2.0`**.
- `npm error code EUSAGE`: `npm ci` can only install packages when `package.json` and `package-lock.json` are in sync. Missing from lockfile:
  - `@playwright/test@1.66.1`
  - `playwright@1.66.1`
  - `playwright-core@1.66.1`
- Why Vercel succeeded on `ab22c3d`: Vercel ran `npm install` instead of `npm ci`, masking the stale lockfile.

## Root Cause Fix Applied
1. Audited lockfiles — confirmed single authoritative `package-lock.json` (no `yarn.lock`, no `pnpm-lock.yaml`).
2. Verified runtime: Node.js `v22.24.0`, npm `10.9.9`.
3. Regenerated `package-lock.json` via `npm install --package-lock-only` (now version `5.3.0` matching `package.json`).
4. Verified `npm ci --dry-run` exits **`0`** (`0 vulnerabilities`).
5. Kept strict `npm ci` in `.github/workflows/ci-e2e.yml` with zero `continue-on-error` and zero weakened assertions.
