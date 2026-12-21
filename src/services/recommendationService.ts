import type {
  DemoBooking,
  DnaBudgetTier,
  InventoryHold,
  Property,
  RecommendationFactor,
  RecommendationResult,
  RoomInventory,
  TravelDNA,
} from '@/types';
import { checkAvailability } from './availabilityService';
import { calculatePriceQuote } from './pricingService';
import { getDefaultStayDates } from '@/utils/date';

const BUDGET_TIER_MAX_NIGHTLY: Record<DnaBudgetTier, number> = {
  value: 1_000_000,
  mid: 2_200_000,
  upscale: 4_500_000,
  luxury: 25_000_000,
};

export interface RecommendationInput {
  properties: Property[];
  travelDNA: TravelDNA | null;
  checkIn?: string;
  checkOut?: string;
  adults?: number;
  children?: number;
  childAges?: number[];
  wishlistIds?: string[];
  recentlyViewedIds?: string[];
  preferredDestination?: string;
  inventoryMap: Record<string, RoomInventory>;
  holds: InventoryHold[];
  bookings: DemoBooking[];
  limit?: number;
  requireAvailable?: boolean;
  nowMs?: number;
}

/**
 * Deterministic, transparent recommendation engine grounded strictly in real property attributes.
 * Never invents features or recommends unavailable stays as bookable.
 */
