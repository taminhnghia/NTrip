import { addDays, format, parseISO } from 'date-fns';
import type {
  Destination,
  ExperienceItem,
  ItineraryActivity,
  ItineraryDay,
  Locale,
  Property,
  ReelItem,
  TripItinerary,
} from '@/types';
import { getDiscountedNightlyPrice } from './pricingService';

export interface VideoToTripInput {
  reel: ReelItem;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  travellers: number;
  budgetVnd: number;
  locale: Locale;
  properties: Property[];
  experiences: ExperienceItem[];
  destinations: Destination[];
}

export interface VideoToTripResult {
  ok: boolean;
  errorCode?: 'missing_destination' | 'invalid_duration' | 'invalid_travellers';
  itinerary?: TripItinerary;
  estimatedTotalVnd: number;
  confirmedTotalVnd: number; // Always 0 until a real booking is confirmed
  matchedProperty?: Property;
  note: string;
}

export function buildTripFromVideo(input: VideoToTripInput): VideoToTripResult {
  const { reel, durationDays, startDate, travellers, budgetVnd, locale, properties, experiences, destinations } = input;

  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 14) {
    return {
      ok: false,
      errorCode: 'invalid_duration',
      estimatedTotalVnd: 0,
      confirmedTotalVnd: 0,
      note: 'Duration must be between 1 and 14 days.',
    };
  }
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
    return {
      ok: false,
      errorCode: 'invalid_travellers',
      estimatedTotalVnd: 0,
      confirmedTotalVnd: 0,
      note: 'Travellers must be between 1 and 20.',
    };
  }

  const destination = destinations.find((d) => d.slug === reel.destinationSlug || d.id === reel.destinationId);
  if (!destination) {
    return {
      ok: false,
      errorCode: 'missing_destination',
      estimatedTotalVnd: 0,
      confirmedTotalVnd: 0,
      note: 'Reel destination could not be resolved in seeded catalog.',
    };
  }

  const primaryProp =
    properties.find((p) => p.id === reel.propertyId && p.isActive !== false) ??
    properties.find((p) => p.destinationSlug === destination.slug && p.isActive !== false && p.guestCapacity >= travellers);

  const destExps = experiences.filter((e) => e.destinationSlug === destination.slug);
  const fallbackExps = experiences.filter((e) => e.kind === 'food' || e.kind === 'coffee');
  const expPool = destExps.length > 0 ? destExps : fallbackExps;

  const baseStart = parseISO(startDate);
  const safeStart = Number.isNaN(baseStart.getTime()) ? new Date() : baseStart;
  const stayNightlyEstimate = primaryProp
    ? getDiscountedNightlyPrice(primaryProp.basePriceVnd, primaryProp.discountPercent)
    : 1200000;

  const days: ItineraryDay[] = [];
  let estimatedTotalVnd = 0;

  for (let d = 0; d < durationDays; d += 1) {
    const dateStr = format(addDays(safeStart, d), 'yyyy-MM-dd');
    const activities: ItineraryActivity[] = [];

    // Morning coffee or local highlight
    const morningExp = expPool[d % Math.max(1, expPool.length)];
    const morningCost = morningExp ? Math.min(morningExp.priceVnd, Math.round(budgetVnd * 0.15)) : 120000 * travellers;
    activities.push({
      id: `v2t-${reel.id}-d${d + 1}-m`,
      time: '09:00',
      slot: 'morning',
      type: morningExp?.kind === 'coffee' ? 'coffee' : 'attraction',
      title: morningExp
        ? morningExp.title[locale]
        : destination.highlights[d % Math.max(1, destination.highlights.length)]?.[locale] ?? destination.name[locale],
      note: `Inspired by ${reel.creator.name} (${reel.slug}) — estimated cost only`,
      estimatedCostVnd: morningCost,
    });
    estimatedTotalVnd += morningCost;

    // Afternoon check-in on Day 1 or destination stay
    if (d === 0 && primaryProp) {
      const stayNights = Math.max(1, durationDays - 1);
      const estStayCost = stayNightlyEstimate * stayNights;
      activities.push({
        id: `v2t-${reel.id}-d1-stay`,
        time: '14:00',
        slot: 'afternoon',
        type: 'stay',
        title: primaryProp.name[locale],
        note: `Estimated ${stayNights} night(s) — verify live availability before booking`,
        estimatedCostVnd: estStayCost,
        propertySlug: primaryProp.slug,
      });
      estimatedTotalVnd += estStayCost;
    } else {
      const afternoonExp = expPool[(d + 1) % Math.max(1, expPool.length)];
      const aftCost = afternoonExp ? afternoonExp.priceVnd : 250000 * travellers;
      activities.push({
        id: `v2t-${reel.id}-d${d + 1}-a`,
        time: '14:30',
        slot: 'afternoon',
        type: afternoonExp?.kind === 'transport' ? 'transport' : 'attraction',
        title: afternoonExp
          ? afternoonExp.title[locale]
          : destination.attractions[d % Math.max(1, destination.attractions.length)]?.[locale] ?? destination.name[locale],
        note: 'Draft activity — adjust to match your pace',
        estimatedCostVnd: aftCost,
      });
      estimatedTotalVnd += aftCost;
    }

    // Evening food highlight
    const foodHighlight = destination.foodHighlights[d % Math.max(1, destination.foodHighlights.length)];
    const foodCost = 220000 * travellers;
    activities.push({
      id: `v2t-${reel.id}-d${d + 1}-e`,
      time: '18:30',
      slot: 'evening',
      type: 'food',
      title: foodHighlight ? foodHighlight[locale] : `${destination.name[locale]} dinner`,
      note: 'Estimated local dining budget',
      estimatedCostVnd: foodCost,
    });
    estimatedTotalVnd += foodCost;

    days.push({
      dayNumber: d + 1,
      date: dateStr,
      activities,
    });
  }

  const nowIso = new Date().toISOString();
  const endDate = format(addDays(safeStart, Math.max(0, durationDays - 1)), 'yyyy-MM-dd');

  const itinerary: TripItinerary = {
    id: `trip-v2t-${reel.id}-${Date.now()}`,
    title: `${destination.name[locale]} ${durationDays}D (${reel.creator.name})`,
    destinationSlug: destination.slug,
    startDate: format(safeStart, 'yyyy-MM-dd'),
    endDate,
    travellers,
    budgetVnd,
    days,
    createdAt: nowIso,
    updatedAt: nowIso,
    isSharedDemo: false,
  };

  return {
    ok: true,
    itinerary,
    estimatedTotalVnd,
    confirmedTotalVnd: 0,
    matchedProperty: primaryProp,
    note: 'All expenses are estimated draft figures and separated from confirmed bookings.',
  };
}
