# NTrip V5.2.0 — Partner Operations Readiness

- **Portal Route**: `/:locale/partner` (kept clearly under operator tools in footer navigation, separated from consumer bottom nav).
- **Onboarding & Operations**:
  - Onboarding form registers demo partners into `demoPartners` and `partnerApplications`.
  - Operations tab exposes role selector (`Owner`, `Manager`, `Reception`, `Staff`, `Finance`), incoming sub-order workflow (`Accept`, `Reject`, `Complete`), live inventory capacity editor, maintenance block scheduler, and referral link creation.
- **Safety**: All partner records and payout metrics are simulated locally (`PUBLIC_DEMO`). Multi-tenant RBAC authentication is `PRODUCTION_ONLY`.
