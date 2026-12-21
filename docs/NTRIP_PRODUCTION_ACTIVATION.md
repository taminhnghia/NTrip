# NTrip Production Activation Checklist (Future Stage 3)

Currently **NOT ACTIVE**. NTrip V2.1.0 runs strictly in `PUBLIC_DEMO` mode.

Before flipping any `ENABLE_REAL_*` flag in `PRODUCTION`:
1. Provision real backend API + relational DB + auth (server-side only, never exposed via `VITE_*`).
2. Integrate verified payment gateway webhooks with idempotency keys & refund ledger reconciliation.
3. Replace client-side demo availability/holds with atomic server-side transactions.
4. Enable real email/SMS/push notifications with explicit user opt-in and unsubscribe endpoints.
5. Complete legal review for Terms, Privacy Policy, Tax/VAT invoicing, and partner payouts.
6. Set `VITE_ENABLE_INDEXING=true` and update `public/robots.txt` + `sitemap.xml` only at commercial launch.
