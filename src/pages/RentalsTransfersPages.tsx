import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ArrowLeft, Car, Clock, Luggage, ShieldAlert, Users } from 'lucide-react';
import { DEMO_VEHICLES, getVehicleBySlug } from '@/data/vehiclesData';
import { DEMO_TRANSFERS, getTransferBySlug } from '@/data/transfersData';
import { DESTINATIONS } from '@/data/destinations';
import { getPartnerById } from '@/data/partnersData';
import {
  calculateVehicleRentalQuote,
  checkVehicleAvailability,
} from '@/services/vehicleAvailabilityService';
import { calculateTransferQuote } from '@/services/ticketTransferService';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { ServiceCard } from '@/components/marketplace/ServiceCard';
import { SmartImage } from '@/components/common/SmartImage';
import { IndustryStorefrontView } from '@/components/v50/IndustryStorefrontView';
import { RelatedModulesSection } from '@/components/common/RelatedModulesSection';
import { MOBILITY_ROUTES_V50, calculateMobilityPlanV50 } from '@/services/v50SuperCoreService';

const DEFAULT_START_DATE = format(addDays(new Date(), 3), 'yyyy-MM-dd');
const DEFAULT_END_DATE = format(addDays(new Date(), 5), 'yyyy-MM-dd');

export function RentalsListPage({ mode = 'all' }: { mode?: 'all' | 'motorbikes' | 'cars' }) {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const [transmission, setTransmission] = useState<'all' | 'automatic' | 'manual'>('all');
  const [fuel, setFuel] = useState('all');
  const [hotelDeliveryOnly, setHotelDeliveryOnly] = useState(false);

  const items = useMemo(() => {
    return DEMO_VEHICLES.filter((v) => {
      if (mode === 'motorbikes' && v.kind !== 'motorbike') return false;
      if (mode === 'cars' && v.kind !== 'car') return false;
      if (dest && v.destinationSlug !== dest) return false;
      if (transmission !== 'all' && v.transmission !== transmission) return false;
      if (fuel !== 'all' && v.fuel !== fuel) return false;
      if (hotelDeliveryOnly && !v.hotelDeliveryAvailable) return false;
      return true;
    });
  }, [mode, dest, transmission, fuel, hotelDeliveryOnly]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#64748B]">{t('mkt.vehicleTimestampNote')}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">
            {mode === 'motorbikes' ? t('mkt.motorbikesTitle') : mode === 'cars' ? t('mkt.carsTitle') : t('mkt.rentalsTitle')}
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
          <Link to={lp('/rentals')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${mode === 'all' ? 'bg-[#10233F] text-white' : 'text-[#64748B]'}`}>{t('mkt.allVehicles')}</Link>
          <Link to={lp('/rentals/motorbikes')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${mode === 'motorbikes' ? 'bg-[#10233F] text-white' : 'text-[#64748B]'}`}>{t('mkt.motorbike')}</Link>
          <Link to={lp('/rentals/cars')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${mode === 'cars' ? 'bg-[#10233F] text-white' : 'text-[#64748B]'}`}>{t('mkt.car')}</Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap items-center gap-3">
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 16).map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
        </select>
        <select value={transmission} onChange={(e) => setTransmission(e.target.value as 'all' | 'automatic' | 'manual')} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="all">{t('mkt.anyTransmission')}</option>
          <option value="automatic">{t('mkt.automatic')}</option>
          <option value="manual">{t('mkt.manual')}</option>
        </select>
        <select value={fuel} onChange={(e) => setFuel(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="all">{t('mkt.anyFuel')}</option>
          <option value="petrol">Petrol</option>
          <option value="electric">Electric</option>
          <option value="hybrid">Hybrid</option>
        </select>
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={hotelDeliveryOnly} onChange={(e) => setHotelDeliveryOnly(e.target.checked)} />
          <span>{t('mkt.hotelDeliveryReady')}</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((v) => {
          const destLabel = DESTINATIONS.find((d) => d.slug === v.destinationSlug)?.name[locale] ?? v.destinationSlug;
          return (
            <ServiceCard
              key={v.id}
              saveKey={`vehicle:${v.id}`}
              to={lp(`/rentals/${v.slug}`)}
              image={v.images[0]}
              title={v.name}
              kicker={`${destLabel} · ${v.transmission} · ${v.seats} seats · ${v.fuel}`}
              metaLine={`${t('mkt.refundableDeposit')}: ${v.securityDepositVnd.toLocaleString('en-US')} VND`}
              priceVnd={v.dailyRateVnd}
              priceUnit={t('mkt.perDay')}
              rating={v.rating}
              reviewCount={v.reviewCount}
              availabilityNote={`${v.fleetCount} ${t('mkt.unitsInFleet')} · ${v.turnaroundBufferMinutes}m buffer`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function RentalDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const vehicle = getVehicleBySlug(slug);
  const existingReservations = useMarketplaceStore((s) => s.vehicleReservations);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [startIso, setStartIso] = useState(`${DEFAULT_START_DATE}T09:00`);
  const [endIso, setEndIso] = useState(`${DEFAULT_END_DATE}T09:00`);
  const [hotelDelivery, setHotelDelivery] = useState(false);
  const [airportPickup, setAirportPickup] = useState(false);
  const [differentReturn, setDifferentReturn] = useState(false);
  const [insuranceUpgrade, setInsuranceUpgrade] = useState(false);

  if (!vehicle) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/rentals')} className="text-sm font-semibold text-[#0066FF]">{t('mkt.backToRentals')}</Link>
      </div>
    );
  }

  const partner = getPartnerById(vehicle.supplierId);
  const avail = checkVehicleAvailability({ vehicle, startIso, endIso, existingReservations });
  const quote = calculateVehicleRentalQuote({
    vehicle,
    startIso,
    endIso,
    hotelDelivery,
    airportPickup,
    differentReturn,
    insuranceUpgrade,
  });

  const handleAdd = (goCheckout = false) => {
    if (!avail.available || !quote.valid) return;
    addToCart({
      serviceType: vehicle.kind === 'motorbike' ? 'MOTORBIKE_RENTAL' : 'CAR_RENTAL',
      serviceId: vehicle.id,
      serviceSlug: vehicle.slug,
      title: vehicle.name,
      subtitle: `${startIso.replace('T', ' ')} → ${endIso.replace('T', ' ')} (${quote.billingMode})`,
      image: vehicle.images[0],
      destinationSlug: vehicle.destinationSlug,
      supplierId: vehicle.supplierId,
      supplierName: partner?.name ?? 'NTrip Demo Fleet',
      date: startIso.slice(0, 10),
      endDate: endIso.slice(0, 10),
      startTime: startIso.slice(11, 16),
      endTime: endIso.slice(11, 16),
      startIso,
      endIso,
      quantity: 1,
      travellers: Math.min(vehicle.seats, 2),
      unitPriceVnd: vehicle.dailyRateVnd,
      baseSubtotalVnd: quote.rentalSubtotalVnd,
      serviceFeeVnd: quote.serviceFeeVnd,
      depositRequiredVnd: quote.refundableDepositVnd,
      payableNowVnd: quote.payableNowVnd,
      payableLaterVnd: 0,
      totalPriceVnd: quote.totalRentalFeeVnd,
      confirmationMode: vehicle.confirmationMode,
      cancellationPolicy: vehicle.cancellationPolicy,
      metadata: {
        turnaroundBufferMinutes: vehicle.turnaroundBufferMinutes,
        billingMode: quote.billingMode,
        durationHours: quote.durationHours,
        hotelDelivery,
        airportPickup,
      },
    });
    showToast(`${t('mkt.addedToCart')}: ${vehicle.name}`);
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/rentals')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('mkt.backToRentals')}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={vehicle.images[0]} alt={vehicle.name} className="w-full h-full object-cover" />
          </div>
          <div className="space-y-2">
            <div className="text-xs text-[#64748B]">{vehicle.brand} · {vehicle.year} · {vehicle.transmission} · {vehicle.fuel} · {vehicle.seats} seats</div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{vehicle.name}</h1>
            <p className="text-sm text-[#64748B]">{vehicle.description[locale]}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
              <div className="font-semibold text-[#172B4D]">{t('mkt.licenseAndDeposit')}</div>
              <p className="text-[#64748B]">{vehicle.licenseRequired[locale]}</p>
              <p className="text-[#64748B]">{t('mkt.refundableDeposit')}: <strong className="tabular-nums text-[#172B4D]">{fmt(vehicle.securityDepositVnd)}</strong></p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1">
              <div className="font-semibold text-[#172B4D]">{t('mkt.mileageAndBuffer')}</div>
              <p className="text-[#64748B]">
                {vehicle.mileageLimitKmPerDay === 0 ? t('mkt.unlimitedMileage') : `${vehicle.mileageLimitKmPerDay} km/day (${fmt(vehicle.overMileageFeePerKmVnd)}/km extra)`}
              </p>
              <p className="text-[#64748B]">{t('mkt.turnaroundLabel')}: {vehicle.turnaroundBufferMinutes} min</p>
            </div>
          </div>

          {vehicle.maintenanceBlocks.length > 0 && (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#92400E]">
              <strong>{t('mkt.maintenanceSchedule')}:</strong>{' '}
              {vehicle.maintenanceBlocks.map((b) => `${b.startIso.replace('T', ' ')} → ${b.endIso.replace('T', ' ')} (${b.reason})`).join('; ')}
            </div>
          )}

          <IndustryStorefrontView
            industry="vehicle_rental"
            locale={locale}
            activeLabel={t('v50.storefrontSectionsLabel')}
            modesLabel={t('v50.commerceModesLabel')}
          />
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-[#E2E8F0]">
            <div>
              <span className="text-xl font-bold text-[#10233F] tabular-nums">{fmt(vehicle.dailyRateVnd)}</span>
              <span className="text-xs text-[#64748B] ml-1">/ {t('mkt.day')}</span>
            </div>
            <span className="text-xs text-[#64748B] tabular-nums">{fmt(vehicle.hourlyRateVnd)} / h</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.pickupDateTime')}</label>
              <input type="datetime-local" value={startIso} onChange={(e) => setStartIso(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.returnDateTime')}</label>
              <input type="datetime-local" value={endIso} onChange={(e) => setEndIso(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {vehicle.hotelDeliveryAvailable && (
              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 cursor-pointer">
                <span className="flex items-center gap-2"><input type="checkbox" checked={hotelDelivery} onChange={(e) => setHotelDelivery(e.target.checked)} /> {t('mkt.hotelDeliveryOption')}</span>
                <span className="tabular-nums font-semibold">+{fmt(vehicle.hotelDeliveryFeeVnd)}</span>
              </label>
            )}
            {vehicle.airportPickupAvailable && (
              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 cursor-pointer">
                <span className="flex items-center gap-2"><input type="checkbox" checked={airportPickup} onChange={(e) => setAirportPickup(e.target.checked)} /> {t('mkt.airportPickupOption')}</span>
                <span className="tabular-nums font-semibold">+{fmt(vehicle.airportPickupFeeVnd)}</span>
              </label>
            )}
            {vehicle.differentReturnAllowed && (
              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 cursor-pointer">
                <span className="flex items-center gap-2"><input type="checkbox" checked={differentReturn} onChange={(e) => setDifferentReturn(e.target.checked)} /> {t('mkt.differentReturnOption')}</span>
                <span className="tabular-nums font-semibold">+{fmt(vehicle.differentReturnFeeVnd)}</span>
              </label>
            )}
            <label className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-2.5 cursor-pointer">
              <span className="flex items-center gap-2"><input type="checkbox" checked={insuranceUpgrade} onChange={(e) => setInsuranceUpgrade(e.target.checked)} /> {t('mkt.insuranceUpgrade')}</span>
              <span className="tabular-nums font-semibold">+{fmt(vehicle.insuranceUpgradePerDayVnd)}/d</span>
            </label>
          </div>

          <div className={`rounded-xl p-3 text-xs flex items-center gap-2 ${avail.available ? 'bg-[#F0FDF4] text-[#166534]' : 'bg-[#FEF2F2] text-[#991B1B]'}`}>
            {avail.available ? <Car className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
            <span>
              {avail.available
                ? `${avail.availableUnits}/${avail.fleetCount} ${t('mkt.unitsInFleet')} · ${quote.durationHours}h (${quote.billingMode})`
                : `${t('mkt.vehicleUnavailable')} (${avail.reason})`}
            </span>
          </div>

          <div className="space-y-1.5 text-sm pt-2 border-t border-[#E2E8F0]">
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.rentalSubtotal')}</span><span className="tabular-nums">{fmt(quote.rentalSubtotalVnd)}</span></div>
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.serviceFee')}</span><span className="tabular-nums">{fmt(quote.serviceFeeVnd)}</span></div>
            <div className="flex justify-between font-bold text-[#10233F] text-base pt-2 border-t border-[#E2E8F0]"><span>{t('mkt.rentalTotalDue')}</span><span className="tabular-nums">{fmt(quote.totalRentalFeeVnd)}</span></div>
            <div className="flex justify-between text-xs text-[#B45309] pt-1">
              <span>{t('mkt.refundableDepositSeparate')}</span>
              <span className="tabular-nums font-semibold">{fmt(quote.refundableDepositVnd)}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={!avail.available || !quote.valid} onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold disabled:opacity-40">{t('mkt.addToCart')}</button>
            <button type="button" disabled={!avail.available || !quote.valid} onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold disabled:opacity-40">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={vehicle.destinationSlug}
        currentId={vehicle.id}
        currentModule="vehicle"
        supplierId={vehicle.supplierId}
      />
    </div>
  );
}

export function TransfersListPage() {
  const { locale, t, lp } = useI18n();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const items = DEMO_TRANSFERS.filter((tr) => !dest || tr.destinationSlug === dest);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs text-[#64748B]">{t('mkt.demoBanner')}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] mt-1">{t('mkt.transfersTitle')}</h1>
        <p className="text-sm text-[#64748B] mt-1">{t('mkt.transfersSubtitle')}</p>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap gap-3">
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white">
          <option value="">{t('mkt.allDestinations')}</option>
          {DESTINATIONS.slice(0, 14).map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((tr) => (
          <ServiceCard
            key={tr.id}
            saveKey={`transfer:${tr.id}`}
            to={lp(`/transfers/${tr.slug}`)}
            image={tr.images[0]}
            title={tr.title[locale]}
            kicker={`${tr.vehicleClass[locale]} · ${tr.durationMinutes} min`}
            metaLine={`${tr.maxPassengers} pax · ${tr.maxLuggage} bags · ${tr.waitingFreeMinutes}m free wait`}
            priceVnd={tr.baseFareVnd}
            priceUnit={t('mkt.perRide')}
            rating={tr.rating}
            reviewCount={tr.reviewCount}
            availabilityNote={tr.confirmationMode === 'INSTANT' ? t('mkt.instantConfirm') : t('mkt.supplierConfirmRequired')}
          />
        ))}
      </div>
    </div>
  );
}

export function TransferDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const transfer = getTransferBySlug(slug);
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const showToast = useNTripStore((s) => s.showToast);

  const [date, setDate] = useState(DEFAULT_START_DATE);
  const [pickupTime, setPickupTime] = useState('14:00');
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);
  const [flightNumber, setFlightNumber] = useState('');
  const [roundTrip, setRoundTrip] = useState(false);

  if (!transfer) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/transfers')} className="text-sm font-semibold text-[#0066FF]">{t('mkt.backToTransfers')}</Link>
      </div>
    );
  }

  const partner = getPartnerById(transfer.supplierId);
  const quote = calculateTransferQuote({ transfer, pickupTime, passengers, luggage, roundTrip });

  const handleAdd = (goCheckout = false) => {
    if (!quote.valid) return;
    addToCart({
      serviceType: 'TRANSFER',
      serviceId: transfer.id,
      serviceSlug: transfer.slug,
      title: transfer.title[locale],
      subtitle: `${date} ${pickupTime} · ${passengers} pax · ${luggage} bags${flightNumber ? ` · ${flightNumber}` : ''}`,
      image: transfer.images[0],
      destinationSlug: transfer.destinationSlug,
      supplierId: transfer.supplierId,
      supplierName: partner?.name ?? 'SwiftRide Demo',
      date,
      startTime: pickupTime,
      quantity: 1,
      travellers: passengers,
      unitPriceVnd: quote.baseFareVnd,
      baseSubtotalVnd: quote.baseFareVnd + quote.nightSurchargeVnd,
      serviceFeeVnd: quote.serviceFeeVnd,
      depositRequiredVnd: 0,
      payableNowVnd: quote.totalVnd,
      payableLaterVnd: 0,
      totalPriceVnd: quote.totalVnd,
      confirmationMode: transfer.confirmationMode,
      cancellationPolicy: transfer.cancellationPolicy,
      metadata: {
        passengers,
        luggage,
        flightNumber,
        roundTrip,
        durationHours: Math.max(1, transfer.durationMinutes / 60),
      },
    });
    showToast(t('mkt.addedToCart'));
    if (goCheckout) navigate(lp('/service-checkout'));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/transfers')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" />
        {t('mkt.backToTransfers')}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={transfer.images[0]} alt={transfer.title[locale]} className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{transfer.title[locale]}</h1>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div className="flex items-center gap-2"><Users className="h-4 w-4 text-[#0066FF]" /><span>Max {transfer.maxPassengers} pax</span></div>
            <div className="flex items-center gap-2"><Luggage className="h-4 w-4 text-[#0066FF]" /><span>Max {transfer.maxLuggage} bags</span></div>
            <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-[#0066FF]" /><span>{transfer.durationMinutes} min · {transfer.waitingFreeMinutes}m wait</span></div>
          </div>
          {(() => {
            const matchedRoute =
              MOBILITY_ROUTES_V50.find((r) => r.routeId.includes(transfer.destinationSlug.split('-')[0])) ?? MOBILITY_ROUTES_V50[0];
            const [hh, mm] = pickupTime.split(':').map((n) => Number(n) || 0);
            const pickupMs = Date.parse(`${date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+07:00`);
            const safePickupMs = Number.isFinite(pickupMs) ? pickupMs : Date.now() + 86400000;
            const plan = calculateMobilityPlanV50({
              mode: roundTrip ? 'round_trip_transfer' : 'airport_transfer',
              routeId: matchedRoute.routeId,
              pickupBranchId: matchedRoute.originBranchId,
              returnBranchId: matchedRoute.destinationBranchId,
              allowCrossBranchReturn: true,
              pickupUtcMs: safePickupMs,
              returnUtcMs: roundTrip ? safePickupMs + 2 * 86400000 : undefined,
              pickupOpeningHour: 5,
              pickupClosingHour: 23,
              returnOpeningHour: 5,
              returnClosingHour: 23,
              baseRentalPriceVnd: transfer.baseFareVnd,
              refundableDepositVnd: 0,
              addonIds: [],
            });
            return (
              <div data-testid="transfer-legs-box" className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-xs">
                <div className="font-bold text-[#10233F]">
                  {matchedRoute.label[locale]} · {matchedRoute.estimatedMinutes}m ({plan.legs.length} {t('v51.transferLegsLabel')})
                </div>
                {plan.legs.map((leg) => (
                  <div data-testid="transfer-leg-row" key={`${leg.legIndex}-${leg.direction}`} className="flex justify-between text-[#475569] tabular-nums">
                    <span>#{leg.legIndex + 1} · {leg.direction.toUpperCase()} ({leg.fromBranchId} → {leg.toBranchId})</span>
                    <span>{leg.durationMinutes}m</span>
                  </div>
                ))}
                {!plan.ok && <p className="text-[#DC2626] font-medium">{plan.reason}</p>}
              </div>
            );
          })()}
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.date')}</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.pickupTime')}</label>
              <input type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.passengers')}</label>
              <input type="number" min={1} max={transfer.maxPassengers} value={passengers} onChange={(e) => setPassengers(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">{t('mkt.luggage')}</label>
              <input type="number" min={0} max={transfer.maxLuggage} value={luggage} onChange={(e) => setLuggage(Math.max(0, Number(e.target.value) || 0))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
            </div>
          </div>

          <input type="text" placeholder={t('mkt.flightNumberPlaceholder')} value={flightNumber} onChange={(e) => setFlightNumber(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />

          <label className="flex items-center justify-between gap-2 text-xs rounded-xl border border-[#E2E8F0] p-3 cursor-pointer">
            <span className="flex items-center gap-2"><input data-testid="transfer-roundtrip-checkbox" type="checkbox" checked={roundTrip} onChange={(e) => setRoundTrip(e.target.checked)} /> {t('mkt.roundTripOption')}</span>
            <span className="text-[#0F766E] font-semibold">-10% return</span>
          </label>

          {!quote.valid && (
            <div className="rounded-xl bg-[#FEF2F2] text-[#991B1B] p-3 text-xs">{quote.reason}</div>
          )}

          <div className="space-y-1.5 text-sm pt-2 border-t border-[#E2E8F0]">
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.baseFare')}</span><span className="tabular-nums">{fmt(quote.baseFareVnd)}</span></div>
            {quote.nightSurchargeApplied && (
              <div className="flex justify-between text-[#B45309]"><span>{t('mkt.nightSurcharge')}</span><span className="tabular-nums">+{fmt(quote.nightSurchargeVnd)}</span></div>
            )}
            <div className="flex justify-between text-[#64748B]"><span>{t('mkt.serviceFee')}</span><span className="tabular-nums">{fmt(quote.serviceFeeVnd)}</span></div>
            <div className="flex justify-between font-bold text-[#10233F] text-base pt-2 border-t border-[#E2E8F0]"><span>{t('mkt.total')}</span><span className="tabular-nums">{fmt(quote.totalVnd)}</span></div>
          </div>

          <div className="flex gap-2">
            <button data-testid="transfer-add-cart-btn" type="button" disabled={!quote.valid} onClick={() => handleAdd(false)} className="flex-1 h-11 rounded-xl border border-[#10233F] text-[#10233F] text-sm font-semibold disabled:opacity-40">{t('mkt.addToCart')}</button>
            <button data-testid="transfer-book-now-btn" type="button" disabled={!quote.valid} onClick={() => handleAdd(true)} className="flex-1 h-11 rounded-xl bg-[#0066FF] text-white text-sm font-semibold disabled:opacity-40">{t('mkt.bookNow')}</button>
          </div>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={transfer.destinationSlug}
        currentId={transfer.id}
        currentModule="transfer"
        supplierId={transfer.supplierId}
      />
    </div>
  );
}
