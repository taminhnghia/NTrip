# NTrip V5.0.0 — Security & Privacy Boundaries

## Operating Mode (`PUBLIC_DEMO`)
- All persistence is browser-local (`localStorage` via `safeStorage` with per-key memory fallback).
- Zero hardcoded API keys, secrets, payment credentials, or private tokens exist in client code.
- All 9 `ENABLE_REAL_*` flags and all 13 server adapter descriptors (`UNCONFIGURED_SERVER_ADAPTERS_V50`) remain `false`.
- `UNCONFIGURED_NAVI_AI_ADAPTER_V50` has `realEnabled: false`.

## Known Demo Limitations
- Demo customer sign-in (`signInDemoCustomer` / `signOutDemoCustomer`) is a local profile switcher — **not** cryptographic authentication.
- Demo Gift & Experience Passes carry zero real stored-value liability.
- Demo QR vouchers are stamped `DEMO · NOT VALID FOR ENTRY`.
- Server-side RBAC, CSRF/session security, rate limiting, audit immutability, payment webhook signature verification, and PII encryption at rest are required before commercial activation (`PRODUCTION_ONLY`).
