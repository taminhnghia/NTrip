import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Building2, LifeBuoy, MapPin, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { toUnifiedLocaleCode } from '@/core/v8/businessOsI18n';
import { CUSTOMER_ZERO_BLUEPRINTS_V85 } from '@/core/v8/customerZeroBlueprints';
import { WIKI_ARTICLES_V85, WIKI_COPY_V85, type WikiRoleId } from '@/core/v8/wikiI18nV85';

const ROLE_ORDER: readonly WikiRoleId[] = ['traveler', 'business', 'staff', 'creator', 'admin'];

export function WikiHelpCenterPage() {
  const { lp, uiLocale } = useI18n();
  const v8Locale = toUnifiedLocaleCode(uiLocale);
  const copy = WIKI_COPY_V85[v8Locale];

  const [activeRole, setActiveRole] = useState<WikiRoleId | 'all'>('all');
  const [query, setQuery] = useState('');

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WIKI_ARTICLES_V85.filter((article) => {
      if (activeRole !== 'all' && article.role !== activeRole) return false;
      if (!q) return true;
      const hay = `${article.title[v8Locale]} ${article.summary[v8Locale]} ${article.steps[v8Locale].join(' ')} ${article.category}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeRole, query, v8Locale]);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <section className="rounded-3xl bg-[#10233F] text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#66B2FF]">
            <BookOpen className="h-4 w-4" />
            {copy.badge}
          </span>
          <div className="flex flex-wrap gap-2">
            <Link
              to={lp('/support')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 h-9 text-xs font-semibold text-white transition-colors"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              {copy.openSupportBtn}
            </Link>
            <Link
              to={lp('/business')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-3.5 h-9 text-xs font-semibold text-white transition-colors"
            >
              <Building2 className="h-3.5 w-3.5" />
              {copy.openBusinessBtn}
            </Link>
          </div>
        </div>

        <div className="space-y-2 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{copy.title}</h1>
          <p className="text-sm text-white/80 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="relative max-w-xl">
          <Search className="h-4 w-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#66B2FF]"
          />
        </div>
      </section>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
        <span>{copy.pilotNotice}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveRole('all')}
          className={`px-3.5 h-9 rounded-xl text-xs font-semibold transition-colors ${
            activeRole === 'all' ? 'bg-[#10233F] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
          }`}
        >
          {copy.allRoles} ({WIKI_ARTICLES_V85.length})
        </button>
        {ROLE_ORDER.map((roleId) => (
          <button
            key={roleId}
            type="button"
            onClick={() => setActiveRole(roleId)}
            className={`px-3.5 h-9 rounded-xl text-xs font-semibold transition-colors ${
              activeRole === roleId ? 'bg-[#0066FF] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            {copy.roles[roleId]}
          </button>
        ))}
      </div>

      {filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          {copy.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArticles.map((article) => (
            <article key={article.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="text-[#0066FF]">{copy.roles[article.role]}</span>
                <span className="font-mono text-[#64748B]">{article.category}</span>
              </div>
              <h2 className="text-base font-bold text-[#10233F]">{article.title[v8Locale]}</h2>
              <p className="text-xs text-[#475569] leading-relaxed">{article.summary[v8Locale]}</p>
              <ol className="space-y-1.5 pt-2 border-t border-[#F1F5F9] text-xs text-[#334155] list-decimal list-inside">
                {article.steps[v8Locale].map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}

      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10233F]">{copy.industrySectionTitle}</h2>
          <Link
            to={lp('/map')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] hover:underline"
          >
            <MapPin className="h-3.5 w-3.5" />
            {copy.openMapBtn}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CUSTOMER_ZERO_BLUEPRINTS_V85.map((bp) => (
            <div key={bp.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#10233F]">{bp.brandName}</span>
                <span className="text-[11px] font-mono text-[#64748B]">{bp.industryCode}</span>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">{bp.workflowSummary[v8Locale]}</p>
              <div className="text-[11px] font-mono text-[#475569]">{bp.branch.openingHours}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
