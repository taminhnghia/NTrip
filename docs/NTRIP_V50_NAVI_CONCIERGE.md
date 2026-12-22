# NTrip V5.0.0 — Navi 5.0 Travel Concierge

## Local Rule-Based Engine (`buildNaviPlansV50`)
- Generates 3 transparent tiers: **Budget**, **Balanced**, and **Premium**.
- Explicitly tagged `provider: 'local_rule_based'` and `autoPurchased: false` — never executes live AI calls or automatic bookings.
- Grounds all recommendations in catalog records and explicit budget/preference rules.

## Cloud AI Adapter Boundary (`UNCONFIGURED_NAVI_AI_ADAPTER_V50`)
- Defined in `src/services/v50CloudContracts.ts` with `realEnabled: false`.
- Future live LLM integration requires explicit backend proxy configuration (never exposed client-side API keys).
