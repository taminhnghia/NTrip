# NTrip V2.5.0 Map & Nearby Discovery

- **Nearby Discovery Component**: `src/components/property/DiscoverAroundHotel.tsx`, mounted on `PropertyDetailPage`.
- Surfaces nearby seeded cafes, restaurants, spas, vehicle rentals, and workshops within the same destination with direct `[Đặt dịch vụ]` and `[Lịch trình]` actions.
- Explicitly distinguishes straight-line/area proximity from live road navigation.
- Does **not** auto-prompt for browser GPS permission on load.
