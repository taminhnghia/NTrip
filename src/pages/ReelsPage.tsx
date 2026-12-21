import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal, Sparkles, WifiOff, X } from 'lucide-react';
import type { ReelCategory, ReelItem } from '@/types';
import { DEMO_REELS } from '@/data/contentData';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getDestinationBySlug } from '@/data/destinations';
import { checkAvailability } from '@/services/availabilityService';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { rankReelsForFeed } from '@/services/reelRecommendationService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { ReelFeed } from '@/components/reels/ReelFeed';

const REEL_CATEGORIES: Array<'all' | ReelCategory> = [
  'all',
  'stay',
  'villa',
  'luxury',
  'food',
  'coffee',
  'experience',
  'adventure',
  'hidden_gems',
  'budget',
  'couple',
  'family',
  'local_life',
];

export type ReelsPageMode = 'feed' | 'trending' | 'following' | 'saved' | 'detail';

interface ReelsPageProps {
  mode?: ReelsPageMode;
}

export function ReelsPage({ mode = 'feed' }: ReelsPageProps) {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();

  const likedReelIds = useNTripStore((s) => s.likedReelIds);
  const savedReelIds = useNTripStore((s) => s.savedReelIds);
  const followedCreatorIds = useNTripStore((s) => s.followedCreatorIds);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const travelDNA = useNTripStore((s) => s.travelDNA);
  const hiddenReelIds = useNTripStore((s) => s.hiddenReelIds);
  const notInterestedReelIds = useNTripStore((s) => s.notInterestedReelIds);
  const hiddenCreatorIds = useNTripStore((s) => s.hiddenCreatorIds);
  const watchedReelHistory = useNTripStore((s) => s.watchedReelHistory);
  const personalizationEnabled = useNTripStore((s) => s.reelPersonalizationEnabled);
  const customReels = useNTripStore((s) => s.customReels);
  const moderationOverrides = useNTripStore((s) => s.moderationOverrides);
  const search = useNTripStore((s) => s.search);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const setReelPersonalizationEnabled = useNTripStore((s) => s.setReelPersonalizationEnabled);
  const resetRecommendationHistory = useNTripStore((s) => s.resetRecommendationHistory);
  const setLastActiveReelSlug = useNTripStore((s) => s.setLastActiveReelSlug);
  const showToast = useNTripStore((s) => s.showToast);

  const [category, setCategory] = useState<'all' | ReelCategory>('all');
  const [queryText, setQueryText] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [maxBudgetVnd, setMaxBudgetVnd] = useState(0);
  const [dataSaver, setDataSaver] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Merge custom uploads with seeded Reels and apply moderation overrides truthfully
  const allReels: ReelItem[] = useMemo(() => {
    return [...customReels, ...DEMO_REELS].map((r) => {
      const override = moderationOverrides[r.id];
      return override ? { ...r, moderationStatus: override } : r;
    });
  }, [customReels, moderationOverrides]);

  const availablePropertyIds = useMemo(() => {
    const set = new Set<string>();
    if (!search.checkIn || !search.checkOut) return set;
    for (const p of PROPERTIES) {
      if (p.isActive === false || p.roomTypes.length === 0) continue;
      const room = p.roomTypes[0];
      const avail = checkAvailability(
        {
          propertyId: p.id,
          checkIn: search.checkIn,
          checkOut: search.checkOut,
          adults: search.adults,
          children: search.children,
          childAges: search.childAges ?? [],
          allocations: [{ roomId: room.id, quantity: 1 }],
        },
        [p],
        inventoryMap,
        holds,
        bookings
      );
      if (avail.available) set.add(p.id);
    }
    return set;
  }, [search.checkIn, search.checkOut, search.adults, search.children, search.childAges, inventoryMap, holds, bookings]);

  const rankedItems = useMemo(() => {
    const baseRanked = rankReelsForFeed(allReels, {
      travelDNA,
      likedReelIds,
      savedReelIds,
      followedCreatorIds,
      wishlistPropertyIds: wishlistIds,
      hiddenReelIds: mode === 'saved' ? [] : hiddenReelIds,
      notInterestedReelIds: mode === 'saved' ? [] : notInterestedReelIds,
      hiddenCreatorIds: mode === 'saved' ? [] : hiddenCreatorIds,
      watchedReelHistory,
      personalizationEnabled,
      properties: PROPERTIES,
      availablePropertyIds,
    });

    const q = queryText.trim().toLowerCase();

    return baseRanked.filter(({ reel }) => {
      if (mode === 'trending' && !reel.isTrending) return false;
      if (mode === 'following' && !followedCreatorIds.includes(reel.creatorId)) return false;
      if (mode === 'saved' && !savedReelIds.includes(reel.id)) return false;
      if (category !== 'all' && reel.category !== category) return false;
      if (availableOnly && !availablePropertyIds.has(reel.propertyId)) return false;

      if (maxBudgetVnd > 0) {
        const prop = PROPERTIES.find((p) => p.id === reel.propertyId);
        if (!prop) return false;
        const price = getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent);
        if (price > maxBudgetVnd) return false;
      }

      if (q) {
        const prop = PROPERTIES.find((p) => p.id === reel.propertyId);
        const dest = getDestinationBySlug(reel.destinationSlug);
        const haystack = [
          reel.localizedTitle[locale],
          reel.localizedCaption[locale],
          reel.creator.name,
          reel.creator.handle,
          reel.category,
          dest?.name[locale] ?? '',
          prop?.name[locale] ?? '',
          ...(reel.localizedHashtags?.[locale] ?? []),
          ...(reel.tags ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    allReels,
    travelDNA,
    likedReelIds,
    savedReelIds,
    followedCreatorIds,
    wishlistIds,
    hiddenReelIds,
    notInterestedReelIds,
    hiddenCreatorIds,
    watchedReelHistory,
    personalizationEnabled,
    availablePropertyIds,
    mode,
    category,
    availableOnly,
    maxBudgetVnd,
    queryText,
    locale,
  ]);

  // If detail slug mode, position feed on matching Reel
  useEffect(() => {
    if (mode === 'detail' && slug) {
      const idx = rankedItems.findIndex((i) => i.reel.slug === slug || i.reel.id === slug);
      if (idx >= 0) {
        setActiveIndex(idx);
      } else {
        setActiveIndex(0);
      }
    }
  }, [mode, slug, rankedItems]);

  // Track last active slug for returning from checkout
  useEffect(() => {
    const active = rankedItems[activeIndex];
    if (active) {
      setLastActiveReelSlug(active.reel.slug);
    }
  }, [rankedItems, activeIndex, setLastActiveReelSlug]);

  const tabLink = (targetMode: ReelsPageMode, labelKey: string, path: string) => {
    const active = mode === targetMode;
    return (
      <Link
        key={targetMode}
        to={lp(path)}
        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
          active ? 'bg-[#0066FF] text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'
        }`}
      >
        {t(labelKey)}
      </Link>
    );
  };

  const detailMissing =
    mode === 'detail' &&
    slug &&
    !allReels.some((r) => (r.slug === slug || r.id === slug) && r.moderationStatus === 'APPROVED');

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#10233F] text-white py-5 px-4 flex flex-col items-center">
      {/* Top Feed Tabs + Utility Actions */}
      <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
          {tabLink('feed', 'reels.forYou', '/reels')}
          {tabLink('trending', 'reels.trending', '/reels/trending')}
          {tabLink('following', 'reels.followingTab', '/reels/following')}
          {tabLink('saved', 'reels.savedTab', '/reels/saved')}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              showFilters ? 'bg-white text-[#10233F]' : 'bg-white/10 text-white/85 hover:bg-white/20'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t('reels.filters')}
          </button>
          <button
            type="button"
            onClick={() => setDataSaver((v) => !v)}
            title={t('reels.dataSaver')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              dataSaver ? 'bg-[#00B8A9] text-[#10233F]' : 'bg-white/10 text-white/85 hover:bg-white/20'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('reels.dataSaverShort')}</span>
          </button>
          <Link
            to={lp('/creator')}
            className="rounded-xl bg-[#FF681F] hover:bg-[#e55a16] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
          >
            {t('creator.studioShort')}
          </Link>
        </div>
      </div>

      {/* Collapsible Filter & Search Bar */}
      {showFilters && (
        <div className="w-full max-w-5xl rounded-2xl bg-white/10 border border-white/15 p-4 mb-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => { setQueryText(e.target.value); setActiveIndex(0); }}
                placeholder={t('reels.searchPlaceholder')}
                className="w-full rounded-xl bg-black/30 border border-white/15 pl-9 pr-8 py-2 text-xs text-white placeholder:text-white/50 outline-none"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  aria-label={t('common.clear')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => { setAvailableOnly(e.target.checked); setActiveIndex(0); }}
                className="accent-[#00E0CE]"
              />
              <span>{t('reels.availableOnly')}</span>
            </label>

            <select
              value={maxBudgetVnd}
              onChange={(e) => { setMaxBudgetVnd(Number(e.target.value)); setActiveIndex(0); }}
              className="rounded-xl bg-black/30 border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value={0}>{t('reels.anyBudget')}</option>
              <option value={1500000}>≤ 1.5M VND</option>
              <option value={3000000}>≤ 3M VND</option>
              <option value={5000000}>≤ 5M VND</option>
            </select>

            <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <Sparkles className="h-3.5 w-3.5 text-[#00E0CE]" />
              <input
                type="checkbox"
                checked={personalizationEnabled}
                onChange={(e) => setReelPersonalizationEnabled(e.target.checked)}
                className="accent-[#00E0CE]"
              />
              <span>{t('reels.personalizationLabel')}</span>
            </label>

            <button
              type="button"
              onClick={() => {
                resetRecommendationHistory();
                setCategory('all');
                setQueryText('');
                setAvailableOnly(false);
                setMaxBudgetVnd(0);
                setActiveIndex(0);
                showToast(t('reels.historyResetToast'));
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('reels.resetHistory')}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {REEL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => { setCategory(cat); setActiveIndex(0); }}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  category === cat ? 'bg-[#00E0CE] text-[#10233F]' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {t(`reels.cat_${cat}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-[11px] text-white/60 text-center mb-3 max-w-xl">{t('reels.previewNotice')}</p>

      {detailMissing ? (
        <div className="my-12 rounded-3xl bg-white/10 border border-white/15 p-8 text-center max-w-md space-y-3">
          <h1 className="text-lg font-bold">{t('reels.notFoundTitle')}</h1>
          <p className="text-xs text-white/75">{t('reels.notFoundDesc')}</p>
          <button
            type="button"
            onClick={() => navigate(lp('/reels'))}
            className="rounded-xl bg-[#0066FF] px-5 py-2 text-xs font-semibold text-white"
          >
            {t('reels.backToFeed')}
          </button>
        </div>
      ) : rankedItems.length === 0 ? (
        <div className="my-12 rounded-3xl bg-white/10 border border-white/15 p-8 text-center max-w-md space-y-3">
          <h2 className="text-base font-bold">{t('reels.emptyTitle')}</h2>
          <p className="text-xs text-white/75">{t('reels.emptyDesc')}</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setQueryText('');
              setAvailableOnly(false);
              setMaxBudgetVnd(0);
              navigate(lp('/reels'));
            }}
            className="rounded-xl bg-[#0066FF] px-5 py-2 text-xs font-semibold text-white"
          >
            {t('reels.backToFeed')}
          </button>
        </div>
      ) : (
        <ReelFeed
          items={rankedItems}
          activeIndex={Math.min(activeIndex, rankedItems.length - 1)}
          onIndexChange={setActiveIndex}
          dataSaver={dataSaver}
          onSelectHashtag={(tag) => {
            setQueryText(tag);
            setShowFilters(true);
            setActiveIndex(0);
          }}
        />
      )}
    </div>
  );
}
