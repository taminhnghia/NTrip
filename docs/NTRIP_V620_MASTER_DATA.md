# NTrip V6.2.0 — Master Data Generator

Source: `src/data/ecosystemGeneratorV62.ts` (deterministic Mulberry32 PRNG, default seed `20260620`).

Design choice: Generated deterministically on demand instead of bundling megabytes of static JSON, keeping initial JS bundle compact while guaranteeing reproducible IDs, slugs, foreign keys, and paginated queries (`queryEcosystemCatalog`).

## Verified Target Counts (`npm run check:data`)

| Dataset | Count | Pricing Unit |
| --- | ---: | --- |
| Destinations | 50 | — |
| Coffee | 300 | `per_item` |
| Restaurants | 300 | `per_table` |
| Wellness | 200 | `per_session` |
| Stays | 400 | `per_night` |
| Tours | 200 | `per_person` |
| Mobility | 150 | `per_vehicle` |
| Workshops | 100 | `per_person` |
| Tickets | 150 | `per_person` |
| Local Products | 500 | `per_quantity` |
| Packages | 100 | `per_package` |
| **Total Catalog Items** | **2,450** | — |

## Honesty & Media Disclosures
- Every destination and catalog record sets `isDemo: true`.
- Every catalog record sets `mediaDisclaimer: 'illustrative_demo_media'` and references verified existing files under `/public/images/`.
- Zero fabricated verified-business claims, fake real-world reviews, or synthetic personal data.
