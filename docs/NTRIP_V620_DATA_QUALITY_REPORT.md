# NTrip V6.2.0 — Data Quality Report

Verified via `npm run check:data` (`scripts/validate-data-quality.ts`).

| Quality Check | Result | Details |
| --- | --- | --- |
| Exact target counts (11 datasets) | `PASS` | 50 destinations + 2,450 catalog records match `ECOSYSTEM_TARGET_COUNTS`. |
| Unique IDs and slugs | `PASS` | 0 duplicates across destinations and all 2,450 catalog items. |
| Destination foreign key integrity | `PASS` | Every catalog item references a valid generated destination slug. |
| WGS-84 & Vietnam coordinate bounds | `PASS` | All 50 destinations and 2,450 items fall strictly within Vietnam bounds. |
| Integer non-negative VND pricing | `PASS` | 0 floats, 0 NaNs, 0 negative prices. |
| Valid capacity & opening hours (`HH:MM-HH:MM`) | `PASS` | 0 invalid schedules or zero-capacity records. |
| 4-locale titles (`vi`, `en`, `zh`, `ja`) | `PASS` | 100% populated across destinations and catalog items. |
| Verified local media paths (`/public/images/*`) | `PASS` | Every referenced image file exists on disk under `public/`. |
| Honest demo/media disclosure | `PASS` | 100% flagged `isDemo: true` and `mediaDisclaimer: 'illustrative_demo_media'`. |
| Determinism across repeated runs | `PASS` | Verified by `V620-17` with seed `20260620`. |
