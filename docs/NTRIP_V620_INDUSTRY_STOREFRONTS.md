# NTrip V6.2.0 — Industry Storefronts

## Storefront Upgrades Implemented
- **Media Gallery & Lightbox** (`src/components/marketplace/MediaGalleryLightbox.tsx`): Cover image, thumbnail strip, keyboard shortcuts (`ArrowLeft`/`ArrowRight`/`Escape`), honest `"Illustrative demo media"` caption.
- **Directory Filtering & Map Toggle** (`VenuesListPage` in `src/pages/LocalServicesPages.tsx`): Destination filter, Rainy-day filter, Instant Confirmation filter, and List / Map toggle powered by `NTripSmartMapCanvas`.
- **Coffee Detail Storefront**: Live drink customizer wired to `validateAndPriceMenuLine` using stable option IDs (`sizeId`, `milkOptionId`, `toppingIds`), transparent 0% menu markup, link to full digital menu (`/coffee/:slug/menu`), external directions link.
- **Restaurant Detail Storefront**: Live table availability check wired to `findAvailableDiningTable` checking opening hours and party capacity, rule-based pricing, link to full reservation flow (`/restaurants/:slug/menu`).
- **Wellness Detail Storefront**: Live staff + room + requiredEquipment scheduler wired to `checkSpaAppointmentAvailability` with midnight-safe prep/cleanup buffers, rule-based pricing & deposit split, link to full spa scheduler (`/wellness/:slug/treatments`).
- **Local Products Storefront**: Multi-image gallery, explicit `outOfStock` checkout disable guard, pickup vs. local delivery toggle (+25,000 VND demo delivery fee), rule-based service fee.
- **Packages Storefront**: Multi-image gallery, included items breakdown, standalone savings display, `per_package` pricing via Business Rule Registry.

All existing route paths and E2E selectors (`venue-add-cart-btn`, `venue-book-now-btn`) remain preserved.
