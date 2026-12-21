import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Star } from 'lucide-react';
import type { Property, ReelItem } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { checkAvailability } from '@/services/availabilityService';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { SmartImage } from '@/components/common/SmartImage';

interface ReelProductOverlayProps {
  reel: ReelItem;
  property?: Property;
  onQuickBook: () => void;
  onPropertyClick?: () => void;
}

export function ReelProductOverlay({ reel, property, onQuickBook, onPropertyClick }: ReelProductOverlayProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const search = useNTripStore((s) => s.search);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);

  const avail = useMemo(() => {
    if (!property || property.isActive === false || property.roomTypes.length === 0) return null;
    if (!search.checkIn || !search.checkOut) return null;
    const room = property.roomTypes[0];
    return checkAvailability(
      {
        propertyId: property.id,
        checkIn: search.checkIn,
        checkOut: search.checkOut,
        adults: search.adults,
        children: search.children,
        childAges: search.childAges ?? [],
        allocations: [{ roomId: room.id, quantity: 1 }],
      },
      [property],
      inventoryMap,
      holds,
      bookings
    );
  }, [property, search.checkIn, search.checkOut, search.adults, search.children, search.childAges, inventoryMap, holds, bookings]);

  if (!property || property.isActive === false) {
    return (
      <div className="rounded-2xl bg-black/55 backdrop-blur-md p-3 border border-white/15 flex items-center gap-2 text-xs text-white/80">
        <AlertCircle className="h-4 w-4 text-[#FF681F] shrink-0" />
        <span className="flex-1">{t('reelBooking.propertyUnavailable')}</span>
        <Link
          to={lp(`/destinations/${reel.destinationSlug}`)}
          className="rounded-xl bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0"
        >
          {t('reels.viewDestination')}
        </Link>
      </div>
    );
  }

  const startingPrice = getDiscountedNightlyPrice(property.basePriceVnd, property.discountPercent);
  const soldOut = avail !== null && !avail.available;

  return (
    <div className="rounded-2xl bg-white/15 backdrop-blur-md p-2.5 border border-white/20 flex items-center gap-2.5 text-white">
      <Link
        to={lp(`/stays/${property.slug}?fromReel=${encodeURIComponent(reel.slug)}`)}
        onClick={onPropertyClick}
        className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-white/20"
      >
        <SmartImage src={property.images[0]} alt={property.name[locale]} className="h-full w-full object-cover" />
      </Link>

      <div className="min-w-0 flex-1">
        <Link
          to={lp(`/stays/${property.slug}?fromReel=${encodeURIComponent(reel.slug)}`)}
          onClick={onPropertyClick}
          className="text-xs font-bold truncate block hover:underline"
        >
          {property.name[locale]}
        </Link>
        <div className="flex items-center gap-1.5 text-[11px] tabular-nums mt-0.5">
          {soldOut ? (
            <span className="text-[#FCA5A5] font-semibold">{t('availability.soldOut')}</span>
          ) : (
            <span className="text-[#00E0CE] font-semibold">
              {t('property.fromPrice')} {fmtPrice(startingPrice)}
            </span>
          )}
          <span aria-hidden="true" className="text-white/40">·</span>
          <span className="inline-flex items-center gap-0.5 text-white/85">
            <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
            {property.rating.toFixed(1)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onQuickBook}
        className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 transition-colors ${
          soldOut ? 'bg-[#475569] hover:bg-[#334155]' : 'bg-[#0066FF] hover:bg-[#0052CC]'
        }`}
      >
        {soldOut ? t('reelBooking.alternatives') : t('reels.checkAvailability')}
      </button>
    </div>
  );
}
