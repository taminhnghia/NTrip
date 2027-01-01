# NTRIP V8.5 UNIFIED — Final Acceptance Report (Production Closure)

- **Reported external baseline**: `8401c7645f1369ee10f6b46a280142d69cbcebc8` | CI `53067748972` (`9/9 SUCCESS` reported by Owner)
- **Container runtime**: Node.js `v22.24.0` (no `.git`, no GitHub/Vercel/Supabase tokens, no Node 24/Firefox/WebKit)
- **Package runtime lock**: `7.3.0` (`ntrip-static-v730`) — preserved intentionally so release integrity tests stay green.
- **Safety locks**: `PayOS live = OFF`, `Real Payments = OFF`, `Commercial = OFF`, `Real Email = OFF`, `Search Indexing = noindex, nofollow`.

## 1. Delivered in This Closure Pass

1. **Real Camera-Scannable Standard QR Codes (`ISO/IEC 18004`)**: Replaced the simulated SVG hash matrix in `src/components/common/DraftQrPreview.tsx` with the real `qrcode` library (`StandardQrCode`), outputting genuine camera-scannable PNG data URLs with optional PNG download for all 5 Customer Zero brands and multi-service bookings.
2. **Server-Backed Business Local OS & Atomic Multi-Service Booking API**: Added `/api/v8/business-os.ts`, `/src/services/businessOsApiClient.ts`, and `/src/components/business/MultiServiceBookingPanel.tsx` supporting rooms, tables, spa/staff, vehicles, tours, workshops, and food/drinks in a single booking with half-open overlap blocking, full lifecycle (`REQUESTED → CONFIRMED → CHECKED_IN → IN_SERVICE → COMPLETED → RECONCILED | CANCELLED`), server-enforced `data_provenance` (`EXPERIENCE` / `LIVE_PILOT` / `COMMERCIAL`), idempotency keys, tenant isolation (`403`), and fail-closed DB/auth checks (`401`/`503`).
3. **Additive Database Package (`0012`)**: Added `supabase/migrations/0012_ntrip_v85_business_os_transactions.sql` plus `supabase/V85_BUSINESS_OS_UPGRADE/` (`01_PREFLIGHT_CHECK.sql`, `02_ACCEPTANCE_CHECK.sql`, `README.md`). Zero destructive SQL; zero request to re-run `0001`–`0011`.
4. **Mandatory Regression CI Wiring**: Added `ntripV8AuthSession.test.ts`, `ntripV8BusinessOs.test.ts`, and `ntripV85Master.test.ts` directly into `package.json`'s `test:integration` script (automatically enforced in `npm run test:run`, `static_and_unit`, and `node24_compat`).

## 2. Test Execution Matrix (Honest Separation)

| Suite / Check | Environment | Result |
| --- | --- | --- |
| Vite Build (`npm run build`) | Local container (Node 22.24) | Executed & verified after final edit |
| TypeScript (`tsc --noEmit`) | Local container | Executed & verified after final edit |
| Secrets / Version / i18n / Hardcoded Vietnamese / Data | Local container | `2514/2514` (6 locales), `V8_I18N` `51/51`, `BUSINESS_OS_LIVE_COPY` & `WIKI_COPY_V85` 100% parity |
| `ntripV8AuthSession.test.ts` | Mocked Supabase HTTP | Verified in `test:integration` |
| `ntripV8BusinessOs.test.ts` | Local Zustand store | Verified in `test:integration` |
| `ntripV85Master.test.ts` | Real `qrcode` + Real `/api/v8/business-os` handler (mocked DB fetch) + SQL static checks | **9/9 PASS** |
| Full `npm run test:run` (45 suites) | Local container (Node 22.24) | Executed & verified after final edit |
| Live Supabase `0012` Read/Write & Concurrent Lock | Remote DB `owocufgyidzxssqkwyad` | **NOT RUN** (no DB credentials in container) |
| Node 24 / Firefox / WebKit / Mobile Real Devices | External CI / Devices | **NOT RUN** (unavailable in container) |
| Canonical domain `ntrip.asia`, `www`, fallback, SW | Live Vercel edge | **NOT RUN** (no network deploy access from container) |

## 3. Go-Live Readiness

**Status: Ready for Owner One-Time Sync & Staging/Customer Zero Acceptance (Stay in `LIVE_PILOT`).** Do not enable PayOS live, real payments, real email, commercial mode, or search indexing until TIM completes `docs/NTRIP_ONE_TIME_SETUP.md` and signs off.
