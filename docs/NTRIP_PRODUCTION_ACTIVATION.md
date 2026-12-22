# NTrip — Production Activation Checklist (Currently Disabled)

Operating mode remains **`PUBLIC_DEMO`**. All 9 real capability flags stay `false` until explicitly approved:
- `ENABLE_REAL_PAYMENTS`
- `ENABLE_REAL_AUTH`
- `ENABLE_REAL_DATABASE`
- `ENABLE_REAL_AI`
- `ENABLE_REAL_VIDEO_STREAMING`
- `ENABLE_REAL_MAPS`
- `ENABLE_REAL_EMAIL`
- `ENABLE_REAL_SMS`
- `ENABLE_REAL_PUSH`

Before enabling commercial production:
1. Move `unifiedCatalog`, `resourceInventory`, `resourceBlocks`, `ledgerEntries`, `commissionLedger`, and `refundRecords` behind a transactional server database with row-level locking.
2. Connect verified payment gateway webhooks and idempotent refund execution.
3. Enable real authentication and RBAC for Customer, Partner, and Admin portals.
4. Keep NTrip completely independent from NTrip Pro unless an opt-in integration contract is approved.
5. Provision the 22 independent `ntrip_*` PostgreSQL tables (`docs/NTRIP_V50_DATABASE_DESIGN.md`) and implement the 13 `/api/v5/*` endpoints (`docs/NTRIP_V50_API_CONTRACTS.md`) behind the `CloudRepositorySetV50` interface.
6. Replace all 13 `UNCONFIGURED_SERVER_ADAPTERS_V50` entries and `UNCONFIGURED_NAVI_AI_ADAPTER_V50` only after server-side secrets, rate limiting, and audit verification are complete.

