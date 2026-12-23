# NTrip V5.1.0 — Storefront & Customer Journey Integration

## Integrated Into Real Customer Routes (Outside `/v5`)
- **Accommodation (`PropertyDetailPage.tsx`)**: Mounts `StayBookingWidget` (with `RoomTimeline24h`), `PropertyServicesSection`, `CrossSellSection`, `DiscoverAroundHotel`, and `RelatedReelsSection`.
- **Cafe, Restaurant & Wellness (`LocalServicesPages.tsx`)**: `VenueDetailPage` renders `IndustryStorefrontView` tailored to `cafe`, `restaurant`, or `spa`.
- **Local Retail (`LocalServicesPages.tsx`)**: `LocalProductDetailPage` renders `IndustryStorefrontView` (`local_retail`).
- **Mobility Rentals (`RentalsTransfersPages.tsx`)**: `RentalDetailPage` renders `IndustryStorefrontView` (`vehicle_rental`).
- **Transfers (`RentalsTransfersPages.tsx`)**: `TransferDetailPage` integrates `MOBILITY_ROUTES_V50` and `calculateMobilityPlanV50` showing route-specific durations and separate outbound/return legs for round-trip bookings.
- **Customer Experience Center (`ExperienceCenterPage.tsx`)**: Deduplicates unified orders by ID, surfaces Gift & Experience Passes (`giftPasses`) and Group Plans (`groupTrips`), and displays an explicit `PUBLIC_DEMO` local account notice.
- **Navigation (`AppLayout.tsx`)**: Separates Partner/Creator/Affiliate/Concierge/Admin/Diagnostics/`/v5` under **Operator & diagnostics** in the footer, and streamlines mobile bottom navigation to 5 consumer tabs (**Discover**, **Nearby**, **Plan**, **Bookings**, **Account**).
