# NTRIP V8.0 UNIFIED — SOURCE CODE AUDIT

## 1. Verified Repository Baselines
| Attribute | NTrip (Canonical) | NTrip Pro (Secondary Source) |
|-----------|-------------------|------------------------------|
| Repository | `https://github.com/taminhnghia/NTrip.git` | `https://github.com/taminhnghia/NTrip-Pro.git` |
| Remote `HEAD` verified | `c2e19d996b84569a00d15de365cd095ef32206d7` | `b9fd21c751d5b16f1ff458fd5ff186810f8d108f` |
| Observed version | `7.3.0` (`ntrip-static-v730`) | `1.9.2` |
| Workspace git status | `/app/applet` has **no `.git` directory** (branch/PR push must be performed from local git checkout) | Shallow-cloned to `/tmp/ntrip-pro` for read-only audit |
| Deployment | `https://ntrip-virid.vercel.app/` | `https://ntrip-pro.vercel.app/` |
| API endpoints | 28 endpoints (`api/v5`, `api/v6`, `api/v7`, + new `api/v8`) | 14 endpoints (`api/ntrip/v1-2`, `api/payments/payos/*`, `api/cron/*`, `api/admin/*`) |
| SQL migrations | 10 migrations (`0001`–`0010`) | 9 migrations (`202612230001`–`202612230009`) |
| Frontend framework | React 19, Vite 8, Tailwind 4, Zustand 5, Zod 4 | React 19, Vite 8, Tailwind 4, Zustand 5, Zod 4 |

## 2. Key Audit Findings
- **Overlapping capabilities**: Both apps had independent marketplace homes, carts, checkout flows, PayOS wrappers, Supabase auth stubs, and multi-industry catalogs.
- **Unique NTrip strengths (KEEP)**: Zero-cost Open Map (MapLibre/OpenFreeMap + Leaflet/OSM + Nominatim/OSRM proxies), 2,462-key 4-locale parity gate, 40 regression test suites, Storefront 360 (`/store/:slug`), Map Commerce 360 (`/map`), selective demo storage purge.
- **Unique NTrip Pro strengths (PORT / MERGE)**: Business Local OS modules (PMS/Room Board/Housekeeping, Kitchen Display/POS, Spa appointments, Fleet operations, Workshop QR check-in), Integration Contract v1.2.0 (12 endpoints, constant-time HMAC webhook check, timestamp skew guard, nonce replay guard, exponential outbox retry & DLQ), 15 industry groups.
- **Conflicts resolved**: Did NOT blindly merge Git histories or run NTrip Pro SQL migrations on NTrip's Supabase project. Instead introduced additive non-destructive migration `0010_ntrip_v80_unified_foundation.sql` and ported v1.2.0 contract + interactive Business OS cleanly into `/src/core/v8/` and `/src/pages/BusinessOSPage.tsx`.
- **Access / environment blocker (honest)**: This container has no `.git` metadata in `/app/applet`, so creating a Git integration branch or opening a pull request on GitHub cannot be executed directly from here. Both original repos and deployments remain preserved intact.
