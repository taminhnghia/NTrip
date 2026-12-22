# NTrip V4.5.0 Data Migration

- Persist key `ntrip-v35-store-v1` is bumped to `version: 2` (`V45_SCHEMA_VERSION = 2`).
- `migratePersistedV35ToV45()` preserves all existing orders, ledger entries, partners, catalog services, and saved IDs while backfilling:
  - `catalogRevision: 1` and `isArchived: false` on legacy catalog entries.
  - Empty arrays for `quotes`, `holds`, `maintenanceBlocks`, `referralLinks`, `referralAttributions`, and `personalDayItems`.
  - Default `travelPreferences` object.
- Service worker cache bumped to `ntrip-static-v450`, automatically purging stale `ntrip-*` caches on activation.
