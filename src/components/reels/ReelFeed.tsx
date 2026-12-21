import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { RankedReelItem } from '@/services/reelRecommendationService';
import { useI18n } from '@/hooks/useI18n';
import { ReelCard } from './ReelCard';

interface ReelFeedProps {
  items: RankedReelItem[];
  activeIndex: number;
  onIndexChange: (nextIndex: number) => void;
  dataSaver?: boolean;
  onSelectHashtag?: (tag: string) => void;
}

export function ReelFeed({
  items,
  activeIndex,
  onIndexChange,
  dataSaver = false,
  onSelectHashtag,
}: ReelFeedProps) {
  const { t } = useI18n();
  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef(0);

  const safeIndex = Math.max(0, Math.min(items.length - 1, activeIndex));
  const activeItem = items[safeIndex];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        onIndexChange(Math.min(items.length - 1, safeIndex + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        onIndexChange(Math.max(0, safeIndex - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items.length, safeIndex, onIndexChange]);

  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - wheelLockRef.current < 450) return;
    if (Math.abs(e.deltaY) < 35) return;
    wheelLockRef.current = now;
    if (e.deltaY > 0 && safeIndex < items.length - 1) {
      onIndexChange(safeIndex + 1);
    } else if (e.deltaY < 0 && safeIndex > 0) {
      onIndexChange(safeIndex - 1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const delta = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (delta > 60 && safeIndex < items.length - 1) {
      onIndexChange(safeIndex + 1);
    } else if (delta < -60 && safeIndex > 0) {
      onIndexChange(safeIndex - 1);
    }
  };

  if (!activeItem) return null;

  return (
    <div
      className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-5xl"
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="flex-1 w-full flex justify-center">
        <ReelCard
          reel={activeItem.reel}
          isActive={true}
          reasons={activeItem.reasons}
          dataSaver={dataSaver}
          onSelectHashtag={onSelectHashtag}
          onDismissed={() => onIndexChange(Math.max(0, Math.min(items.length - 2, safeIndex)))}
        />
      </div>

      {/* Desktop Vertical Prev/Next Controls */}
      <div className="hidden sm:flex flex-col items-center gap-3 shrink-0">
        <button
          type="button"
          disabled={safeIndex === 0}
          onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
          aria-label={t('reels.prev')}
          className="h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white flex items-center justify-center"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
        <span className="text-xs text-white/75 tabular-nums">
          {safeIndex + 1}/{items.length}
        </span>
        <button
          type="button"
          disabled={safeIndex >= items.length - 1}
          onClick={() => onIndexChange(Math.min(items.length - 1, safeIndex + 1))}
          aria-label={t('reels.next')}
          className="h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white flex items-center justify-center"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Prev/Next Controls */}
      <div className="sm:hidden flex items-center gap-4">
        <button
          type="button"
          disabled={safeIndex === 0}
          onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
          className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
        >
          {t('reels.prev')}
        </button>
        <span className="text-xs text-white/80 tabular-nums">
          {safeIndex + 1}/{items.length}
        </span>
        <button
          type="button"
          disabled={safeIndex >= items.length - 1}
          onClick={() => onIndexChange(Math.min(items.length - 1, safeIndex + 1))}
          className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
        >
          {t('reels.next')}
        </button>
      </div>
    </div>
  );
}
