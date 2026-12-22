# NTrip V5.0.0 — API Contracts (`API_CONTRACTS_V50`)

**Status:** `CONTRACT_ONLY_PUBLIC_DEMO` (no live backend endpoints enabled in `PUBLIC_DEMO`).

| Domain | Method | Path | Idempotency | Auth | Status |
|---|---|---|---|---|---|
| `auth` | `POST` | `/api/v5/auth/session` | No | No | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `catalog` | `GET` | `/api/v5/catalog` | No | No | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `availability` | `POST` | `/api/v5/availability/check` | No | No | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `quote` | `POST` | `/api/v5/quotes` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `hold` | `POST` | `/api/v5/holds` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `hold` | `POST` | `/api/v5/holds/replace` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `checkout` | `POST` | `/api/v5/orders/checkout` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `booking` | `GET` | `/api/v5/orders/:masterOrderId` | No | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `cancellation` | `POST` | `/api/v5/sub-orders/:subOrderId/cancel` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `refund` | `POST` | `/api/v5/refunds/:refundId/complete` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `partner` | `POST` | `/api/v5/partner/services` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `partner` | `POST` | `/api/v5/partner/maintenance-blocks` | Yes | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |
| `creator` | `GET` | `/api/v5/creator/attributions` | No | Yes | `CONTRACT_ONLY_PUBLIC_DEMO` |

Source of truth: `src/services/v50CloudContracts.ts`.
