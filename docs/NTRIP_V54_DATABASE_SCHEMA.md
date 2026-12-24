# NTrip V5.4 — Database Schema (Supabase / PostgreSQL)

Independent database project (never shared with NTrip Pro). Located in `supabase/migrations/`:

1. **`0001_ntrip_core_schema.sql`** — Extensions (`pgcrypto`, `btree_gist`), `ntrip_system_config`, `ntrip_role` enum, and core tables:
   - Identity: `ntrip_users`, `ntrip_saved_travelers`
   - Organizations: `ntrip_organizations`, `ntrip_partner_members`, `ntrip_branches`
   - Catalog verticals: `ntrip_properties`, `ntrip_rooms`, `ntrip_tours`, `ntrip_vehicles`, `ntrip_restaurants`, `ntrip_spa_services`, `ntrip_workshops`, `ntrip_service_variants`
   - Inventory & overlap protection: `ntrip_inventory_resources`, `ntrip_resource_blocks` with GiST exclusion constraint `ex_ntrip_no_overlap_blocks` on `(resource_id, time_range)` where `status IN ('ACTIVE', 'CONFIRMED')`
   - Commerce: `ntrip_quotes`, `ntrip_holds`, `ntrip_master_orders`, `ntrip_sub_orders`, `ntrip_booking_items`
   - Payments & Finance: `ntrip_payments`, `ntrip_payment_webhook_events`, `ntrip_refunds`, `ntrip_ledger_entries` (append-only trigger `trg_ntrip_ledger_immutable`), `ntrip_commissions`, `ntrip_settlements`
   - Governance: `ntrip_reviews`, `ntrip_notifications`, `ntrip_audit_logs` (append-only trigger `trg_ntrip_audit_immutable`)
   - Monetary discipline: all VND columns are `BIGINT` with `>= 0` `CHECK` constraints (zero floating-point columns).
2. **`0002_ntrip_rls_and_transactions.sql`** — Row-Level Security enabled across 20 tenant/user/financial tables (`customer` owns own rows, `partner` scoped to `ntrip_is_org_member()`, `finance`/`admin` audited read) plus atomic PL/pgSQL RPCs `ntrip_expire_stale_holds` and `ntrip_create_hold_atomic` (`SELECT ... FOR UPDATE`).
3. **`0003_ntrip_seed_dev_only.sql`** — Guarded script raising an exception if `ntrip_system_config.environment = 'production'`.

**Live DB Verification**: `BLOCKED` (no `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` provisioned in this workspace).
