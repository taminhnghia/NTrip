# NTrip V5.0.0 — Regression Audit (V4.5 → V5.0)

**Baseline:** `4.5.0` → **Target:** `5.0.0` (`PUBLIC_DEMO`, `all ENABLE_REAL_* = false`)

## Traceability Matrix: Confirmed V4.5 Defects Repaired in V5.0

| ID | V4.5 Finding | V5.0 Fix | Module | Regression Test |
|---|---|---|---|---|
| REG-01 | `replaceHoldForQuote` released `oldHoldId` before validating whether replacement hold succeeded | Made replacement hold strictly atomic: validates replacement against active blocks excluding `oldHoldId` before releasing `oldHoldId` | `src/stores/useNTripV35Store.ts` | `V5-T05` |
| REG-02 | `submitStructuredOrder` accepted optional `requireQuoteAndHold` bypass flag | Introduced `submitAuthoritativeOrderV50` with zero optional bypass flags; always requires active quote & hold binding | `src/stores/useNTripV35Store.ts`, `src/pages/MultiServicePage.tsx` | `V5-T01`, `V5-T02`, `V5-T03`, `V5-T04` |
| REG-03 | Incomplete quote/hold binding validation across session, intent, guest index, mandatory resources, and catalog revision | `validateQuoteHoldBindingV50` enforces `sessionId`, `checkoutIntentId`, `guestCount`, `guestIndex < guestCount`, partial mandatory resource groups, item-for-item parity, and stale `catalogRevision` | `src/services/v50SuperCoreService.ts` | `V5-T03`, `V5-T04`, `V5-T06`, `V5-T07`, `V5-T08` |
| REG-04 | Floating-point / zeroed fallback pricing on invalid inputs | `calculateAuthoritativePricingV50` rejects `NaN`, negative, fractional, and unsafe integer inputs; allocates discounts via exact `BigInt` math | `src/services/v50SuperCoreService.ts` | `V5-T10`, `V5-T11`, `V5-T12`, `V5-T13` |
| REG-05 | Hardcoded 45m airport transfer duration and single-leg round-trip math | `MOBILITY_ROUTES_V50` uses distinct durations (40m / 35m / 55m); `calculateMobilityPlanV50` splits round-trip into 2 legs with separate pickup & return operating hours | `src/services/v50SuperCoreService.ts` | `V5-T19`, `V5-T20`, `V5-T21` |
| REG-06 | Uploaded prompt file left in `public/assets/aistudio/` | Deleted temporary prompt asset prior to release gate verification | `public/assets/aistudio/` | `V5-T40`, `V4.5 T50`, `V4.0 TEST 30` |

## Compatibility Guarantees
- All existing V1.x–V4.5 routes, persisted customer records (`schemaVersion: 3` migration), localization (`vi`/`en`/`zh`/`ja`), and currency preferences (`VND`/`USD`/`CNY`/`JPY`) are preserved.
- NTrip remains strictly independent from NTrip Pro; zero changes made to NTrip Pro.
