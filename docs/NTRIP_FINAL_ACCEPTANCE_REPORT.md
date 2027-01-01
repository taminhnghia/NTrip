# NTRIP V8.5 UNIFIED — Final Acceptance Report (Honest Separation)

- **Program**: `V8.5 Unified`
- **Runtime package lock**: `7.3.0` (`ntrip-static-v730`) — intentionally preserved so `src/tests/ntripV730.test.ts` release integrity assertions stay green.
- **Canonical ecosystem lock**: `TIM_ECOSYSTEM_CONNECTORS.length === 12` preserved untouched; `BIZBOX`, `NEXA`, and `VISTA24` live in `src/core/v8/ecosystemAdaptersV85.ts`.
- **Operating mode**: `LIVE_PILOT` (`PayOS = OFF`, `Real Payments = OFF`, `Commercial = OFF`, `Indexing = OFF`).

## 1. Local Code & Unit Verification (NOT Live Production)

| Check | Scope | Evidence |
| --- | --- | --- |
| Build & TypeScript | Local Vite bundle + `tsc --noEmit` | Executed after final edit |
| Secret & Version Checks | `check:secrets`, `check:version` | `v7.3.0` / `ntrip-static-v730` |
| Six-Language Parity | `check:i18n`, `check:hardcoded-i18n`, `check-i18n-six --strict-six` | `2514/2514` core, `51/51` V8 Hub, Business OS, Wiki |
| Auth / Session / RBAC | Mocked Supabase HTTP (`ntripV8AuthSession.test.ts`) | Super Admin reconciliation, spoofed `user_metadata` rejected, CSRF, refresh rotation, cross-tenant denial |
| Business OS Flows | Local Zustand store (`ntripV8BusinessOs.test.ts`) | PMS, POS/QR/KDS, Spa, Fleet, Workshops, VND split |
| V8.5 Master Suite | Pure unit checks (`ntripV85Master.test.ts`) | 5 Customer Zero blueprints, 15 combined connectors, lazy generator exact counts, Wiki 6-lang parity, tracker JSON |

## 2. Live Database vs Local Status

- **Production Supabase (`owocufgyidzxssqkwyad`)**: Already reported upgraded externally (57 tables with RLS, Owner `super_admin`). **NOT touched** from this container.
- **`supabase/USER_PROFILE_SYNC_UPGRADE/01_AUTO_PROFILE_SYNC.sql`**: Prepared and ready; **NOT applied to Production DB**.

## 3. Preview / Production / External Runner Limits

- No `.git` directory, GitHub token, Vercel token, or Supabase CLI credentials exist in this container.
- **Cannot claim** remote GitHub Actions (Node 24), Vercel Production deployment, WebKit/Firefox/physical device matrix, or Lighthouse scores passed.
- **Zero live PayOS charges**, zero live customer bookings, zero public search indexing.

## 4. Go-Live Decision

- **Current recommendation**: Stay in `LIVE_PILOT`. Promote only after Owner completes `docs/NTRIP_ONE_TIME_SETUP.md`, confirms live CI + real browser QA, and explicitly approves commercial activation.
