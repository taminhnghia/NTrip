# NTrip V5.0.0 — Database Design (Cloud-Ready, Independent)

**Status:** `PRODUCTION_ONLY` (contracts defined in `src/services/v50CloudContracts.ts`; runtime runs on browser-local `createLocalRepositorySetV50` in `PUBLIC_DEMO` mode).

## 22 Independent PostgreSQL Tables (`POSTGRES_TABLES_V50`)
All tables belong exclusively to NTrip and remain completely separate from NTrip Pro:

1. `ntrip_customers`
2. `ntrip_partners`
3. `ntrip_branches`
4. `ntrip_catalog_services`
5. `ntrip_resources`
6. `ntrip_resource_blocks`
7. `ntrip_maintenance_blocks`
8. `ntrip_quotes`
9. `ntrip_holds`
10. `ntrip_carts`
11. `ntrip_master_orders`
12. `ntrip_sub_orders`
13. `ntrip_booking_items`
14. `ntrip_payments`
15. `ntrip_refunds`
16. `ntrip_ledger_entries`
17. `ntrip_commissions`
18. `ntrip_promotions`
19. `ntrip_gift_passes`
20. `ntrip_referral_links`
21. `ntrip_referral_attributions`
22. `ntrip_audit_events`

See `src/services/v50CloudContracts.ts` for the canonical `POSTGRES_TABLES_V50` tuple and `createLocalRepositorySetV50` adapter factory.
