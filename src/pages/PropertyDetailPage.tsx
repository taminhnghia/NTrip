import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { RoomAllocation } from '@/types';
import { getPropertyBySlug } from '@/repositories/demoRepository';
import { getDestinationBySlug } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { checkAvailability, computeDateAvailability, makeInventoryKey } from '@/services/availabilityService';
import { calculatePriceQuote, getDiscountedNightlyPrice } from '@/services/pricingService';
import { findRoomCombinations } from '@/services/roomCombinationService';
import { formatIsoDate, getNightsList } from '@/utils/date';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PriceCalendar } from '@/components/search/PriceCalendar';

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { locale, t, fmtPrice, lp } = useI18n();
  const search = useNTripStore((s) => s.search);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const markViewed = useNTripStore((s) => s.markViewed);
  const createHold = useNTripStore((s) => s.createHold);
  const ensureInventory = useNTripStore((s) => s.ensureInventory);
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const property = useMemo(() => (slug ? getPropertyBySlug(slug) : undefined), [slug]);
  const queryRoomId = searchParams.get('roomId');

  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || search.checkIn);
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || search.checkOut);
  const [adults, setAdults] = useState(Number(searchParams.get('adults')) || search.adults);
  const [children, setChildren] = useState(
    searchParams.get('children') !== null ? Number(searchParams.get('children')) : search.children
  );
  const [childAges, setChildAges] = useState<number[]>(search.childAges ?? []);
  const [requestedRooms, setRequestedRooms] = useState(Number(searchParams.get('rooms')) || search.rooms);
  const [allocationsMap, setAllocationsMap] = useState<Record<string, number>>({});
  const [roomParamError, setRoomParamError] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  useEffect(() => {
    ensureInventory();
  }, [ensureInventory]);

  useEffect(() => {
    if (!property) return;
    markViewed(property.id);
    window.scrollTo({ top: 0 });
    if (queryRoomId) {
      const exists = property.roomTypes.some((r) => r.id === queryRoomId);
      if (!exists) {
        setRoomParamError(true);
        setAllocationsMap({});
      } else {
        setRoomParamError(false);
        setAllocationsMap({ [queryRoomId]: Math.max(1, requestedRooms) });
      }
    } else if (property.roomTypes[0]) {
      setRoomParamError(false);
      setAllocationsMap({ [property.roomTypes[0].id]: Math.max(1, requestedRooms) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property?.id, queryRoomId]);

  const allocations = useMemo<RoomAllocation[]>(() => {
    if (!property) return [];
    return Object.entries(allocationsMap)
      .filter(([, qty]) => qty > 0)
      .map(([roomId, quantity]) => {
        const room = property.roomTypes.find((r) => r.id === roomId);
        return { roomId, quantity, roomName: room?.name };
      });
  }, [allocationsMap, property]);

  const combinations = useMemo(() => {
    if (!property) return [];
    return findRoomCombinations({
      property,
      checkIn,
      checkOut,
      adults,
      children,
      childAges,
      requestedRooms,
      inventoryMap,
      holds,
      bookings,
    });
  }, [property, checkIn, checkOut, adults, children, childAges, requestedRooms, inventoryMap, holds, bookings]);

  const availability = useMemo(() => {
    if (!property) return null;
    return checkAvailability(
      { propertyId: property.id, checkIn, checkOut, adults, children, childAges, allocations },
      [property],
      inventoryMap,
      holds,
      bookings
    );
  }, [property, checkIn, checkOut, adults, children, childAges, allocations, inventoryMap, holds, bookings]);

  const quote = useMemo(() => {
    if (!property || allocations.length === 0) return null;
    return calculatePriceQuote({
      property,
      allocations,
      checkIn,
      checkOut,
      adults,
      children,
      childAges,
      inventoryMap,
    });
  }, [property, allocations, checkIn, checkOut, adults, children, childAges, inventoryMap]);

  if (!property) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#10233F] mb-3">{t('availability.propertyNotFound')}</h1>
        <p className="text-sm text-[#64748B] mb-6">{t('common.notFoundDesc')}</p>
        <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
          {t('nav.stays')}
        </Link>
      </div>
    );
  }

  const dest = getDestinationBySlug(property.destinationSlug);
  const isSaved = wishlistIds.includes(property.id);
  const nightsList = getNightsList(checkIn, checkOut);
  const totalSelectedRooms = allocations.reduce((s, a) => s + a.quantity, 0);

  const similarStays = PROPERTIES.filter((p) => p.id !== property.id && p.destinationSlug === property.destinationSlug).slice(0, 4);
  const fallbackSimilar = similarStays.length > 0 ? similarStays : PROPERTIES.filter((p) => p.id !== property.id).slice(0, 4);

  const setRoomQty = (roomId: string, nextQty: number) => {
    setRoomParamError(false);
    setReserveError(null);
    setAllocationsMap((prev) => {
      const next = { ...prev };
      if (nextQty <= 0) delete next[roomId];
      else next[roomId] = nextQty;
      return next;
    });
  };

  const applyCombination = (comboAllocs: RoomAllocation[]) => {
    const next: Record<string, number> = {};
    for (const a of comboAllocs) next[a.roomId] = a.quantity;
    setRoomParamError(false);
    setReserveError(null);
    setAllocationsMap(next);
  };

  const formatReason = (r: { code: string; date?: string; detail?: string | number }) => {
    switch (r.code) {
      case 'min_stay_not_met': return t('availability.minStayWarning', { nights: r.detail ?? 2 });
      case 'max_stay_exceeded': return t('availability.maxStayWarning', { nights: r.detail ?? 30 });
      case 'closed_date': return t('availability.closedDate', { date: r.date ?? '' });
      case 'sold_out_date': return t('availability.soldOutDate', { date: r.date ?? '' });
      case 'insufficient_inventory': return t('availability.insufficientInventory', { date: r.date ?? '', count: r.detail ?? 0 });
      case 'occupancy_exceeded': return t('availability.occupancyExceeded', { max: r.detail ?? 0 });
      case 'adults_exceeded': return t('availability.adultsExceeded', { max: r.detail ?? 0 });
      case 'children_exceeded': return t('availability.childrenExceeded', { max: r.detail ?? 0 });
      case 'room_mismatch': return t('availability.roomMismatch');
      default: return t('availability.invalidDates');
    }
  };

  const handleBookNow = () => {
    if (!availability?.available || allocations.length === 0 || !quote?.valid) {
      setReserveError(availability?.reasons[0] ? formatReason(availability.reasons[0]) : t('availability.invalidDates'));
      return;
    }

    const result = createHold({
      propertyId: property.id,
      roomId: allocations[0].roomId,
      allocations,
      checkIn,
      checkOut,
      adults,
      children,
      childAges: children > 0 ? childAges.slice(0, children) : [],
      rooms: totalSelectedRooms,
    });

    if (!result.ok) {
      setReserveError(
        result.availability?.reasons[0] ? formatReason(result.availability.reasons[0]) : t('availability.soldOut')
      );
      return;
    }

    showToast(t('hold.holdCreated'));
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
    const primaryRoom = property.roomTypes.find((r) => r.id === allocations[0]?.roomId) ?? property.roomTypes[0];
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
            estimatedCostVnd: getDiscountedNightlyPrice(primaryRoom.basePriceVnd, property.discountPercent),
            propertySlug: property.slug,
          },
        ],
      };
    }
    upsertItinerary({ ...first, days: updatedDays });
    showToast(t('property.addToItinerary'));
  };

  const handleChildrenChange = (nextCount: number) => {
    const clamped = Math.max(0, Math.min(10, nextCount));
    setChildren(clamped);
    setChildAges((prev) => Array.from({ length: clamped }, (_, i) => prev[i] ?? 6));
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

      {/* Invalid Room Query Error (no silent fallback) */}
      {roomParamError && (
        <div className="mb-5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-3 text-xs text-[#991B1B]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{t('errors.invalidRoomDesc')}</p>
        </div>
      )}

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

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
          >
            <Calendar className="h-4 w-4 text-[#0066FF]" />
            {t('calendar.openBtn')}
          </button>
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
            </div>
          </section>

          {/* Smart Room Combinations */}
          {combinations.length > 0 && (
            <section className="pb-8 border-b border-[#E2E8F0]">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-[#10233F]">{t('comboLabels.title')}</h2>
                <p className="text-xs text-[#64748B] mt-0.5">{t('comboLabels.subtitle')}</p>
              </div>
              <div className="space-y-3">
                {combinations.map((combo) => {
                  const sig = combo.allocations.map((a) => `${a.roomId}:${a.quantity}`).sort().join('|');
                  const currentSig = allocations.map((a) => `${a.roomId}:${a.quantity}`).sort().join('|');
                  const isActive = sig === currentSig;
                  return (
                    <div
                      key={combo.id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                        isActive ? 'border-[#0066FF] bg-[#0066FF]/[0.03]' : 'border-[#E2E8F0] bg-white'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {combo.labels.map((lbl) => (
                            <span
                              key={lbl}
                              className="rounded-md bg-[#0066FF]/10 text-[#0066FF] px-2 py-0.5 text-[10px] font-bold"
                            >
                              {t(`comboLabels.${lbl}`)}
                            </span>
                          ))}
                        </div>
                        <div className="text-sm font-bold text-[#10233F]">
                          {combo.allocations
                            .map((a) => `${a.quantity}× ${a.roomName ? a.roomName[locale] : a.roomId}`)
                            .join(' + ')}
                        </div>
                        <div className="text-xs text-[#64748B] tabular-nums">
                          {t('comboLabels.roomsTotal', { count: combo.totalRooms })}
                          <span className="mx-1.5">·</span>
                          {t('comboLabels.capacityTotal', { count: combo.totalGuestsCapacity })}
                          <span className="mx-1.5">·</span>
                          {combo.totalAreaSqm} m²
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="text-base font-bold text-[#10233F]">
                            {fmtPrice(combo.quote.totalPayableVnd)}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {t('comboLabels.avgPerNight', { price: fmtPrice(combo.quote.averageNightlyPriceVnd) })}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyCombination(combo.allocations)}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isActive ? 'bg-[#0066FF] text-white' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                          }`}
                        >
                          {isActive ? t('comboLabels.selectedCombo') : t('comboLabels.selectCombo')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Manual Room Selection & Live Availability */}
          <section className="pb-8 border-b border-[#E2E8F0]">
            <h2 className="text-xl font-bold text-[#10233F] mb-1">{t('property.roomComparison')}</h2>
            <p className="text-xs text-[#64748B] mb-4">{t('comboLabels.manualToggle')}</p>
            <div className="space-y-3">
              {property.roomTypes.map((room) => {
                const qty = allocationsMap[room.id] ?? 0;
                const inv = inventoryMap[makeInventoryKey(property.id, room.id)];
                const minAvail =
                  nightsList.length > 0
                    ? Math.min(
                        ...nightsList.map(
                          (d) =>
                            computeDateAvailability(inv, room, formatIsoDate(d), holds, bookings).availableCount
                        )
                      )
                    : room.inventoryCount;
                const roomPrice = getDiscountedNightlyPrice(room.basePriceVnd, property.discountPercent);

                return (
                  <div
                    key={room.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center transition-colors ${
                      qty > 0 ? 'border-[#0066FF] bg-[#0066FF]/[0.03]' : 'border-[#E2E8F0] bg-white'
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
                        <p className={`text-[11px] font-semibold mt-1 tabular-nums ${minAvail === 0 ? 'text-[#DC2626]' : minAvail <= 2 ? 'text-[#FF681F]' : 'text-[#16A34A]'}`}>
                          {minAvail === 0
                            ? t('availability.soldOut')
                            : t('availability.remainingCount', { count: minAvail })}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-base font-bold text-[#10233F] tabular-nums">{fmtPrice(roomPrice)}</div>
                        <div className="text-[11px] text-[#64748B]">{t('property.perNight')}</div>
                      </div>
                      <div className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2 py-1">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => setRoomQty(room.id, qty - 1)}
                          aria-label="Decrease"
                          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[#F6F8FC] disabled:opacity-30"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold tabular-nums">{qty}</span>
                        <button
                          type="button"
                          disabled={qty >= minAvail}
                          onClick={() => setRoomQty(room.id, qty + 1)}
                          aria-label="Increase"
                          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[#F6F8FC] disabled:opacity-30"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Inline Price & Availability Calendar */}
          <section className="pb-8 border-b border-[#E2E8F0]">
            <PriceCalendar
              property={property}
              checkIn={checkIn}
              checkOut={checkOut}
              inventoryMap={inventoryMap}
              holds={holds}
              bookings={bookings}
              onSelectRange={(nextIn, nextOut) => {
                setCheckIn(nextIn);
                setCheckOut(nextOut);
                setReserveError(null);
              }}
            />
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
                  {quote?.valid ? fmtPrice(quote.averageNightlyPriceVnd) : fmtPrice(getDiscountedNightlyPrice(property.basePriceVnd, property.discountPercent))}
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
                  onChange={(e) => { setCheckIn(e.target.value); setReserveError(null); }}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.checkOutLabel')}</label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => { setCheckOut(e.target.value); setReserveError(null); }}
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
                  onChange={(e) => handleChildrenChange(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.rooms')}</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={requestedRooms}
                  onChange={(e) => setRequestedRooms(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            {children > 0 && (
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">{t('hero.childAges')}</label>
                <div className="flex flex-wrap gap-1.5">
                  {childAges.slice(0, children).map((age, idx) => (
                    <select
                      key={idx}
                      value={age}
                      onChange={(e) => {
                        const next = [...childAges];
                        next[idx] = Number(e.target.value);
                        setChildAges(next);
                      }}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-1 text-xs tabular-nums"
                    >
                      {Array.from({ length: 18 }, (_, y) => (
                        <option key={y} value={y}>{y}y</option>
                      ))}
                    </select>
                  ))}
                </div>
              </div>
            )}

            {/* Availability validation errors */}
            {availability && !availability.available && (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 space-y-1.5 text-xs text-[#991B1B]">
                {availability.reasons.slice(0, 3).map((reason, idx) => (
                  <p key={idx} className="font-medium">{formatReason(reason)}</p>
                ))}
                {availability.suggestedAlternativeDates && availability.suggestedAlternativeDates.length > 0 && (
                  <div className="pt-1.5 border-t border-[#FECACA]/70 space-y-1">
                    <p className="font-semibold text-[#7F1D1D]">{t('availability.alternativeDatesTitle')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {availability.suggestedAlternativeDates.map((alt) => (
                        <button
                          key={`${alt.checkIn}-${alt.checkOut}`}
                          type="button"
                          onClick={() => { setCheckIn(alt.checkIn); setCheckOut(alt.checkOut); }}
                          className="rounded-lg bg-white border border-[#FCA5A5] px-2 py-1 text-[10px] font-semibold text-[#991B1B] tabular-nums hover:bg-[#FEE2E2]"
                        >
                          {alt.checkIn} → {alt.checkOut}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {quote && quote.valid && (
              <div className="pt-3 border-t border-[#F1F5F9] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: quote.nights, rooms: quote.rooms })}</span>
                  <span className="font-medium tabular-nums">{fmtPrice(quote.nightlyBaseSumVnd)}</span>
                </div>
                {quote.extraGuestFeeVnd > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">{t('booking.extraGuestFee', { count: quote.extraGuests })}</span>
                    <span className="tabular-nums">{fmtPrice(quote.extraGuestFeeVnd)}</span>
                  </div>
                )}
                {quote.promoDiscountVnd > 0 && (
                  <div className="flex justify-between text-[#16A34A]">
                    <span>{t('booking.promoDiscount')}</span>
                    <span className="tabular-nums">-{fmtPrice(quote.promoDiscountVnd)}</span>
                  </div>
                )}
                {quote.cleaningFeeVnd > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">{t('booking.cleaningFee')}</span>
                    <span className="tabular-nums">{fmtPrice(quote.cleaningFeeVnd)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t('booking.taxes', { rate: property.taxRatePercent })}</span>
                  <span className="tabular-nums">{fmtPrice(quote.taxVnd)}</span>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-bold text-[#10233F]">
                  <span>{t('booking.totalAmount')}</span>
                  <span className="tabular-nums">{fmtPrice(quote.totalPayableVnd)}</span>
                </div>
                <div className="text-[11px] text-[#64748B] text-right tabular-nums">
                  {t('comboLabels.avgPerGuest', { price: fmtPrice(quote.averagePricePerTravellerVnd) })}
                </div>
              </div>
            )}

            {reserveError && <p className="text-xs font-medium text-[#DC2626]">{reserveError}</p>}

            <button
              type="button"
              onClick={handleBookNow}
              disabled={!availability?.available || allocations.length === 0 || !quote?.valid}
              className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors"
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
          <div className="text-base font-bold text-[#10233F] tabular-nums">
            {quote?.valid ? fmtPrice(quote.totalPayableVnd) : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums">
            {quote?.valid ? t('property.totalForNights', { nights: quote.nights }) : t('availability.invalidDates')}
          </div>
        </div>
        <button
          type="button"
          onClick={handleBookNow}
          disabled={!availability?.available || allocations.length === 0}
          className="rounded-xl bg-[#0066FF] disabled:bg-[#CBD5E1] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
        >
          {t('property.bookNow')}
        </button>
      </div>

      {/* Calendar Modal */}
      {calendarOpen && (
        <PriceCalendar
          isModal
          property={property}
          checkIn={checkIn}
          checkOut={checkOut}
          inventoryMap={inventoryMap}
          holds={holds}
          bookings={bookings}
          onSelectRange={(nextIn, nextOut) => { setCheckIn(nextIn); setCheckOut(nextOut); }}
          onClose={() => setCalendarOpen(false)}
        />
      )}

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
