# NTrip Pro Integration Contracts (V1.5.0)

Source: `src/integrations/ntripProContracts.ts` (`schemaVersion: '1.5.0'`)

Defines 12 repository adapter interfaces and 18 `NTripProEventType` event envelopes so the customer-facing NTrip client can swap DEMO local stores for NTrip Pro backend services without refactoring UI or pricing/ledger engines:
- Booking, inventory/hold, dynamic pricing, financial ledger, refund, cancellation policy, property capabilities, availability timeline, smart-lock access, notification, audit log, and review adapters.
- In DEMO mode (`VITE_APP_MODE=DEMO`), all adapters remain local simulations with zero external API keys required.
