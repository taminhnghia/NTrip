import { Link } from 'react-router-dom';
import { Plus, ShoppingBag } from 'lucide-react';
import { DEMO_TOURS } from '@/data/toursData';
import { DEMO_TICKETS } from '@/data/ticketsData';
import { DEMO_VEHICLES } from '@/data/vehiclesData';
import { DEMO_TRANSFERS } from '@/data/transfersData';
import { DEMO_VENUES, DEMO_LOCAL_PRODUCTS } from '@/data/diningWellnessData';
import { DEMO_PACKAGES } from '@/data/packagesData';
import { getPartnerById } from '@/data/partnersData';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import type { MarketplaceServiceType } from '@/types';

interface CrossSellSectionProps {
  destinationSlug: string;
  checkIn: string;
  checkOut?: string;
  guests?: number;
  linkedBookingId?: string;
  titleOverride?: string;
}

interface CrossSellSuggestion {
  key: string;
  serviceType: MarketplaceServiceType;
  serviceId: string;
  serviceSlug: string;
  title: string;
  subtitle: string;
  detailHref: string;
  image: string;
  supplierId: string;
  priceVnd: number;
  depositVnd: number;
  confirmationMode: 'INSTANT' | 'SUPPLIER_CONFIRMATION';
  cancellationPolicy: 'free_24h' | 'free_48h' | 'partial_50' | 'non_refundable';
  startTime?: string;
}

/**
 * Recommends matching destination services WITHOUT ever preselecting paid items.
 * Preserves standalone accommodation checkout untouched.
 */
