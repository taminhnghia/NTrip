import { useState } from 'react';
import { Info } from 'lucide-react';
import type { ReelItem } from '@/types';
import { useI18n } from '@/hooks/useI18n';

interface ReelCaptionProps {
  reel: ReelItem;
  reasons?: string[];
  onSelectHashtag?: (tag: string) => void;
}

export function ReelCaption({ reel, reasons = [], onSelectHashtag }: ReelCaptionProps) {
  const { locale, t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [showWhy, setShowWhy] = useState(false);

  const caption = reel.localizedCaption?.[locale] ?? reel.caption[locale];
  const hashtags = reel.localizedHashtags?.[locale] ?? [];

  return (
    <div className="space-y-1 text-white">
      <div className="flex items-start justify-between gap-2">
        <p
          onClick={() => setExpanded((v) => !v)}
          className={`text-xs text-white/90 leading-relaxed cursor-pointer ${expanded ? '' : 'line-clamp-2'}`}
        >
          {caption}
        </p>
        {reasons.length > 0 && (
          <button
            type="button"
            onClick={() => setShowWhy((v) => !v)}
            aria-label={t('reels.whySeeingThis')}
            title={t('reels.whySeeingThis')}
            className="text-white/65 hover:text-white shrink-0 p-0.5"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {expanded && hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px] text-[#00E0CE]">
          {hashtags.slice(0, 4).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectHashtag?.(tag)}
              className="hover:underline"
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {showWhy && reasons.length > 0 && (
        <div className="rounded-xl bg-black/75 backdrop-blur-sm border border-white/15 p-2.5 text-[11px] text-white/85 space-y-1">
          <div className="font-semibold text-white">{t('reels.whySeeingThis')}</div>
          <p className="text-white/75">
            {reasons.map((r) => t(`reels.reason_${r}`)).join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}
