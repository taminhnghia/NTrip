import { addDays, isValid, parseISO } from 'date-fns';
import type {
  AvailabilityResult,
  BudgetMode,
  DemoBooking,
  InventoryHold,
  PriceQuote,
  Property,
  RoomCombination,
  RoomInventory,
  SearchState,
} from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { matchesSearch } from '@/utils/text';
import { formatIsoDate, validateDateRange } from '@/utils/date';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { buildInitialInventoryMap, checkAvailability } from '@/services/availabilityService';
import { findRoomCombinations } from '@/services/roomCombinationService';

export interface SearchResultItem {
  property: Property;
  available: boolean;
  availabilityResult: AvailabilityResult | null;
  bestCombination: RoomCombination | null;
  quote: PriceQuote | null;
  effectiveComparePrice: number;
  suitabilityScore: number;
}

export interface SmartAlternativeGroup {
  reason: 'shifted_dates' | 'relaxed_budget' | 'relaxed_amenities' | 'nearby_destination';
  summaryDetail: string;
  patch: Partial<SearchState>;
  items: SearchResultItem[];
}

export interface FlexibleDateOption {
  checkIn: string;
  checkOut: string;
  nights: number;
  minTotalVnd: number;
  availableCount: number;
  savingsVsBaseVnd: number;
  isCurrent: boolean;
}

function getComparePriceForMode(quote: PriceQuote | null, property: Property, mode: BudgetMode): number {
  if (quote && quote.valid) {
    if (mode === 'TOTAL_STAY') return quote.totalPayableVnd;
    if (mode === 'PER_PERSON') return quote.averagePricePerTravellerVnd;
    return quote.averageNightlyPriceVnd;
  }
  const nightly = getDiscountedNightlyPrice(property.basePriceVnd, property.discountPercent);
  return nightly;
}

function computeSuitabilityScore(property: Property, filters: Partial<SearchState>, available: boolean): number {
  let score = property.rating * 18;
  if (available) score += 20;
  if (property.isFeatured) score += 8;
  if (property.freeCancellation) score += 5;
  if (property.instantBooking) score += 4;
  if (property.discountPercent > 0) score += Math.min(10, property.discountPercent / 2);
  if (filters.travelStyles && filters.travelStyles.length > 0) {
    const matches = filters.travelStyles.filter((st) => property.travelStyles.includes(st)).length;
    score += matches * 12;
  }
  if (filters.amenities && filters.amenities.length > 0) {
    const matches = filters.amenities.filter((am) => property.amenities.includes(am)).length;
    score += matches * 6;
  }
  return Math.round(score);
}

/**
 * Authoritative v1.1.0 search engine evaluating nightly inventory, multi-room combinations,
 * exact PriceQuote totals, budgetMode filtering, and all 9 sorting modes.
 */
