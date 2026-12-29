# NTRIP V8.0 UNIFIED — CAPABILITY MATRIX

| Capability | Source | Classification | Target Module / Route | Status |
|------------|--------|----------------|-----------------------|--------|
| Customer Discovery & Reels | NTrip | KEEP | `/discover`, `/reels`, `/today` | IMPLEMENTED |
| Open Map Commerce 360 | NTrip | KEEP | `/map`, `/api/v7/map/*` | IMPLEMENTED |
| Partner Storefront 360 | NTrip | KEEP | `/store/:slug`, `/partners/:slug` | IMPLEMENTED |
| Smart Trip Planner & Itinerary Map | NTrip | KEEP | `/planner` | IMPLEMENTED |
| Multi-Service Booking & Cart | NTrip | KEEP | `/multi-service`, `/cart`, `/checkout` | IMPLEMENTED |
| Real Supabase Auth & Account Experience | NTrip | KEEP | `/login`, `/register`, `/account/*` | IMPLEMENTED (live env test pending) |
| Voucher HMAC Signing & Verification | NTrip | KEEP | `/api/v5/orders/checkout`, `/api/v7/vouchers/verify` | IMPLEMENTED |
| Business Local OS (PMS, POS/Kitchen, Spa, Fleet, Workshops) | NTrip Pro | PORT | `/business` (`useBusinessOSStore`) | IMPLEMENTED (synthetic preview + live empty guard) |
| Integration Contract v1.2.0 & Webhook/Outbox DLQ | NTrip Pro | PORT | `src/core/v8/ntripOneCore.ts`, `/api/v8/integration/v1-2` | IMPLEMENTED |
| 50 Industries & 100 Business Templates | Both | MERGE | `src/core/v8/industryRegistryV8.ts`, `/unified` | IMPLEMENTED |
| 14-State Booking Machine & Half-Open Concurrency | Both | REFACTOR | `src/core/v8/bookingStateMachineV8.ts` | IMPLEMENTED |
| 6 Languages (`vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419`) | Upgrade | MERGE | `src/core/v8/i18nV8.ts` (core 4 locales keep 2,462-key gate) | PARTIALLY COMPLETE (V8 hubs 6-lang; legacy pages 4-lang) |
| 8 Currencies (BigInt minor-unit math) | Upgrade | MERGE | `src/core/v8/currencyV8.ts` | IMPLEMENTED (display indicative; PayOS VND only) |
| Master Data V1.0 (4 Seed Profiles + 520 Scenarios) | Upgrade | PORT | `src/core/v8/masterDataV8.ts`, `/admin/testing-center` | IMPLEMENTED (authored, not executed against live DB) |
| Commercial Activation Center (24 gates + dry-run) | Upgrade | MERGE | `/admin/commercial-activation` | IMPLEMENTED (activation locked) |
| TIM Ecosystem Connect (12 Connectors) | Both | FUTURE_ADAPTER | `/unified` | CONFIGURATION REQUIRED |
| PayOS Real Payments & Webhooks | NTrip | KEEP | `/api/v5/payments/payos/*` | DISABLED (`ENABLE_REAL_PAYMENTS=false`) |
| NTrip Pro standalone repo / deployment | NTrip Pro | DEPRECATE (post-acceptance) | Preserve until V8.0 live acceptance passes | PRESERVED |
| Legacy duplicate `/map` route (`StaysPage forceMap`) | NTrip | REPLACE | Replaced by `OpenMapExplorerPage` | COMPLETED |
| Hardcoded Google Maps / Mapbox references | Legacy | DEPRECATE | Removed in V7.3.2 | COMPLETED |
