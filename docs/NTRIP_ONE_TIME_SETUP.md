# NTRIP V8.5 UNIFIED — One-Time Setup Checklist (Only Remaining Owner Steps)

Do **not** recreate projects or re-run migrations `0001`–`0011` that are already applied. Keep **commercial**, **PayOS live**, **real payments**, **real email**, and **search indexing (`noindex, nofollow`)** **OFF**.

## Step 1 — Push Code-Frozen Hotfix & Confirm CI

1. Commit and push the updated workspace files (including synced `package.json`, `package-lock.json`, and `bun.lock`) to `https://github.com/taminhnghia/NTrip` (existing branch/PR; no duplicate PR).
2. Confirm GitHub Actions clears `53107705441` across Node 22/24 (`npm ci`), build, security, Playwright, and the 3 mandatory regression suites:
   - `src/tests/ntripV8AuthSession.test.ts`
   - `src/tests/ntripV8BusinessOs.test.ts`
   - `src/tests/ntripV85Master.test.ts` (includes `pngjs`+`jsqr` QR pixel decode & hardened API checks)

## Step 2 — Supabase Database (`owocufgyidzxssqkwyad`)

1. Run **read-only** `supabase/V85_BUSINESS_OS_UPGRADE/01_PREFLIGHT_CHECK.sql`.
   - If all 6 `ntrip_bos_*` tables and both RPCs (`ntrip_bos_create_booking_atomic` with **14 args**, `ntrip_bos_transition_booking_atomic` with **6 args**) already exist → **SKIP migration `0012`**.
2. Only if missing or older signature, execute `supabase/migrations/0012_ntrip_v85_business_os_transactions.sql` inside Supabase SQL Editor (additive, transactional, idempotent, zero drops — already verified on isolated PGlite PostgreSQL).
3. Run **read-only** `supabase/V85_BUSINESS_OS_UPGRADE/02_ACCEPTANCE_CHECK.sql` and verify `rls_enabled = true`, `anon_can_insert = false`, `auth_can_insert = false`, `service_role_can_execute = true`.
4. Confirm `supabase/USER_PROFILE_SYNC_UPGRADE/02_ACCEPTANCE_CHECK.sql` shows `taminhnghia.com@gmail.com` retains `super_admin`.

## Step 3 — Vercel & Safety Lock Verification

Confirm these flags stay **OFF** in `https://ntrip.asia` (never commit secret values):
- `VITE_APP_MODE=LIVE_PILOT`
- `VITE_ALLOW_DEMO_DATA=false`
- `ENABLE_REAL_PAYMENTS=false`
- `ENABLE_REAL_EMAIL=false`
- `PAYOS_*` remain unset or sandbox-only.

## Step 4 — Live Customer Zero & Multi-Device Acceptance (Owner)

1. Open `https://ntrip.asia/vi/business` (and check `www.ntrip.asia` redirect + `ntrip-virid.vercel.app` fallback + Service Worker reload).
2. Scan the **ROAR Coffee**, **Malay House**, **VIVORA**, **BAKERA**, and **NESTRA** QR codes using a real smartphone camera.
3. Sign in as `super_admin`, reload page, switch across **Travel / Business / Creator / Admin**, create one real resource in **Multi-Service**, book it from a second device, and verify cross-device sync.
4. Verify global header language (6 locales) & currency (8 currencies) switching on 320 / 360 / 390 / 430px viewports.
