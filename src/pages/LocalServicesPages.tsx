import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ArrowLeft, Check, Coffee, ExternalLink, Map as MapIcon, List as ListIcon, Share2, ShieldCheck, Sparkles, Utensils } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS, getVenueBySlug, getLocalProductBySlug } from '@/data/diningWellnessData';
import { DEMO_PACKAGES, getPackageBySlug } from '@/data/packagesData';
import { getPartnerById, getPartnerBySlug } from '@/data/partnersData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DESTINATIONS } from '@/data/destinations';
import {
  DEMO_CAFE_MENU,
  DEMO_DINING_TABLES,
  DEMO_SPA_STAFF,
  DEMO_SPA_TREATMENTS,
} from '@/data/localV2Data';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { ServiceCard } from '@/components/marketplace/ServiceCard';
import { MediaGalleryLightbox } from '@/components/marketplace/MediaGalleryLightbox';
import { IndustryStorefrontView } from '@/components/v50/IndustryStorefrontView';
import { StorefrontBookingPanel } from '@/components/business/StorefrontBookingPanel';
import { NTripSmartMapCanvas } from '@/components/maps/NTripSmartMapCanvas';
import { CURRENCY_MAP_V8, type CurrencyV8 } from '@/core/v8/currencyV8';
import { toUnifiedLocaleCode } from '@/core/v8/businessOsI18n';
import { buildExternalDirectionsUrl } from '@/config/mapConfig';
import {
  calculateRuleBasedPrice,
  mapVenueOptionTypeToPricingUnit,
  resolveBusinessRules,
} from '@/config/businessRuleRegistry';
import { findCanonicalItemBySlug } from '@/services/canonicalCatalogService';
import { getAllPartnerCrossModuleItems, resolvePackageIncludedRoute } from '@/services/interlinkService';
import { RelatedModulesSection } from '@/components/common/RelatedModulesSection';
import {
  checkSpaAppointmentAvailability,
  findAvailableDiningTable,
  validateAndPriceMenuLine,
} from '@/services/localServicesEngine';
import type { LocalVenueKind } from '@/types';
import type { IndustryKindV50 } from '@/types/v50';

const DEFAULT_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');

function getDestinationCoords(slug: string): { lat: number; lng: number } {
  const dest = DESTINATIONS.find((d) => d.slug === slug);
  return dest?.coordinates ?? { lat: 14.0583, lng: 108.2772 };
}

