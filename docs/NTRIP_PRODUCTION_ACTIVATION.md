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
