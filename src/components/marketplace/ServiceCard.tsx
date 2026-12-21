import { Link } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';

export interface ServiceCardProps {
  saveKey: string;
  to: string;
  image: string;
  title: string;
  kicker: string;
  metaLine: string;
  priceVnd: number;
  priceUnit?: string;
  rating: number;
  reviewCount: number;
  availabilityNote?: string;
  videoAvailable?: boolean;
  onQuickAction?: () => void;
  quickActionLabel?: string;
}

export function ServiceCard({
  saveKey,
  to,
  image,
  title,
  kicker,
  metaLine,
  priceVnd,
  priceUnit,
  rating,
  reviewCount,
  availabilityNote,
  videoAvailable,
  onQuickAction,
  quickActionLabel,
}: ServiceCardProps) {
  const { t } = useI18n();
  const { format } = useCurrency();
  const saved = useMarketplaceStore((s) => s.savedServiceIds.includes(saveKey));
  const toggleSave = useMarketplaceStore((s) => s.toggleSaveService);

  return (
    <article className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F6F8FC] overflow-hidden">
        <Link to={to} className="block w-full h-full">
          <SmartImage
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
        <button
          type="button"
          onClick={() => toggleSave(saveKey)}
          aria-label={saved ? 'Remove from saved' : 'Save service'}
          className="absolute top-3 right-3 h-9 w-9 rounded-xl bg-white/95 text-[#10233F] hover:text-[#FF681F] flex items-center justify-center shadow-sm transition-colors"
        >
          <Heart className={`h-4 w-4 ${saved ? 'fill-[#FF681F] text-[#FF681F]' : ''}`} />
        </button>
        {videoAvailable && (
          <div className="absolute bottom-2.5 left-2.5 bg-black/70 text-white text-[11px] font-medium px-2 py-0.5 rounded-md">
            {t('mkt.videoPreviewLabel')}
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
          <span className="truncate">{kicker}</span>
          <span className="inline-flex items-center gap-1 shrink-0 font-medium text-[#172B4D] tabular-nums">
            <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
            {rating.toFixed(1)}
            <span className="text-[#64748B] font-normal">({reviewCount})</span>
          </span>
        </div>

        <Link to={to} className="text-[15px] font-semibold text-[#172B4D] leading-snug line-clamp-2 group-hover:text-[#0066FF] transition-colors">
          {title}
        </Link>

        <p className="text-xs text-[#64748B] line-clamp-1">{metaLine}</p>

        {availabilityNote && (
          <p className="text-xs text-[#0F766E] font-medium">{availabilityNote}</p>
        )}

        <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex items-end justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-[#10233F] tabular-nums">
              {priceVnd === 0 ? t('mkt.freeReservation') : format(priceVnd)}
            </div>
            {priceUnit && priceVnd > 0 && (
              <div className="text-[11px] text-[#64748B]">{priceUnit}</div>
            )}
          </div>

          {onQuickAction && quickActionLabel ? (
            <button
              type="button"
              onClick={onQuickAction}
              className="px-3 py-1.5 rounded-lg bg-[#10233F] hover:bg-[#0066FF] text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {quickActionLabel}
            </button>
          ) : (
            <Link
              to={to}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#0066FF] text-[#172B4D] hover:text-[#0066FF] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {t('mkt.viewDetails')}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
