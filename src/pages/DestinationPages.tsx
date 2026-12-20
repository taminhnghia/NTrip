import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { DESTINATIONS, getDestinationBySlug } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { matchesSearch } from '@/utils/text';
import { useI18n } from '@/hooks/useI18n';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';

export function DestinationsListPage() {
  const { locale, t, lp } = useI18n();
  const [query, setQuery] = useState('');
  const filtered = DESTINATIONS.filter((d) =>
    matchesSearch([d.name.vi, d.name.en, d.name.zh, d.name.ja, ...d.aliases].join(' '), query)
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('sections.popularDestinationsTitle')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{DESTINATIONS.length} tourism destinations</p>
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('hero.destinationPlaceholder')}
          className="w-full sm:w-80 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm"
        />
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
  const { locale, t, lp } = useI18n();
  const dest = slug ? getDestinationBySlug(slug) : undefined;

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

  const stays = PROPERTIES.filter((p) => p.destinationSlug === dest.slug);

  return (
    <div>
      <section className="relative h-72 sm:h-80 bg-[#10233F]">
        <SmartImage src={dest.coverImage} alt={dest.name[locale]} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 max-w-[1440px] mx-auto px-4 sm:px-6 pb-8 text-white">
          <div className="inline-flex items-center gap-1 text-xs text-white/80 mb-2">
            <MapPin className="h-3.5 w-3.5" />
            {dest.region}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">{dest.name[locale]}</h1>
          <p className="text-sm text-white/85 max-w-2xl mt-2">{dest.description[locale]}</p>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="font-bold text-base text-[#10233F] mb-3">{t('property.nearbyAttractions')}</h2>
            <ul className="space-y-2 text-sm text-[#64748B]">
              {dest.attractions.map((a, i) => <li key={i}>• {a[locale]}</li>)}
            </ul>
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="font-bold text-base text-[#10233F] mb-3">{t('property.nearbyFood')}</h2>
            <ul className="space-y-2 text-sm text-[#64748B]">
              {dest.foodHighlights.map((f, i) => <li key={i}>• {f[locale]}</li>)}
            </ul>
          </div>
        </div>

        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold text-[#10233F]">{t('nav.stays')} · {dest.name[locale]}</h2>
            <Link to={`${lp('/stays')}?dest=${dest.slug}`} className="text-sm font-semibold text-[#0066FF] hover:underline">
              {t('sections.viewAll')}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {stays.map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        </section>
      </div>
    </div>
  );
}
