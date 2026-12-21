import { useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  EyeOff,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  ThumbsDown,
  UserX,
} from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';

interface ReelActionsProps {
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isSaved: boolean;
  onLike: () => void;
  onOpenComments: () => void;
  onSave: () => void;
  onShare: () => void;
  onVideoToTrip: () => void;
  onReport: () => void;
  onNotInterested: () => void;
  onHideReel: () => void;
  onHideCreator: () => void;
}

export function ReelActions({
  likeCount,
  commentCount,
  isLiked,
  isSaved,
  onLike,
  onOpenComments,
  onSave,
  onShare,
  onVideoToTrip,
  onReport,
  onNotInterested,
  onHideReel,
  onHideCreator,
}: ReelActionsProps) {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative flex flex-col gap-3 items-center text-white">
      <button
        type="button"
        onClick={onLike}
        aria-label={t('reels.like')}
        className="flex flex-col items-center gap-0.5"
      >
        <span className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors">
          <Heart className={`h-5 w-5 ${isLiked ? 'fill-[#FF681F] text-[#FF681F]' : ''}`} />
        </span>
        <span className="text-[11px] tabular-nums">{likeCount}</span>
      </button>

      <button
        type="button"
        onClick={onOpenComments}
        aria-label={t('reels.comments')}
        className="flex flex-col items-center gap-0.5"
      >
        <span className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors">
          <MessageCircle className="h-5 w-5" />
        </span>
        <span className="text-[11px] tabular-nums">{commentCount}</span>
      </button>

      <button
        type="button"
        onClick={onSave}
        aria-label={t('property.save')}
        className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors"
      >
        <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-[#00B8A9] text-[#00B8A9]' : ''}`} />
      </button>

      <button
        type="button"
        onClick={onShare}
        aria-label={t('property.share')}
        className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors"
      >
        <Share2 className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={onVideoToTrip}
        aria-label={t('videoToTrip.cta')}
        title={t('videoToTrip.cta')}
        className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors"
      >
        <CalendarPlus className="h-5 w-5" />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={t('reels.moreOptions')}
          className="h-9 w-9 rounded-full bg-black/45 backdrop-blur-sm hover:bg-black/65 flex items-center justify-center transition-colors"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-11 bottom-0 z-40 w-48 rounded-2xl bg-[#10233F] border border-white/15 shadow-xl p-1.5 text-xs text-white space-y-0.5">
            <button
              type="button"
              onClick={() => { setMenuOpen(false); onNotInterested(); }}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
            >
              <ThumbsDown className="h-3.5 w-3.5 text-white/75" />
              {t('reels.notInterested')}
            </button>
            <button
              type="button"
              onClick={() => { setMenuOpen(false); onHideReel(); }}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
            >
              <EyeOff className="h-3.5 w-3.5 text-white/75" />
              {t('reels.hideReel')}
            </button>
            <button
              type="button"
              onClick={() => { setMenuOpen(false); onHideCreator(); }}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
            >
              <UserX className="h-3.5 w-3.5 text-white/75" />
              {t('reels.hideCreator')}
            </button>
            <button
              type="button"
              onClick={() => { setMenuOpen(false); onReport(); }}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[#FCA5A5] hover:bg-white/10"
            >
              <Flag className="h-3.5 w-3.5" />
              {t('reels.report')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
