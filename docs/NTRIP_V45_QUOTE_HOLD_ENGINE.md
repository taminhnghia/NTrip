# NTrip V4.5.0 Quote & Hold Engine

- **Default TTLs**: Quotes expire after **15 minutes** (`DEFAULT_QUOTE_TTL_MS`); resource holds expire after **10 minutes** (`DEFAULT_HOLD_TTL_MS`).
- **Lifecycle**: `issueQuote()` snapshots prices, quantities (strict integers), `guestIndex`, mandatory resources, `catalogRevision`, and proportional discounts. `createHoldForQuote()` checks active blocks, maintenance windows, branch ownership, and provider ownership before placing temporary `HOLD` blocks.
- **Strict Enforcement**: When `requireQuoteAndHold: true` (enabled in `MultiServicePage`), `submitStructuredOrder()` rejects missing/expired/converted/superseded quotes, altered totals, unpublished/archived services, stale `catalogRevision`, and expired/mismatched holds without mutating store state.
- **No Silent Regeneration**: If a locked quote expires in the UI, checkout fails explicitly instead of silently issuing a replacement quote.
