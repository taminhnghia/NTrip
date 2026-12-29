# NTRIP V8.0 UNIFIED — DEPENDENCY MATRIX

| Package | NTrip (`7.3.0`) | NTrip Pro (`1.9.2`) | Unified Decision |
|---------|-----------------|---------------------|------------------|
| `react` / `react-dom` | `^19.0.1` | `^19.0.1` | KEEP (exact match) |
| `vite` | `^8.3.0` | `^8.3.0` | KEEP (exact match) |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.3` | `^4.3.3` | KEEP (exact match) |
| `react-router-dom` | `^7.18.8` | `^7.18.8` | KEEP (exact match) |
| `zustand` | `^5.1.0` | `^5.1.0` | KEEP (exact match) |
| `zod` | `^4.6.7` | `^4.6.7` | KEEP (exact match) |
| `lucide-react` | `^0.546.0` | `^0.546.0` | KEEP (exact match) |
| `leaflet` | `^1.9.4` | `^1.9.4` | KEEP (exact match) |
| `maplibre-gl` | `^6.23.1` | Not installed | KEEP (NTrip Smart Map 3.0 primary) |
| `recharts` | Not installed | `^3.11.3` | DEFERRED (zero extra bloat added for V8.0) |
| `vitest` | Not installed (uses `tsx` 41 suites) | `^5.1.2` | KEEP `tsx` runner (reproducible zero-conflict CI) |
| `typescript` | `^7.0.2` | `^7.0.2` | KEEP (exact match) |

Result: **Zero new dependencies installed** — zero lockfile conflict introduced.
