# DATA MODEL — NTrip v1.2.0

Key TypeScript interfaces are defined in `src/types/index.ts`.

## Core Entities
- **Destination**: 30 records across 4 regions (`north`, `central`, `highlands`, `south`).
- **Property**: 105 distinct records with `description`, `knowBeforeYouBook`, 3 `RoomType` entries each (315 rooms total), `amenities` (including `lake_view`, `city_view`, `family_friendly`, `workation_friendly`), and 3 structured `ReviewItem` records.
- **ReviewItem**: Includes `categories` (`cleanliness`, `location`, `service`, `comfort`, `facilities`, `value`, `accuracy`), `originalLanguage`, `travellerType` (`family`, `couple`, `solo`, `group`), `sourceType` (`demo`, `partner`, `sponsored_creator`, `verified_booking`), `hasPhoto`, `hasVideo`.
- **KnowBeforeYouBook**: `roadAccess`, `parkingRestriction`, `stairsCount`, `elevatorAvailable`, `poolType`, `quietHours`, `partyRestriction`, `checkInRequirement`, `securityDepositVnd`, `childFriendly`, `petAllowed`, `smokingAllowed`, optional `constructionNotice` & `accessibilityLimit`.
- **InventoryHold**: Extended with `checkoutIdentity` for strict session ownership checks during confirmation.
- **DemoBooking**: Immutable `priceSnapshot`, `checkoutIdentity`, `holdId`, `idempotencyKey`, normalized `allocations`, `childAges`, `timeline`.
- **VoucherEvaluation**: Single authoritative evaluation shape (`eligible`, `applied`, `reason`, `eligibleSubtotalVnd`, `appliedVoucherDiscountVnd`, `stackingDecision`, `finalPayableVnd`).
- **TravelDNA**: `companion`, `environments[]`, `budgetTier`, `customMaxBudgetVnd?`, `activities[]`, `accommodationStyles[]`, `tripDuration`, `completedAt`.
- **RecommendationResult**: `property`, `matchScore` (0–100), `matchingFactors[]`, `unmatchedFactors[]`, `explanation`, `available`, `quote`.
- **CuratedCollection**: Dynamic `propertyIds[]` and `featuredDestinationSlugs[]` derived from real property predicates, plus `suggestedItinerary` and `relatedCollectionSlugs`.
- **WishlistCollection**: `id`, `name`, `isDefault`, `propertyIds[]`, `notes: Record<string, string>`, `createdAt`, `updatedAt`.
- **DestinationGuide**: Best season, ideal durations, coffee spots, experiences, 2/3/5-day `DestinationDayPlan[]`, FAQs, related slugs.
- **HomepageSectionConfig**: Declarative config for the 20 homepage sections.

## Customer Marketplace Entities (`src/types/marketplace.ts`)
- **PartnerSupplier**: Demo supplier metadata with `isDemoPartner: true` and `verifiedPartnership: false`.
- **TourItem / TourDepartureSlot / TourReservationRecord**: Scheduled tours/experiences with slot capacity, adult/child/infant pricing, and `INSTANT` vs `SUPPLIER_CONFIRMATION`.
- **TicketItem / TicketOption / ElectronicDemoVoucher**: `TIMED_ENTRY`, `DATE_SPECIFIC`, and `OPEN_DATE` passes issuing deterministic demo QR vouchers stamped `isDemoInvalidForRealEntry: true`.
- **VehicleItem / VehicleMaintenanceBlock / VehicleReservationRecord**: Fleet records with `turnaroundBufferMinutes`, maintenance blocks, separated `securityDepositVnd`, and timestamp intervals `[startIso, endIso]`.
- **TransferItem**: Airport/intercity/hourly rides with passenger/luggage caps and night surcharge.
- **LocalVenueItem / LocalProductItem / TravelPackageItem**: Dining, coffee, spa, specialty products, and multi-service bundles.
- **SmartCartItem / TimeConflictWarning / TravelOrder / ChildReservation**: Multi-service cart and order records supporting independent child reservation cancellation and honest `PARTIALLY_PENDING` / `PARTIALLY_CANCELLED` states.
