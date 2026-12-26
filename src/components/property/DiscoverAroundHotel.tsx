import { Link } from 'react-router-dom';
import { CalendarPlus, CarFront, Coffee, Compass, MapPin, Sparkles, UtensilsCrossed } from 'lucide-react';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_WORKSHOPS } from '@/data/localV2Data';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { SmartImage } from '@/components/common/SmartImage';

interface DiscoverAroundHotelProps {
  propertyId: string;
  propertyName: string;
  destinationSlug: string;
}

export function DiscoverAroundHotel({ propertyId, propertyName, destinationSlug }: DiscoverAroundHotelProps) {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const nearbyCafes = DEMO_VENUES.filter((v) => v.kind === 'coffee' && v.destinationSlug === destinationSlug).slice(0, 2);
  const nearbyRestaurants = DEMO_VENUES.filter((v) => v.kind === 'restaurant' && v.destinationSlug === destinationSlug).slice(0, 2);
  const nearbySpas = DEMO_VENUES.filter((v) => v.kind === 'wellness' && v.destinationSlug === destinationSlug).slice(0, 1);
  const nearbyBikes = DEMO_VEHICLES.filter((v) => v.destinationSlug === destinationSlug).slice(0, 1);
  const nearbyWorkshops = DEMO_WORKSHOPS.filter((w) => w.destinationSlug === destinationSlug).slice(0, 1);

  const cards = [
    ...nearbyCafes.map((v) => ({
      id: v.id,
      kindLabel: t('statesUi.aroundCoffee'),
      icon: Coffee,
      title: v.title[locale],
      subtitle: t('statesUi.aroundCoffeeSub', { hours: v.openingHours }),
      image: v.images[0],
      priceVnd: v.options[0]?.priceVnd ?? 39000,
      to: `/coffee/${v.slug}/menu`,
    })),
    ...nearbyRestaurants.map((v) => ({
      id: v.id,
      kindLabel: t('statesUi.aroundRest'),
      icon: UtensilsCrossed,
      title: v.title[locale],
      subtitle: t('statesUi.aroundRestSub', { hours: v.openingHours }),
      image: v.images[0],
      priceVnd: v.options[0]?.priceVnd ?? 150000,
      to: `/restaurants/${v.slug}/menu`,
    })),
    ...nearbySpas.map((v) => ({
      id: v.id,
      kindLabel: t('statesUi.aroundSpa'),
      icon: Sparkles,
      title: v.title[locale],
      subtitle: t('statesUi.aroundSpaSub', { hours: v.openingHours }),
      image: v.images[0],
      priceVnd: v.options[0]?.priceVnd ?? 320000,
      to: `/wellness/${v.slug}/treatments`,
    })),
    ...nearbyBikes.map((b) => ({
      id: b.id,
      kindLabel: t('statesUi.aroundBike'),
      icon: CarFront,
      title: b.name,
      subtitle: t('statesUi.aroundBikeSub'),
      image: b.images[0],
      priceVnd: b.dailyRateVnd,
      to: `/rentals/${b.slug}/availability`,
    })),
    ...nearbyWorkshops.map((w) => ({
      id: w.id,
      kindLabel: t('statesUi.aroundWorkshop'),
      icon: Compass,
      title: w.title[locale],
      subtitle: t('statesUi.aroundMins', { min: w.durationMinutes }),
      image: w.images[0],
      priceVnd: w.pricePerPersonVnd,
      to: `/workshops/${w.slug}`,
    })),
  ];

  if (cards.length === 0) return null;

  const addToTrip = (title: string, costVnd: number) => {
    const trip = itineraries[0];
    if (!trip) {
      showToast(t('statesUi.aroundNoTripToast'));
      return;
    }
    const day = trip.days[0];
    if (!day) return;
    upsertItinerary({
      ...trip,
      days: trip.days.map((d, i) =>
        i === 0
          ? {
              ...d,
              activities: [
                ...d.activities,
                {
                  id: `around-${Date.now()}`,
                  time: '15:00',
                  slot: 'afternoon',
                  type: 'attraction',
                  title: t('statesUi.aroundNearNote', { title, name: propertyName }),
                  note: t('statesUi.aroundFromStay', { id: propertyId }),
                  estimatedCostVnd: costVnd,
                },
              ],
            }
          : d
      ),
    });
    showToast(t('statesUi.aroundAddedToast', { title }));
  };

  return (
    <section className="space-y-4 pt-6 border-t border-[#E2E8F0]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#10233F] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#0066FF]" />
            {t('statesUi.aroundTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('statesUi.aroundDesc')}</p>
        </div>
        <Link to={lp(`/near-me?city=${destinationSlug}`)} className="text-xs font-semibold text-[#0066FF] hover:underline shrink-0">
          {t('statesUi.aroundAll')}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.id} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-[#F1F5F9]">
                <SmartImage src={c.image} alt={c.title} className="h-full w-full object-cover" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0066FF]">
                    <Icon className="h-3.5 w-3.5" />
                    {c.kindLabel}
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D] line-clamp-1">{c.title}</h3>
                  <p className="text-xs text-[#64748B] line-clamp-1">{c.subtitle}</p>
                  <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(c.priceVnd)}</div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1F5F9]">
                  <Link
                    to={lp(c.to)}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center rounded-xl bg-[#0066FF] px-3 text-xs font-semibold text-white hover:bg-[#0052CC]"
                  >
                    {t('statesUi.aroundBook')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => addToTrip(c.title, c.priceVnd)}
                    className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#172B4D] hover:bg-[#F8FAFC]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    {t('statesUi.aroundPlan')}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