export function getRecommendations(input: RecommendationInput): RecommendationResult[] {
  const defaults = getDefaultStayDates();
  const checkIn = input.checkIn || defaults.checkIn;
  const checkOut = input.checkOut || defaults.checkOut;
  const adults = Math.max(1, input.adults ?? (input.travelDNA?.companion === 'solo' ? 1 : input.travelDNA?.companion === 'family' ? 4 : 2));
  const children = input.children ?? 0;
  const childAges = input.childAges ?? [];
  const limit = input.limit ?? 8;
  const requireAvailable = input.requireAvailable ?? true;
  const dna = input.travelDNA;
  const wishlistSet = new Set(input.wishlistIds ?? []);
  const recentSet = new Set(input.recentlyViewedIds ?? []);
  const preferredDest = input.preferredDestination?.trim().toLowerCase();

  // Derive viewed destination affinities cleanly
  const viewedDestSlugs = new Set<string>();
  for (const id of [...wishlistSet, ...recentSet]) {
    const p = input.properties.find((x) => x.id === id);
    if (p) viewedDestSlugs.add(p.destinationSlug);
  }

  const maxNightlyBudget = dna?.customMaxBudgetVnd
    ? dna.customMaxBudgetVnd
    : dna
      ? BUDGET_TIER_MAX_NIGHTLY[dna.budgetTier]
      : undefined;

  const results: RecommendationResult[] = [];

  for (const property of input.properties) {
    if (property.isActive === false) continue;
    const primaryRoom = property.roomTypes[0];
    if (!primaryRoom) continue;

    // Real availability & quote check against inventory engine
    const avail = checkAvailability(
      {
        propertyId: property.id,
        checkIn,
        checkOut,
        adults,
        children,
        childAges,
        allocations: [{ roomId: primaryRoom.id, quantity: 1 }],
      },
      [property],
      input.inventoryMap,
      input.holds,
      input.bookings,
      input.nowMs
    );

    const quote = calculatePriceQuote({
      property,
      allocations: [{ roomId: primaryRoom.id, quantity: 1 }],
      checkIn,
      checkOut,
      adults,
      children,
      childAges,
      inventoryMap: input.inventoryMap,
      nowMs: input.nowMs,
    });

    if (requireAvailable && (!avail.available || !quote.valid)) {
      continue;
    }

    let score = 40; // grounded baseline from quality/active inventory
    const matchingFactors: RecommendationFactor[] = [];
    const unmatchedFactors: string[] = [];

    // 1. Quality rating factor (0-12)
    if (property.rating >= 4.7) {
      score += 12;
      matchingFactors.push({ key: 'high_rating', label: `${property.rating.toFixed(1)}★`, weight: 12 });
    } else if (property.rating >= 4.4) {
      score += 6;
    }

    // 2. Travel DNA companion match (0-14)
    if (dna) {
      const styleMap: Record<TravelDNA['companion'], string[]> = {
        solo: ['solo', 'healing'],
        couple: ['couples', 'luxury'],
        family: ['family'],
        friends: ['friends', 'adventure'],
        workation: ['workation'],
      };
      const desiredStyles = styleMap[dna.companion] ?? [];
      if (desiredStyles.some((s) => property.travelStyles.includes(s as never))) {
        score += 14;
        matchingFactors.push({ key: 'companion', label: dna.companion, weight: 14 });
      } else {
        unmatchedFactors.push(`companion:${dna.companion}`);
      }

      // 3. Environment affinity (0-16)
      const envHits = dna.environments.filter((env) => {
        if (env === 'beach') return property.amenities.includes('beachfront') || property.amenities.includes('sea_view');
        if (env === 'mountain') return property.amenities.includes('mountain_view');
        if (env === 'city') return property.amenities.includes('city_view');
        if (env === 'lake') return property.amenities.includes('lake_view');
        if (env === 'nature') return property.travelStyles.includes('nature') || ['glamping', 'farmstay', 'bungalow'].includes(property.category);
        if (env === 'heritage') return ['hoi-an', 'hue', 'ha-noi', 'ninh-binh'].includes(property.destinationSlug);
        return false;
      });
      if (envHits.length > 0) {
        const w = Math.min(16, envHits.length * 8);
        score += w;
        matchingFactors.push({ key: 'environment', label: envHits[0], weight: w });
      } else if (dna.environments.length > 0) {
        unmatchedFactors.push(`environment:${dna.environments[0]}`);
      }

      // 4. Budget compatibility (0-14)
      const effectiveNightly = quote.valid ? quote.averageNightlyPriceVnd : property.basePriceVnd;
      if (maxNightlyBudget && effectiveNightly <= maxNightlyBudget) {
        score += 14;
        matchingFactors.push({ key: 'budget', label: dna.budgetTier, weight: 14 });
      } else if (maxNightlyBudget && effectiveNightly <= maxNightlyBudget * 1.25) {
        score += 6;
      } else if (maxNightlyBudget) {
        score -= 10;
        unmatchedFactors.push('budget_exceeded');
      }

      // 5. Accommodation style match (0-10)
      if (dna.accommodationStyles.includes(property.category)) {
        score += 10;
        matchingFactors.push({ key: 'category', label: property.category, weight: 10 });
      }

      // 6. Activity hints (0-8)
      if (dna.activities.includes('wellness') && property.travelStyles.includes('healing')) {
        score += 8;
        matchingFactors.push({ key: 'activity_wellness', label: 'healing', weight: 8 });
      } else if (dna.activities.includes('adventure') && property.travelStyles.includes('adventure')) {
        score += 8;
        matchingFactors.push({ key: 'activity_adventure', label: 'adventure', weight: 8 });
      }
    } else {
      // Without Travel DNA: lightly reward saved/recent destination similarity and availability
      if (property.isFeatured) {
        score += 10;
        matchingFactors.push({ key: 'featured', label: 'featured', weight: 10 });
      }
    }

    // 7. Personal browsing & wishlist affinity (0-10)
    if (viewedDestSlugs.has(property.destinationSlug)) {
      score += 8;
      matchingFactors.push({ key: 'destination_affinity', label: property.destinationSlug, weight: 8 });
    }
    if (wishlistSet.has(property.id)) {
      score += 4;
      matchingFactors.push({ key: 'saved', label: 'wishlist', weight: 4 });
    }
    if (preferredDest && property.destinationSlug === preferredDest) {
      score += 10;
      matchingFactors.push({ key: 'preferred_dest', label: preferredDest, weight: 10 });
    }

    // 8. Group size comfort penalty/bonus
    if (property.guestCapacity < adults + children) {
      score -= 25;
      unmatchedFactors.push('capacity_low');
    } else {
      matchingFactors.push({ key: 'available', label: 'available', weight: 0 });
    }

    // Unavailable stays must never look like top bookable matches
    if (!avail.available) {
      score = Math.min(score, 39);
      unmatchedFactors.push('unavailable');
    }

    const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
    const reasonSummary = matchingFactors.slice(0, 3).map((f) => f.label).join(' · ');

    results.push({
      property,
      matchScore: clampedScore,
      matchingFactors,
      unmatchedFactors,
      explanation: reasonSummary || `${property.rating.toFixed(1)}★`,
      available: avail.available,
      quote: quote.valid ? quote : null,
    });
  }

  return results
    .sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return b.property.rating - a.property.rating;
    })
    .slice(0, limit);
}
