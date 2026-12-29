/**
 * NTrip V6.0.0 — Dynamic Route SEO Hook (canonical, hreflang, robots, OpenGraph)
 * Safely preserves `noindex, nofollow` in PUBLIC_DEMO AND always blocks indexing
 * on private account, checkout, wallet, voucher, affiliate, creator, support, and admin routes.
 */

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { APP_CONFIG } from '@/config/appConfig';
import { UI_LOCALES, UI_LOCALE_META, type UiLocale } from '@/locales/loader';

const LOCALES: readonly UiLocale[] = UI_LOCALES;

export const NOINDEX_ROUTE_PREFIXES = [
  '/admin',
  '/profile',
  '/checkout',
  '/service-checkout',
  '/cart',
  '/trips',
  '/bookings',
  '/my-bookings',
  '/my-tickets',
  '/my-rentals',
  '/my-transfers',
  '/my-appointments',
  '/my-reservations',
  '/my-food-orders',
  '/my-activities',
  '/service-bookings',
  '/trip-wallet',
  '/pass',
  '/vouchers',
  '/rewards',
  '/affiliate',
  '/creator',
  '/notifications',
  '/messages',
  '/support',
  '/diagnostics',
] as const;

export function isPrivateNoindexRoute(pathname: string): boolean {
  const withoutLocale = pathname.replace(/^\/(vi|en|zh|ja|ko|es)(?=\/|$)/, '') || '/';
  return NOINDEX_ROUTE_PREFIXES.some(
    (prefix) => withoutLocale === prefix || withoutLocale.startsWith(`${prefix}/`)
  );
}

export function resolveRobotsDirective(pathname: string, enableIndexing = APP_CONFIG.enableIndexing): 'index, follow' | 'noindex, nofollow' {
  if (!enableIndexing) return 'noindex, nofollow';
  if (isPrivateNoindexRoute(pathname)) return 'noindex, nofollow';
  return 'index, follow';
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  if (typeof document === 'undefined') return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    if (hreflang) el.hreflang = hreflang;
    document.head.appendChild(el);
  }
  el.href = href;
}

export function buildCanonicalUrl(pathname: string, baseUrl = APP_CONFIG.siteUrl): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${baseUrl.replace(/\/+$/, '')}${cleanPath}`;
}

export function buildHreflangMap(pathname: string, baseUrl = APP_CONFIG.siteUrl): Record<string, string> {
  const stripped = pathname.replace(/^\/(vi|en|zh|ja|ko|es)(?=\/|$)/, '') || '';
  const map: Record<string, string> = {};
  for (const loc of LOCALES) {
    const langTag = loc === 'ko' ? 'ko-KR' : loc === 'es' ? 'es-419' : loc === 'zh' ? 'zh-CN' : loc;
    map[langTag] = buildCanonicalUrl(`/${loc}${stripped}`, baseUrl);
  }
  map['x-default'] = buildCanonicalUrl(`/vi${stripped}`, baseUrl);
  return map;
}

export function useRouteSeo(locale: UiLocale) {
  const location = useLocation();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = UI_LOCALE_META[locale].htmlLang;

    const canonical = buildCanonicalUrl(location.pathname);
    upsertLink('canonical', canonical);

    const hreflangs = buildHreflangMap(location.pathname);
    for (const [lang, url] of Object.entries(hreflangs)) {
      upsertLink('alternate', url, lang);
    }

    const robotsMeta = document.head.querySelector('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.setAttribute('content', resolveRobotsDirective(location.pathname));
    }

    const ogUrl = document.head.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonical);
  }, [location.pathname, locale]);
}
