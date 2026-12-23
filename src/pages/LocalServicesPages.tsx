import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ArrowLeft, Check } from 'lucide-react';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS, getVenueBySlug, getLocalProductBySlug } from '@/data/diningWellnessData';
import { DEMO_PACKAGES, getPackageBySlug } from '@/data/packagesData';
import { getPartnerById, getPartnerBySlug } from '@/data/partnersData';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { ServiceCard } from '@/components/marketplace/ServiceCard';
import { SmartImage } from '@/components/common/SmartImage';
import { IndustryStorefrontView } from '@/components/v50/IndustryStorefrontView';
import type { LocalVenueKind } from '@/types';
import type { IndustryKindV50 } from '@/types/v50';

const DEFAULT_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');

export function VenuesListPage({ kind }: { kind: LocalVenueKind }) {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const items = DEMO_VENUES.filter((v) => v.kind === kind && (!dest || v.destinationSlug === dest));

  const title =
    kind === 'restaurant' ? t('mkt.restaurantsTitle') : kind === 'coffee' ? t('mkt.coffeeTitle') : t('mkt.wellnessTitle');
  const routePrefix = kind === 'restaurant' ? '/restaurants' : kind === 'coffee' ? '/coffee' : '/wellness';

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{title}</h1>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap gap-3">
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 14).map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((v) => {
          const minPrice = Math.min(...v.options.map((o) => o.priceVnd));
          return (
            <ServiceCard
              key={v.id}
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
          );
        })}
      </div>
    </div>
  );
}

export function RestaurantsListPage() {
  return <VenuesListPage kind="restaurant" />;
}
export function WellnessListPage() {
  return <VenuesListPage kind="wellness" />;
}