export function CrossSellSection({
  destinationSlug,
  checkIn,
  checkOut,
  guests = 2,
  linkedBookingId,
  titleOverride,
}: CrossSellSectionProps) {
  const { locale, t, lp } = useI18n();
  const { format } = useCurrency();
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const suggestions: CrossSellSuggestion[] = [];

  const trf = DEMO_TRANSFERS.find((x) => x.destinationSlug === destinationSlug);
  if (trf) {
    suggestions.push({
      key: `trf-${trf.id}`,
      serviceType: 'TRANSFER',
      serviceId: trf.id,
      serviceSlug: trf.slug,
      title: trf.title[locale],
      subtitle: `${trf.vehicleClass[locale]} · ${trf.durationMinutes}m`,
      detailHref: `/transfers/${trf.slug}`,
      image: trf.images[0],
      supplierId: trf.supplierId,
      priceVnd: trf.baseFareVnd,
      depositVnd: 0,
      confirmationMode: trf.confirmationMode,
      cancellationPolicy: trf.cancellationPolicy,
      startTime: '14:00',
    });
  }

  const veh = DEMO_VEHICLES.find((x) => x.destinationSlug === destinationSlug && x.kind === 'motorbike');
  if (veh) {
    suggestions.push({
      key: `veh-${veh.id}`,
      serviceType: 'MOTORBIKE_RENTAL',
      serviceId: veh.id,
      serviceSlug: veh.slug,
      title: veh.name,
      subtitle: veh.hotelDeliveryAvailable ? t('mkt.hotelDeliveryReady') : veh.brand,
      detailHref: `/rentals/${veh.slug}`,
      image: veh.images[0],
      supplierId: veh.supplierId,
      priceVnd: veh.dailyRateVnd,
      depositVnd: veh.securityDepositVnd,
      confirmationMode: veh.confirmationMode,
      cancellationPolicy: veh.cancellationPolicy,
      startTime: '09:00',
    });
  }

  const tour = DEMO_TOURS.find((x) => x.destinationSlug === destinationSlug);
  if (tour) {
    suggestions.push({
      key: `tour-${tour.id}`,
      serviceType: tour.serviceType,
      serviceId: tour.id,
      serviceSlug: tour.slug,
      title: tour.title[locale],
      subtitle: `${tour.durationHours}h · ${tour.pickupIncluded ? t('mkt.pickupIncluded') : t('mkt.selfArrival')}`,
      detailHref: `/tours/${tour.slug}`,
      image: tour.images[0],
      supplierId: tour.supplierId,
      priceVnd: tour.adultPriceVnd * Math.max(1, guests),
      depositVnd: 0,
      confirmationMode: tour.confirmationMode,
      cancellationPolicy: tour.cancellationPolicy,
      startTime: tour.baseSlotTimes[0] || '09:00',
    });
  }

  const tkt = DEMO_TICKETS.find((x) => x.destinationSlug === destinationSlug);
  if (tkt && tkt.options[0]) {
    suggestions.push({
      key: `tkt-${tkt.id}`,
      serviceType: 'ATTRACTION_TICKET',
      serviceId: tkt.id,
      serviceSlug: tkt.slug,
      title: tkt.title[locale],
      subtitle: tkt.validityType === 'OPEN_DATE' ? t('mkt.openDate') : t('mkt.dateSpecific'),
      detailHref: `/tickets/${tkt.slug}`,
      image: tkt.images[0],
      supplierId: tkt.supplierId,
      priceVnd: tkt.options[0].priceVnd * Math.max(1, guests),
      depositVnd: 0,
      confirmationMode: tkt.confirmationMode,
      cancellationPolicy: tkt.cancellationPolicy,
    });
  }

  const spaOrCoffee = DEMO_VENUES.find((x) => x.destinationSlug === destinationSlug);
  if (spaOrCoffee && spaOrCoffee.options[0]) {
    suggestions.push({
      key: `ven-${spaOrCoffee.id}`,
      serviceType: spaOrCoffee.kind === 'wellness' ? 'WELLNESS' : spaOrCoffee.kind === 'coffee' ? 'COFFEE_VOUCHER' : 'RESTAURANT',
      serviceId: spaOrCoffee.id,
      serviceSlug: spaOrCoffee.slug,
      title: spaOrCoffee.title[locale],
      subtitle: spaOrCoffee.options[0].label[locale],
      detailHref:
        spaOrCoffee.kind === 'wellness'
          ? `/wellness/${spaOrCoffee.slug}`
          : spaOrCoffee.kind === 'coffee'
            ? `/coffee/${spaOrCoffee.slug}`
            : `/restaurants/${spaOrCoffee.slug}`,
      image: spaOrCoffee.images[0],
      supplierId: spaOrCoffee.supplierId,
      priceVnd: spaOrCoffee.options[0].priceVnd,
      depositVnd: 0,
      confirmationMode: spaOrCoffee.confirmationMode,
      cancellationPolicy: spaOrCoffee.cancellationPolicy,
      startTime: '17:00',
    });
  }

  const localPrd = DEMO_LOCAL_PRODUCTS.find((x) => x.destinationSlug === destinationSlug && x.stockCount > 0);
  if (localPrd) {
    suggestions.push({
      key: `prd-${localPrd.id}`,
      serviceType: 'LOCAL_PRODUCT',
      serviceId: localPrd.id,
      serviceSlug: localPrd.slug,
      title: localPrd.title[locale],
      subtitle: localPrd.categoryLabel[locale],
      detailHref: `/local-products/${localPrd.slug}`,
      image: localPrd.images[0],
      supplierId: localPrd.supplierId,
      priceVnd: localPrd.priceVnd,
      depositVnd: 0,
      confirmationMode: 'INSTANT',
      cancellationPolicy: 'free_24h',
    });
  }

  const pkg = DEMO_PACKAGES.find((x) => x.destinationSlug === destinationSlug);
  if (pkg) {
    suggestions.push({
      key: `pkg-${pkg.id}`,
      serviceType: 'PACKAGE',
      serviceId: pkg.id,
      serviceSlug: pkg.slug,
      title: pkg.title[locale],
      subtitle: `${pkg.durationDays}D${pkg.durationNights}N · -${pkg.savingsPercent}%`,
      detailHref: `/packages/${pkg.slug}`,
      image: pkg.images[0],
      supplierId: pkg.supplierId,
      priceVnd: pkg.packagePricePerPersonVnd * Math.max(1, guests),
      depositVnd: 0,
      confirmationMode: pkg.confirmationMode,
      cancellationPolicy: pkg.cancellationPolicy,
    });
  }

  if (suggestions.length === 0) return null;

  const handleAdd = (s: CrossSellSuggestion) => {
    if (!Number.isFinite(s.priceVnd) || s.priceVnd < 0) {
      showToast('This item has incomplete pricing and cannot be added to cart.');
      return;
    }
    if (s.serviceType === 'LOCAL_PRODUCT') {
      const prd = DEMO_LOCAL_PRODUCTS.find((x) => x.id === s.serviceId);
      if (!prd || prd.stockCount <= 0) {
        showToast('This product is currently out of stock.');
        return;
      }
    }
    const supplier = getPartnerById(s.supplierId);
    const fee = s.priceVnd === 0 ? 0 : Math.round(s.priceVnd * 0.04);
    addToCart({
      serviceType: s.serviceType,
      serviceId: s.serviceId,
      serviceSlug: s.serviceSlug,
      title: s.title,
      subtitle: s.subtitle,
      image: s.image,
      destinationSlug,
      supplierId: s.supplierId,
      supplierName: supplier?.name ?? 'NTrip Demo Partner',
      date: checkIn,
      endDate: checkOut,
      startTime: s.startTime,
      quantity: 1,
      travellers: Math.max(1, guests),
      unitPriceVnd: s.priceVnd,
      baseSubtotalVnd: s.priceVnd,
      serviceFeeVnd: fee,
      depositRequiredVnd: s.depositVnd,
      payableNowVnd: s.priceVnd + fee,
      payableLaterVnd: 0,
      totalPriceVnd: s.priceVnd + fee,
      confirmationMode: s.confirmationMode,
      cancellationPolicy: s.cancellationPolicy,
      linkedBookingId,
      metadata: {
        source: 'cross_sell',
        preselected: false,
      },
    });
    showToast(`${t('mkt.addedToCart')}: ${s.title}`);
  };

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#172B4D]">
            {titleOverride || t('mkt.completeTripTitle')}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t('mkt.completeTripSubtitle')}</p>
        </div>
        <Link
          to={lp('/cart')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          {t('mkt.openCart')}
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {suggestions.map((s) => (
          <div
            key={s.key}
            className="flex flex-col justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC]/60 p-3.5"
          >
            <div className="min-w-0">
              <Link
                to={lp(s.detailHref)}
                className="text-sm font-semibold text-[#172B4D] hover:text-[#0066FF] line-clamp-1"
              >
                {s.title}
              </Link>
              <p className="text-xs text-[#64748B] mt-0.5 line-clamp-1">{s.subtitle}</p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
              <div className="text-xs font-bold text-[#10233F] tabular-nums">
                {s.priceVnd === 0 ? t('mkt.freeReservation') : `+${format(s.priceVnd)}`}
                {s.depositVnd > 0 && (
                  <span className="block text-[10px] font-normal text-[#64748B]">
                    {t('mkt.refundableDeposit')}: {format(s.depositVnd)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleAdd(s)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('mkt.addToCartShort')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
