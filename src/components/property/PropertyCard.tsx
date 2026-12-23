import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, Play, Star } from 'lucide-react';
import type { BudgetMode, PriceQuote, Property, RoomCombination } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { getDestinationBySlug } from '@/data/destinations';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { validateDateRange } from '@/utils/date';
import { SmartImage } from '@/components/common/SmartImage';

interface PropertyCardProps {
  property: Property;
  layout?: 'grid' | 'list';
  quote?: PriceQuote | null;
  bestCombination?: RoomCombination | null;
  available?: boolean;
  budgetMode?: BudgetMode;
}

export function PropertyCard({
  property,
  layout = 'grid',
  quote,
  bestCombination,
  available = true,
  budgetMode = 'PER_NIGHT',
}: PropertyCardProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const compareIds = useNTripStore((s) => s.compareIds);
  const toggleCompare = useNTripStore((s) => s.toggleCompare);
  const showToast = useNTripStore((s) => s.showToast);
  const search = useNTripStore((s) => s.search);

  const [imgIdx, setImgIdx] = useState(0);
  const isSaved = wishlistIds.includes(property.id);
  const isCompared = compareIds.includes(property.id);
  const dest = getDestinationBySlug(property.destinationSlug);

  const dateCheck = validateDateRange(search.checkIn, search.checkOut);
  const fallbackNightly = getDiscountedNightlyPrice(property.basePriceVnd, property.discountPercent);
  const hasQuote = Boolean(quote && quote.valid);

  const primaryAmount = hasQuote
    ? budgetMode === 'TOTAL_STAY'
      ? quote!.totalPayableVnd
      : budgetMode === 'PER_PERSON'
        ? quote!.averagePricePerTravellerVnd
        : quote!.averageNightlyPriceVnd
    : fallbackNightly;

  const primaryUnit = hasQuote
    ? budgetMode === 'TOTAL_STAY'
      ? t('property.totalForNights', { nights: quote!.nights })
      : budgetMode === 'PER_PERSON'
        ? t('budgetModes.PER_PERSON')
        : t('property.perNight')
    : t('property.perNight');

  const totalForStay = hasQuote
    ? quote!.totalPayableVnd
    : dateCheck.valid
      ? fallbackNightly * dateCheck.nights
      : null;

  const handleImgPrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setImgIdx((prev) => (prev - 1 + property.images.length) % property.images.length);
  };

  const handleImgNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setImgIdx((prev) => (prev + 1) % property.images.length);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(property.id);
    showToast(isSaved ? t('property.save') : t('property.saved'));
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(property.id);
  };

  const detailUrl = lp(`/stays/${property.slug}`);

  return (
    <article
      className={`group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        !available ? 'opacity-75' : ''
      } ${layout === 'list' ? 'flex flex-col sm:flex-row' : 'flex flex-col'}`}
    >
      <Link
        data-testid="property-card-link"
        to={detailUrl}
        className={`relative block overflow-hidden bg-[#E8EFFA] ${
          layout === 'list' ? 'aspect-[4/3] sm:w-72 sm:shrink-0' : 'aspect-[4/3] w-full'
        }`}
      >
        <SmartImage
          src={property.images[imgIdx]}
          alt={property.name[locale]}
          fallbackLabel={property.name[locale]}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {property.images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handleImgPrev}
              aria-label={t('reels.prev')}
              className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 text-[#10233F] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleImgNext}
              aria-label={t('reels.next')}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 text-[#10233F] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleSave}
          aria-label={isSaved ? t('property.saved') : t('property.save')}
          className="absolute top-3 right-3 h-9 w-9 rounded-full bg-white/95 text-[#172B4D] flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-[#FF681F] text-[#FF681F]' : 'text-[#172B4D]'}`} />
        </button>

        {!available ? (
          <span className="absolute top-3 left-3 rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white">
            {t('availability.soldOut')}
          </span>
        ) : property.discountPercent > 0 ? (
          <span className="absolute top-3 left-3 rounded-lg bg-[#FF681F] px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
            -{property.discountPercent}%
          </span>
        ) : null}

        {property.hasVideo && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg bg-[#10233F]/80 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            <Play className="h-3 w-3 fill-white" />
            {t('property.hasVideo')}
          </span>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] mb-1">
            <span className="truncate">
              {t(`categories.${property.category}`)}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {dest?.name[locale] ?? property.destinationSlug}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#172B4D] shrink-0 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              {property.rating.toFixed(1)}
              <span className="font-normal text-[#64748B]">({property.reviewCount})</span>
            </span>
          </div>

          <Link to={detailUrl} className="block">
            <h3 className="text-[15px] font-semibold text-[#172B4D] leading-snug line-clamp-1 group-hover:text-[#0066FF] transition-colors">
              {property.name[locale]}
            </h3>
          </Link>

          <p className="mt-1 text-xs text-[#64748B] line-clamp-1">
            {t('property.guestsCap', { count: property.guestCapacity })}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {t('property.bedroomsCap', { count: property.bedroomCount })}
            {property.freeCancellation && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-[#16A34A]">{t('property.freeCancellation')}</span>
              </>
            )}
          </p>

          {bestCombination && bestCombination.allocations.length > 0 && (
            <p className="mt-1 text-[11px] font-medium text-[#0066FF] line-clamp-1">
              {bestCombination.allocations
                .map((a) => `${a.quantity}× ${a.roomName ? a.roomName[locale] : a.roomId}`)
                .join(' + ')}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between gap-2">
          <div className="min-w-0">
            {!hasQuote && property.discountPercent > 0 && (
              <div className="text-xs text-[#94A3B8] line-through tabular-nums">
                {fmtPrice(property.basePriceVnd)}
              </div>
            )}
            <div className="flex items-baseline gap-1 flex-wrap">
              <span className="text-base font-bold text-[#10233F] tabular-nums">
                {fmtPrice(primaryAmount)}
              </span>
              <span className="text-[11px] text-[#64748B] whitespace-nowrap">{primaryUnit}</span>
            </div>
            {hasQuote && budgetMode !== 'TOTAL_STAY' && totalForStay !== null && (
              <div className="text-[11px] text-[#64748B] tabular-nums">
                {t('property.totalForNights', { nights: quote!.nights })}: {fmtPrice(totalForStay)}
              </div>
            )}
            {!hasQuote && totalForStay !== null && dateCheck.nights > 1 && (
              <div className="text-[11px] text-[#64748B] tabular-nums">
                {t('property.totalForNights', { nights: dateCheck.nights })}: {fmtPrice(totalForStay)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCompare}
            className={`text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              isCompared
                ? 'bg-[#0066FF] text-white'
                : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172B4D]'
            }`}
          >
            {isCompared ? t('property.compared') : t('property.compare')}
          </button>
        </div>
      </div>
    </article>
  );
}
