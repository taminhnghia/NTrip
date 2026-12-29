import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bed,
  Building2,
  Car,
  Coffee,
  Compass,
  Dna,
  Heart,
  Home,
  MapPin,
  Mountain,
  Palmtree,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Tent,
  Trees,
  Utensils,
  Waves,
} from 'lucide-react';
import type { PropertyCategory, TravelStyle } from '@/types';
import { MEDIA_ASSETS } from '@/config/media';
import { HOMEPAGE_SECTIONS } from '@/config/homepageConfig';
import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { CURATED_COLLECTIONS } from '@/data/collectionsData';
import { DEMO_DEALS, DEMO_EXPERIENCES, DEMO_REELS, FAQ_ITEMS, TRAVEL_GUIDES } from '@/data/contentData';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { parseGlobalSearchIntent } from '@/services/globalSearchV2';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { getRecommendations } from '@/services/recommendationService';
import { formatShortDate } from '@/utils/date';
import { LOCALE_META } from '@/config/appConfig';
import { ServiceSearchPanel } from '@/components/marketplace/ServiceSearchPanel';
import { FlexibleStaySearchWidget } from '@/components/stay/FlexibleStaySearchWidget';
import { PropertyCard } from '@/components/property/PropertyCard';
import { RelatedReelsSection } from '@/components/reels/RelatedReelsSection';
import { SmartImage } from '@/components/common/SmartImage';
import { LazySection } from '@/components/common/LazySection';

