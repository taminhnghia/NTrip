import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Send,
  Share2,
  UserPlus,
} from 'lucide-react';
import { DEMO_REELS } from '@/data/contentData';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getDestinationBySlug } from '@/data/destinations';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { SmartImage } from '@/components/common/SmartImage';

type ReelTab = 'for_you' | 'trending' | 'near' | 'stay' | 'food' | 'experience';

export function ReelsPage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<ReelTab>('for_you');
  const [activeIndex, setActiveIndex] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);

  const likedReelIds = useNTripStore((s) => s.likedReelIds);
  const savedReelIds = useNTripStore((s) => s.savedReelIds);
  const followedCreatorIds = useNTripStore((s) => s.followedCreatorIds);
  const reelComments = useNTripStore((s) => s.reelComments);
  const user = useNTripStore((s) => s.user);
  const toggleLikeReel = useNTripStore((s) => s.toggleLikeReel);
  const toggleSaveReel = useNTripStore((s) => s.toggleSaveReel);
  const toggleFollowCreator = useNTripStore((s) => s.toggleFollowCreator);
  const addReelComment = useNTripStore((s) => s.addReelComment);
  const showToast = useNTripStore((s) => s.showToast);

  const filteredReels = useMemo(() => {
    switch (tab) {
      case 'trending': return DEMO_REELS.filter((r) => r.isTrending);
      case 'stay': return DEMO_REELS.filter((r) => r.category === 'stay');
      case 'food': return DEMO_REELS.filter((r) => r.category === 'food');
      case 'experience': return DEMO_REELS.filter((r) => r.category === 'experience');
      default: return DEMO_REELS;
    }
  }, [tab]);

  useEffect(() => {
    const reqId = params.get('id');
    if (reqId) {
      const idx = filteredReels.findIndex((r) => r.id === reqId);
      if (idx >= 0) setActiveIndex(idx);
    }
  }, [params, filteredReels]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        setActiveIndex((i) => Math.min(filteredReels.length - 1, i + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredReels.length]);

  const activeReel = filteredReels[activeIndex] ?? filteredReels[0];
  if (!activeReel) return null;

  const property = PROPERTIES.find((p) => p.id === activeReel.propertyId);
  const dest = getDestinationBySlug(activeReel.destinationSlug);
  const isLiked = likedReelIds.includes(activeReel.id);
  const isSaved = savedReelIds.includes(activeReel.id);
  const isFollowing = followedCreatorIds.includes(activeReel.creator.id);
  const comments = [...activeReel.comments, ...(reelComments[activeReel.id] ?? [])];

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addReelComment(activeReel.id, user.name, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#10233F] text-white py-6 px-4 flex flex-col items-center">
      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full mb-4 pb-1">
        {([
          ['for_you', 'reels.forYou'],
          ['trending', 'reels.trending'],
          ['near', 'reels.nearYou'],
          ['stay', 'reels.stay'],
          ['food', 'reels.food'],
          ['experience', 'reels.experience'],
        ] as const).map(([key, labelKey]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setActiveIndex(0);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === key ? 'bg-[#0066FF] text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            {t(labelKey)}
          </button>
        ))}
      </div>

      <p className="text-[11px] text-white/60 text-center mb-4 max-w-md">{t('reels.previewNotice')}</p>

      <div className="flex items-center justify-center gap-5 w-full max-w-4xl">
        {/* 9:16 Preview Card */}
        <div className="relative w-full max-w-[380px] aspect-[9/16] max-h-[70vh] rounded-3xl overflow-hidden bg-[#172B4D] shadow-2xl border border-white/10">
          <SmartImage
            src={activeReel.posterImage}
            alt={activeReel.title[locale]}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/30 pointer-events-none" />

          {/* Creator Top */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-9 w-9 rounded-full bg-[#0066FF] text-white flex items-center justify-center font-bold text-xs shrink-0">
                {activeReel.creator.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{activeReel.creator.name}</div>
                <div className="text-[11px] text-white/70 truncate">{dest?.name[locale] ?? activeReel.destinationSlug}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleFollowCreator(activeReel.creator.id)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 transition-colors ${
                isFollowing ? 'bg-white/20 text-white' : 'bg-[#FF681F] text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {isFollowing ? t('reels.following') : t('reels.follow')}
            </button>
          </div>

          {/* Right Action Stack */}
          <div className="absolute right-3 bottom-36 flex flex-col gap-3 items-center">
            <button
              type="button"
              onClick={() => toggleLikeReel(activeReel.id)}
              aria-label={t('reels.like')}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                <Heart className={`h-5 w-5 ${isLiked ? 'fill-[#FF681F] text-[#FF681F]' : ''}`} />
              </span>
              <span className="text-[11px] tabular-nums">{activeReel.likes + (isLiked ? 1 : 0)}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments((v) => !v)}
              aria-label={t('reels.comments')}
              className="flex flex-col items-center gap-1 text-white"
            >
              <span className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                <MessageCircle className="h-5 w-5" />
              </span>
              <span className="text-[11px] tabular-nums">{comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleSaveReel(activeReel.id)}
              aria-label={t('property.save')}
              className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-[#00B8A9] text-[#00B8A9]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => showToast(t('property.copied'))}
              aria-label={t('property.share')}
              className="h-10 w-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Share2 className="h-5 w-5" />
            </button>
          </div>

          {/* Bottom Attached Property Overlay */}
          <div className="absolute bottom-4 left-4 right-16 space-y-2">
            <p className="text-xs text-white/90 leading-relaxed line-clamp-2">{activeReel.caption[locale]}</p>
            {property && (
              <div className="rounded-2xl bg-white/15 backdrop-blur-md p-3 border border-white/15 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{property.name[locale]}</div>
                  <div className="text-xs text-[#00E0CE] font-semibold tabular-nums">
                    {fmtPrice(getDiscountedNightlyPrice(property.basePriceVnd, property.discountPercent))} {t('property.perNight')}
                  </div>
                </div>
                <Link
                  to={lp(`/stays/${property.slug}`)}
                  className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-3 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0"
                >
                  {t('reels.checkAvailability')}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Vertical Navigation */}
        <div className="hidden sm:flex flex-col gap-3">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            aria-label={t('reels.prev')}
            className="h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <span className="text-center text-xs text-white/70 tabular-nums">
            {activeIndex + 1}/{filteredReels.length}
          </span>
          <button
            type="button"
            disabled={activeIndex >= filteredReels.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(filteredReels.length - 1, i + 1))}
            aria-label={t('reels.next')}
            className="h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>

        {/* Comments Panel (Desktop) */}
        {showComments && (
          <div className="hidden md:flex flex-col w-80 h-[70vh] rounded-3xl bg-white text-[#172B4D] p-5 shadow-xl">
            <h3 className="font-bold text-sm mb-3">{t('reels.comments')} ({comments.length})</h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {comments.map((c) => (
                <div key={c.id} className="rounded-xl bg-[#F6F8FC] p-3 text-xs">
                  <div className="font-semibold text-[#10233F] mb-0.5">{c.author}</div>
                  <p className="text-[#64748B]">{c.text}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={t('reels.addComment')}
                className="flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-[#0066FF] text-white px-3 py-2" aria-label={t('reels.send')}>
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Prev/Next */}
      <div className="sm:hidden mt-4 flex items-center gap-4">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
          className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold disabled:opacity-40"
        >
          {t('reels.prev')}
        </button>
        <span className="text-xs text-white/75 tabular-nums">{activeIndex + 1}/{filteredReels.length}</span>
        <button
          type="button"
          disabled={activeIndex >= filteredReels.length - 1}
          onClick={() => setActiveIndex((i) => Math.min(filteredReels.length - 1, i + 1))}
          className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold disabled:opacity-40"
        >
          {t('reels.next')}
        </button>
      </div>
    </div>
  );
}
