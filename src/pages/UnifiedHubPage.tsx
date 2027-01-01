import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  Globe,
  Layers,
  Lock,
  Plug,
  Search,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import {
  NTRIP_OFFICIAL_DOMAIN,
  NTRIP_ONE_CORE_DOMAINS,
  NTRIP_TAGLINE,
  NTRIP_TWELVE_PILLARS,
  NTRIP_UNIFIED_LABEL,
  resolveOperatingMode,
  TIM_ECOSYSTEM_CONNECTORS,
  UNIFIED_WORKSPACES,
} from '@/core/v8/ntripOneCore';
import {
  NTRIP_BUSINESS_TEMPLATES_100,
  NTRIP_INDUSTRIES_50,
  type IndustryClusterId,
} from '@/core/v8/industryRegistryV8';
import { CURRENCIES_V8, formatCurrencyV8, type CurrencyV8 } from '@/core/v8/currencyV8';
import {
  normalizeUnicodeSearch,
  persistV8Locale,
  UNIFIED_LOCALES_6,
  V8_I18N,
  type UnifiedLocaleCode,
} from '@/core/v8/i18nV8';
import { fromUnifiedLocaleCode, toUnifiedLocaleCode } from '@/core/v8/businessOsI18n';

export function UnifiedHubPage() {
  const { lp, uiLocale, switchLocale } = useI18n();
  const [v8Locale, setV8Locale] = useState<UnifiedLocaleCode>(() => toUnifiedLocaleCode(uiLocale));
  const [v8Currency, setV8Currency] = useState<CurrencyV8>('VND');

  useEffect(() => {
    setV8Locale(toUnifiedLocaleCode(uiLocale));
  }, [uiLocale]);

  const handleV8LocaleChange = (next: UnifiedLocaleCode) => {
    setV8Locale(next);
    persistV8Locale(next);
    switchLocale(fromUnifiedLocaleCode(next));
  };
  const [query, setQuery] = useState('');
  const [cluster, setCluster] = useState<IndustryClusterId | 'all'>('all');
  const [showTemplates, setShowTemplates] = useState(false);

  const str = V8_I18N[v8Locale];
  const operatingMode = resolveOperatingMode(APP_CONFIG.mode, APP_CONFIG.allowDemoData, false);
  const sampleQuote = useMemo(() => formatCurrencyV8(1_250_000, v8Currency, v8Locale), [v8Currency, v8Locale]);

  const filteredIndustries = useMemo(() => {
    const q = normalizeUnicodeSearch(query);
    return NTRIP_INDUSTRIES_50.filter((ind) => {
      if (cluster !== 'all' && ind.cluster !== cluster) return false;
      if (!q) return true;
      return normalizeUnicodeSearch(`${ind.code} ${ind.nameVi} ${ind.nameEn} ${ind.slug}`).includes(q);
    });
  }, [query, cluster]);

  const filteredTemplates = useMemo(() => {
    const q = normalizeUnicodeSearch(query);
    return NTRIP_BUSINESS_TEMPLATES_100.filter((tpl) => {
      if (cluster !== 'all' && tpl.cluster !== cluster) return false;
      if (!q) return true;
      return normalizeUnicodeSearch(`${tpl.id} ${tpl.nameVi} ${tpl.nameEn} ${tpl.industryCode}`).includes(q);
    });
  }, [query, cluster]);

  const wsLabel = (id: string) =>
    id === 'customer' ? str.wsCustomer : id === 'business' ? str.wsBusiness : id === 'partner' ? str.wsPartner : str.wsAdmin;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header / Brand Hero */}
      <section className="rounded-3xl bg-[#10233F] text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-lg bg-white/15 px-2.5 py-1">{NTRIP_UNIFIED_LABEL}</span>
            <span className="rounded-lg bg-[#0066FF] px-2.5 py-1">{operatingMode}</span>
            <span className="rounded-lg bg-white/10 px-2.5 py-1">
              {APP_CONFIG.allowDemoData ? str.syntheticBadge : str.liveModeBadge}
            </span>
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[11px] text-[#BBD7FF]">
              {str.officialDomainLabel}: {NTRIP_OFFICIAL_DOMAIN.replace(/^https?:\/\//, '')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="v8-locale-select">Language</label>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 h-9 text-xs">
              <Globe className="h-3.5 w-3.5" />
              <select
                id="v8-locale-select"
                value={v8Locale}
                onChange={(e) => handleV8LocaleChange(e.target.value as UnifiedLocaleCode)}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
              >
                {UNIFIED_LOCALES_6.map((loc) => (
                  <option key={loc.code} value={loc.code} className="text-[#10233F]">
                    {loc.shortLabel} · {loc.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <label className="sr-only" htmlFor="v8-currency-select">Currency</label>
            <select
              id="v8-currency-select"
              value={v8Currency}
              onChange={(e) => setV8Currency(e.target.value as CurrencyV8)}
              className="rounded-xl bg-white/10 px-2.5 h-9 text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {CURRENCIES_V8.map((c) => (
                <option key={c.code} value={c.code} className="text-[#10233F]">
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#66B2FF]">{NTRIP_TAGLINE}</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{str.hubTitle}</h1>
          <p className="text-sm text-white/80 leading-relaxed">{str.hubSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={lp('/business')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            <Building2 className="h-4 w-4" />
            {str.openBusinessOs}
          </Link>
          <Link
            to={lp('/admin/testing-center')}
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            <Cpu className="h-4 w-4" />
            {str.openTestingCenter}
          </Link>
          <Link
            to={lp('/admin/commercial-activation')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 hover:bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            {str.openCommercialCenter}
          </Link>
        </div>

        <div className="rounded-xl bg-white/10 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="text-white/90">{str.payosVndNotice}</span>
          <span className="font-bold tabular-nums">
            1,250,000 VND → {sampleQuote.displayFormatted}
          </span>
        </div>
      </section>

      {/* 4 Unified Workspaces */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {UNIFIED_WORKSPACES.map((ws) => {
          const Icon = ws.id === 'customer' ? Compass : ws.id === 'business' ? Building2 : ws.id === 'partner' ? Users : ShieldCheck;
          return (
            <Link
              key={ws.id}
              to={lp(ws.route)}
              className="group rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0066FF] p-5 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">{ws.modulesCount} modules</span>
              </div>
              <div>
                <h2 className="text-base font-bold text-[#10233F] group-hover:text-[#0066FF] transition-colors flex items-center justify-between">
                  <span>{wsLabel(ws.id)}</span>
                  <ArrowRight className="h-4 w-4" />
                </h2>
                <p className="text-xs text-[#64748B] mt-1 font-mono">{ws.route}</p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* 12 Pillars */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10233F] flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#0066FF]" />
            12 Pillars · {NTRIP_ONE_CORE_DOMAINS.length} Core Domains
          </h2>
          <span className="text-xs text-[#64748B] tabular-nums">6 Locales · 8 Currencies · 17 Roles</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {NTRIP_TWELVE_PILLARS.map((pillar) => (
            <Link
              key={pillar.id}
              to={lp(pillar.primaryRoute)}
              className="rounded-2xl border border-[#E2E8F0] hover:border-[#0066FF] p-4 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-[#0066FF] tabular-nums">{pillar.number}</span>
                <span
                  className={
                    pillar.status === 'IMPLEMENTED'
                      ? 'text-emerald-700'
                      : pillar.status === 'PARTIALLY_COMPLETE'
                        ? 'text-amber-700'
                        : 'text-[#64748B]'
                  }
                >
                  {pillar.status}
                </span>
              </div>
              <div className="text-sm font-bold text-[#10233F]">{pillar.name}</div>
              <div className="text-xs text-[#64748B] font-mono">{pillar.primaryRoute}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* 50 Industries & 100 Business Templates Explorer */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#10233F] flex items-center gap-2">
              <Store className="h-5 w-5 text-[#0066FF]" />
              {showTemplates ? `${str.templatesLabel} (${filteredTemplates.length}/100)` : `${str.industriesLabel} (${filteredIndustries.length}/50)`}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className={`rounded-xl px-3 h-9 text-xs font-semibold transition-colors ${
                !showTemplates ? 'bg-[#10233F] text-white' : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
              }`}
            >
              50 {str.industriesLabel}
            </button>
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className={`rounded-xl px-3 h-9 text-xs font-semibold transition-colors ${
                showTemplates ? 'bg-[#10233F] text-white' : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
              }`}
            >
              100 {str.templatesLabel}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="IND-01 / cafe / spa / pickleball / TPL-001"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0066FF]"
            />
          </div>
          <select
            value={cluster}
            onChange={(e) => setCluster(e.target.value as IndustryClusterId | 'all')}
            aria-label="Filter industry cluster"
            className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs font-semibold text-[#10233F] bg-white"
          >
            <option value="all">ALL</option>
            <option value="accommodation">accommodation</option>
            <option value="food_beverage">food_beverage</option>
            <option value="wellness_beauty">wellness_beauty</option>
            <option value="sports_fitness">sports_fitness</option>
            <option value="mobility_transport">mobility_transport</option>
            <option value="tours_attractions">tours_attractions</option>
            <option value="workshops_events">workshops_events</option>
            <option value="retail_lifestyle">retail_lifestyle</option>
            <option value="coworking_corporate">coworking_corporate</option>
          </select>
        </div>

        {!showTemplates ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredIndustries.map((ind) => (
              <div key={ind.code} className="rounded-2xl border border-[#E2E8F0] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#0066FF] tabular-nums">{ind.code}</span>
                  <span className="text-[#64748B]">{ind.storefrontLayout}</span>
                </div>
                <div className="text-sm font-bold text-[#10233F]">
                  {v8Locale === 'vi-VN' ? ind.nameVi : ind.nameEn}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">
                  {ind.bookingMethods.join(' · ')}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredTemplates.map((tpl) => (
              <div key={tpl.id} className="rounded-2xl border border-[#E2E8F0] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#0066FF] tabular-nums">{tpl.id} · {tpl.industryCode}</span>
                  <span className="uppercase text-[#64748B]">{tpl.tier}</span>
                </div>
                <div className="text-sm font-bold text-[#10233F]">
                  {v8Locale === 'vi-VN' ? tpl.nameVi : tpl.nameEn}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">
                  {tpl.bookingMethod} · {tpl.paymentPolicy} · {tpl.cancellationPolicy}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* TIM Ecosystem Connect & Customer Zero */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#10233F] flex items-center gap-2">
            <Plug className="h-5 w-5 text-[#0066FF]" />
            {str.connectorsLabel} ({TIM_ECOSYSTEM_CONNECTORS.length})
          </h2>
          <span className="text-xs text-[#64748B]">API Contract v1.2.0</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {TIM_ECOSYSTEM_CONNECTORS.map((c) => (
            <div key={c.id} className="rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#10233F] truncate">{c.name}</div>
                {c.connectionStatus === 'CONTRACT_READY' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-600 shrink-0" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="rounded bg-[#F1F5F9] text-[#334155] px-2 py-0.5">{c.connectionStatus}</span>
                {c.customerZero && <span className="rounded bg-[#EFF6FF] text-[#0066FF] px-2 py-0.5">Customer Zero</span>}
                <span className="text-[#64748B] font-mono">v{c.contractVersion}</span>
              </div>
              <div className="text-[11px] text-[#64748B] truncate">{c.dataScopes.join(', ')}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
