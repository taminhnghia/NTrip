# NTrip V2.5.0 Universal Search

- **Route**: `/:locale/search` (`src/pages/UniversalSearchPage.tsx`).
- **Service**: `src/services/universalSearchService.ts`.
- **Categories (12)**: `all`, `stay`, `mobility`, `restaurant`, `coffee`, `spa`, `workshop`, `tour`, `ticket`, `combo`, `partner`, `video`.
- **Normalization**: Reuses `resolveCityAlias` and `normalizeVi` from `globalSearchV2.ts` so aliases like `Sài Gòn`, `TP.HCM`, `HCM`, `Dalat`, `Da Lat` resolve consistently.
- **Organic Reasons**: Displays plain-language reasons without leaking internal scoring numbers.