export function VenuesListPage({ kind }: { kind: LocalVenueKind }) {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const [rainyOnly, setRainyOnly] = useState(false);
  const [instantOnly, setInstantOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const items = DEMO_VENUES.filter(
    (v) =>
      v.kind === kind &&
      (!dest || v.destinationSlug === dest) &&
      (!rainyOnly || v.rainyDayFriendly) &&
      (!instantOnly || v.confirmationMode === 'INSTANT')
  );

  const title =
    kind === 'restaurant' ? t('mkt.restaurantsTitle') : kind === 'coffee' ? t('mkt.coffeeTitle') : t('mkt.wellnessTitle');
  const routePrefix = kind === 'restaurant' ? '/restaurants' : kind === 'coffee' ? '/coffee' : '/wellness';

  const mapMarkers = useMemo(
    () =>
      items.map((v, idx) => {
        const base = getDestinationCoords(v.destinationSlug);
        return {
          id: v.id,
          lat: base.lat + (idx % 3 - 1) * 0.008,
          lng: base.lng + (Math.floor(idx / 3) % 3 - 1) * 0.008,
          label: v.title[locale],
          priceLabel: v.priceRangeLabel,
          category: v.kind,
        };
      }),
    [items, locale]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{title}</h1>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
            <option value="">{t('mkt.allDestinations')}</option>
            {DESTINATIONS.slice(0, 14).map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B4D] cursor-pointer">
            <input type="checkbox" checked={rainyOnly} onChange={(e) => setRainyOnly(e.target.checked)} />
            <span>{t('mkt.rainyDayFriendly')}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B4D] cursor-pointer">
            <input type="checkbox" checked={instantOnly} onChange={(e) => setInstantOnly(e.target.checked)} />
            <span>{t('mkt.instantConfirm')}</span>
          </label>
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold ${
              viewMode === 'list' ? 'bg-white text-[#0066FF] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            <ListIcon className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold ${
              viewMode === 'map' ? 'bg-white text-[#0066FF] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Map
          </button>
        </div>
      </div>

      {viewMode === 'map' ? (
        <div className="rounded-2xl border border-[#E2E8F0] overflow-hidden bg-white">
          <NTripSmartMapCanvas
            markers={mapMarkers}
            heightClassName="h-[520px]"
            ariaLabel={`${title} map view`}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((v) => {
            const minPrice = Math.min(...v.options.map((o) => o.priceVnd));
            const subActionHref =
              v.kind === 'coffee'
                ? `/coffee/${v.slug}/menu`
                : v.kind === 'wellness'
                  ? `/wellness/${v.slug}/treatments`
                  : `/restaurants/${v.slug}/menu`;
            const subActionLabel =
              v.kind === 'coffee'
                ? t('localServicesUi.viewMenuCount', { count: DEMO_CAFE_MENU.length })
                : v.kind === 'wellness'
                  ? t('localServicesUi.viewTreatmentsCount', { count: DEMO_SPA_TREATMENTS.length })
                  : t('localServicesUi.tableAndMenu');
            return (
              <div key={v.id} className="flex flex-col gap-2">
                <ServiceCard
                  saveKey={`venue:${v.id}`}
                  to={lp(`${routePrefix}/${v.slug}`)}
                  image={v.images[0]}
                  title={v.title[locale]}
                  kicker={`${v.subCategory[locale]} · ${v.openingHours}`}
                  metaLine={`${v.priceRangeLabel} · ${v.rainyDayFriendly ? t('mkt.rainyDayFriendly') : v.address[locale]}`}
                  priceVnd={minPrice}
                  priceUnit={minPrice === 0 ? undefined : t('mkt.perOption')}
                  rating={v.rating}
                  reviewCount={v.reviewCount}
                  availabilityNote={v.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
                />
                <Link
                  to={lp(subActionHref)}
                  className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] hover:text-[#0066FF] px-3 py-2 text-xs font-semibold text-[#172B4D] transition-colors"
                >
                  {subActionLabel}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RestaurantsListPage() {
  return <VenuesListPage kind="restaurant" />;
}
export function CoffeeListPage() {
  return <VenuesListPage kind="coffee" />;
}
export function WellnessListPage() {
  return <VenuesListPage kind="wellness" />;
}

export function VenueDetailPage({ backTo }: { backTo: string }) {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const venue = getVenueBySlug(slug);
  const ecoRefItem = findCanonicalItemBySlug(searchParams.get('ecoRef'));
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);
  const existingReservations = useNTripV2Store((s) => s.tableReservations);
  const existingSpaAppointments = useNTripV2Store((s) => s.spaAppointments);

  const [optionId, setOptionId] = useState(venue?.options[0]?.id ?? '');
  const [date, setDate] = useState(DEFAULT_DATE);
  const [time, setTime] = useState('18:30');
  const [guests, setGuests] = useState(2);

  // Coffee quick-customizer state (wired to hardened localServicesEngine by stable ID)
  const [coffeeItemId, setCoffeeItemId] = useState(DEMO_CAFE_MENU[0].id);
  const [coffeeSizeId, setCoffeeSizeId] = useState(DEMO_CAFE_MENU[0].sizes?.[0]?.id ?? '');
  const [coffeeMilkId, setCoffeeMilkId] = useState(DEMO_CAFE_MENU[0].milkOptions?.[0]?.id ?? '');
  const [coffeeToppingIds, setCoffeeToppingIds] = useState<string[]>([]);

  // Spa quick-check state
  const [spaTreatmentId, setSpaTreatmentId] = useState(DEMO_SPA_TREATMENTS[0].id);
  const [spaStaffId, setSpaStaffId] = useState(DEMO_SPA_STAFF[0].staffId);
  const [spaRoomId, setSpaRoomId] = useState('room-zen-1');

  if (!venue) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold">{t('common.notFoundTitle')}</h1>
        <Link to={lp(backTo)} className="text-sm font-semibold text-[#0066FF]">{t('common.back')}</Link>
      </div>
    );
  }

  const opt = venue.options.find((o) => o.id === optionId) ?? venue.options[0];
  const partner = getPartnerById(venue.supplierId);
  const coords = getDestinationCoords(venue.destinationSlug);

  // Universal Business Rule Registry pricing (replaces hardcoded 4% flat fee)
  const industryKey = venue.kind === 'wellness' ? 'wellness' : venue.kind === 'coffee' ? 'coffee' : 'restaurant';
  const rules = resolveBusinessRules({ industry: industryKey });
  const pricingUnit = mapVenueOptionTypeToPricingUnit(opt.type);
  const pricing = calculateRuleBasedPrice({
    rules,
    pricingUnitOverride: pricingUnit,
    unitPriceVnd: opt.priceVnd,
    quantity: 1,
    participants: guests,
    requireDeposit: opt.type === 'table_reservation' ? false : opt.priceVnd > 0 && rules.depositRateBps > 0,
  });

  // Live engine checks by industry
  const coffeeItem = DEMO_CAFE_MENU.find((m) => m.id === coffeeItemId) ?? DEMO_CAFE_MENU[0];
  const coffeeCalc =
    venue.kind === 'coffee'
      ? validateAndPriceMenuLine({
          item: coffeeItem,
          quantity: 1,
          sizeId: coffeeSizeId || coffeeItem.sizes?.[0]?.id,
          milkOptionId: coffeeMilkId || undefined,
          toppingIds: coffeeToppingIds,
          localeSnapshot: locale,
        })
      : null;

  const tableCheck =
    venue.kind === 'restaurant'
      ? findAvailableDiningTable({
          tables: DEMO_DINING_TABLES,
          venueId: DEMO_DINING_TABLES.some((tb) => tb.venueId === venue.id) ? venue.id : 'ven-rest-dl',
          date,
          startTime: time,
          durationMinutes: opt.durationMinutes ?? 90,
          partySize: guests,
          openingHours: venue.openingHours,
          reservationDepositVnd: opt.type === 'table_reservation' ? rules.depositFixedVnd : 0,
          existingReservations,
        })
      : null;

  const spaTreatment = DEMO_SPA_TREATMENTS.find((x) => x.id === spaTreatmentId) ?? DEMO_SPA_TREATMENTS[0];
  const spaStaff = DEMO_SPA_STAFF.find((s) => s.staffId === spaStaffId) ?? DEMO_SPA_STAFF[0];
  const treatmentsMap = Object.fromEntries(DEMO_SPA_TREATMENTS.map((tr) => [tr.id, tr]));
  const spaCheck =
    venue.kind === 'wellness'
      ? checkSpaAppointmentAvailability({
          treatment: spaTreatment,
          staff: spaStaff,
          roomId: spaRoomId,
          date,
          startTime: time,
          treatmentsById: treatmentsMap,
          existingAppointments: existingSpaAppointments,
        })
      : null;

  const serviceType =
    venue.kind === 'wellness' ? 'WELLNESS' : venue.kind === 'coffee' ? 'COFFEE_VOUCHER' : 'RESTAURANT';

  const handleAdd = (goCheckout = false) => {
    addToCart({
      serviceType,
      serviceId: venue.id,
      serviceSlug: venue.slug,
      title: `${venue.title[locale]} — ${opt.label[locale]}`,
      subtitle: `${date} · ${time} · ${guests} pax`,
      image: venue.images[0],
      destinationSlug: venue.destinationSlug,
      supplierId: venue.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Venue',
      date,
      startTime: time,
      quantity: 1,
      travellers: guests,
      unitPriceVnd: opt.priceVnd,
      baseSubtotalVnd: pricing.baseSubtotalVnd,
      serviceFeeVnd: pricing.serviceFeeVnd,
      depositRequiredVnd: pricing.depositRequiredVnd,
      payableNowVnd: pricing.depositRequiredVnd > 0 ? pricing.depositRequiredVnd : pricing.totalPayableVnd,
      payableLaterVnd: pricing.payableLaterVnd,
      totalPriceVnd: pricing.totalPayableVnd,
      confirmationMode: venue.confirmationMode,
      cancellationPolicy: venue.cancellationPolicy,
      metadata: {
        optionType: opt.type,
        pricingUnit: pricing.pricingUnit,
        ruleVersion: pricing.appliedRuleVersion,
        durationHours: opt.durationMinutes ? opt.durationMinutes / 60 : 1.5,
      },
    });
    showToast(t('mkt.addedToCart'));
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  // Never substitute an unrelated curated venue for a legacy `?ecoRef=` catalog reference.
  if (ecoRefItem) {
    return <Navigate to={lp(ecoRefItem.detailRoute)} replace />;
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp(backTo)} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <MediaGalleryLightbox images={venue.images} alt={venue.title[locale]} />
          <div className="text-xs text-[#64748B]">{venue.subCategory[locale]} · {venue.openingHours} · {t('mkt.demoLabel')}</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{venue.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{venue.description[locale]}</p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
            <span><strong className="text-[#172B4D]">{t('mkt.address')}:</strong> {venue.address[locale]}</span>
            <a
              href={buildExternalDirectionsUrl(coords.lat, coords.lng, venue.title[locale])}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0F766E] font-semibold hover:underline"
            >
              Directions <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* Connected Industry Workflow Engines */}
          {venue.kind === 'coffee' && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B45309]">
                  <Coffee className="h-4 w-4" />
                  {t('localServicesUi.coffeeMenuHeading', { count: DEMO_CAFE_MENU.length })}
                </div>
                <Link
                  to={lp(`/coffee/${venue.slug}/menu`)}
                  className="inline-flex items-center rounded-lg bg-[#0066FF] hover:bg-[#0052CC] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  {t('localServicesUi.openFullMenuBtn')}
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_CAFE_MENU.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setCoffeeItemId(m.id);
                      setCoffeeSizeId(m.sizes?.[0]?.id ?? '');
                      setCoffeeMilkId(m.milkOptions?.[0]?.id ?? '');
                      setCoffeeToppingIds([]);
                    }}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      coffeeItemId === m.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#0F766E]">{m.category}</div>
                        <div className="text-xs font-bold text-[#10233F]">{m.name[locale]}</div>
                      </div>
                      <span className="text-xs font-bold text-[#10233F] tabular-nums shrink-0">{fmt(m.basePriceVnd)}</span>
                    </div>
                    <p className="text-[11px] text-[#64748B] line-clamp-2 mt-1">{m.description[locale]}</p>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
                <div className="text-[11px] font-semibold text-[#64748B]">
                  {t('localServicesUi.quickCupLabel')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <select
                    value={coffeeItemId}
                    onChange={(e) => {
                      const next = DEMO_CAFE_MENU.find((m) => m.id === e.target.value) ?? DEMO_CAFE_MENU[0];
                      setCoffeeItemId(next.id);
                      setCoffeeSizeId(next.sizes?.[0]?.id ?? '');
                      setCoffeeMilkId(next.milkOptions?.[0]?.id ?? '');
                      setCoffeeToppingIds([]);
                    }}
                    className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white"
                  >
                    {DEMO_CAFE_MENU.map((m) => <option key={m.id} value={m.id}>{m.name[locale]}</option>)}
                  </select>
                  <select value={coffeeSizeId} onChange={(e) => setCoffeeSizeId(e.target.value)} className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white">
                    {(coffeeItem.sizes ?? []).map((s) => <option key={s.id} value={s.id}>{s.label[locale]} (+{fmt(s.priceDeltaVnd)})</option>)}
                  </select>
                  <select value={coffeeMilkId} onChange={(e) => setCoffeeMilkId(e.target.value)} className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white">
                    <option value="">{t('localServicesUi.noExtraMilk')}</option>
                    {(coffeeItem.milkOptions ?? []).map((mk) => <option key={mk.id} value={mk.id}>{mk.label[locale]} (+{fmt(mk.priceDeltaVnd)})</option>)}
                  </select>
                </div>
                {coffeeCalc && (
                  <div className="text-xs font-semibold text-[#10233F]">
                    {coffeeCalc.ok ? `Sample cup price: ${fmt(coffeeCalc.line.lineTotalVnd)} (0% pickup markup)` : `Validation error: ${coffeeCalc.message}`}
                  </div>
                )}
              </div>
            </div>
          )}

          {venue.kind === 'restaurant' && tableCheck && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                  <Utensils className="h-4 w-4" /> Table Availability & Opening Hours Check
                </div>
                <Link to={lp(`/restaurants/${venue.slug}/menu`)} className="text-[11px] font-semibold text-[#0066FF] hover:underline">
                  Full table booking
                </Link>
              </div>
              <div className={`rounded-lg px-3 py-2 text-xs font-medium ${tableCheck.available ? 'bg-[#ECFDF5] text-[#0F766E]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                {tableCheck.available && tableCheck.table
                  ? `Table available: ${tableCheck.table.label} (${tableCheck.table.area}, up to ${tableCheck.table.seatingCapacity} guests)`
                  : `Unavailable: ${tableCheck.reason?.replace(/_/g, ' ')}`}
              </div>
            </div>
          )}

          {venue.kind === 'wellness' && spaCheck && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F766E]">
                  <Sparkles className="h-4 w-4" />
                  {t('localServicesUi.spaHeading', { count: DEMO_SPA_TREATMENTS.length })}
                </div>
                <Link
                  to={lp(`/wellness/${venue.slug}/treatments`)}
                  className="inline-flex items-center rounded-lg bg-[#0066FF] hover:bg-[#0052CC] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  {t('localServicesUi.openSpaSchedulerBtn')}
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_SPA_TREATMENTS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setSpaTreatmentId(tr.id)}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      spaTreatmentId === tr.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#0F766E]">{tr.durationMinutes} min · +{tr.prepMinutes + tr.cleanupMinutes}m buffer</div>
                        <div className="text-xs font-bold text-[#10233F]">{tr.name[locale]}</div>
                      </div>
                      <span className="text-xs font-bold text-[#10233F] tabular-nums shrink-0">{fmt(tr.basePriceVnd)}</span>
                    </div>
                    <p className="text-[11px] text-[#64748B] line-clamp-2 mt-1">{tr.description[locale]}</p>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
                <div className="text-[11px] font-semibold text-[#64748B]">
                  {t('localServicesUi.spaGuardLabel')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <select value={spaTreatmentId} onChange={(e) => setSpaTreatmentId(e.target.value)} className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white">
                    {DEMO_SPA_TREATMENTS.map((tr) => <option key={tr.id} value={tr.id}>{tr.name[locale]}</option>)}
                  </select>
                  <select value={spaStaffId} onChange={(e) => setSpaStaffId(e.target.value)} className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white">
                    {DEMO_SPA_STAFF.map((st) => <option key={st.staffId} value={st.staffId}>{st.name} (★ {st.rating})</option>)}
                  </select>
                  <select value={spaRoomId} onChange={(e) => setSpaRoomId(e.target.value)} className="h-9 rounded-lg border border-[#E2E8F0] px-2 bg-white">
                    <option value="room-zen-1">Room Zen 1</option>
                    <option value="room-zen-2">Room Zen 2</option>
                    <option value="room-wash-1">Herbal Wash Room</option>
                  </select>
                </div>
                <div className={`rounded-lg px-3 py-2 text-xs font-medium ${spaCheck.available ? 'bg-[#ECFDF5] text-[#0F766E]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                  {spaCheck.available
                    ? `Slot available · Ends ${spaCheck.endTime} (${spaCheck.totalBlockMinutes} min total incl. prep/cleanup)`
                    : `Conflict detected: ${spaCheck.reason?.replace(/_/g, ' ')}`}
                </div>
              </div>
            </div>
          )}

          <IndustryStorefrontView
            industry={(venue.kind === 'wellness' ? 'spa' : venue.kind === 'coffee' ? 'cafe' : 'restaurant') as IndustryKindV50}
            locale={locale}
            activeLabel={t('v50.storefrontSectionsLabel')}
            modesLabel={t('v50.commerceModesLabel')}
          />
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="space-y-2">
            {venue.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setOptionId(o.id)}
                className={`w-full text-left rounded-xl border p-3 ${opt.id === o.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0]'}`}
              >
                <div className="flex justify-between gap-2 text-sm font-semibold text-[#172B4D]">
                  <span>{o.label[locale]}</span>
                  <span className="tabular-nums">{o.priceVnd === 0 ? t('mkt.freeReservation') : fmt(o.priceVnd)}</span>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">{o.description[locale]}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-2 text-xs tabular-nums" />
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-2 text-xs tabular-nums" />
            <input type="number" min={1} max={12} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} className="h-10 rounded-xl border border-[#E2E8F0] px-2 text-xs tabular-nums" />
          </div>

          <div className="space-y-1 text-xs text-[#64748B] pt-2 border-t border-[#F1F5F9]">
            <div className="flex justify-between">
              <span>Subtotal ({pricing.multiplierLabel})</span>
              <span className="tabular-nums">{fmt(pricing.baseSubtotalVnd)}</span>
            </div>
            <div className="flex justify-between">
              <span>Service fee (rule: {(rules.serviceFeeRateBps / 100).toFixed(1)}%)</span>
              <span className="tabular-nums">{fmt(pricing.serviceFeeVnd)}</span>
            </div>
            {pricing.depositRequiredVnd > 0 && (
              <div className="flex justify-between text-[#0F766E] font-medium">
                <span>Deposit now</span>
                <span className="tabular-nums">{fmt(pricing.depositRequiredVnd)}</span>
              </div>
            )}
          </div>

          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('mkt.total')}</span>
            <span className="tabular-nums">{pricing.totalPayableVnd === 0 ? t('mkt.freeReservation') : fmt(pricing.totalPayableVnd)}</span>
          </div>

          <div className="flex gap-2">
            <button data-testid="venue-add-cart-btn" type="button" onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">{t('mkt.addToCart')}</button>
            <button data-testid="venue-book-now-btn" type="button" onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={venue.destinationSlug}
        currentId={venue.id}
        currentModule={venue.kind}
        supplierId={venue.supplierId}
      />
    </div>
  );
}

