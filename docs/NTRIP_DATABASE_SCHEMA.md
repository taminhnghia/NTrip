# NTrip V5.6 — Database Schema (Supabase / PostgreSQL)

Independent NTrip database (`supabase/migrations/`):

- **`0001_ntrip_core_schema.sql`**: Core marketplace schema covering `ntrip_users`, `ntrip_saved_travelers`, `ntrip_organizations`, `ntrip_partner_members`, `ntrip_branches`, vertical catalog tables (`properties`, `rooms`, `tours`, `vehicles`, `restaurants`, `spa_services`, `workshops`), `ntrip_service_variants`, `ntrip_inventory_resources`, `ntrip_resource_blocks` (with GiST exclusion constraint `ex_ntrip_no_overlap_blocks`), `ntrip_quotes`, `ntrip_holds`, `ntrip_master_orders`, `ntrip_sub_orders`, `ntrip_booking_items`, `ntrip_payments`, `ntrip_payment_webhook_events`, `ntrip_refunds`, `ntrip_ledger_entries` (append-only trigger), `ntrip_commissions`, `ntrip_settlements`, `ntrip_reviews`, `ntrip_notifications`, and `ntrip_audit_logs` (append-only trigger).
- **`0002_ntrip_rls_and_transactions.sql`**: Least-privilege RLS policies across 20 tables + atomic PL/pgSQL RPCs `ntrip_expire_stale_holds` and `ntrip_create_hold_atomic` (`SELECT ... FOR UPDATE`).
- **`0003_ntrip_seed_dev_only.sql`**: Production-guarded non-prod seed marker (aborts if `environment = 'production'`).
- **`0004_ntrip_v56_storage_and_workflows.sql`**: Supabase Storage buckets (`ntrip-avatars`, `ntrip-partner-media`, `ntrip-vouchers`), `ntrip_saved_destinations`, `ntrip_notification_preferences`, `ntrip_disputes`, `ntrip_promotions`, `ntrip_payment_fees`, RLS policies, and atomic idempotent webhook RPC `ntrip_record_payment_webhook_atomic`.

All monetary VND columns are `BIGINT` with non-negative `CHECK` constraints (zero floating-point columns).