export function HomePage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const navigate = useNavigate();
  const updateSearch = useNTripStore((s) => s.updateSearch);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const recentlyViewedIds = useNTripStore((s) => s.recentlyViewedIds);
  const travelDNA = useNTripStore((s) => s.travelDNA);
  const inventoryMap = useNTripStore((s) => s.inventoryMap);
  const holds = useNTripStore((s) => s.holds);
  const bookings = useNTripStore((s) => s.bookings);
  const search = useNTripStore((s) => s.search);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const addSearchHistory = useNTripV2Store((s) => s.addSearchHistory);
  const [globalQuery, setGlobalQuery] = useState('');
  const [showAllMobileServices, setShowAllMobileServices] = useState(false);

  const intentShortcuts = [
    { key: 'travel', label: t('v21.intentTravel'), to: '/stays' },
    { key: 'near', label: t('v21.intentNearMe'), to: '/near-me' },
    { key: 'services', label: t('v21.intentServices'), to: '/directory' },
    { key: 'plan', label: t('v21.intentPlan'), to: '/planner' },
  ];

  const twelveServices = [
    { label: t('homeServices.stays'), to: '/stays', icon: Bed },
    { label: t('homeServices.hourly'), to: '/stays/hourly', icon: Home },
    { label: t('homeServices.rentals'), to: '/rentals', icon: Car },
    { label: t('homeServices.transfers'), to: '/transfers', icon: Compass },
    { label: t('homeServices.coffee'), to: '/coffee', icon: Coffee },
    { label: t('homeServices.restaurants'), to: '/restaurants', icon: Utensils },
    { label: t('homeServices.wellness'), to: '/wellness', icon: Sparkles },
    { label: t('homeServices.workshops'), to: '/workshops', icon: Trees },
    { label: t('homeServices.tours'), to: '/tours', icon: Mountain },
    { label: t('homeServices.tickets'), to: '/tickets', icon: Palmtree },
    { label: t('homeServices.combo'), to: '/combo-builder', icon: Building2 },
    { label: t('homeServices.video'), to: '/reels', icon: Play },
  ];

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    addSearchHistory(q);
    const intent = parseGlobalSearchIntent(q);
    navigate(lp(intent.targetRoute));
  };

  const sectionOrder = useMemo(
    () => HOMEPAGE_SECTIONS.filter((s) => s.visible).sort((a, b) => a.order - b.order),
    []
  );

  // Deterministic, grounded recommendations (strictly available stays)
  const recommendations = useMemo(
    () =>
      getRecommendations({
        properties: PROPERTIES,
        travelDNA,
        checkIn: search.checkIn,
        checkOut: search.checkOut,
        adults: search.adults,
        children: search.children,
        childAges: search.childAges,
        wishlistIds,
        recentlyViewedIds,
        inventoryMap,
        holds,
        bookings,
        limit: 12,
        requireAvailable: true,
      }),
    [travelDNA, search.checkIn, search.checkOut, search.adults, search.children, search.childAges, wishlistIds, recentlyViewedIds, inventoryMap, holds, bookings]
  );

  const forYou = recommendations.slice(0, 4);
  const naviPicks = recommendations.slice(4, 8);
  const mayLike = recommendations.slice(8, 12);
  const continueExploring = useMemo(
    () => recentlyViewedIds.map((id) => PROPERTIES.find((p) => p.id === id)).filter(Boolean).slice(0, 4) as typeof PROPERTIES,
    [recentlyViewedIds]
  );

  const featuredDests = DESTINATIONS.filter((d) => d.isFeatured).slice(0, 8);
  const weekendPicks = PROPERTIES.filter((p) => p.isWeekendPick).slice(0, 4);
  const uniqueStays = PROPERTIES.filter((p) => p.isUnique).slice(0, 4);
  const trendingReels = DEMO_REELS.slice(0, 6);
  const expItems = DEMO_EXPERIENCES.filter((e) => e.kind === 'experience' || e.kind === 'transport').slice(0, 3);
  const foodCoffeeItems = DEMO_EXPERIENCES.filter((e) => e.kind === 'food' || e.kind === 'coffee').slice(0, 3);
  const featuredCollections = CURATED_COLLECTIONS.slice(0, 4);

  const goCategory = (cat: PropertyCategory) => {
    updateSearch({ categories: [cat] });
    navigate(`${lp('/stays')}?cat=${cat}`);
  };

  const goBudget = (min: number, max: number) => {
    updateSearch({ minPriceVnd: min, maxPriceVnd: max });
    navigate(`${lp('/stays')}?minPrice=${min}&maxPrice=${max}`);
  };

  const quickCategories: Array<{ key: string; icon: typeof Home; action: () => void }> = [
    { key: 'homestay', icon: Home, action: () => goCategory('homestay') },
    { key: 'villa', icon: Palmtree, action: () => goCategory('villa') },
    { key: 'hotel', icon: Building2, action: () => goCategory('hotel') },
    { key: 'resort', icon: Waves, action: () => goCategory('resort') },
    { key: 'apartment', icon: Building2, action: () => goCategory('apartment') },
    { key: 'bungalow', icon: Home, action: () => goCategory('bungalow') },
    { key: 'farmstay', icon: Trees, action: () => goCategory('farmstay') },
    { key: 'glamping', icon: Tent, action: () => goCategory('glamping') },
    { key: 'camping', icon: Mountain, action: () => goCategory('camping') },
    { key: 'hostel', icon: Bed, action: () => goCategory('hostel') },
    { key: 'experience', icon: Compass, action: () => navigate(lp('/experiences')) },
    { key: 'food', icon: Utensils, action: () => navigate(lp('/food')) },
    { key: 'coffee', icon: Coffee, action: () => navigate(lp('/coffee')) },
    { key: 'transport', icon: Car, action: () => navigate(lp('/transport')) },
  ];

  const travelStyles: TravelStyle[] = [
    'couples', 'family', 'friends', 'solo', 'workation', 'luxury',
    'healing', 'adventure', 'pet_friendly', 'nature', 'beach', 'mountain',
  ];

  const sectionHeader = (title: string, subtitle?: string, ctaTo?: string, ctaLabel?: string) => (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
      <div>
        <h2 className="text-2xl font-bold text-[#10233F] tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-[#64748B] mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {ctaTo && ctaLabel && (
        <Link to={lp(ctaTo)} className="text-sm font-semibold text-[#0066FF] hover:underline whitespace-nowrap shrink-0">
          {ctaLabel}
        </Link>
      )}
    </div>
  );

  const renderSection = (id: string) => {
    switch (id) {
      case 'hero':
        return (
          <section key={id} className="relative bg-[#10233F]">
            <div className="relative min-h-[540px] sm:min-h-[580px] flex items-center">
              <div className="absolute inset-0">
                <SmartImage
                  src={MEDIA_ASSETS.heroCoast}
                  alt="Vietnam coastal travel vista"
                  loading="eager"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#10233F]/90 via-[#10233F]/45 to-[#10233F]/25" />
              </div>

              <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-16 sm:py-20">
                <div className="max-w-2xl mb-8">
                  <p className="text-xs font-medium text-white/85 mb-3">
                    {t('brand.tagline')}
                    <span className="mx-2 opacity-60" aria-hidden="true">·</span>
                    {t('brand.demoShort')}
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.12] mb-4">
                    {t('hero.headline')}
                  </h1>
                  <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-xl mb-5">
                    {t('hero.subtitle')}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                    <Link
                      to={lp('/ai')}
                      className="inline-flex items-center gap-1.5 text-[#00E0CE] hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {t('hero.aiCta')}
                    </Link>
                    <Link
                      to={lp('/travel-dna')}
                      className="inline-flex items-center gap-1.5 text-white/90 hover:text-white hover:underline"
                    >
                      <Dna className="h-3.5 w-3.5" />
                      {travelDNA ? t('travelDna.editCta') : t('travelDna.ctaShort')}
                    </Link>
                  </div>
                </div>

                <div className="max-w-5xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-sm font-semibold text-white/95">{t('v21.intentPrompt')}</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={t('v21.intentPrompt')}>
                      {intentShortcuts.map((item) => (
                        <Link
                          key={item.key}
                          to={lp(item.to)}
                          className="inline-flex min-h-[34px] items-center rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <ServiceSearchPanel />
                  <form onSubmit={handleGlobalSearch} className="flex items-center gap-2 max-w-2xl">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={globalQuery}
                        onChange={(e) => setGlobalQuery(e.target.value)}
                        placeholder={t('v2.globalSearchPlaceholder')}
                        className="w-full h-9 rounded-xl bg-white/10 border border-white/20 pl-9 pr-3 text-xs text-white placeholder:text-white/65 focus:outline-none focus:border-[#00E0CE]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-9 px-3.5 rounded-xl bg-[#00B8A9] hover:bg-[#00A396] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      {t('v2.globalSearchCta')}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        );

      case 'categories':
        return (
          <div key={id}>
          <section className="bg-white border-b border-[#E2E8F0] overflow-hidden ntrip-marquee-wrapper" aria-label="Travel categories">
            <div className="max-w-[1440px] mx-auto px-2 sm:px-4 py-3.5 ntrip-marquee-mask overflow-hidden">
              <div className="ntrip-marquee-track gap-2">
                {[0, 1].map((dupIdx) => (
                  <div
                    key={dupIdx}
                    className="flex items-center gap-2 shrink-0 pr-2"
                    aria-hidden={dupIdx === 1}
                  >
                    {quickCategories.map(({ key, icon: Icon, action }, idx) => (
                      <button
                        key={`${dupIdx}-${key}`}
                        type="button"
                        tabIndex={dupIdx === 1 ? -1 : 0}
                        onClick={action}
                        className="group flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-[#F6F8FC] text-xs font-medium text-[#172B4D] hover:text-[#0066FF] whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Icon
                          className="h-4 w-4 text-[#0066FF] ntrip-blink-item shrink-0"
                          style={{ animationDelay: `${(idx % 6) * 0.35}s` }}
                          strokeWidth={1.85}
                        />
                        <span>{t(`categories.${key}`)}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            </section>
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5" aria-label={t('homeServices.ariaLabel')}>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2.5">
                {twelveServices.map(({ label, to, icon: Icon }, idx) => (
                  <Link
                    key={to}
                    to={lp(to)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white px-2 py-3 text-center transition-colors hover:border-[#0066FF] hover:bg-[#F8FBFF] ${
                      idx >= 8 && !showAllMobileServices ? 'hidden sm:flex' : 'flex'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#0066FF]" strokeWidth={1.85} />
                    <span className="text-[11px] font-medium text-[#172B4D] leading-tight line-clamp-1">{label}</span>
                  </Link>
                ))}
              </div>
              <div className="mt-2.5 flex justify-center sm:hidden">
                <button
                  type="button"
                  onClick={() => setShowAllMobileServices((prev) => !prev)}
                  className="text-xs font-semibold text-[#0066FF] px-3 py-1.5"
                >
                  {showAllMobileServices ? t('v21.showLessCategories') : t('v21.showMoreCategories')}
                </button>
              </div>
            </section>
            <FlexibleStaySearchWidget />
          </div>
        );

      case 'personalized':
        if (forYou.length === 0) return null;
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-14">
            {sectionHeader(
              t('homepage.forYouTitle'),
              travelDNA ? t('homepage.forYouDnaSubtitle') : t('homepage.forYouSubtitle'),
              '/travel-dna',
              travelDNA ? t('travelDna.editCta') : t('travelDna.ctaShort')
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {forYou.map((rec) => (
                <div key={rec.property.id} className="space-y-1.5">
                  <PropertyCard property={rec.property} />
                  <p className="text-[11px] text-[#64748B] px-1 truncate tabular-nums">
                    {t('homepage.matchScore', { score: rec.matchScore })} · {rec.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'curatedCollections':
        return (
          <LazySection key={id} minHeightClass="min-h-[300px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(
                t('collections.sectionTitle'),
                t('collections.sectionSubtitle'),
                '/collections',
                t('sections.viewAll')
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredCollections.map((col) => (
                  <Link
                    key={col.id}
                    to={lp(`/collections/${col.slug}`)}
                    className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow"
                  >
                    <div className="aspect-[16/10] overflow-hidden">
                      <SmartImage src={col.coverImage} alt={col.title[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <div className="p-4">
                      <h3 className="text-sm font-bold text-[#10233F] group-hover:text-[#0066FF] transition-colors">{col.title[locale]}</h3>
                      <p className="text-xs text-[#64748B] mt-1 line-clamp-2">{col.description[locale]}</p>
                      <p className="text-[11px] font-semibold text-[#0066FF] mt-2 tabular-nums">
                        {t('collections.staysCount', { count: col.propertyIds.length })}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </LazySection>
        );

      case 'trendingReels':
        return (
          <LazySection key={id} minHeightClass="min-h-[320px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              <RelatedReelsSection
                title={t('sections.trendingReelsTitle')}
                reels={trendingReels}
                ctaTo={lp('/reels')}
                ctaLabel={t('sections.viewAll')}
                limit={6}
              />
            </section>
          </LazySection>
        );

      case 'popularDestinations':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
            {sectionHeader(t('sections.popularDestinationsTitle'), t('sections.popularDestinationsSubtitle'), '/destinations', t('sections.viewAll'))}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {featuredDests.map((dest) => (
                <Link key={dest.id} to={lp(`/destinations/${dest.slug}`)} className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#10233F]">
                  <SmartImage src={dest.coverImage} alt={dest.name[locale]} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h3 className="text-lg font-bold leading-tight">{dest.name[locale]}</h3>
                    <p className="text-xs text-white/80 line-clamp-1 mt-0.5">{dest.name.en}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'flashDeals':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
            {sectionHeader(t('sections.flashDealsTitle'), t('sections.flashDealsSubtitle'), '/deals', t('sections.viewAll'))}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {DEMO_DEALS.slice(0, 4).map((deal) => (
                <div key={deal.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#64748B] mb-2">
                      <span className="font-semibold text-[#FF681F] tabular-nums">{deal.code}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatShortDate(deal.expiresAt, LOCALE_META[locale].bcp47)}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#172B4D] leading-snug mb-1">{deal.title[locale]}</h3>
                    <p className="text-xs text-[#64748B] leading-relaxed">{deal.description[locale]}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9] text-xs">
                    <span className="text-[#64748B] tabular-nums">{deal.remainingDemoCount} Demo</span>
                    <Link to={deal.destinationSlug ? `${lp('/stays')}?dest=${deal.destinationSlug}` : lp('/stays')} className="font-semibold text-[#0066FF] hover:underline">
                      {t('sections.exploreNow')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      case 'weekendPicks':
        return (
          <LazySection key={id} minHeightClass="min-h-[340px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('sections.weekendTitle'), undefined, '/stays', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {weekendPicks.map((p) => <PropertyCard key={p.id} property={p} />)}
              </div>
            </section>
          </LazySection>
        );

      case 'uniqueStays':
        return (
          <LazySection key={id} minHeightClass="min-h-[340px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('sections.uniqueStaysTitle'), undefined, '/stays', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {uniqueStays.map((p) => <PropertyCard key={p.id} property={p} />)}
              </div>
            </section>
          </LazySection>
        );

      case 'naviPicks':
        if (naviPicks.length === 0) return null;
        return (
          <LazySection key={id} minHeightClass="min-h-[340px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('homepage.naviPicksTitle'), t('homepage.naviPicksSubtitle'), '/ai', t('sections.tryNavi'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {naviPicks.map((rec) => <PropertyCard key={rec.property.id} property={rec.property} />)}
              </div>
            </section>
          </LazySection>
        );

      case 'budgetAndStyle':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('sections.budgetTitle')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {([
                  ['budget.under500', 0, 500000],
                  ['budget.b500to1m', 500000, 1000000],
                  ['budget.b1to2m', 1000000, 2000000],
                  ['budget.b2to5m', 2000000, 5000000],
                  ['budget.over5m', 5000000, 20000000],
                ] as const).map(([key, min, max]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => goBudget(min, max)}
                    className="text-left rounded-xl bg-[#F6F8FC] hover:bg-[#0066FF] hover:text-white px-4 py-3 text-xs font-semibold text-[#172B4D] transition-colors"
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('sections.travelStyleTitle')}</h2>
              <div className="flex flex-wrap gap-2">
                {travelStyles.map((style) => (
                  <Link key={style} to={`${lp('/explore')}?style=${style}`} className="rounded-xl bg-[#F6F8FC] hover:bg-[#E8EFFA] px-3.5 py-2 text-xs font-medium text-[#172B4D] transition-colors">
                    {t(`styles.${style}`)}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );

      case 'continueExploring':
        if (continueExploring.length === 0) return null;
        return (
          <LazySection key={id} minHeightClass="min-h-[300px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('homepage.continueTitle'), t('homepage.continueSubtitle'), '/stays', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {continueExploring.map((p) => <PropertyCard key={p.id} property={p} />)}
              </div>
            </section>
          </LazySection>
        );

      case 'experiences':
        return (
          <LazySection key={id} minHeightClass="min-h-[300px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('sections.localExperiencesTitle'), undefined, '/experiences', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {expItems.map((exp) => (
                  <Link key={exp.id} to={lp(`/${exp.kind === 'experience' ? 'experiences' : exp.kind}`)} className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
                    <div className="aspect-[4/3] overflow-hidden">
                      <SmartImage src={exp.image} alt={exp.title[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-[#64748B] mb-1">{t(`categories.${exp.kind}`)} · {exp.durationLabel[locale]}</div>
                      <h3 className="text-base font-semibold text-[#172B4D] mb-2">{exp.title[locale]}</h3>
                      <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmtPrice(exp.priceVnd)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </LazySection>
        );

      case 'foodCoffee':
        return (
          <LazySection key={id} minHeightClass="min-h-[300px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('sections.foodCoffeeTitle'), undefined, '/food', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {foodCoffeeItems.map((exp) => (
                  <Link key={exp.id} to={lp(`/${exp.kind}`)} className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
                    <div className="aspect-[4/3] overflow-hidden">
                      <SmartImage src={exp.image} alt={exp.title[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-[#64748B] mb-1">{t(`categories.${exp.kind}`)} · {exp.durationLabel[locale]}</div>
                      <h3 className="text-base font-semibold text-[#172B4D] mb-2">{exp.title[locale]}</h3>
                      <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmtPrice(exp.priceVnd)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </LazySection>
        );

      case 'naviBanner':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
            <div className="rounded-3xl bg-[#10233F] text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00B8A9] mb-3">
                  <Sparkles className="h-4 w-4" />
                  Navi AI
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">{t('sections.naviBannerTitle')}</h2>
                <p className="text-sm sm:text-base text-white/75 leading-relaxed">{t('sections.naviBannerSubtitle')}</p>
              </div>
              <Link to={lp('/ai')} className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors">
                <span>{t('sections.tryNavi')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        );

      case 'mayLike':
        if (mayLike.length === 0) return null;
        return (
          <LazySection key={id} minHeightClass="min-h-[340px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('homepage.mayLikeTitle'), t('homepage.mayLikeSubtitle'), '/stays', t('sections.viewAll'))}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {mayLike.map((rec) => <PropertyCard key={rec.property.id} property={rec.property} />)}
              </div>
            </section>
          </LazySection>
        );

      case 'guides':
        return (
          <LazySection key={id} minHeightClass="min-h-[280px]">
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
              {sectionHeader(t('sections.guidesTitle'), undefined, '/guides', t('sections.viewAll'))}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {TRAVEL_GUIDES.map((g) => (
                  <Link key={g.id} to={lp(`/destinations/${g.destinationSlug}`)} className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
                    <div className="aspect-[16/10] overflow-hidden">
                      <SmartImage src={g.image} alt={g.title[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <div className="p-5">
                      <div className="text-xs text-[#64748B] mb-1.5 tabular-nums">{g.readMinutes} min read</div>
                      <h3 className="text-base font-bold text-[#172B4D] mb-1.5 group-hover:text-[#0066FF] transition-colors">{g.title[locale]}</h3>
                      <p className="text-xs text-[#64748B] leading-relaxed">{g.excerpt[locale]}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </LazySection>
        );

      case 'partnerCreator':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 space-y-6">
            <div className="rounded-2xl bg-[#10233F] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {t('v90.homeSuperStripTitle')}
                </h2>
                <p className="text-sm text-white/75 leading-relaxed">
                  {t('v90.homeSuperStripDesc')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  to={lp('/map')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <MapPin className="h-4 w-4" />
                  {t('v90.homeExploreMapBtn')}
                </Link>
                <Link
                  to={lp('/directory')}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <Store className="h-4 w-4" />
                  {t('v90.homeExploreDirectoryBtn')}
                </Link>
                <Link
                  to={lp('/planner')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 hover:bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <Compass className="h-4 w-4" />
                  {t('v90.homePlanTripBtn')}
                </Link>
                <Link
                  to={lp('/partner')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 hover:bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  {t('v90.homePartnerBtn')}
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 flex flex-col justify-between gap-6">
              <div>
                <h2 className="text-xl font-bold text-[#10233F] mb-2">{t('sections.partnerTitle')}</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{t('sections.partnerSubtitle')}</p>
              </div>
              <div>
                <Link to={lp('/partner')} className="inline-flex items-center gap-2 rounded-xl bg-[#10233F] hover:bg-[#172B4D] px-5 py-2.5 text-sm font-semibold text-white transition-colors">
                  {t('sections.registerPartner')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 flex flex-col justify-between gap-6">
              <div>
                <h2 className="text-xl font-bold text-[#10233F] mb-2">{t('sections.creatorTitle')}</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{t('sections.creatorSubtitle')}</p>
              </div>
              <div>
                <Link to={lp('/creator')} className="inline-flex items-center gap-2 rounded-xl bg-[#00B8A9] hover:bg-[#009B8E] px-5 py-2.5 text-sm font-semibold text-white transition-colors">
                  {t('sections.joinCreator')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            </div>
          </section>
        );

      case 'trustNote':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16">
            <div className="rounded-2xl bg-[#E8EFFA]/70 border border-[#0066FF]/15 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-6 w-6 text-[#0066FF] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-bold text-[#10233F]">{t('homepage.trustTitle')}</h2>
                  <p className="text-xs text-[#64748B] mt-1 max-w-2xl leading-relaxed">{t('homepage.trustSubtitle')}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#10233F] tabular-nums whitespace-nowrap shrink-0">
                {DESTINATIONS.length} destinations · {PROPERTIES.length} stays · {PROPERTIES.reduce((s, p) => s + p.roomTypes.length, 0)} rooms
              </span>
            </div>
          </section>
        );

      case 'faq':
        return (
          <section key={id} className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-16 pb-4">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold text-[#10233F] tracking-tight mb-6">{t('sections.faqTitle')}</h2>
              <div className="divide-y divide-[#E2E8F0] bg-white rounded-2xl border border-[#E2E8F0]">
                {FAQ_ITEMS.map((item, idx) => (
                  <details key={idx} className="group p-5">
                    <summary className="cursor-pointer font-semibold text-sm text-[#172B4D] list-none flex items-center justify-between gap-4">
                      <span>{item.q[locale]}</span>
                      <span className="text-[#0066FF] text-lg group-open:rotate-45 transition-transform">+</span>
                    </summary>
                    <p className="mt-3 text-sm text-[#64748B] leading-relaxed">{item.a[locale]}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return <div>{sectionOrder.map((sec) => renderSection(sec.id))}</div>;
}
