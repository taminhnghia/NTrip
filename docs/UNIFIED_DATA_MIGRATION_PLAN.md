# NTRIP V8.0 UNIFIED — NON-DESTRUCTIVE DATA MIGRATION PLAN

## 1. Guiding Rules
- Canonical Supabase project: `owocufgyidzxssqkwyad` (54 existing tables at baseline).
- **Never** execute all migrations from both `NTrip` and `NTrip-Pro` blindly.
- **Never** drop tables, truncate live records, or expose service-role keys.

## 2. Migration Sequence (Canonical NTrip)
1. `0001`–`0007`: Previously applied baseline core schema & commercial ops (skip dev-only `0003` on Production).
2. `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` (**Required**): Locks 4 RPCs to `service_role`, adds `ntrip_guard_user_role_insert`, hardens `users_update_own` RLS.
3. `0009_ntrip_v732_open_map_postgis_optional.sql` (**Optional**): Safely checks `pg_available_extensions` for PostGIS.
4. `0010_ntrip_v80_unified_foundation.sql` (**New V8.0 Additive**): Creates `ntrip_organizations`, `ntrip_branches`, `ntrip_business_templates`, `ntrip_integration_outbox`, `ntrip_integration_inbox` with `data_provenance` (`SYNTHETIC_EXPERIENCE`, `LIVE_PILOT`, `COMMERCIAL`) and RLS enabled by default.

## 3. Rollback Strategy
- `0010` creates only new `ntrip_*` tables — zero mutations to existing 54 tables.
- Always take a Supabase backup snapshot before applying `0008` and `0010`.
- Rollback on failure simply leaves existing tables untouched and keeps `ENABLE_REAL_PAYMENTS=false`.
