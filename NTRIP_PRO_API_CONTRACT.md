# NTrip Pro API Contract & Production Checklist

## NTrip Pro Partner API (Future REST v1)
- `POST /api/v1/partner-applications` — submit partner onboarding request from NTrip web app.
- `GET /api/v1/properties/:propertyId/availability` — authoritative real-time room inventory check before booking confirmation.
- `POST /api/v1/bookings/sync` — push confirmed reservation webhooks to NTrip Pro PMS.

## Production Checklist
1. Move authentication, RBAC checks, and booking inventory locking to a transactional server backend (PostgreSQL / Supabase).
2. Integrate verified payment provider with signed webhook verification.
3. Replace demo FX rates with cached server-side exchange rates including timestamps.
4. Connect `VideoDeliveryAdapter` (e.g., Mux / Cloudflare Stream) and `MapProviderAdapter`.
5. Wire Navi AI to server-side Gemini API proxy route when live AI is enabled.
6. Set `VITE_ENABLE_INDEXING="true"` and publish verified structured data only after replacing demo inventory.