export function RestaurantDetailPage() {
  return <VenueDetailPage backTo="/restaurants" />;
}
export function CoffeeDetailPage() {
  return <VenueDetailPage backTo="/coffee" />;
}
export function WellnessDetailPage() {
  return <VenueDetailPage backTo="/wellness" />;
}

export function LocalProductsListPage() {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const list = useMemo(
    () => (dest ? DEMO_LOCAL_PRODUCTS.filter((p) => p.destinationSlug === dest) : DEMO_LOCAL_PRODUCTS),
    [dest]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.localProductsTitle')}</h1>
        </div>
        <select
          value={dest}
          onChange={(e) => setDest(e.target.value)}
          aria-label="Filter destination"
          className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {list.map((p) => (
          <ServiceCard
            key={p.id}
            saveKey={`product:${p.id}`}
            to={lp(`/local-products/${p.slug}`)}
            image={p.images[0]}
            title={p.title[locale]}
            kicker={`${p.categoryLabel[locale]} · ${p.unitLabel[locale]}`}
            metaLine={p.originNote[locale]}
            priceVnd={p.priceVnd}
            priceUnit={p.unitLabel[locale]}
            rating={p.rating}
            reviewCount={p.reviewCount}
            availabilityNote={p.stockCount > 0 ? `${p.stockCount} in demo stock` : 'Out of stock'}
          />
        ))}
      </div>
    </div>
  );
}