export function VenueDetailPage({ backTo }: { backTo: string }) {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const venue = getVenueBySlug(slug);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [optionId, setOptionId] = useState(venue?.options[0]?.id ?? '');
  const [date, setDate] = useState(DEFAULT_DATE);
  const [time, setTime] = useState('18:30');
  const [guests, setGuests] = useState(2);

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
  const subtotal = opt.type === 'session' ? opt.priceVnd : opt.priceVnd;
  const fee = subtotal > 0 ? Math.round(subtotal * 0.04) : 0;
  const total = subtotal + fee;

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
      baseSubtotalVnd: subtotal,
      serviceFeeVnd: fee,
      depositRequiredVnd: 0,
      payableNowVnd: total,
      payableLaterVnd: 0,
      totalPriceVnd: total,
      confirmationMode: venue.confirmationMode,
      cancellationPolicy: venue.cancellationPolicy,
      metadata: { optionType: opt.type, durationHours: opt.durationMinutes ? opt.durationMinutes / 60 : 1.5 },
    });
    showToast(t('mkt.addedToCart'));
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp(backTo)} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={venue.images[0]} alt={venue.title[locale]} className="w-full h-full object-cover" />
          </div>
          <div className="text-xs text-[#64748B]">{venue.subCategory[locale]} · {venue.openingHours} · {t('mkt.demoLabel')}</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{venue.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{venue.description[locale]}</p>
          <p className="text-xs text-[#64748B]"><strong className="text-[#172B4D]">{t('mkt.address')}:</strong> {venue.address[locale]}</p>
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

          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('mkt.total')}</span>
            <span className="tabular-nums">{total === 0 ? t('mkt.freeReservation') : fmt(total)}</span>
          </div>

          <div className="flex gap-2">
            <button data-testid="venue-add-cart-btn" type="button" onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">{t('mkt.addToCart')}</button>
            <button data-testid="venue-book-now-btn" type="button" onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>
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
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.localProductsTitle')}</h1>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {DEMO_LOCAL_PRODUCTS.map((p) => (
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
            availabilityNote={`${p.stockCount} in demo stock`}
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

  if (!product) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }

  const partner = getPartnerById(product.supplierId);
  const subtotal = product.priceVnd * qty;
  const fee = Math.round(subtotal * 0.03);

  const handleAdd = (goCheckout = false) => {
    addToCart({
      serviceType: 'LOCAL_PRODUCT',
      serviceId: product.id,
      serviceSlug: product.slug,
      title: product.title[locale],
      subtitle: `${qty} × ${product.unitLabel[locale]}`,
      image: product.images[0],
      destinationSlug: product.destinationSlug,
      supplierId: product.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Shop',
      date: DEFAULT_DATE,
      quantity: qty,
      travellers: 1,
      unitPriceVnd: product.priceVnd,
      baseSubtotalVnd: subtotal,
      serviceFeeVnd: fee,
      depositRequiredVnd: 0,
      payableNowVnd: subtotal + fee,
      payableLaterVnd: 0,
      totalPriceVnd: subtotal + fee,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
      metadata: { unit: product.unitLabel[locale] },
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
        <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E2E8F0]">
          <SmartImage src={product.images[0]} alt={product.title[locale]} className="w-full h-full object-cover" />
        </div>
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
          <div className="text-xl font-bold text-[#10233F] tabular-nums">{fmt(product.priceVnd)} <span className="text-xs font-normal text-[#64748B]">/ {product.unitLabel[locale]}</span></div>
          <input type="number" min={1} max={product.stockCount} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="w-28 h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          <div className="flex gap-2">
            <button type="button" onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">{t('mkt.addToCart')}</button>
            <button type="button" onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.bookNow')}</button>
          </div>
        </div>
      </div>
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
  const subtotal = pkg.packagePricePerPersonVnd * travellers;
  const fee = Math.round(subtotal * 0.03);
  const total = subtotal + fee;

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
      baseSubtotalVnd: subtotal,
      serviceFeeVnd: fee,
      depositRequiredVnd: 0,
      payableNowVnd: total,
      payableLaterVnd: 0,
      totalPriceVnd: total,
      confirmationMode: pkg.confirmationMode,
      cancellationPolicy: pkg.cancellationPolicy,
      metadata: { durationDays: pkg.durationDays, savingsPercent: pkg.savingsPercent },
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
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={pkg.images[0]} alt={pkg.title[locale]} className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{pkg.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{pkg.description[locale]}</p>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#172B4D]">{t('mkt.packageIncludedBreakdown')}</h2>
            <ul className="space-y-2 text-sm">
              {pkg.includedItems.map((it, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F1F5F9] last:border-0">
                  <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-[#0F766E]" />{it.title[locale]}</span>
                  <span className="text-xs text-[#64748B] line-through tabular-nums">{fmt(it.standaloneValueVnd)}</span>
                </li>
              ))}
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
          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('mkt.total')}</span>
            <span className="tabular-nums">{fmt(total)}</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold">{t('mkt.addToCart')}</button>
            <button type="button" onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function PartnerDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const partner = getPartnerBySlug(slug);
  const [activeTab, setActiveTab] = useState<'all' | 'tours' | 'tickets' | 'vehicles'>('all');

  if (!partner) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">{t('common.notFoundTitle')}</div>;
  }

  const tours = DEMO_TOURS.filter((x) => x.supplierId === partner.id);
  const tickets = DEMO_TICKETS.filter((x) => x.supplierId === partner.id);
  const vehicles = DEMO_VEHICLES.filter((x) => x.supplierId === partner.id);

  const tabs: Array<{ id: 'all' | 'tours' | 'tickets' | 'vehicles'; label: string; count: number }> = [
    { id: 'all', label: 'All', count: tours.length + tickets.length + vehicles.length },
    ...(tours.length > 0 ? [{ id: 'tours' as const, label: t('mkt.toursTitle'), count: tours.length }] : []),
    ...(tickets.length > 0 ? [{ id: 'tickets' as const, label: t('mkt.ticketsTitle'), count: tickets.length }] : []),
    ...(vehicles.length > 0 ? [{ id: 'vehicles' as const, label: t('mkt.rentalsTitle'), count: vehicles.length }] : []),
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="text-[#B45309]">{t('mkt.demoSupplierNotice')}</span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="text-[#0F766E]">Đối tác liên kết</span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="text-[#0066FF]">Mở cho mọi khách (không cần đặt phòng)</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{partner.name}</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">{partner.description[locale]}</p>
        <div className="text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
          {partner.rating.toFixed(1)} ({partner.reviewCount}) · {partner.responseTimeLabel[locale]} · {partner.policies[locale]}
        </div>
        <p className="text-[11px] text-[#64748B]">
          Dữ liệu đối tác chỉ hiển thị ở chế độ trải nghiệm (Public Demo). Cổng quản trị đối tác NTrip Pro hoạt động độc lập và chưa kết nối backend thương mại.
        </p>
        {tabs.length > 1 && (
          <div className="flex flex-wrap gap-2 pt-3">
            {tabs.map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setActiveTab(tb.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  activeTab === tb.id ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white text-[#64748B]'
                }`}
              >
                {tb.label} ({tb.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {tours.length > 0 && (activeTab === 'all' || activeTab === 'tours') && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#172B4D]">{t('mkt.toursTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {tours.map((x) => (
              <ServiceCard key={x.id} saveKey={`tour:${x.id}`} to={lp(`/tours/${x.slug}`)} image={x.images[0]} title={x.title[locale]} kicker={`${x.durationHours}h`} metaLine={x.subtitle[locale]} priceVnd={x.adultPriceVnd} priceUnit={t('mkt.perAdult')} rating={x.rating} reviewCount={x.reviewCount} />
            ))}
          </div>
        </section>
      )}
      {tickets.length > 0 && (activeTab === 'all' || activeTab === 'tickets') && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#172B4D]">{t('mkt.ticketsTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {tickets.map((x) => (
              <ServiceCard key={x.id} saveKey={`ticket:${x.id}`} to={lp(`/tickets/${x.slug}`)} image={x.images[0]} title={x.title[locale]} kicker={x.openingHours} metaLine={x.subtitle[locale]} priceVnd={x.options[0]?.priceVnd ?? 0} priceUnit={t('mkt.fromPerTicket')} rating={x.rating} reviewCount={x.reviewCount} />
            ))}
          </div>
        </section>
      )}
      {vehicles.length > 0 && (activeTab === 'all' || activeTab === 'vehicles') && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#172B4D]">{t('mkt.rentalsTitle')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {vehicles.map((x) => (
              <ServiceCard key={x.id} saveKey={`vehicle:${x.id}`} to={lp(`/rentals/${x.slug}`)} image={x.images[0]} title={x.name} kicker={`${x.transmission} · ${x.fuel}`} metaLine={x.brand} priceVnd={x.dailyRateVnd} priceUnit={t('mkt.perDay')} rating={x.rating} reviewCount={x.reviewCount} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
