import { Link, useParams } from 'react-router-dom';
import { Bookmark, Share2 } from 'lucide-react';
import { CURATED_COLLECTIONS, getCollectionBySlug } from '@/data/collectionsData';
import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DEMO_REELS } from '@/data/contentData';
import { shareUrl } from '@/utils/share';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';
import { RelatedReelsSection } from '@/components/reels/RelatedReelsSection';

export function CollectionsListPage() {
  const { locale, t, lp } = useI18n();
  const savedCollectionIds = useNTripStore((s) => s.savedCollectionIds);
  const toggleSave = useNTripStore((s) => s.toggleSaveCuratedCollection);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('collections.pageTitle')}</h1>
        <p className="text-sm text-[#64748B] mt-1 max-w-2xl">{t('collections.sectionSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {CURATED_COLLECTIONS.map((col) => {
          const isSaved = savedCollectionIds.includes(col.id);
          return (
            <article key={col.id} className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col hover:shadow-md transition-shadow">
              <Link to={lp(`/collections/${col.slug}`)} className="relative aspect-[16/10] overflow-hidden block">
                <SmartImage src={col.coverImage} alt={col.title[locale]} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
              </Link>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] mb-1">{col.criteriaSummary[locale]}</p>
                  <Link to={lp(`/collections/${col.slug}`)} className="text-lg font-bold text-[#10233F] hover:text-[#0066FF] transition-colors">
                    {col.title[locale]}
                  </Link>
                  <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">{col.description[locale]}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
                  <span className="text-xs font-semibold text-[#0066FF] tabular-nums">
                    {t('collections.staysCount', { count: col.propertyIds.length })}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSave(col.id)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${isSaved ? 'text-[#FF681F]' : 'text-[#64748B] hover:text-[#10233F]'}`}
                  >
                    <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#FF681F]' : ''}`} />
                    {isSaved ? t('collections.saved') : t('collections.save')}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function CollectionDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const savedCollectionIds = useNTripStore((s) => s.savedCollectionIds);
  const toggleSave = useNTripStore((s) => s.toggleSaveCuratedCollection);
  const showToast = useNTripStore((s) => s.showToast);

  const collection = slug ? getCollectionBySlug(slug) : undefined;

  if (!collection) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold mb-4">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/collections')} className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('collections.pageTitle')}
        </Link>
      </div>
    );
  }

  const matchedStays = collection.propertyIds
    .map((id) => PROPERTIES.find((p) => p.id === id))
    .filter(Boolean) as typeof PROPERTIES;
  const featuredDests = collection.featuredDestinationSlugs
    .map((s) => DESTINATIONS.find((d) => d.slug === s))
    .filter(Boolean) as typeof DESTINATIONS;
  const related = collection.relatedCollectionSlugs
    .map((s) => getCollectionBySlug(s))
    .filter(Boolean) as typeof CURATED_COLLECTIONS;
  const isSaved = savedCollectionIds.includes(collection.id);

  const handleShare = async () => {
    const res = await shareUrl({
      title: collection.title[locale],
      text: collection.description[locale],
      url: window.location.href,
    });
    if (res.ok) {
      showToast(res.method === 'web_share' ? t('reels.sharedSuccess') : t('property.copied'));
    } else if (res.method === 'failed') {
      showToast(t('reels.shareFailed'));
    }
  };

  const relatedReels = DEMO_REELS.filter(
    (r) => collection.propertyIds.includes(r.propertyId) || collection.featuredDestinationSlugs.includes(r.destinationSlug)
  );
  const collectionReels = relatedReels.length > 0 ? relatedReels : DEMO_REELS.slice(0, 6);

  return (
    <div>
      <section className="relative h-72 sm:h-80 bg-[#10233F]">
        <SmartImage src={collection.coverImage} alt={collection.title[locale]} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs text-white/80 mb-1.5">{collection.criteriaSummary[locale]}</p>
            <h1 className="text-3xl sm:text-4xl font-bold">{collection.title[locale]}</h1>
            <p className="text-sm text-white/85 mt-2">{collection.description[locale]}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleSave(collection.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#10233F] px-4 py-2 text-xs font-semibold"
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#FF681F] text-[#FF681F]' : ''}`} />
              {isSaved ? t('collections.saved') : t('collections.save')}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 text-white px-4 py-2 text-xs font-semibold"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t('property.share')}
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-12">
        <section>
          <h2 className="text-xl font-bold text-[#10233F] mb-5 tabular-nums">
            {t('collections.matchingStays')} ({matchedStays.length})
          </h2>
          {matchedStays.length === 0 ? (
            <p className="text-sm text-[#64748B]">{t('search.emptyTitle')}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {matchedStays.map((p) => <PropertyCard key={p.id} property={p} />)}
            </div>
          )}
        </section>

        {featuredDests.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('collections.featuredDests')}</h2>
            <div className="flex flex-wrap gap-2.5">
              {featuredDests.map((d) => (
                <Link
                  key={d.id}
                  to={lp(`/destinations/${d.slug}`)}
                  className="rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0066FF] px-4 py-2 text-xs font-semibold text-[#172B4D]"
                >
                  {d.name[locale]}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#10233F]">{t('collections.suggestedItinerary')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collection.suggestedItinerary.map((item) => (
              <div key={item.day} className="rounded-xl bg-[#F6F8FC] p-4">
                <div className="text-xs font-bold text-[#0066FF] mb-1 tabular-nums">Day {item.day}</div>
                <h3 className="text-sm font-bold text-[#10233F]">{item.title[locale]}</h3>
                <p className="text-xs text-[#64748B] mt-1">{item.note[locale]}</p>
              </div>
            ))}
          </div>
        </section>

        <RelatedReelsSection
          title={t('sections.trendingReelsTitle')}
          reels={collectionReels}
          ctaTo={lp('/reels')}
          ctaLabel={t('sections.viewAll')}
          limit={6}
        />

        {related.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('collections.relatedTitle')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((col) => (
                <Link key={col.id} to={lp(`/collections/${col.slug}`)} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 hover:border-[#0066FF] transition-colors">
                  <h3 className="font-bold text-sm text-[#10233F]">{col.title[locale]}</h3>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">{t('collections.staysCount', { count: col.propertyIds.length })}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
