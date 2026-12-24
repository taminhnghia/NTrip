# NTrip — Production Activation Blueprint (`PRODUCTION_ONLY`)

All items below are intentionally **disabled** in `PUBLIC_DEMO` (`CAPABILITY_FLAGS.ENABLE_REAL_* === false` for all 9 flags). NTrip remains completely independent from NTrip Pro.

## Mandatory Prerequisites Before Flipping Any Production Flag
1. **Independent PostgreSQL Database**: Provision dedicated `ntrip_*` tables (schema contracts in `src/services/v50CloudContracts.ts`) with transactional row-level locking for resource holds and append-only ledger writes.
2. **Server-Authoritative API Routes (`/api/v5/*`)**: Move quote issuance, hold locking/expiry, checkout confirmation, cancellation, refund calculation, and commission reversal behind authenticated server endpoints. Never trust client-supplied prices, discounts, or bypass flags.
3. **Authentication & RBAC**: Replace demo profiles with real customer, partner (`Owner`/`Manager`/`Reception`/`Staff`/`Finance`), creator, and admin authentication.
4. **Real Payment Gateway & Reconciliation**: Integrate payment provider webhooks with idempotency keys, signature verification, separate security deposit escrow handling, and automated daily ledger reconciliation.
5. **Notifications & Live Maps**: Configure transactional email/SMS providers and optional live routing/maps APIs via server-side environment variables (never hardcoded keys).
6. **Release Gate Promotion (Current: `5.3.2` `PILOT_CANDIDATE`)**: Verify green GitHub Actions CI (`static_and_unit`, `browser_smoke`, `browser_desktop` Stage A + Stage B, `browser_mobile`, `deployment_verification` on `main`, and `release_gate`) and live production `build-meta.json` health check (`"version": "5.3.2"`, `"environment": "PUBLIC_DEMO"`, and matching 7-char `commit` SHA). Keep hold ownership/conversion guards, cross-provider ownership checks, and server-side CSV formula sanitization enforced.
