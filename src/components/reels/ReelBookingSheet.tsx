import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { Property, ReelItem } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { checkAvailability } from '@/services/availabilityService';
import { calculatePriceQuote } from '@/services/pricingService';
import { SmartImage } from '@/components/common/SmartImage';

interface ReelBookingSheetProps {
  reel: ReelItem;
  property?: Property;
  open: boolean;
  onClose: () => void;
}

export function ReelBookingSheet({ reel, property, open, onClose }: ReelBookingSheetProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();

  const search = useNTripStore((s) => s.search);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const user = useNTripStore((s) => s.user);
  const createHold = useNTripStore((s) => s.createHold);
  const trackReelAttributionClick = useNTripStore((s) => s.trackReelAttributionClick);
  const recordReelAnalyticsEvent = useNTripStore((s) => s.recordReelAnalyticsEvent);
  const showToast = useNTripStore((s) => s.showToast);

  const [checkIn, setCheckIn] = useState(search.checkIn);
  const [checkOut, setCheckOut] = useState(search.checkOut);
  const [adults, setAdults] = useState(search.adults);
  const [children, setChildren] = useState(search.children);
  const [selectedRoomId, setSelectedRoomId] = useState(property?.roomTypes[0]?.id ?? '');
  const [roomsQty, setRoomsQty] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRoomId = property?.roomTypes.some((r) => r.id === selectedRoomId)
    ? selectedRoomId
    : property?.roomTypes[0]?.id ?? '';

  const allocations = useMemo(
    () => (activeRoomId ? [{ roomId: activeRoomId, quantity: roomsQty }] : []),
    [activeRoomId, roomsQty]
  );

  const avail = useMemo(() => {
    if (!property || property.isActive === false || allocations.length === 0) return null;
    return checkAvailability(
      {
        propertyId: property.id,
        checkIn,
        checkOut,
        adults,
        children,
        childAges: [],
        allocations,
      },
      [property],
      inventoryMap,
      holds,
      bookings
    );
  }, [property, checkIn, checkOut, adults, children, allocations, inventoryMap, holds, bookings]);

  const quote = useMemo(() => {
    if (!property || property.isActive === false || allocations.length === 0) return null;
    return calculatePriceQuote({
      property,
      allocations,
      checkIn,
      checkOut,
      adults,
      children,
      childAges: [],
      inventoryMap,
    });
  }, [property, allocations, checkIn, checkOut, adults, children, inventoryMap]);

  const alternativeProperties = useMemo(() => {
    if (!property) return [];
    return PROPERTIES.filter(
      (p) => p.destinationSlug === property.destinationSlug && p.id !== property.id && p.isActive !== false
    ).slice(0, 2);
  }, [property]);

  if (!open) return null;

  const handleBookNow = () => {
    if (!property || !activeRoomId || !avail?.available || !quote?.valid) {
      setErrorMsg(t('availability.soldOut'));
      return;
    }

    const nowMs = Date.now();
    // Record attribution click (deduped) before hold
    trackReelAttributionClick({
      reelId: reel.id,
      reelSlug: reel.slug,
      creatorId: reel.creatorId,
      propertyId: property.id,
    });
    recordReelAnalyticsEvent({
      reelId: reel.id,
      creatorId: reel.creatorId,
      type: 'booking_start',
      bookingValueVnd: quote.totalPayableVnd,
    });

    const holdRes = createHold(
      {
        propertyId: property.id,
        roomId: activeRoomId,
        allocations,
        checkIn,
        checkOut,
        adults,
        children,
        childAges: [],
        rooms: roomsQty,
        expectedTotalVnd: quote.totalPayableVnd,
        quoteExpiresAt: quote.quoteExpiresAt,
        quoteAnchorMs: nowMs,
        checkoutIdentity: user.id,
        sourceReelId: reel.id,
        sourceReelSlug: reel.slug,
        sourceCreatorId: reel.creatorId,
      },
      undefined,
      nowMs
    );

    if (!holdRes.ok) {
      setErrorMsg(t('availability.soldOut'));
      return;
    }

    showToast(t('hold.holdCreated'));
    onClose();
    navigate(lp('/checkout'));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('reelBooking.title')}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white text-[#172B4D] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#10233F]">{t('reelBooking.title')}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="h-8 w-8 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!property || property.isActive === false ? (
          <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-xs text-[#991B1B] space-y-2">
            <p className="font-semibold">{t('reelBooking.propertyUnavailable')}</p>
            <Link to={lp(`/destinations/${reel.destinationSlug}`)} className="inline-block underline font-semibold">
              {t('reels.viewDestination')}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex gap-3 pb-3 border-b border-[#E2E8F0]">
              <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0">
                <SmartImage src={property.images[0]} alt={property.name[locale]} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#10233F] line-clamp-1">{property.name[locale]}</h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {t(`booking.policy_${property.cancellationPolicy}`)}
                </p>
                <p className="text-[11px] text-[#0066FF] mt-0.5">
                  {t('reelBooking.attributedTo', { creator: reel.creator.name })}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#64748B] mb-1">{t('hero.checkInLabel')}</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#64748B] mb-1">{t('hero.checkOutLabel')}</label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#64748B] mb-1">{t('hero.adults')}</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={adults}
                  onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#64748B] mb-1">{t('hero.children')}</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={children}
                  onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-semibold text-[#64748B]">{t('reelBooking.roomLabel')}</label>
              <select
                value={activeRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
              >
                {property.roomTypes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name[locale]} · max {r.maxGuests}
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#64748B]">{t('reelBooking.quantityLabel')}</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={roomsQty}
                  onChange={(e) => setRoomsQty(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                  className="w-20 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-1.5 text-center tabular-nums"
                />
              </div>
            </div>

            {/* Real availability + quote status */}
            {avail?.available && quote?.valid ? (
              <div className="rounded-2xl bg-[#F6F8FC] border border-[#E2E8F0] p-4 space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center gap-1.5 text-[#16A34A] font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t('availability.availableLabel')}</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: quote.nights, rooms: quote.rooms })}</span>
                  <span>{fmtPrice(quote.nightlyBaseSumVnd)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.taxes', { rate: property.taxRatePercent })}</span>
                  <span>{fmtPrice(quote.taxVnd)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E2E8F0] text-sm font-bold text-[#10233F]">
                  <span>{t('booking.totalAmount')}</span>
                  <span>{fmtPrice(quote.totalPayableVnd)}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 text-xs text-[#991B1B] space-y-2">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="h-4 w-4" />
                  <span>{t('availability.soldOut')}</span>
                </div>
                {alternativeProperties.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[11px] font-semibold text-[#10233F]">{t('reelBooking.alternatives')}:</div>
                    {alternativeProperties.map((alt) => (
                      <Link
                        key={alt.id}
                        to={lp(`/stays/${alt.slug}?fromReel=${encodeURIComponent(reel.slug)}`)}
                        onClick={onClose}
                        className="block text-[#0066FF] hover:underline"
                      >
                        {alt.name[locale]}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && <p className="text-xs font-semibold text-[#DC2626]">{errorMsg}</p>}

            <div className="flex gap-2">
              <Link
                to={lp(`/stays/${property.slug}?fromReel=${encodeURIComponent(reel.slug)}`)}
                onClick={onClose}
                className="flex-1 rounded-xl border border-[#E2E8F0] py-2.5 text-center text-xs font-semibold text-[#172B4D] hover:bg-[#F6F8FC]"
              >
                {t('reelBooking.viewDetails')}
              </Link>
              <button
                type="button"
                disabled={!avail?.available || !quote?.valid}
                onClick={handleBookNow}
                className="flex-1 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] text-white py-2.5 text-xs font-semibold"
              >
                {t('reelBooking.continueCheckout')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
