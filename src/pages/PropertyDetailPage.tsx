import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarPlus,
  Check,
  Heart,
  MapPin,
  Share2,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { getPropertyBySlug } from '@/repositories/demoRepository';
import { getDestinationBySlug } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { calculateBookingPrice, getDiscountedNightlyPrice } from '@/services/pricingService';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { locale, t, fmtPrice, lp } = useI18n();
  const search = useNTripStore((s) => s.search);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const markViewed = useNTripStore((s) => s.markViewed);
  const setCheckoutDraft = useNTripStore((s) => s.setCheckoutDraft);
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const property = useMemo(() => (slug ? getPropertyBySlug(slug) : undefined), [slug]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [checkIn, setCheckIn] = useState(search.checkIn);
  const [checkOut, setCheckOut] = useState(search.checkOut);
  const [adults, setAdults] = useState(search.adults);
  const [children, setChildren] = useState(search.children);
  const [rooms, setRooms] = useState(search.rooms);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  useEffect(() => {
    if (property) {
      setSelectedRoomId(property.roomTypes[0]?.id ?? '');
      markViewed(property.id);
      window.scrollTo({ top: 0 });
    }
  }, [property, markViewed]);

  if (!property) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#10233F] mb-3">{t('common.notFoundTitle')}</h1>
        <p className="text-sm text-[#64748B] mb-6">{t('common.notFoundDesc')}</p>
        <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
          {t('nav.stays')}
        </Link>
      </div>
    );
  }

  const dest = getDestinationBySlug(property.destinationSlug);
  const activeRoom = property.roomTypes.find((r) => r.id === selectedRoomId) ?? property.roomTypes[0];
  const breakdown = calculateBookingPrice({
    property,
    room: activeRoom,
    checkIn,
    checkOut,
    adults,
    children,
    rooms,
  });
  const isSaved = wishlistIds.includes(property.id);
  const similarStays = PROPERTIES.filter((p) => p.id !== property.id && p.destinationSlug === property.destinationSlug).slice(0, 4);
  const fallbackSimilar = similarStays.length > 0 ? similarStays : PROPERTIES.filter((p) => p.id !== property.id).slice(0, 4);

  const handleBookNow = () => {
    setCheckoutDraft({
      propertyId: property.id,
      roomId: activeRoom.id,
      checkIn,
      checkOut,
      adults,
      children,
      rooms,
    });
    navigate(lp('/checkout'));
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    showToast(t('property.copied'));
  };

  const handleAddToTrip = () => {
    const first = itineraries[0];
    if (!first) return;
    const updatedDays = [...first.days];
    if (updatedDays[0]) {
      updatedDays[0] = {
        ...updatedDays[0],
        activities: [
          ...updatedDays[0].activities,
          {
            id: `act-${Date.now()}`,
            time: '14:00',
            slot: 'afternoon',
            type: 'stay',
            title: property.name[locale],
            note: dest?.name[locale] ?? '',
            estimatedCostVnd: getDiscountedNightlyPrice(activeRoom.basePriceVnd, property.discountPercent),
            propertySlug: property.slug,
          },
        ],
      };
    }
    upsertItinerary({ ...first, days: updatedDays });
    showToast(t('property.addToItinerary'));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 pb-28 lg:pb-12">
      {/* Breadcrumb */}
      <nav className="text-xs text-[#64748B] mb-4 flex items-center gap-1.5 flex-wrap">
        <Link to={lp('/')} className="hover:text-[#0066FF]">{t('brand.name')}</Link>
        <span>/</span>
        <Link to={lp('/stays')} className="hover:text-[#0066FF]">{t('nav.stays')}</Link>
        <span>/</span>
        <span className="text-[#172B4D] font-medium truncate">{property.name[locale]}</span>
      </nav>

      {/* Title & Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#64748B] mb-1">
            {t(`categories.${property.category}`)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {t('property.demoSampleLabel')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] tracking-tight">{property.name[locale]}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-[#64748B] mt-2">
            <span className="inline-flex items-center gap-1 font-semibold text-[#172B4D] tabular-nums">
              <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
              {property.rating.toFixed(1)}
              <span className="font-normal text-[#64748B]">({t('property.reviewsCount', { count: property.reviewCount })})</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4 text-[#0066FF]" />
              {dest?.name[locale] ?? property.destinationSlug}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAddToTrip}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
          >
            <CalendarPlus className="h-4 w-4 text-[#00B8A9]" />
            {t('property.addToItinerary')}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
          >
            <Share2 className="h-4 w-4" />
            {t('property.share')}
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(property.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
          >
            <Heart className={`h-4 w-4 ${isSaved ? 'fill-[#FF681F] text-[#FF681F]' : ''}`} />
            {isSaved ? t('property.saved') : t('property.save')}
          </button>
        </div>
      </div>

      {/* Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-10 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setLightboxImg(property.images[0])}
          className="md:col-span-2 aspect-[4/3] overflow-hidden bg-[#E8EFFA]"
        >
          <SmartImage src={property.images[0]} alt={property.name[locale]} className="h-full w-full object-cover hover:scale-105 transition-transform duration-300" />
        </button>
        {property.images.slice(1, 3).map((img, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setLightboxImg(img)}
            className="aspect-[4/3] md:aspect-auto overflow-hidden bg-[#E8EFFA]"
          >
            <SmartImage src={img} alt={`${property.name[locale]} ${i + 2}`} className="h-full w-full object-cover hover:scale-105 transition-transform duration-300" />
          </button>
        ))}
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-10">
          {/* Overview */}
          <section className="pb-8 border-b border-[#E2E8F0]">
            <p className="text-sm text-[#172B4D] leading-relaxed mb-4">{property.addressDescription[locale]}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#64748B]">
              <span>{t('property.guestsCap', { count: property.guestCapacity })}</span>
              <span>{t('property.bedroomsCap', { count: property.bedroomCount })}</span>
              <span>{t('property.bathroomsCap', { count: property.bathroomCount })}</span>
              <span>{property.floorAreaSqm} m²</span>
              <span>{t('property.remainingDemo', { count: property.remainingDemoInventory })}</span>
            </div>
          </section>

          {/* Amenities */}
          <section className="pb-8 border-b border-[#E2E8F0]">
            <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('search.amenityLabel')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {property.amenities.map((am) => (
                <div key={am} className="flex items-center gap-2 text-sm text-[#172B4D]">
                  <Check className="h-4 w-4 text-[#00B8A9] shrink-0" />
                  <span>{t(`amenities.${am}`)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Room Selection & Comparison */}
          <section className="pb-8 border-b border-[#E2E8F0]">
            <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('property.roomComparison')}</h2>
            <div className="space-y-3">
              {property.roomTypes.map((room) => {
                const selected = room.id === activeRoom.id;
                const price = getDiscountedNightlyPrice(room.basePriceVnd, property.discountPercent);
                return (
                  <div
                    key={room.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center transition-colors ${
                      selected ? 'border-[#0066FF] bg-[#0066FF]/[0.03]' : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0">
                        <SmartImage src={room.image} alt={room.name[locale]} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-[#172B4D] text-sm">{room.name[locale]}</h3>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {t('property.guestsCap', { count: room.maxGuests })} · {room.floorAreaSqm} m² · {room.bedConfiguration[locale]}
                        </p>
                        {room.breakfastIncluded && (
                          <p className="text-xs text-[#16A34A] mt-0.5">{t('amenities.breakfast')}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-base font-bold text-[#10233F] tabular-nums">{fmtPrice(price)}</div>
                        <div className="text-[11px] text-[#64748B]">{t('property.perNight')}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRoomId(room.id)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                          selected ? 'bg-[#0066FF] text-white' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                        }`}
                      >
                        {selected ? t('property.selectedRoom') : t('property.selectRoom')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Policies */}
          <section className="pb-8 border-b border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <h3 className="font-bold text-sm text-[#10233F] mb-1.5">{t('property.checkInOut')}</h3>
              <p className="text-xs text-[#64748B] tabular-nums">Check-in: {property.checkInTime} · Check-out: {property.checkOutTime}</p>
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#10233F] mb-1.5">{t('property.cancellationPolicy')}</h3>
              <p className="text-xs text-[#64748B]">
                {property.freeCancellation ? t('property.freeCancellation') : property.cancellationPolicy}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#10233F] mb-1.5">{t('property.childrenPolicy')}</h3>
              <p className="text-xs text-[#64748B]">{property.childrenPolicy[locale]}</p>
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#10233F] mb-1.5">{t('property.petPolicy')}</h3>
              <p className="text-xs text-[#64748B]">{property.petPolicy[locale]}</p>
            </div>
          </section>

          {/* Host */}
          <section className="pb-8 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-[#10233F] text-white flex items-center justify-center font-bold">
                {property.host.name.slice(0, 1)}
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#10233F]">{property.host.name}</h3>
                <p className="text-xs text-[#64748B] tabular-nums">
                  {t('property.yearsHosting', { count: property.host.yearsHosting })} · {t('property.responseRate')}: {property.host.responseRate}%
                </p>
              </div>
            </div>
            <Link to={lp('/messages')} className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold hover:bg-[#F6F8FC]">
              {t('property.contactHost')}
            </Link>
          </section>

          {/* Demo Reviews */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#10233F]">{t('sections.reviewsTitle')}</h2>
              <span className="text-xs text-[#64748B]">{t('property.demoReviewLabel')}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {property.reviews.map((rev) => (
                <div key={rev.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-[#172B4D]">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      {rev.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">{rev.comment[locale]}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Reservation Panel */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold text-[#10233F] tabular-nums">
                  {fmtPrice(getDiscountedNightlyPrice(activeRoom.basePriceVnd, property.discountPercent))}
                </span>
                <span className="text-xs text-[#64748B] ml-1">{t('property.perNight')}</span>
              </div>
              <span className="text-xs font-semibold text-[#16A34A] inline-flex items-center gap-1">
                <ShieldCheck className="h-4 w-4" />
                Demo
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.checkInLabel')}</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.checkOutLabel')}</label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.adults')}</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={adults}
                  onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.children')}</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={children}
                  onChange={(e) => setChildren(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.rooms')}</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={rooms}
                  onChange={(e) => setRooms(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#F1F5F9] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: breakdown.nights, rooms: breakdown.rooms })}</span>
                <span className="font-medium tabular-nums">{fmtPrice(breakdown.nightlyBaseSumVnd)}</span>
              </div>
              {breakdown.promoDiscountVnd > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>{t('booking.promoDiscount')}</span>
                  <span className="tabular-nums">-{fmtPrice(breakdown.promoDiscountVnd)}</span>
                </div>
              )}
              {breakdown.cleaningFeeVnd > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.cleaningFee')}</span>
                  <span className="tabular-nums">{fmtPrice(breakdown.cleaningFeeVnd)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t('booking.taxes', { rate: property.taxRatePercent })}</span>
                <span className="tabular-nums">{fmtPrice(breakdown.taxVnd)}</span>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-bold text-[#10233F]">
                <span>{t('booking.totalAmount')}</span>
                <span className="tabular-nums">{fmtPrice(breakdown.totalVnd)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleBookNow}
              className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
            >
              {t('property.bookNow')}
            </button>
          </div>
        </aside>
      </div>

      {/* Similar Stays */}
      <section className="mt-16">
        <h2 className="text-xl font-bold text-[#10233F] mb-5">{t('property.similarStays')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {fallbackSimilar.map((p) => <PropertyCard key={p.id} property={p} />)}
        </div>
      </section>

      {/* Mobile Sticky Bottom Booking Bar */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 bg-white border-t border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between gap-4 no-print">
        <div>
          <div className="text-base font-bold text-[#10233F] tabular-nums">{fmtPrice(breakdown.totalVnd)}</div>
          <div className="text-[11px] text-[#64748B] tabular-nums">{t('property.totalForNights', { nights: breakdown.nights })}</div>
        </div>
        <button
          type="button"
          onClick={handleBookNow}
          className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
        >
          {t('property.bookNow')}
        </button>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxImg && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightboxImg(null)}>
          <button type="button" onClick={() => setLightboxImg(null)} aria-label={t('common.close')} className="absolute top-5 right-5 text-white p-2">
            <X className="h-6 w-6" />
          </button>
          <img src={lightboxImg} alt={property.name[locale]} className="max-h-[85vh] max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  );
}
