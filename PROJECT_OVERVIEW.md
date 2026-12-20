# NTrip Project Overview & Architecture

## Vision
NTrip connects travellers with short-term stays, local experiences, food, coffee, transportation, and travel creators along the journey: **Discover → Watch → Plan → Compare → Book → Experience → Share**.

## Layer Separation
- `src/config/`: Theme tokens, brand flags, verified local media paths.
- `src/types/`: Domain TypeScript models.
- `src/locales/`: `vi`, `en`, `zh`, `ja` dictionaries with parity checker.
- `src/data/`: 30 Vietnam destinations, deterministic 60-property / 180-room seed generator, deals, reels, experiences, guides.
- `src/services/`: Currency conversion, booking pricing/voucher math, Navi deterministic AI engine, RBAC matrix.
- `src/repositories/`: Local search & filtering repository.
- `src/adapters/`: Future production interfaces (`DatabaseAdapter`, `AuthProviderAdapter`, `PaymentProviderAdapter`, `AIProviderAdapter`, `VideoDeliveryAdapter`, `MapProviderAdapter`, `NTripProApiAdapter`).
- `src/stores/`: Persisted Zustand store (`localStorage`).
- `src/layouts/`, `src/components/`, `src/pages/`: Clean presentation modules.

## Feature Status Matrix
- **Implemented (Demo Local)**: Routing, i18n (4 languages), multi-currency (4 currencies), Homepage, 30 destinations, 60 seeded properties / 180 rooms, search/filters/sorting, Grid/List/SVG Demo Map, Property Detail & Lightbox, Wishlist, Compare, Simulated Booking & Cancellation, NTrip Reels image previews, Navi AI local engine, Trip Planner, Partner Application form, Account/Role switcher, PWA manifest + offline page.
- **Simulated / Preview Only**: Real payment gateways, video streaming delivery, live maps SDK, live LLM API, host messaging backend, Creator Studio uploads, Affiliate payouts, NTrip Pro redirect.
