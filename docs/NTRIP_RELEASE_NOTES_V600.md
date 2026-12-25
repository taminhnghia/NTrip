# NTrip V6.0.0 — Release Notes (Release Candidate)

- **Version**: `6.0.0` (SW cache: `ntrip-static-v600`)
- **Mode**: `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)
- **Release Classification**: **Release Candidate — Ready for push & CI verification (`COMMERCIAL LIVE: NO-GO` until external gates pass)**

## Highlights in V6.0.0 (SMP15 + SMP16)
- **Payment & API Hardening (SMP16)**:
  - `api/v5/payments/payos/create.ts` now enforces Bearer auth/RBAC when enabled, HTTPS + `ALLOWED_ORIGINS` redirect validation, and PostgreSQL authoritative `amount_vnd` lookup (rejects unknown, already-paid, or tampered amounts).
  - `api/v5/payments/payos/webhook.ts` validates `orderCode` strictly and prevents non-`00` payment codes from invoking the atomic `PAID` RPC.
  - `server/lib/payos.ts` adds 10-second `AbortSignal.timeout` protection on outbound requests and prevents non-`00` events from poisoning the replay cache.
  - `api/v5/bookings/[id]/cancel.ts` validates `bookingId` format and fails closed in `PRODUCTION` / real-DB mode instead of trusting client-supplied refund inputs.
- **Commercial Pilot Controls (`src/config/pilotConfig.ts`)**: Configurable kill-switch (`ENABLE_PILOT_MODE`), provider/category/destination allowlists, customer allowlist toggle, and integer VND single-order/daily/promo caps.
- **Policy Framework (`src/pages/PoliciesPage.tsx`)**: Consolidated 11-section draft policy center at `/policies`, `/privacy`, and `/terms` clearly marked as requiring legal review.
- **Production Readiness Matrix (`src/config/readinessMatrix.ts` & `/admin`)**: Evidence-backed matrix showing honest `PASS`, `FAIL`, `BLOCKED`, `NOT CONFIGURED`, and `NOT TESTED` gate statuses.
- **Commercial Operations Core (SMP15)**: Migration `0005` (15 RLS tables + atomic RPCs), Support Center (`/support`), Executive BI tab, Rewards V6 governance locks, and 6 `/api/v6/*` routes.

## Compatibility & Safety
- All 9 `ENABLE_REAL_*` flags remain `false` in `PUBLIC_DEMO`.
- `ENABLE_MONETARY_REWARDS_REDEMPTION` and `ENABLE_AUTO_AFFILIATE_PAYOUTS` remain locked `false`.
- Full 4-language (`vi`, `en`, `zh`, `ja`) parity preserved.
- NTrip remains completely independent from NTrip Pro.