export function searchPropertiesWithQuotes(
  filters: Partial<SearchState>,
  inventoryMap: Record<string, RoomInventory> = buildInitialInventoryMap(PROPERTIES),
  holds: InventoryHold[] = [],
  bookings: DemoBooking[] = [],
  nowMs: number = Date.now(),
  source: Property[] = PROPERTIES
): SearchResultItem[] {
  const destQuery = (filters.destination || '').trim();
  const adults = Math.max(1, filters.adults ?? 2);
  const children = Math.max(0, filters.children ?? 0);
  const childAges = filters.childAges ?? [];
  const requestedRooms = Math.max(1, filters.rooms ?? 1);
  const budgetMode: BudgetMode = filters.budgetMode ?? 'PER_NIGHT';
  const includeUnavailable = Boolean(filters.includeUnavailable);
  const dateValid = Boolean(filters.checkIn && filters.checkOut && validateDateRange(filters.checkIn, filters.checkOut).valid);

  // Fast pre-filtering before running room combination search
  const prefiltered = source.filter((prop) => {
    if (prop.isActive === false) return false;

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

    if (filters.categories && filters.categories.length > 0 && !filters.categories.includes(prop.category)) {
      return false;
    }

    if (filters.travelStyles && filters.travelStyles.length > 0) {
      if (!filters.travelStyles.some((st) => prop.travelStyles.includes(st))) return false;
    }

    if (filters.amenities && filters.amenities.length > 0) {
      if (!filters.amenities.every((a) => prop.amenities.includes(a))) return false;
    }

    if (filters.minRating && prop.rating < filters.minRating) return false;
    if (filters.minBedrooms && prop.bedroomCount < filters.minBedrooms) return false;
    if (filters.minBathrooms && prop.bathroomCount < filters.minBathrooms) return false;
    if (filters.maxDistanceKm && filters.maxDistanceKm > 0 && prop.distanceToCenterKm > filters.maxDistanceKm) return false;
    if (filters.hasVideoOnly && !prop.hasVideo) return false;
    if (filters.freeCancellationOnly && !prop.freeCancellation) return false;
    if (filters.instantBookingOnly && !prop.instantBooking) return false;

    return true;
  });

  const evaluated: SearchResultItem[] = [];

  for (const prop of prefiltered) {
    let bestCombination: RoomCombination | null = null;
    let availabilityResult: AvailabilityResult | null = null;
    let available = false;

    if (dateValid && filters.checkIn && filters.checkOut) {
      const combos = findRoomCombinations({
        property: prop,
        checkIn: filters.checkIn,
        checkOut: filters.checkOut,
        adults,
        children,
        childAges,
        requestedRooms,
        inventoryMap,
        holds,
        bookings,
        nowMs,
      });

      if (combos.length > 0) {
        bestCombination = combos[0];
        available = true;
      } else {
        // Compute structured reason on first room so UI can explain why it's unavailable
        const fallbackRoom = prop.roomTypes[0];
        if (fallbackRoom) {
          availabilityResult = checkAvailability(
            {
              propertyId: prop.id,
              checkIn: filters.checkIn,
              checkOut: filters.checkOut,
              adults,
              children,
              childAges,
              allocations: [{ roomId: fallbackRoom.id, quantity: requestedRooms }],
            },
            [prop],
            inventoryMap,
            holds,
            bookings,
            nowMs
          );
        }
      }
    } else {
      available = prop.guestCapacity >= adults + children;
    }

    if (!available && !includeUnavailable) continue;

    const quote = bestCombination?.quote ?? null;
    const effectiveComparePrice = getComparePriceForMode(quote, prop, budgetMode);

    if (filters.minPriceVnd && effectiveComparePrice < filters.minPriceVnd) continue;
    if (filters.maxPriceVnd && filters.maxPriceVnd > 0 && effectiveComparePrice > filters.maxPriceVnd) continue;

    evaluated.push({
      property: prop,
      available,
      availabilityResult,
      bestCombination,
      quote,
      effectiveComparePrice,
      suitabilityScore: computeSuitabilityScore(prop, filters, available),
    });
  }

  switch (filters.sortBy) {
    case 'price_asc':
      return evaluated.sort((a, b) => {
        const pa = a.quote?.totalPayableVnd ?? a.effectiveComparePrice;
        const pb = b.quote?.totalPayableVnd ?? b.effectiveComparePrice;
        return pa - pb;
      });
    case 'price_desc':
      return evaluated.sort((a, b) => {
        const pa = a.quote?.totalPayableVnd ?? a.effectiveComparePrice;
        const pb = b.quote?.totalPayableVnd ?? b.effectiveComparePrice;
        return pb - pa;
      });
    case 'nightly_asc':
      return evaluated.sort((a, b) => {
        const pa = a.quote?.averageNightlyPriceVnd ?? a.effectiveComparePrice;
        const pb = b.quote?.averageNightlyPriceVnd ?? b.effectiveComparePrice;
        return pa - pb;
      });
    case 'rating_desc':
      return evaluated.sort((a, b) => b.property.rating - a.property.rating || b.property.reviewCount - a.property.reviewCount);
    case 'reviews_desc':
      return evaluated.sort((a, b) => b.property.reviewCount - a.property.reviewCount);
    case 'discount_desc':
      return evaluated.sort((a, b) => b.property.discountPercent - a.property.discountPercent);
    case 'distance_asc':
      return evaluated.sort((a, b) => a.property.distanceToCenterKm - b.property.distanceToCenterKm);
    case 'suitability_desc':
      return evaluated.sort((a, b) => b.suitabilityScore - a.suitabilityScore);
    default:
      return evaluated.sort(
        (a, b) =>
          Number(b.available) - Number(a.available) ||
          Number(b.property.isFeatured) - Number(a.property.isFeatured) ||
          b.suitabilityScore - a.suitabilityScore
      );
  }
}

/**
 * Generates transparent Smart Alternatives when a search returns empty or sparse results.
 */
