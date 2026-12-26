# NTrip V7.1.1 — Final Release Report

- **Release Target:** `NTrip V7.1.1` (`ntrip-static-v711`)
- **Live Verified Baseline:** `NTrip V7.1.0` (`ec07b3a`, Vercel `https://ntrip-virid.vercel.app/`)
- **Operational Mode:** `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (NTrip independent from NTrip Pro)
- **Public Demo Decision:** **GO** (pending GitHub push & Preview deploy of V7.1.1)
- **Commercial Live Decision:** **NO-GO** (external services `NOT_CONFIGURED`)

## Summary of V7.1.1 Changes
1. **Complete Localization Across Core V2 Pages (`vi`, `en`, `zh`, `ja`):**
   - Migrated `HubPages.tsx`, `CommerceV2Pages.tsx`, `GrowthV2Pages.tsx`, `MobilityV2Pages.tsx`, `NaviAIPage.tsx`, `EntityStates.tsx`, and `DiscoverAroundHotel.tsx` to 100% `t(...)` keys.
   - Expanded all 4 locale dictionaries to **2,091** keys with zero empty values and strict `{placeholder}` parity.
   - Added automated `scripts/check-hardcoded-i18n.ts` (`npm run check:hardcoded-i18n`) enforcing **0** leaked Vietnamese lines across strict core files.
2. **One-Time Service Activation Wizard & Safe Demo Reset:**
   - Added `src/components/admin/ServiceActivationWizard.tsx` wired inside Admin → Production Control Center covering all **9** services (`Vercel`, `Supabase DB`, `Supabase Auth`, `PayOS`, `Resend`, `Sentry`, `Cron Scheduler`, `Domain & DNS`, `Optional Gemini AI`) with official URLs, exact env var names, safe probe tests, error diagnosis/recovery hints, and zero secrets exposed.
   - Added inline-confirmed **Reset Demo Data** button (`data-testid="admin-demo-reset-btn"`) without `window.confirm`.
3. **10-Industry Customer Booking Acceptance E2E Spec:**
   - Added `e2e/ntrip-v711-booking-acceptance.spec.ts` covering discovery → detail → history across all 10 industries, transfer booking → cancellation (`REQUESTED` refund state), negative validation (invalid rental return date & empty cart checkout), 4-language heading checks, and the Admin Service Activation Wizard.
4. **Release & Verification Hygiene:**
   - Synced version to `7.1.1` / `ntrip-static-v711` across `package.json`, `package-lock.json`, `public/sw.js`, `src/config/releaseMeta.ts`, `src/config/readinessMatrix.ts`, and `README.md`.
   - Added 36th automated verification suite `src/tests/ntripV711.test.ts` and made `ntripV710.test.ts` forward-compatible for `7.1.x+`.
   - Preserved unmodified Smart Map 3.0 files (`NTripSmartMapCanvas.tsx`, `MapProvider.tsx`) and existing `D1–D8, L1, L2` tests.

## Verification Status (Honest Container Boundary)
- **Automated Local Gates:** `PASS` (see `docs/NTRIP_V711_RUNTIME_EVIDENCE.md`).
- **GitHub Push / V7.1.1 Vercel Preview Deploy / Chromium Playwright Execution:** `NOT_RUN` (container has no `.git` remote, Vercel CLI, or Chromium binary).
