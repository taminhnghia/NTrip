import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Clock, Compass, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import {
  TODAY_COLLECTIONS,
  generateOneDayLocalPlan,
  isOpenAtHour,
} from '@/services/ntripTodayService';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DESTINATIONS } from '@/data/destinations';
import { SmartImage } from '@/components/common/SmartImage';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { getDefaultStayDates } from '@/utils/date';
import type { DayPlanActivityV3 } from '@/types/v3';

export function TodayPage() {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const currentHour = new Date().getHours();
  const [selectedDest, setSelectedDest] = useState<string>('');
  const [activeCollectionSlug, setActiveCollectionSlug] = useState<string>('');
  const [plan, setPlan] = useState<DayPlanActivityV3[]>(() =>
    generateOneDayLocalPlan({ destinationSlug: '', locale })
  );

  const regeneratePlan = (destSlug: string) => {
    setSelectedDest(destSlug);
    setPlan(generateOneDayLocalPlan({ destinationSlug: destSlug || undefined, locale }));
  };

  const activeCollection = TODAY_COLLECTIONS.find((c) => c.slug === activeCollectionSlug);

  const openNowVenues = useMemo(() => {
    return DEMO_VENUES.filter((v) => {
      if (selectedDest && v.destinationSlug !== selectedDest) return false;
      if (activeCollection && !activeCollection.categories.includes(v.kind === 'wellness' ? 'spa' : v.kind)) {
        return false;
      }
      return true;
    }).map((v) => ({
      venue: v,
      openNow: isOpenAtHour(v.openingHours, currentHour),
    }));
  }, [selectedDest, activeCollection, currentHour]);

  const moveStep = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= plan.length) return;
    setPlan((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeStep = (id: string) => {
    setPlan((prev) => prev.filter((item) => item.id !== id));
  };

  const totalPlanCost = plan.reduce((sum, p) => sum + p.estimatedCostVnd, 0);

  const addPlanToCart = () => {
    if (plan.length === 0) return;
    const dates = getDefaultStayDates();
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: `today-plan-${Date.now()}`,
      serviceSlug: 'ntrip-today-1-day-plan',
      title: t('todayUi.planTitle', { count: plan.length }),
      subtitle: t('todayUi.planSubtitle', { destination: selectedDest || t('todayUi.allDestinations') }),
      image: DEMO_VENUES[0]?.images[0] ?? '/images/dalat-mist.jpg',
      destinationSlug: selectedDest || 'da-lat',
      supplierId: 'sup-ntrip-today',
      supplierName: 'NTrip Today Demo',
      date: dates.checkIn,
      quantity: 1,
      travellers: 1,
      unitPriceVnd: totalPlanCost,
      baseSubtotalVnd: totalPlanCost,
      serviceFeeVnd: 0,
      depositRequiredVnd: 0,
      payableNowVnd: totalPlanCost,
      payableLaterVnd: 0,
      totalPriceVnd: totalPlanCost,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: { source: 'ntrip_today_v3' },
    });
    showToast(t('todayUi.addedToast'));
    navigate(lp('/cart'));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0066FF]">
            <Compass className="h-4 w-4" />
            NTrip Today · {String(currentHour).padStart(2, '0')}:00
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">
            {t('todayUi.heroTitle')}
          </h1>
          <p className="text-sm text-[#64748B] max-w-2xl">
            {t('todayUi.heroDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { slug: '', label: t('todayUi.allDestinations') },
            { slug: 'da-lat', label: DESTINATIONS.find((d) => d.slug === 'da-lat')?.name[locale] ?? 'Da Lat' },
            { slug: 'hoi-an', label: DESTINATIONS.find((d) => d.slug === 'hoi-an')?.name[locale] ?? 'Hoi An' },
            { slug: 'phu-quoc', label: DESTINATIONS.find((d) => d.slug === 'phu-quoc')?.name[locale] ?? 'Phu Quoc' },
          ].map((opt) => (
            <button
              key={opt.slug || 'all'}
              type="button"
              onClick={() => regeneratePlan(opt.slug)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                selectedDest === opt.slug
                  ? 'border-[#0066FF] bg-[#0066FF] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0066FF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 14 Local Collections */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#10233F]">{t('todayUi.collectionsHeading')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
          {TODAY_COLLECTIONS.map((col) => {
            const active = activeCollectionSlug === col.slug;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setActiveCollectionSlug(active ? '' : col.slug)}
                className={`text-left rounded-xl border p-3 transition-colors ${
                  active
                    ? 'border-[#0066FF] bg-[#0066FF] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#172B4D] hover:border-[#0066FF]'
                }`}
              >
                <div className="text-xs font-bold line-clamp-1">{col.title[locale]}</div>
                <div className={`text-[11px] mt-0.5 line-clamp-2 ${active ? 'text-white/85' : 'text-[#64748B]'}`}>
                  {col.description[locale]}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Venues with honest opening hours */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10233F]">
            {t('todayUi.suggestedHeading')} {activeCollection ? `· ${activeCollection.title[locale]}` : ''}
          </h2>
          <span className="text-xs text-[#64748B] tabular-nums">{t('todayUi.sampleCount', { count: openNowVenues.length })}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {openNowVenues.map(({ venue, openNow }) => {
            const to =
              venue.kind === 'coffee'
                ? `/coffee/${venue.slug}/menu`
                : venue.kind === 'wellness'
                  ? `/wellness/${venue.slug}/treatments`
                  : `/restaurants/${venue.slug}/menu`;
            return (
              <Link
                key={venue.id}
                to={lp(to)}
                className="group rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#E8EFFA]">
                  <SmartImage
                    src={venue.images[0]}
                    alt={venue.title[locale]}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                      openNow ? 'bg-[#16A34A] text-white' : 'bg-[#10233F]/85 text-white'
                    }`}
                  >
                    {openNow ? t('todayUi.openNow') : t('todayUi.closedNow')}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col gap-1">
                  <div className="text-xs text-[#64748B] inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {venue.openingHours}
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D] line-clamp-1 group-hover:text-[#0066FF]">
                    {venue.title[locale]}
                  </h3>
                  <p className="text-xs text-[#64748B] line-clamp-1">{venue.address[locale]}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Smart 1-Day Plan */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00B8A9] mb-1">
              <Sparkles className="h-4 w-4" />
              {t('todayUi.smartDayBadge')}
            </div>
            <h2 className="text-xl font-bold text-[#10233F]">{t('todayUi.smartDayHeading')}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => regeneratePlan(selectedDest)}
              className="rounded-xl border border-[#E2E8F0] hover:border-[#0066FF] px-4 py-2 text-xs font-semibold text-[#172B4D]"
            >
              {t('todayUi.regenerateBtn')}
            </button>
            <button
              type="button"
              onClick={addPlanToCart}
              disabled={plan.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] px-4 py-2 text-xs font-semibold text-white"
            >
              <ShoppingBag className="h-4 w-4" />
              {t('todayUi.addAllToCartBtn', { price: fmt(totalPlanCost) })}
            </button>
          </div>
        </div>

        <ol className="space-y-3">
          {plan.map((item, idx) => (
            <li
              key={item.id}
              className="rounded-2xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="rounded-xl bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-bold text-[#0066FF] tabular-nums shrink-0">
                  {item.startTime}–{item.endTime}
                </div>
                <div className="min-w-0">
                  <Link to={lp(item.routePath)} className="text-sm font-bold text-[#172B4D] hover:text-[#0066FF]">
                    {item.title}
                  </Link>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {t('todayUi.stepMeta', {
                      hours: item.openingHours,
                      minutes: item.travelBufferMinutes,
                      price: fmt(item.estimatedCostVnd),
                    })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveStep(idx, -1)}
                  aria-label={t('todayUi.moveUp')}
                  className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === plan.length - 1}
                  onClick={() => moveStep(idx, 1)}
                  aria-label={t('todayUi.moveDown')}
                  className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeStep(item.id)}
                  aria-label={t('todayUi.removeStep')}
                  className="h-8 w-8 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#DC2626] text-[#991B1B] flex items-center justify-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
