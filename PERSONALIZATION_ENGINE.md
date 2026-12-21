# PERSONALIZATION ENGINE — NTrip v1.2.0

Implemented in `src/services/recommendationService.ts` and `src/pages/TravelDNAPage.tsx`.

## Travel DNA Profile
Users can optionally complete or skip a 6-step survey stored locally (`useNTripStore.travelDNA`):
1. Companion (`solo`, `couple`, `family`, `friends`, `workation`)
2. Environments (`beach`, `mountain`, `city`, `nature`, `lake`, `heritage`)
3. Nightly Budget Tier (`value` < 1M, `mid` ≤ 2.2M, `upscale` ≤ 4.5M, `luxury` ≤ 25M VND)
4. Activities (`relax`, `food`, `coffee`, `culture`, `adventure`, `photography`, `wellness`)
5. Accommodation Styles (`PropertyCategory[]`)
6. Trip Duration (`weekend`, `short_3_4`, `week`, `flexible`)

## Deterministic Scoring (0–100)
`getRecommendations` evaluates every active property strictly against real data:
- **Availability Check**: Runs `checkAvailability` and `calculatePriceQuote` for the active dates/guests. When `requireAvailable: true`, sold-out or invalid stays are excluded. When `false`, unavailable stays are capped at score `39`.
- **Scoring Weights**:
  - Baseline active quality: `40`
  - Rating bonus (`>= 4.7`: `+12`, `>= 4.4`: `+6`)
  - Companion match (`+14`)
  - Environment amenity/destination match (`+8` per hit, max `+16`)
  - Budget compatibility (`+14` within tier, `+6` within 1.25×, `-10` above)
  - Accommodation category match (`+10`)
  - Activity affinity (`+8`)
  - Browsing/wishlist destination affinity (`+8`), saved stay (`+4`), preferred destination (`+10`)
  - Low capacity penalty (`-25`)
- **Output**: Returns `matchScore`, `matchingFactors`, `unmatchedFactors`, grounded `explanation`, `available`, and `quote`. Identical inputs always yield identical order and scores.
