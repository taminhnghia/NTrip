import type { Property, SearchState } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { matchesSearch } from '@/utils/text';
import { getDiscountedNightlyPrice } from '@/services/pricingService';

export function searchPropertiesLocal(filters: Partial<SearchState>, source: Property[] = PROPERTIES): Property[] {
  const destQuery = (filters.destination || '').trim();
  const minGuests = (filters.adults ?? 1) + (filters.children ?? 0);

  const filtered = source.filter((prop) => {
    if (destQuery) {
      const dest = DESTINATIONS.find((d) => d.slug === prop.destinationSlug);
      const searchable = [
        prop.name.vi, prop.name.en, prop.name.zh, prop.name.ja,
        prop.destinationSlug,
        dest?.name.vi ?? '', dest?.name.en ?? '', dest?.name.zh ?? '', dest?.name.ja ?? '',
        ...(dest?.aliases ?? []),
      ].join(' ');
      if (!matchesSearch(searchable, destQuery)) return false;
    }

    if (prop.guestCapacity < minGuests) return false;

    if (filters.categories && filters.categories.length > 0 && !filters.categories.includes(prop.category)) {
      return false;
    }

    if (filters.amenities && filters.amenities.length > 0) {
      if (!filters.amenities.every((a) => prop.amenities.includes(a))) return false;
    }

    const effPrice = getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent);
    if (filters.minPriceVnd && effPrice < filters.minPriceVnd) return false;
    if (filters.maxPriceVnd && filters.maxPriceVnd > 0 && effPrice > filters.maxPriceVnd) return false;

    if (filters.minRating && prop.rating < filters.minRating) return false;
    if (filters.minBedrooms && prop.bedroomCount < filters.minBedrooms) return false;
    if (filters.maxDistanceKm && filters.maxDistanceKm > 0 && prop.distanceToCenterKm > filters.maxDistanceKm) return false;
    if (filters.hasVideoOnly && !prop.hasVideo) return false;
    if (filters.freeCancellationOnly && !prop.freeCancellation) return false;
    if (filters.instantBookingOnly && !prop.instantBooking) return false;

    return true;
  });

  switch (filters.sortBy) {
    case 'price_asc':
      return [...filtered].sort(
        (a, b) =>
          getDiscountedNightlyPrice(a.basePriceVnd, a.discountPercent) -
          getDiscountedNightlyPrice(b.basePriceVnd, b.discountPercent)
      );
    case 'price_desc':
      return [...filtered].sort(
        (a, b) =>
          getDiscountedNightlyPrice(b.basePriceVnd, b.discountPercent) -
          getDiscountedNightlyPrice(a.basePriceVnd, a.discountPercent)
      );
    case 'rating_desc':
      return [...filtered].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    case 'reviews_desc':
      return [...filtered].sort((a, b) => b.reviewCount - a.reviewCount);
    case 'discount_desc':
      return [...filtered].sort((a, b) => b.discountPercent - a.discountPercent);
    default:
      return [...filtered].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.rating - a.rating);
  }
}

export function getPropertyBySlug(slug: string): Property | undefined {
  return PROPERTIES.find((p) => p.slug === slug);
}

export function getPropertyById(id: string): Property | undefined {
  return PROPERTIES.find((p) => p.id === id);
}
