import { Link } from 'react-router-dom';
import { DEMO_DEALS, DEMO_EXPERIENCES, FAQ_ITEMS, TRAVEL_GUIDES } from '@/data/contentData';
import { DESTINATIONS } from '@/data/destinations';
import { PROPERTIES } from '@/data/propertiesSeed';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { formatShortDate } from '@/utils/date';
import { LOCALE_META } from '@/config/appConfig';
import { SmartImage } from '@/components/common/SmartImage';
import { PropertyCard } from '@/components/property/PropertyCard';

export function ExplorePage() {
  const { locale, t, lp } = useI18n();
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{t('nav.explore')}</h1>
        <p className="text-sm text-[#64748B] mt-1">{t('sections.popularDestinationsSubtitle')}</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {DESTINATIONS.slice(0, 8).map((d) => (
          <Link key={d.id} to={lp(`/destinations/${d.slug}`)} className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#10233F]">
            <SmartImage src={d.coverImage} alt={d.name[locale]} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
            <span className="absolute bottom-3 left-3 text-white font-bold text-sm">{d.name[locale]}</span>
          </Link>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PROPERTIES.slice(0, 8).map((p) => <PropertyCard key={p.id} property={p} />)}
      </div>
    </div>
  );
}

export function ExperienceHubPage({ kind }: { kind: 'experience' | 'food' | 'coffee' | 'transport' }) {
  const { locale, t, fmtPrice } = useI18n();
  const items = DEMO_EXPERIENCES.filter((e) => e.kind === kind);
  const shown = items.length > 0 ? items : DEMO_EXPERIENCES;
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] mb-2">{t(`categories.${kind}`)}</h1>
      <p className="text-sm text-[#64748B] mb-8">{t('brand.demoNotice')}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {shown.map((exp) => (
          <article key={exp.id} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="aspect-[4/3] overflow-hidden">
              <SmartImage src={exp.image} alt={exp.title[locale]} className="h-full w-full object-cover" />
            </div>
            <div className="p-5 space-y-2">
              <div className="text-xs text-[#64748B]">{exp.durationLabel[locale]} · ★ {exp.rating} ({exp.reviewCount})</div>
              <h2 className="font-bold text-base text-[#10233F]">{exp.title[locale]}</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">{exp.summary[locale]}</p>
              <div className="text-base font-bold text-[#0066FF] tabular-nums pt-2">{fmtPrice(exp.priceVnd)}</div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function DealsPage() {
  const { locale, t, lp } = useI18n();
  const showToast = useNTripStore((s) => s.showToast);
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] mb-2">{t('sections.flashDealsTitle')}</h1>
      <p className="text-sm text-[#64748B] mb-8">{t('sections.flashDealsSubtitle')}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {DEMO_DEALS.map((deal) => (
          <div key={deal.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs text-[#64748B] mb-2 tabular-nums">
                {deal.code} · Expires {formatShortDate(deal.expiresAt, LOCALE_META[locale].bcp47)} · {deal.remainingDemoCount} Demo left
              </div>
              <h2 className="text-lg font-bold text-[#10233F]">{deal.title[locale]}</h2>
              <p className="text-sm text-[#64748B] mt-1">{deal.description[locale]}</p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(deal.code).catch(() => {});
                  showToast(`${t('property.copied')}: ${deal.code}`);
                }}
                className="rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold"
              >
                Copy {deal.code}
              </button>
              <Link to={lp('/stays')} className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold">
                {t('nav.stays')}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GuidesPage() {
  const { locale, t, lp } = useI18n();
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F] mb-6">{t('sections.guidesTitle')}</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {TRAVEL_GUIDES.map((g) => (
          <Link key={g.id} to={lp(`/destinations/${g.destinationSlug}`)} className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow">
            <div className="aspect-[16/10] overflow-hidden">
              <SmartImage src={g.image} alt={g.title[locale]} />
            </div>
            <div className="p-5">
              <div className="text-xs text-[#64748B] mb-1 tabular-nums">{g.readMinutes} min read</div>
              <h2 className="font-bold text-base text-[#10233F] mb-1">{g.title[locale]}</h2>
              <p className="text-xs text-[#64748B]">{g.excerpt[locale]}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function InfoPage({ title, body, showFaq = false }: { title: string; body: string; showFaq?: boolean }) {
  const { locale, lp, t } = useI18n();
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#10233F]">{title}</h1>
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-sm text-[#64748B] leading-relaxed space-y-4">
        <p>{body}</p>
        <p className="text-xs text-[#172B4D] font-medium">{t('brand.demoNotice')}</p>
      </div>
      {showFaq && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
          {FAQ_ITEMS.map((item, idx) => (
            <details key={idx} className="p-5">
              <summary className="cursor-pointer font-semibold text-sm text-[#10233F]">{item.q[locale]}</summary>
              <p className="mt-2 text-sm text-[#64748B]">{item.a[locale]}</p>
            </details>
          ))}
        </div>
      )}
      <Link to={lp('/')} className="inline-flex rounded-xl bg-[#0066FF] text-white px-5 py-2.5 text-sm font-semibold">
        {t('common.backHome')}
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  const { t, lp } = useI18n();
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <div className="text-5xl font-bold text-[#0066FF] mb-3 tabular-nums">404</div>
      <h1 className="text-2xl font-bold text-[#10233F] mb-2">{t('common.notFoundTitle')}</h1>
      <p className="text-sm text-[#64748B] mb-6">{t('common.notFoundDesc')}</p>
      <Link to={lp('/')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
        {t('common.backHome')}
      </Link>
    </div>
  );
}