export function LocalProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const product = getLocalProductBySlug(slug);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);
  const [qty, setQty] = useState(1);
  const [fulfillment, setFulfillment] = useState<'pickup' | 'local_delivery'>('pickup');

  if (!product) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }

  const outOfStock = product.stockCount <= 0;
  const clampedQty = Math.min(Math.max(1, qty), Math.max(1, product.stockCount));
  const partner = getPartnerById(product.supplierId);
  const rules = resolveBusinessRules({ industry: 'local_retail' });
  const deliveryFeeVnd = fulfillment === 'local_delivery' ? 25000 : 0;
  const pricing = calculateRuleBasedPrice({
    rules,
    unitPriceVnd: product.priceVnd,
    quantity: clampedQty,
    deliveryFeeVnd,
  });

  const handleAdd = (goCheckout = false) => {
    if (outOfStock) {
      showToast('This product is currently out of stock.');
      return;
    }
    addToCart({
      serviceType: 'LOCAL_PRODUCT',
      serviceId: product.id,
      serviceSlug: product.slug,
      title: product.title[locale],
      subtitle: `${clampedQty} × ${product.unitLabel[locale]} · ${fulfillment === 'local_delivery' ? 'Local delivery' : 'Pickup'}`,
      image: product.images[0],
      destinationSlug: product.destinationSlug,
      supplierId: product.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Shop',
      date: DEFAULT_DATE,
      quantity: clampedQty,
      travellers: 1,
      unitPriceVnd: product.priceVnd,
      baseSubtotalVnd: pricing.baseSubtotalVnd,
      serviceFeeVnd: pricing.serviceFeeVnd,
      depositRequiredVnd: 0,
      payableNowVnd: pricing.totalPayableVnd,
      payableLaterVnd: 0,
      totalPriceVnd: pricing.totalPayableVnd,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: {
        unit: product.unitLabel[locale],
        fulfillment,
        deliveryFeeVnd,
        ruleVersion: pricing.appliedRuleVersion,
      },
    });
    showToast(t('mkt.addedToCart'));
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/local-products')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <MediaGalleryLightbox images={product.images} alt={product.title[locale]} aspectClassName="aspect-[4/3]" />
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="text-xs text-[#64748B]">{product.categoryLabel[locale]} · {product.originNote[locale]}</div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{product.title[locale]}</h1>
          <IndustryStorefrontView
            industry="local_retail"
            locale={locale}
            activeLabel={t('v50.storefrontSectionsLabel')}
            modesLabel={t('v50.commerceModesLabel')}
          />
          <p className="text-sm text-[#64748B]">{product.description[locale]}</p>
          <div className="text-xl font-bold text-[#10233F] tabular-nums">
            {fmt(product.priceVnd)} <span className="text-xs font-normal text-[#64748B]">/ {product.unitLabel[locale]}</span>
          </div>
          <div className={`text-xs font-semibold ${outOfStock ? 'text-[#DC2626]' : 'text-[#0F766E]'}`}>
            {outOfStock ? 'Out of stock — checkout disabled' : `${product.stockCount} in demo stock`}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min={1}
              max={Math.max(1, product.stockCount)}
              disabled={outOfStock}
              value={clampedQty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums disabled:opacity-50"
            />
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setFulfillment('pickup')}
                className={`px-3 py-2 rounded-xl border font-semibold ${fulfillment === 'pickup' ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0]'}`}
              >
                Pickup
              </button>
              <button
                type="button"
                onClick={() => setFulfillment('local_delivery')}
                className={`px-3 py-2 rounded-xl border font-semibold ${fulfillment === 'local_delivery' ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0]'}`}
              >
                Local delivery (+{fmt(25000)})
              </button>
            </div>
          </div>
          <div className="text-xs text-[#64748B] space-y-1 border-t border-[#F1F5F9] pt-2">
            <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{fmt(pricing.baseSubtotalVnd)}</span></div>
            <div className="flex justify-between"><span>Service fee (rule: {(rules.serviceFeeRateBps / 100).toFixed(1)}%)</span><span className="tabular-nums">{fmt(pricing.serviceFeeVnd)}</span></div>
            {deliveryFeeVnd > 0 && <div className="flex justify-between"><span>Local delivery</span><span className="tabular-nums">{fmt(deliveryFeeVnd)}</span></div>}
            <div className="flex justify-between font-bold text-[#10233F] pt-1"><span>{t('mkt.total')}</span><span className="tabular-nums">{fmt(pricing.totalPayableVnd)}</span></div>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={outOfStock} onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold disabled:opacity-40">{t('mkt.addToCart')}</button>
            <button type="button" disabled={outOfStock} onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold disabled:opacity-40">{t('mkt.bookNow')}</button>
          </div>
        </div>
      </div>

      <RelatedModulesSection
        destinationSlug={product.destinationSlug}
        currentId={product.id}
        currentModule="local_product"
        supplierId={product.supplierId}
      />
    </div>
  );
}

