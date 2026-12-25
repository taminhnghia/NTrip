import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Clock, MapPin, ShieldAlert, ShoppingBag, Users, X } from 'lucide-react';
import { DEMO_TOURS, getTourBySlug } from '@/data/toursData';
import { DEMO_TICKETS, getTicketBySlug } from '@/data/ticketsData';
import { DESTINATIONS } from '@/data/destinations';
import { getPartnerById } from '@/data/partnersData';
import {
  calculateTourPrice,
  checkTourAvailability,
  getTourDepartureSlots,
} from '@/services/tourAvailabilityService';
import { validateAndPriceTicket } from '@/services/ticketTransferService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { ServiceCard } from '@/components/marketplace/ServiceCard';
import { SmartImage } from '@/components/common/SmartImage';
import { RelatedModulesSection } from '@/components/common/RelatedModulesSection';
import { format, addDays } from 'date-fns';

const DEFAULT_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');

export function ToursListPage({ filterExperiencesOnly = false }: { filterExperiencesOnly?: boolean }) {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const [category, setCategory] = useState('all');
  const [rainyOnly, setRainyOnly] = useState(false);

  const items = useMemo(() => {
    return DEMO_TOURS.filter((tour) => {
      if (filterExperiencesOnly && tour.serviceType !== 'LOCAL_EXPERIENCE') return false;
      if (dest && tour.destinationSlug !== dest) return false;
      if (category !== 'all' && tour.category !== category) return false;
      if (rainyOnly && !tour.rainyDayFriendly) return false;
      return true;
    });
  }, [dest, category, rainyOnly, filterExperiencesOnly]);

  const categories = [...new Set(DEMO_TOURS.map((t) => t.category))];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">{t('mkt.demoBanner')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">
            {filterExperiencesOnly ? t('mkt.experiencesTitle') : t('mkt.toursTitle')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">{t('mkt.toursSubtitle')}</p>
        </div>
        <Link to={lp('/cart')} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#172B4D] hover:border-[#0066FF] whitespace-nowrap self-start">
          <ShoppingBag className="h-4 w-4 text-[#0066FF]" />
          {t('mkt.openCart')}
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap items-center gap-3">
        <select
          value={dest}
          onChange={(e) => setDest(e.target.value)}
          className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white text-[#172B4D]"
        >
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 14).map((d) => (
            <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white text-[#172B4D]"
        >
          <option value="all">{t('mkt.allCategories')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-sm text-[#172B4D] cursor-pointer px-2">
          <input
            type="checkbox"
            checked={rainyOnly}
            onChange={(e) => setRainyOnly(e.target.checked)}
            className="rounded border-[#CBD5E1]"
          />
          <span>{t('mkt.rainyDayFriendly')}</span>
        </label>

        {(dest || category !== 'all' || rainyOnly) && (
          <button
            type="button"
            onClick={() => { setDest(''); setCategory('all'); setRainyOnly(false); }}
            className="text-xs font-semibold text-[#0066FF] hover:underline ml-auto"
          >
            {t('common.clear')}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          {t('mkt.noMatchingServices')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((tour) => {
            const partner = getPartnerById(tour.supplierId);
            const destLabel = DESTINATIONS.find((d) => d.slug === tour.destinationSlug)?.name[locale] ?? tour.destinationSlug;
            return (
              <ServiceCard
                key={tour.id}
                saveKey={`tour:${tour.id}`}
                to={lp(tour.serviceType === 'LOCAL_EXPERIENCE' ? `/experiences/${tour.slug}` : `/tours/${tour.slug}`)}
                image={tour.images[0]}
                title={tour.title[locale]}
                kicker={`${destLabel} · ${tour.durationHours}h · ${tour.pickupIncluded ? t('mkt.pickupIncluded') : t('mkt.selfArrival')}`}
                metaLine={`${partner?.name ?? ''} · ${tour.guideLanguages.map((l) => l.toUpperCase()).join('/')}`}
                priceVnd={tour.adultPriceVnd}
                priceUnit={t('mkt.perAdult')}
                rating={tour.rating}
                reviewCount={tour.reviewCount}
                availabilityNote={tour.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
                videoAvailable={tour.hasVideoPreview}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TourDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const tour = getTourBySlug(slug);
  const tourReservations = useMarketplaceStore((s) => s.tourReservations);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [date, setDate] = useState(DEFAULT_DATE);
  const [slotTime, setSlotTime] = useState(tour?.baseSlotTimes[0] ?? '09:00');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);

  if (!tour) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#172B4D]">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/tours')} className="inline-flex items-center gap-2 text-sm font-semibold text-[#0066FF]">
          <ArrowLeft className="h-4 w-4" />
          {t('mkt.backToTours')}
        </Link>
      </div>
    );
  }

  const partner = getPartnerById(tour.supplierId);
  const slots = getTourDepartureSlots(tour, date, tourReservations);
  const activeTime = slots.some((s) => s.time === slotTime) ? slotTime : (slots[0]?.time ?? '');
  const avail = checkTourAvailability({
    tour,
    date,
    time: activeTime,
    adults,
    children,
    infants,
    reservations: tourReservations,
  });
  const quote = calculateTourPrice({ tour, adults, children, infants });

  const pushToCart = (goToCheckout = false) => {
    if (!avail.available) return;
    addToCart({
      serviceType: tour.serviceType,
      serviceId: tour.id,
      serviceSlug: tour.slug,
      title: tour.title[locale],
      subtitle: `${date} · ${activeTime} · ${adults}A${children > 0 ? ` ${children}C` : ''}${infants > 0 ? ` ${infants}I` : ''}`,
      image: tour.images[0],
      destinationSlug: tour.destinationSlug,
      supplierId: tour.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Supplier',
      date,
      startTime: activeTime,
      quantity: 1,
      travellers: Math.max(1, adults + children),
      unitPriceVnd: tour.adultPriceVnd,
      baseSubtotalVnd: quote.subtotalVnd,
      serviceFeeVnd: quote.serviceFeeVnd,
      depositRequiredVnd: 0,
      payableNowVnd: quote.depositDueVnd,
      payableLaterVnd: quote.remainingDueVnd,
      totalPriceVnd: quote.totalVnd,
      confirmationMode: tour.confirmationMode,
      cancellationPolicy: tour.cancellationPolicy,
      metadata: {
        adults,
        children,
        infants,
        durationHours: tour.durationHours,
      },
    });
    showToast(`${t('mkt.addedToCart')}: ${tour.title[locale]}`);
    if (goToCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <Link to={lp('/tours')} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('mkt.backToTours')}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#F6F8FC] border border-[#E2E8F0]">
            <SmartImage src={tour.images[0]} alt={tour.title[locale]} className="w-full h-full object-cover" />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span>{tour.category.replace(/_/g, ' ')}</span>
              <span aria-hidden="true">·</span>
              <span>{tour.durationHours}h</span>
              <span aria-hidden="true">·</span>
              <span>{tour.rating.toFixed(1)} ({tour.reviewCount})</span>
              <span aria-hidden="true">·</span>
              <span>{t('mkt.demoLabel')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{tour.title[locale]}</h1>
            <p className="text-sm text-[#64748B] leading-relaxed">{tour.description[locale]}</p>
          </div>

          {partner && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#64748B]">{t('mkt.operatedBy')}</div>
                <Link to={lp(`/partners/${partner.slug}`)} className="text-sm font-semibold text-[#172B4D] hover:text-[#0066FF]">
                  {partner.name}
                </Link>
                <div className="text-xs text-[#64748B] mt-0.5">{partner.responseTimeLabel[locale]}</div>
              </div>
              <Link to={lp(`/partners/${partner.slug}`)} className="text-xs font-semibold text-[#0066FF] hover:underline whitespace-nowrap">
                {t('mkt.viewPartner')}
              </Link>
            </div>
          )}

          {/* Schedule */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.itinerarySchedule')}</h2>
            <ol className="space-y-3">
              {tour.schedule.map((step, i) => (
                <li key={i} className="flex gap-4 text-sm">
                  <span className="font-mono text-xs font-semibold text-[#0066FF] tabular-nums w-12 shrink-0 pt-0.5">{step.time}</span>
                  <span className="text-[#172B4D]">{step.activity[locale]}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Meeting & Pickup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 text-sm">
              <div className="font-semibold text-[#172B4D] inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#0066FF]" />
                {t('mkt.meetingPoint')}
              </div>
              <p className="text-xs text-[#64748B]">{tour.meetingPoint[locale]}</p>
              <p className="text-xs text-[#64748B]">{tour.pickupInfo[locale]}</p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5 text-sm">
              <div className="font-semibold text-[#172B4D] inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#0066FF]" />
                {t('mkt.returnAndLimits')}
              </div>
              <p className="text-xs text-[#64748B]">{tour.returnInfo[locale]}</p>
              <p className="text-xs text-[#64748B]">{tour.restrictions[locale]}</p>
            </div>
          </div>

          {/* Inclusions / Exclusions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#172B4D]">{t('mkt.inclusions')}</h3>
              <ul className="space-y-1.5 text-xs text-[#172B4D]">
                {tour.inclusions.map((inc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="h-3.5 w-3.5 text-[#0F766E] shrink-0 mt-0.5" />
                    <span>{inc[locale]}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#172B4D]">{t('mkt.exclusions')}</h3>
              <ul className="space-y-1.5 text-xs text-[#64748B]">
                {tour.exclusions.map((exc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <X className="h-3.5 w-3.5 text-[#94A3B8] shrink-0 mt-0.5" />
                    <span>{exc[locale]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right Booking Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div>
              <span className="text-xl font-bold text-[#10233F] tabular-nums">{fmt(tour.adultPriceVnd)}</span>
              <span className="text-xs text-[#64748B] ml-1">/ {t('mkt.adult')}</span>
            </div>
            <span className={`text-xs font-semibold ${tour.confirmationMode === 'INSTANT' ? 'text-[#0F766E]' : 'text-[#B45309]'}`}>
              {tour.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                <Calendar className="h-3.5 w-3.5 inline mr-1" />
                {t('mkt.date')}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                <Clock className="h-3.5 w-3.5 inline mr-1" />
                {t('mkt.departureTime')}
              </label>
              <select
                value={activeTime}
                onChange={(e) => setSlotTime(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white tabular-nums"
              >
                {slots.map((s) => (
                  <option key={s.id} value={s.time}>
                    {s.time} ({Math.max(0, s.capacity - s.booked)} {t('mkt.spotsLeft')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.adult')}</label>
              <input type="number" min={1} max={tour.maxGroupSize} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.child')}</label>
              <input type="number" min={0} max={10} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.infant')}</label>
              <input type="number" min={0} max={5} value={infants} onChange={(e) => setInfants(Math.max(0, Number(e.target.value) || 0))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>

          <div className={`rounded-xl p-3 text-xs flex items-center gap-2 ${avail.available ? 'bg-[#F0FDF4] text-[#166534]' : 'bg-[#FEF2F2] text-[#991B1B]'}`}>
            {avail.available ? <Users className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
            <span>
              {avail.available
                ? `${avail.remainingSpots}/${avail.capacity} ${t('mkt.spotsLeft')}`
                : `${t('mkt.unavailableSlot')} (${avail.reason})`}
            </span>
          </div>

          <div className="space-y-1.5 text-sm pt-2 border-t border-[#E2E8F0]">
            <div className="flex justify-between text-[#64748B]">
              <span>{t('mkt.subtotal')}</span>
              <span className="tabular-nums">{fmt(quote.subtotalVnd)}</span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>{t('mkt.serviceFee')}</span>
              <span className="tabular-nums">{fmt(quote.serviceFeeVnd)}</span>
            </div>
            <div className="flex justify-between font-bold text-[#10233F] text-base pt-2 border-t border-[#E2E8F0]">
              <span>{t('mkt.total')}</span>
              <span className="tabular-nums">{fmt(quote.totalVnd)}</span>
            </div>
          </div>

          {tour.confirmationMode === 'SUPPLIER_CONFIRMATION' && (
            <p className="text-xs text-[#B45309] bg-[#FFFBEB] rounded-xl p-3">
              {t('mkt.pendingWarning')}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={!avail.available}
              onClick={() => pushToCart(false)}
              className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] hover:bg-[#F6F8FC] text-sm font-semibold disabled:opacity-40"
            >
              {t('mkt.addToCart')}
            </button>
            <button
              type="button"
              disabled={!avail.available}
              onClick={() => pushToCart(true)}
              className="flex-1 h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold disabled:opacity-40"
            >
              {t('mkt.bookNow')}
            </button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={tour.destinationSlug}
        currentId={tour.id}
        currentModule="tour"
        supplierId={tour.supplierId}
      />
    </div>
  );
}

export function ExperienceDetailPage() {
  return <TourDetailPage />;
}

export function TicketsListPage() {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const [validity, setValidity] = useState('all');

  const items = DEMO_TICKETS.filter((tk) => {
    if (dest && tk.destinationSlug !== dest) return false;
    if (validity !== 'all' && tk.validityType !== validity) return false;
    return true;
  });

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B45309]">{t('mkt.demoQrWarning')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.ticketsTitle')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('mkt.ticketsSubtitle')}</p>
        </div>
        <Link to={lp('/my-tickets')} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#172B4D] hover:border-[#0066FF] whitespace-nowrap self-start">
          {t('mkt.myTicketsLink')}
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap gap-3">
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 14).map((d) => (
            <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
          ))}
        </select>
        <select value={validity} onChange={(e) => setValidity(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="all">{t('mkt.allValidity')}</option>
          <option value="TIMED_ENTRY">{t('mkt.timedEntry')}</option>
          <option value="DATE_SPECIFIC">{t('mkt.dateSpecific')}</option>
          <option value="OPEN_DATE">{t('mkt.openDate')}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((tk) => {
          const minPrice = Math.min(...tk.options.map((o) => o.priceVnd));
          const destLabel = DESTINATIONS.find((d) => d.slug === tk.destinationSlug)?.name[locale] ?? tk.destinationSlug;
          return (
            <ServiceCard
              key={tk.id}
              saveKey={`ticket:${tk.id}`}
              to={lp(`/tickets/${tk.slug}`)}
              image={tk.images[0]}
              title={tk.title[locale]}
              kicker={`${destLabel} · ${tk.validityType === 'OPEN_DATE' ? t('mkt.openDate') : tk.validityType === 'TIMED_ENTRY' ? t('mkt.timedEntry') : t('mkt.dateSpecific')}`}
              metaLine={`${tk.openingHours} · ${tk.options.length} options`}
              priceVnd={minPrice}
              priceUnit={t('mkt.fromPerTicket')}
              rating={tk.rating}
              reviewCount={tk.reviewCount}
              availabilityNote={`${Math.max(0, tk.dailyQuota - tk.usedTodaySeed)} ${t('mkt.spotsLeft')}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function TicketDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const ticket = getTicketBySlug(slug);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [optionId, setOptionId] = useState(ticket?.options[0]?.id ?? '');
  const [date, setDate] = useState(DEFAULT_DATE);
  const [timeSlot, setTimeSlot] = useState(ticket?.timeSlots[0] ?? '');
  const [quantity, setQuantity] = useState(2);

  if (!ticket) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/tickets')} className="text-sm font-semibold text-[#0066FF]">{t('mkt.backToTickets')}</Link>
      </div>
    );
  }

  const selectedOption = ticket.options.find((o) => o.id === optionId) ?? ticket.options[0];
  const partner = getPartnerById(ticket.supplierId);
  const calc = validateAndPriceTicket({
    ticket,
    option: selectedOption,
    quantity,
    date: ticket.validityType === 'OPEN_DATE' ? undefined : date,
    timeSlot: ticket.validityType === 'TIMED_ENTRY' ? timeSlot : undefined,
  });

  const handleAdd = (checkoutNow = false) => {
    if (!calc.valid || !selectedOption) return;
    addToCart({
      serviceType: 'ATTRACTION_TICKET',
      serviceId: ticket.id,
      serviceSlug: ticket.slug,
      title: `${ticket.title[locale]} (${selectedOption.label[locale]})`,
      subtitle: `${ticket.validityType === 'OPEN_DATE' ? t('mkt.openDate') : `${date}${timeSlot ? ` · ${timeSlot}` : ''}`}`,
      image: ticket.images[0],
      destinationSlug: ticket.destinationSlug,
      supplierId: ticket.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo',
      date: ticket.validityType === 'OPEN_DATE' ? DEFAULT_DATE : date,
      startTime: timeSlot || undefined,
      quantity,
      travellers: quantity,
      unitPriceVnd: selectedOption.priceVnd,
      baseSubtotalVnd: calc.subtotalVnd,
      serviceFeeVnd: calc.serviceFeeVnd,
      depositRequiredVnd: 0,
      payableNowVnd: calc.totalVnd,
      payableLaterVnd: 0,
      totalPriceVnd: calc.totalVnd,
      confirmationMode: ticket.confirmationMode,
      cancellationPolicy: ticket.cancellationPolicy,
      metadata: {
        optionId: selectedOption.id,
        validityType: ticket.validityType,
        validUntilIso: calc.validUntilIso,
      },
    });
    showToast(t('mkt.addedToCart'));
    if (checkoutNow) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/tickets')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('mkt.backToTickets')}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={ticket.images[0]} alt={ticket.title[locale]} className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{ticket.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{ticket.description[locale]}</p>
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs text-[#92400E]">
            {t('mkt.demoQrWarning')} — {ticket.entryInstructions[locale]}
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs text-[#64748B] space-y-1">
            <div><strong className="text-[#172B4D]">{t('mkt.openingHours')}:</strong> {ticket.openingHours}</div>
            <div><strong className="text-[#172B4D]">{t('mkt.address')}:</strong> {ticket.address[locale]}</div>
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#172B4D]">{t('mkt.selectOption')}</label>
            {ticket.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOptionId(opt.id)}
                className={`w-full text-left rounded-xl border p-3 transition-colors ${
                  selectedOption.id === opt.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex justify-between gap-2 text-sm font-semibold text-[#172B4D]">
                  <span>{opt.label[locale]}</span>
                  <span className="tabular-nums">{fmt(opt.priceVnd)}</span>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">{opt.description[locale]}</p>
              </button>
            ))}
          </div>

          {ticket.validityType !== 'OPEN_DATE' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">{t('mkt.date')}</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
              </div>
              {ticket.validityType === 'TIMED_ENTRY' && ticket.timeSlots.length > 0 && (
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">{t('mkt.timeSlot')}</label>
                  <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white tabular-nums">
                    {ticket.timeSlots.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs text-[#64748B] mb-1">{t('mkt.quantity')}</label>
            <input type="number" min={1} max={selectedOption.maxPerOrder} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          </div>

          <div className="space-y-1.5 text-sm pt-2 border-t border-[#E2E8F0]">
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.subtotal')}</span><span className="tabular-nums">{fmt(calc.subtotalVnd)}</span></div>
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.serviceFee')}</span><span className="tabular-nums">{fmt(calc.serviceFeeVnd)}</span></div>
            <div className="flex justify-between font-bold text-[#10233F] text-base pt-2 border-t border-[#E2E8F0]"><span>{t('mkt.total')}</span><span className="tabular-nums">{fmt(calc.totalVnd)}</span></div>
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={!calc.valid} onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold disabled:opacity-40">{t('mkt.addToCart')}</button>
            <button type="button" disabled={!calc.valid} onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold disabled:opacity-40">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={ticket.destinationSlug}
        currentId={ticket.id}
        currentModule="ticket"
        supplierId={ticket.supplierId}
      />
    </div>
  );
}
