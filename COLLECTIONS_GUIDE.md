# COLLECTIONS GUIDE — NTrip v1.2.0

Implemented in `src/data/collectionsData.ts` and `src/pages/CollectionsPages.tsx`.

## Design Principle
Curated collections NEVER hardcode arbitrary property IDs. Every collection defines a pure predicate over `Property` attributes so counts and memberships stay strictly accurate as master data grows.

## 15 Curated Collections
1. `private-pool-villas` — `category === 'villa' && amenities.includes('private_pool')`
2. `beachfront-stays` — `amenities.includes('beachfront')`
3. `mountain-mist-retreats` — `amenities.includes('mountain_view')`
4. `glamping-nature` — `category` in `['glamping', 'camping', 'farmstay']`
5. `workation-ready` — `amenities.includes('workation_friendly') && amenities.includes('workspace')`
6. `family-friendly-escapes` — `amenities.includes('family_friendly') && guestCapacity >= 6`
7. `pet-friendly-stays` — `amenities.includes('pet_friendly')`
8. `under-1m-gems` — `basePriceVnd < 1_000_000 && rating >= 4.4`
9. `luxury-resorts` — `category === 'resort' && starRating >= 4`
10. `couple-romantic` — `travelStyles.includes('couples') && rating >= 4.5`
11. `healing-slow-travel` — `travelStyles.includes('healing')`
12. `lake-view-calm` — `amenities.includes('lake_view')`
13. `modern-city-stays` — `amenities.includes('city_view')`
14. `cozy-fireplace-nights` — `amenities.includes('fireplace')`
15. `weekend-group-villas` — `amenities.includes('bbq') && guestCapacity >= 4`

Each collection derives `propertyIds` and `featuredDestinationSlugs` at module load and pairs them with a suggested itinerary and related collection slugs.