export function PackagesListPage() {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const items = DEMO_PACKAGES.filter((p) => !dest || p.destinationSlug === dest);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.packagesTitle')}</h1>
        <p className="text-sm text-[#64748B] mt-1">{t('mkt.packagesSubtitle')}</p>
      </div>
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 14).map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map((p) => (
          <ServiceCard
            key={p.id}
            saveKey={`package:${p.id}`}
            to={lp(`/packages/${p.slug}`)}
            image={p.images[0]}
            title={p.title[locale]}
            kicker={`${p.durationDays}D${p.durationNights}N · -${p.savingsPercent}% bundle`}
            metaLine={`${p.includedItems.length} included items`}
            priceVnd={p.packagePricePerPersonVnd}
            priceUnit={t('mkt.perPerson')}
            rating={p.rating}
            reviewCount={p.reviewCount}
            availabilityNote={p.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
          />
        ))}
      </div>
    </div>
  );
}

export function PackageDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const pkg = getPackageBySlug(slug);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [date, setDate] = useState(DEFAULT_DATE);
  const [travellers, setTravellers] = useState(pkg?.minTravellers ?? 2);

  if (!pkg) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }

  const partner = getPartnerById(pkg.supplierId);
  const rules = resolveBusinessRules({ industry: 'package' });
  const pricing = calculateRuleBasedPrice({
    rules,
    unitPriceVnd: pkg.packagePricePerPersonVnd,
    participants: travellers,
    requireDeposit: true,
  });

  const handleAdd = (goCheckout = false) => {
    addToCart({
      serviceType: 'PACKAGE',
      serviceId: pkg.id,
      serviceSlug: pkg.slug,
      title: pkg.title[locale],
      subtitle: `${date} · ${travellers} pax · ${pkg.durationDays}D${pkg.durationNights}N`,
      image: pkg.images[0],
      destinationSlug: pkg.destinationSlug,
      supplierId: pkg.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Bundle',
      date,
      quantity: 1,
      travellers,
      unitPriceVnd: pkg.packagePricePerPersonVnd,
      baseSubtotalVnd: pricing.baseSubtotalVnd,
      serviceFeeVnd: pricing.serviceFeeVnd,
      depositRequiredVnd: pricing.depositRequiredVnd,
      payableNowVnd: pricing.totalPayableVnd,
      payableLaterVnd: 0,
      totalPriceVnd: pricing.totalPayableVnd,
      confirmationMode: pkg.confirmationMode,
      cancellationPolicy: pkg.cancellationPolicy,
      metadata: {
        durationDays: pkg.durationDays,
        savingsPercent: pkg.savingsPercent,
        ruleVersion: pricing.appliedRuleVersion,
      },
    });
    showToast(t('mkt.addedToCart'));
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/packages')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('mkt.backToPackages')}
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <MediaGalleryLightbox images={pkg.images} alt={pkg.title[locale]} />
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{pkg.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{pkg.description[locale]}</p>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.packageIncludedBreakdown')}</h2>
            <ul className="space-y-2 text-sm">
              {pkg.includedItems.map((it, i) => {
                const itemRoute = resolvePackageIncludedRoute(it);
                return (
                  <li key={i} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F1F5F9] last:border-0">
                    {itemRoute ? (
                      <Link
                        to={lp(itemRoute)}
                        className="inline-flex items-center gap-2 text-[#172B4D] hover:text-[#0066FF] font-medium transition-colors"
                      >
                        <Check className="h-4 w-4 text-[#0F766E] shrink-0" />
                        <span className="underline decoration-[#CBD5E1] hover:decoration-[#0066FF] underline-offset-2">
                          {it.title[locale]}
                        </span>
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <Check className="h-4 w-4 text-[#0F766E] shrink-0" />
                        {it.title[locale]}
                      </span>
                    )}
                    <span className="text-xs text-[#64748B] line-through tabular-nums">{fmt(it.standaloneValueVnd)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="flex justify-between text-xs text-[#0F766E] font-semibold pt-2">
              <span>{t('mkt.savingsVsStandalone')}</span>
              <span className="tabular-nums">-{pkg.savingsPercent}% ({fmt(Math.max(0, pkg.standaloneTotalVnd - pkg.packagePricePerPersonVnd))}/pax)</span>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="text-xl font-bold text-[#10233F] tabular-nums">{fmt(pkg.packagePricePerPersonVnd)} <span className="text-xs font-normal text-[#64748B]">/ {t('mkt.perPerson')}</span></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.startDate')}</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.travellers')}</label>
              <input type="number" min={pkg.minTravellers} max={pkg.maxTravellers} value={travellers} onChange={(e) => setTravellers(Math.max(pkg.minTravellers, Number(e.target.value) || pkg.minTravellers))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>
          <div className="text-xs text-[#64748B] space-y-1 border-t border-[#F1F5F9] pt-2">
            <div className="flex justify-between"><span>Subtotal ({pricing.multiplierLabel})</span><span className="tabular-nums">{fmt(pricing.baseSubtotalVnd)}</span></div>
            <div className="flex justify-between"><span>Service fee (rule: {(rules.serviceFeeRateBps / 100).toFixed(1)}%)</span><span className="tabular-nums">{fmt(pricing.serviceFeeVnd)}</span></div>
          </div>
          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('mkt.total')}</span>
            <span className="tabular-nums">{fmt(pricing.totalPayableVnd)}</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">{t('mkt.addToCart')}</button>
            <button type="button" onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={pkg.destinationSlug}
        currentId={pkg.id}
        currentModule="package"
        supplierId={pkg.supplierId}
      />
    </div>
  );
}

export function PartnerDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, uiLocale, currency: storeCurrency, t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const v8Locale = toUnifiedLocaleCode(uiLocale);
  const currency: CurrencyV8 = storeCurrency in CURRENCY_MAP_V8 ? (storeCurrency as CurrencyV8) : 'VND';
  const partner = getPartnerBySlug(slug);
  const [activeTab, setActiveTab] = useState<string>('all');

  const allItems = useMemo(
    () => (partner ? getAllPartnerCrossModuleItems(partner.id, locale) : []),
    [partner, locale]
  );

  if (!partner) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }

  const moduleGroups = Array.from(
    allItems.reduce((acc, item) => {
      const list = acc.get(item.module) ?? { label: item.moduleLabel, items: [] as typeof allItems };
      list.items.push(item);
      acc.set(item.module, list);
      return acc;
    }, new Map<string, { label: string; items: typeof allItems }>())
  );

  const visibleItems = activeTab === 'all' ? allItems : allItems.filter((i) => i.module === activeTab);

  // Determine primary destination from partner offerings to link back to destination hub
  const primaryDestSlug =
    DEMO_VENUES.find((v) => v.supplierId === partner.id)?.destinationSlug ??
    DEMO_TOURS.find((x) => x.supplierId === partner.id)?.destinationSlug ??
    DEMO_TICKETS.find((x) => x.supplierId === partner.id)?.destinationSlug ??
    DEMO_VEHICLES.find((x) => x.supplierId === partner.id)?.destinationSlug ??
    DEMO_PACKAGES.find((x) => x.supplierId === partner.id)?.destinationSlug ??
    'da-lat';

  const showToast = useNTripStore((s) => s.showToast);
  const destRecord = DESTINATIONS.find((d) => d.slug === primaryDestSlug);
  const storeCoords = destRecord?.coordinates ?? { lat: 11.9404, lng: 108.4583 };

  const handleShareStorefront = () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}${lp(`/store/${partner.slug}`)}` : `/store/${partner.slug}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }
    showToast(t('v90.storeLinkCopied'));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-3xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="h-32 sm:h-40 bg-gradient-to-r from-[#10233F] via-[#0F4C81] to-[#0066FF] px-6 py-5 flex items-end justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-14 w-14 rounded-2xl bg-white text-[#10233F] font-bold text-xl flex items-center justify-center shadow-lg shrink-0">
              {partner.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 text-white">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/90">
                <ShieldCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                {APP_CONFIG.allowDemoData ? t('mkt.demoSupplierNotice') : t('v90.verifiedPartner')}
              </div>
              <h1 className="text-xl sm:text-3xl font-bold truncate">{partner.name}</h1>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShareStorefront}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t('v90.shareStorefront')}
            </button>
            <Link
              to={lp('/map')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#10233F] hover:bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#0066FF]" />
              {t('v90.viewOnMap')}
            </Link>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="text-[#0F766E]">{t('localServicesUi.affiliatedPartner')}</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span className="text-[#0066FF]">{t('localServicesUi.openForAllGuests')}</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span className="text-[#64748B]">{partner.responseTimeLabel[locale]}</span>
          </div>
          <p className="text-sm text-[#475569] max-w-3xl leading-relaxed">{partner.description[locale]}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-3 border-t border-[#E2E8F0]">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <div className="text-[11px] text-[#64748B]">{t('v90.storeRatingLabel')}</div>
              <div className="font-bold text-[#10233F] mt-0.5 tabular-nums">
                {partner.rating.toFixed(1)} ({partner.reviewCount})
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <div className="text-[11px] text-[#64748B]">{t('v90.storePolicyLabel')}</div>
              <div className="font-medium text-[#10233F] mt-0.5">{partner.policies[locale]}</div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#64748B]">{t('v90.storeBranchLabel')}</div>
                <div className="font-semibold text-[#10233F] truncate mt-0.5">
                  {destRecord ? destRecord.name[locale] : primaryDestSlug}
                </div>
              </div>
              <a
                href={buildExternalDirectionsUrl(storeCoords.lat, storeCoords.lng, partner.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E] hover:bg-white shrink-0"
              >
                {t('v732.directionsBtn')} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="flex sm:hidden items-center gap-2">
            <button
              type="button"
              onClick={handleShareStorefront}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#10233F]"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t('v90.shareStorefront')}
            </button>
            <Link
              to={lp('/map')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-3 py-2 text-xs font-semibold text-white"
            >
              <MapIcon className="h-3.5 w-3.5" />
              {t('v90.viewOnMap')}
            </Link>
          </div>

          {APP_CONFIG.allowDemoData && (
            <p className="text-[11px] text-[#64748B]">{t('localServicesUi.partnerDemoDisclaimer')}</p>
          )}

          {moduleGroups.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  activeTab === 'all' ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white text-[#64748B]'
                }`}
              >
                {t('v90.allServices')} ({allItems.length})
              </button>
              {moduleGroups.map(([modKey, grp]) => (
                <button
                  key={modKey}
                  type="button"
                  onClick={() => setActiveTab(modKey)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    activeTab === modKey ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  {grp.label} ({grp.items.length})
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Storefront Location Map */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="text-sm font-bold text-[#10233F]">{t('v90.storeMapHeading')}</div>
          <Link to={lp('/map')} className="text-xs font-semibold text-[#0066FF] hover:underline">
            {t('v90.openFullMap')}
          </Link>
        </div>
        <NTripSmartMapCanvas
          markers={[{ id: partner.id, lat: storeCoords.lat, lng: storeCoords.lng, label: partner.name }]}
          selectedId={partner.id}
          center={storeCoords}
          zoom={12}
          heightClassName="h-[260px]"
          showStyleSwitcher={false}
          ariaLabel={partner.name}
        />
      </section>

      {visibleItems.length > 0 && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleItems.map((x) => (
              <ServiceCard
                key={x.key}
                saveKey={x.key}
                to={lp(x.href)}
                image={x.image}
                title={x.title}
                kicker={x.moduleLabel}
                metaLine={x.subtitle}
                priceVnd={x.priceVnd}
                priceUnit={x.priceVnd === 0 ? undefined : t('mkt.perOption')}
                rating={x.rating ?? 4.8}
                reviewCount={24}
              />
            ))}
          </div>
        </section>
      )}

      {/* Customer Direct Storefront Booking (live free slots & retry-safe idempotency) */}
      <StorefrontBookingPanel
        partnerSlug={partner.slug}
        v8Locale={v8Locale}
        currency={currency}
        isSignedIn={user.isSignedIn}
      />

      <RelatedModulesSection
        destinationSlug={primaryDestSlug}
        currentId={partner.id}
        currentModule="partner"
      />
    </div>
  );
}
