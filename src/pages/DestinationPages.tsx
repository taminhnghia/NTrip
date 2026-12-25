import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarPlus, Coffee, Compass, MapPin, Play, Sparkles, Utensils } from 'lucide-react';
import type { PropertyCategory } from '@/types';
import { DESTINATIONS, getDestinationBySlug } from '@/data/destinations';
import { getDestinationGuideBySlug } from '@/data/destinationGuides';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_REELS } from '@/data/contentData';
import { matchesSearch } from '@/utils/text';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';
import { RelatedReelsSection } from '@/components/reels/RelatedReelsSection';
import { CrossSellSection } from '@/components/marketplace/CrossSellSection';

export function DestinationsListPage() {
  const { locale, t, lp } = useI18n();
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('all');

  const filtered = DESTINATIONS.filter((d) => {
    const matchText = matchesSearch([d.name.vi, d.name.en, d.name.zh, d.name.ja, ...d.aliases].join(' '), query);
    const matchRegion = regionFilter === 'all' || d.region === regionFilter;
    return matchText && matchRegion;
  });

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('sections.popularDestinationsTitle')}</h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">{DESTINATIONS.length} destinations</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-xs font-semibold text-[#172B4D]"
          >
            <option value="all">{t('destDetail.allRegions')}</option>
            <option value="north">{t('destDetail.regionNorth')}</option>
            <option value="central">{t('destDetail.regionCentral')}</option>
            <option value="highlands">{t('destDetail.regionHighlands')}</option>
            <option value="south">{t('destDetail.regionSouth')}</option>
          </select>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('hero.destinationPlaceholder')}
            className="w-full sm:w-72 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {filtered.map((d) => (
          <Link
            key={d.id}
            to={lp(`/destinations/${d.slug}`)}
            className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow"
          >
            <div className="aspect-[4/3] overflow-hidden">
              <SmartImage src={d.coverImage} alt={d.name[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
            </div>
            <div className="p-3.5">
              <h2 className="font-bold text-sm text-[#10233F]">{d.name[locale]}</h2>
              <p className="text-xs text-[#64748B] mt-0.5 capitalize">{d.region}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function DestinationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { locale, t, lp } = useI18n();
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const search = useNTripStore((s) => s.search);
  const showToast = useNTripStore((s) => s.showToast);

  const [categoryFilter, setCategoryFilter] = useState<'all' | PropertyCategory>('all');
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [planDays, setPlanDays] = useState<2 | 3 | 5>(3);

  const dest = slug ? getDestinationBySlug(slug) : undefined;
  const guide = slug ? getDestinationGuideBySlug(slug) : undefined;

  const allDestStays = useMemo(
    () => (dest ? PROPERTIES.filter((p) => p.destinationSlug === dest.slug) : []),
    [dest]
  );

  const filteredStays = useMemo(
    () =>
      allDestStays.filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (maxBudget > 0 && p.basePriceVnd > maxBudget) return false;
        return true;
      }),
    [allDestStays, categoryFilter, maxBudget]
  );

  if (!dest) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold mb-4">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/destinations')} className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('sections.popularDestinationsTitle')}
        </Link>
      </div>
    );
  }

  const relatedReels = DEMO_REELS.filter((r) => r.destinationSlug === dest.slug).slice(0, 4);
  const fallbackReels = relatedReels.length > 0 ? relatedReels : DEMO_REELS.slice(0, 4);
  const relatedDests = (guide?.relatedSlugs ?? [])
    .map((s) => getDestinationBySlug(s))
    .filter(Boolean) as typeof DESTINATIONS;
  const activePlan = guide?.itineraries.find((p) => p.durationDays === planDays) ?? guide?.itineraries[0];
  const uniqueCategories = Array.from(new Set(allDestStays.map((p) => p.category)));

  const handleAddDestToPlanner = () => {
    const tripId = `trip-${dest.slug}-${Date.now()}`;
    const planToUse = activePlan ?? guide?.itineraries[0];
    upsertItinerary({
      id: tripId,
      title: `${dest.name[locale]} ${planDays}D (Demo)`,
      destinationSlug: dest.slug,
      startDate: search.checkIn,
      endDate: search.checkOut,
      travellers: search.adults + search.children,
      budgetVnd: 5000000,
      days: (planToUse?.days ?? []).map((d) => ({
        dayNumber: d.day,
        date: search.checkIn,
        activities: [
          { id: `${tripId}-${d.day}-m`, time: '09:00', slot: 'morning', type: 'attraction', title: d.morning[locale], note: '', estimatedCostVnd: 150000 },
          { id: `${tripId}-${d.day}-a`, time: '14:00', slot: 'afternoon', type: 'coffee', title: d.afternoon[locale], note: '', estimatedCostVnd: 200000 },
          { id: `${tripId}-${d.day}-e`, time: '18:30', slot: 'evening', type: 'food', title: d.evening[locale], note: '', estimatedCostVnd: 400000 },
        ],
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isSharedDemo: false,
    });
    showToast(t('destDetail.addedToPlanner'));
    navigate(lp('/planner'));
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative h-80 sm:h-96 bg-[#10233F]">
        <SmartImage src={dest.coverImage} alt={dest.name[locale]} loading="eager" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 text-white flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs text-white/85 mb-2">
              <MapPin className="h-3.5 w-3.5" />
              <span className="capitalize">{dest.region}</span>
              {guide && (
                <>
                  <span className="mx-1.5 opacity-60">·</span>
                  <span>{guide.bestSeason[locale]}</span>
                </>
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold">{dest.name[locale]}</h1>
            <p className="text-sm text-white/85 max-w-2xl mt-2">{dest.description[locale]}</p>
            <p className="text-[11px] text-white/70 mt-2">{dest.categories.map((c) => t(`styles.${c}`)).join(' · ')} · {t('brand.demoShort')}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddDestToPlanner}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-xs font-semibold text-white"
            >
              <CalendarPlus className="h-4 w-4" />
              {t('destDetail.addToPlanner')}
            </button>
            <Link
              to={`${lp('/ai')}?dest=${dest.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Sparkles className="h-4 w-4 text-[#00E0CE]" />
              {t('hero.aiCta')}
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* Filterable Featured Properties */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-[#10233F]">{t('nav.stays')} · {dest.name[locale]}</h2>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">{filteredStays.length} / {allDestStays.length}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | PropertyCategory)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="all">{t('destDetail.allCategories')}</option>
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>{t(`categories.${cat}`)}</option>
                ))}
              </select>
              <select
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value={0}>{t('destDetail.anyBudget')}</option>
                <option value={1000000}>{t('budget.under500')} / &lt; 1M</option>
                <option value={2000000}>&lt; 2M VND</option>
                <option value={5000000}>&lt; 5M VND</option>
              </select>
              <Link to={`${lp('/stays')}?dest=${dest.slug}`} className="text-xs font-semibold text-[#0066FF] hover:underline px-2">
                {t('sections.viewAll')}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredStays.slice(0, 8).map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        </section>

        {/* Places / Food / Coffee / Experiences */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
            <Link to={lp(`/tickets?dest=${dest.slug}`)} className="font-bold text-sm text-[#10233F] hover:text-[#0066FF] mb-3 inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#0066FF]" />
              {t('property.nearbyAttractions')}
            </Link>
            <ul className="space-y-2 text-xs text-[#64748B]">
              {dest.attractions.map((a, i) => <li key={i}>• {a[locale]}</li>)}
            </ul>
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
            <Link to={lp(`/restaurants?dest=${dest.slug}`)} className="font-bold text-sm text-[#10233F] hover:text-[#0066FF] mb-3 inline-flex items-center gap-1.5">
              <Utensils className="h-4 w-4 text-[#FF681F]" />
              {t('property.nearbyFood')}
            </Link>
            <ul className="space-y-2 text-xs text-[#64748B]">
              {dest.foodHighlights.map((f, i) => <li key={i}>• {f[locale]}</li>)}
            </ul>
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
            <Link to={lp(`/coffee?dest=${dest.slug}`)} className="font-bold text-sm text-[#10233F] hover:text-[#0066FF] mb-3 inline-flex items-center gap-1.5">
              <Coffee className="h-4 w-4 text-[#10233F]" />
              {t('categories.coffee')}
            </Link>
            <ul className="space-y-2 text-xs text-[#64748B]">
              {(guide?.coffeeSpots ?? []).map((c, i) => <li key={i}>• {c[locale]}</li>)}
            </ul>
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
            <Link to={lp(`/tours?dest=${dest.slug}`)} className="font-bold text-sm text-[#10233F] hover:text-[#0066FF] mb-3 inline-flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-[#00B8A9]" />
              {t('categories.experience')}
            </Link>
            <ul className="space-y-2 text-xs text-[#64748B]">
              {(guide?.experiences ?? []).map((e, i) => <li key={i}>• {e[locale]}</li>)}
            </ul>
          </div>
        </section>

        {/* Suggested 2 / 3 / 5-Day Itineraries */}
        {activePlan && (
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#10233F]">{t('destDetail.itineraryTitle')}</h2>
                <p className="text-xs text-[#64748B] mt-0.5">{activePlan.title[locale]}</p>
              </div>
              <div className="flex items-center gap-2">
                {([2, 3, 5] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPlanDays(d)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold tabular-nums transition-colors ${
                      planDays === d ? 'bg-[#0066FF] text-white' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                    }`}
                  >
                    {t('destDetail.daysLabel', { count: d })}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activePlan.days.map((d) => (
                <div key={d.day} className="rounded-xl bg-[#F6F8FC] p-4 space-y-2 text-xs">
                  <div className="font-bold text-[#0066FF] tabular-nums">Day {d.day}</div>
                  <p><strong className="text-[#10233F]">{t('planner.morning')}:</strong> <span className="text-[#64748B]">{d.morning[locale]}</span></p>
                  <p><strong className="text-[#10233F]">{t('planner.afternoon')}:</strong> <span className="text-[#64748B]">{d.afternoon[locale]}</span></p>
                  <p><strong className="text-[#10233F]">{t('planner.evening')}:</strong> <span className="text-[#64748B]">{d.evening[locale]}</span></p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Local Services Hub for this Destination */}
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { to: `/stays?dest=${dest.slug}`, label: t('nav.stays') },
              { to: `/coffee?dest=${dest.slug}`, label: t('mkt.coffeeTitle') },
              { to: `/restaurants?dest=${dest.slug}`, label: t('mkt.restaurantsTitle') },
              { to: `/wellness?dest=${dest.slug}`, label: t('mkt.wellnessTitle') },
              { to: `/tours?dest=${dest.slug}`, label: t('mkt.toursTitle') },
              { to: `/tickets?dest=${dest.slug}`, label: t('mkt.ticketsTitle') },
              { to: `/rentals?dest=${dest.slug}`, label: t('mkt.rentalsTitle') },
              { to: `/transfers?dest=${dest.slug}`, label: t('mkt.transfersTitle') },
              { to: `/workshops?dest=${dest.slug}`, label: 'Workshops' },
              { to: `/local-products?dest=${dest.slug}`, label: t('mkt.localProductsTitle') },
              { to: `/packages?dest=${dest.slug}`, label: t('mkt.packagesTitle') },
              { to: `/search?dest=${dest.slug}`, label: t('nav.search') || 'Map & Search' },
            ].map((link) => (
              <Link
                key={link.to}
                to={lp(link.to)}
                className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] hover:text-[#0066FF] px-3.5 py-2 text-xs font-semibold text-[#172B4D] transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <CrossSellSection
            destinationSlug={dest.slug}
            checkIn={search.checkIn}
            checkOut={search.checkOut}
            guests={search.adults + search.children}
          />
        </section>

        {/* Reels */}
        <RelatedReelsSection
          title={t('sections.trendingReelsTitle')}
          reels={fallbackReels}
          ctaTo={lp('/reels')}
          ctaLabel={t('sections.viewAll')}
          limit={6}
        />

        {/* FAQ & Related Destinations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-7 space-y-3">
            <h2 className="text-xl font-bold text-[#10233F]">{t('sections.faqTitle')}</h2>
            <div className="divide-y divide-[#E2E8F0] bg-white rounded-2xl border border-[#E2E8F0]">
              {(guide?.faqs ?? []).map((item, idx) => (
                <details key={idx} className="group p-5">
                  <summary className="cursor-pointer font-semibold text-sm text-[#172B4D] list-none flex items-center justify-between gap-3">
                    <span>{item.q[locale]}</span>
                    <span className="text-[#0066FF] text-lg group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs text-[#64748B] leading-relaxed">{item.a[locale]}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 space-y-3">
            <h2 className="text-xl font-bold text-[#10233F]">{t('destDetail.relatedTitle')}</h2>
            <div className="grid grid-cols-2 gap-3">
              {relatedDests.map((rd) => (
                <Link key={rd.id} to={lp(`/destinations/${rd.slug}`)} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:border-[#0066FF] transition-colors">
                  <div className="aspect-[4/3] overflow-hidden">
                    <SmartImage src={rd.coverImage} alt={rd.name[locale]} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-2.5 text-xs font-bold text-[#10233F]">{rd.name[locale]}</div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
