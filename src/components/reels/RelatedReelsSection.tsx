import { Link } from 'react-router-dom';
import { Bookmark, Play } from 'lucide-react';
import type { ReelItem } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getDestinationBySlug } from '@/data/destinations';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { SmartImage } from '@/components/common/SmartImage';

interface RelatedReelsSectionProps {
  title: string;
  reels: ReelItem[];
  ctaTo?: string;
  ctaLabel?: string;
  limit?: number;
  darkSurface?: boolean;
}

export function RelatedReelsSection({
  title,
  reels,
  ctaTo,
  ctaLabel,
  limit = 6,
  darkSurface = false,
}: RelatedReelsSectionProps) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const savedReelIds = useNTripStore((s) => s.savedReelIds);
  const toggleSaveReel = useNTripStore((s) => s.toggleSaveReel);

  // Deduplicate and avoid adjacent identical creators/properties
  const deduped: ReelItem[] = [];
  const seen = new Set<string>();
  for (const r of reels) {
    if (seen.has(r.id) || r.moderationStatus !== 'APPROVED') continue;
    seen.add(r.id);
    deduped.push(r);
  }
  const ordered: ReelItem[] = [];
  const pool = [...deduped];
  while (pool.length > 0 && ordered.length < limit) {
    const prev = ordered[ordered.length - 1];
    const idx = prev
      ? pool.findIndex((r) => r.creatorId !== prev.creatorId && r.propertyId !== prev.propertyId)
      : 0;
    ordered.push(pool.splice(idx >= 0 ? idx : 0, 1)[0]);
  }

  if (ordered.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <h2 className={`text-xl font-bold ${darkSurface ? 'text-white' : 'text-[#10233F]'}`}>{title}</h2>
        {ctaTo && ctaLabel && (
          <Link
            to={ctaTo}
            className={`text-xs font-semibold whitespace-nowrap hover:underline ${
              darkSurface ? 'text-[#00E0CE]' : 'text-[#0066FF]'
            }`}
          >
            {ctaLabel}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {ordered.map((reel) => {
          const prop = PROPERTIES.find((p) => p.id === reel.propertyId);
          const dest = getDestinationBySlug(reel.destinationSlug);
          const isSaved = savedReelIds.includes(reel.id);
          const startPrice = prop
            ? getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent)
            : null;
          const mediaLabel =
            reel.mediaType === 'VIDEO'
              ? 'VIDEO'
              : reel.mediaType === 'PHOTO_CAROUSEL'
                ? t('videoPlayer.typeCarouselShort')
                : t('videoPlayer.typePreviewShort');

          return (
            <div key={reel.id} className="group relative rounded-2xl overflow-hidden bg-[#10233F] aspect-[9/16] shadow-sm">
              <Link to={lp(`/reels/${reel.slug}`)} className="block h-full w-full">
                <SmartImage
                  src={reel.thumbnailImage || reel.posterImage}
                  alt={reel.localizedTitle[locale]}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/30 pointer-events-none" />

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1 text-[10px] font-medium text-white/90">
                  <Play className="h-3 w-3 fill-white" />
                  <span className="tabular-nums">{reel.durationSeconds || reel.durationSec}s</span>
                  <span aria-hidden="true">·</span>
                  <span>{mediaLabel}</span>
                </div>

                <div className="absolute bottom-3 left-3 right-3 text-white space-y-0.5">
                  <div className="text-[11px] font-medium text-white/80 truncate">
                    {reel.creator.name} · {dest?.name[locale] ?? reel.destinationSlug}
                  </div>
                  <div className="text-xs font-bold line-clamp-1">{prop?.name[locale] ?? reel.localizedTitle[locale]}</div>
                  {startPrice !== null && (
                    <div className="text-[11px] font-semibold text-[#00E0CE] tabular-nums">
                      {t('property.fromPrice')} {fmtPrice(startPrice)}
                    </div>
                  )}
                </div>
              </Link>

              <button
                type="button"
                aria-label={t('property.save')}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleSaveReel(reel.id);
                }}
                className="absolute top-2.5 right-2.5 h-7 w-7 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
              >
                <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#00E0CE] text-[#00E0CE]' : ''}`} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