export function findSmartAlternatives(
  filters: Partial<SearchState>,
  inventoryMap: Record<string, RoomInventory>,
  holds: InventoryHold[],
  bookings: DemoBooking[],
  nowMs: number = Date.now()
): SmartAlternativeGroup[] {
  const groups: SmartAlternativeGroup[] = [];

  // 1. Shift dates by +2 days (same duration & destination)
  if (filters.checkIn && filters.checkOut && validateDateRange(filters.checkIn, filters.checkOut).valid) {
    const start = parseISO(filters.checkIn);
    const end = parseISO(filters.checkOut);
    if (isValid(start) && isValid(end)) {
      const nextIn = formatIsoDate(addDays(start, 2));
      const nextOut = formatIsoDate(addDays(end, 2));
      const shifted = searchPropertiesWithQuotes(
        { ...filters, checkIn: nextIn, checkOut: nextOut },
        inventoryMap,
        holds,
        bookings,
        nowMs
      );
      if (shifted.length > 0) {
        groups.push({
          reason: 'shifted_dates',
          summaryDetail: `${nextIn} → ${nextOut}`,
          patch: { checkIn: nextIn, checkOut: nextOut },
          items: shifted.slice(0, 3),
        });
      }
    }
  }

  // 2. Relax budget (+35% maxPrice)
  if (filters.maxPriceVnd && filters.maxPriceVnd > 0) {
    const higher = Math.round(filters.maxPriceVnd * 1.35);
    const res = searchPropertiesWithQuotes(
      { ...filters, maxPriceVnd: higher },
      inventoryMap,
      holds,
      bookings,
      nowMs
    );
    if (res.length > 0) {
      groups.push({
        reason: 'relaxed_budget',
        summaryDetail: String(higher),
        patch: { maxPriceVnd: higher },
        items: res.slice(0, 3),
      });
    }
  }

  // 3. Relax amenities
  if (filters.amenities && filters.amenities.length > 0) {
    const res = searchPropertiesWithQuotes(
      { ...filters, amenities: [] },
      inventoryMap,
      holds,
      bookings,
      nowMs
    );
    if (res.length > 0) {
      groups.push({
        reason: 'relaxed_amenities',
        summaryDetail: filters.amenities.join(', '),
        patch: { amenities: [] },
        items: res.slice(0, 3),
      });
    }
  }

  // 4. Nearby / same-region destinations
  if (filters.destination) {
    const currentDest = DESTINATIONS.find((d) =>
      matchesSearch([d.name.vi, d.name.en, d.slug, ...d.aliases].join(' '), filters.destination || '')
    );
    if (currentDest) {
      const sameRegion = DESTINATIONS.filter(
        (d) => d.region === currentDest.region && d.slug !== currentDest.slug
      );
      for (const altDest of sameRegion.slice(0, 2)) {
        const res = searchPropertiesWithQuotes(
          { ...filters, destination: altDest.name.vi },
          inventoryMap,
          holds,
          bookings,
          nowMs
        );
        if (res.length > 0) {
          groups.push({
            reason: 'nearby_destination',
            summaryDetail: altDest.name.vi,
            patch: { destination: altDest.name.vi },
            items: res.slice(0, 3),
          });
          break;
        }
      }
    }
  }

  return groups.slice(0, 3);
}

/**
 * Evaluates equivalent nearby date options using identical destination, guest count, rooms, and stay length.
 */
export function findFlexibleDateOptions(
  filters: SearchState,
  inventoryMap: Record<string, RoomInventory>,
  holds: InventoryHold[],
  bookings: DemoBooking[],
  nowMs: number = Date.now()
): FlexibleDateOption[] {
  const flex = filters.flexDays || 0;
  if (flex <= 0) return [];
  const check = validateDateRange(filters.checkIn, filters.checkOut);
  if (!check.valid) return [];

  const start = parseISO(filters.checkIn);
  const todayStr = formatIsoDate(new Date(nowMs));
  const offsets = flex === 1 ? [-1, 0, 1] : flex === 3 ? [-3, -2, -1, 0, 1, 2, 3] : [-7, -3, -1, 0, 1, 3, 7];

  const baseResults = searchPropertiesWithQuotes(filters, inventoryMap, holds, bookings, nowMs);
  const baseMin = baseResults.length > 0
    ? Math.min(...baseResults.map((r) => r.quote?.totalPayableVnd ?? Number.POSITIVE_INFINITY))
    : 0;

  const options: FlexibleDateOption[] = [];
  for (const offset of offsets) {
    const candStart = addDays(start, offset);
    const candIn = formatIsoDate(candStart);
    if (candIn < todayStr) continue;
    const candOut = formatIsoDate(addDays(candStart, check.nights));
    const res =
      offset === 0
        ? baseResults
        : searchPropertiesWithQuotes(
            { ...filters, checkIn: candIn, checkOut: candOut },
            inventoryMap,
            holds,
            bookings,
            nowMs
          );
    const minTotalVnd = res.length > 0
      ? Math.min(...res.map((r) => r.quote?.totalPayableVnd ?? Number.POSITIVE_INFINITY))
      : 0;

    options.push({
      checkIn: candIn,
      checkOut: candOut,
      nights: check.nights,
      minTotalVnd: Number.isFinite(minTotalVnd) ? minTotalVnd : 0,
      availableCount: res.length,
      savingsVsBaseVnd: baseMin > 0 && Number.isFinite(minTotalVnd) ? baseMin - minTotalVnd : 0,
      isCurrent: offset === 0,
    });
  }

  return options;
}

/**
 * Backward-compatible synchronous helper returning Property[] directly (e.g. used by Navi AI / legacy callers).
 */
export function searchPropertiesLocal(filters: Partial<SearchState>, source: Property[] = PROPERTIES): Property[] {
  return searchPropertiesWithQuotes(
    { ...filters, includeUnavailable: filters.includeUnavailable ?? true },
    undefined,
    [],
    [],
    Date.now(),
    source
  ).map((item) => item.property);
}

export function getPropertyBySlug(slug: string): Property | undefined {
  return PROPERTIES.find((p) => p.slug === slug);
}

export function getPropertyById(id: string): Property | undefined {
  return PROPERTIES.find((p) => p.id === id);
}
