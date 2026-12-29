import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { Locale } from '@/types';
import {
  getCachedLocale,
  getLocaleCacheVersion,
  isValidUiLocale,
  loadLocaleAsync,
  persistUiLocale,
  subscribeLocaleLoaded,
  toCoreDataLocale,
  toUiLocale,
  translateCached,
  UI_LOCALE_META,
  type UiLocale,
} from '@/locales/loader';
import { formatCurrency } from '@/services/currencyService';
import { useNTripStore } from '@/stores/useNTripStore';

export function isValidLocale(value?: string): value is Locale {
  return value === 'vi' || value === 'en' || value === 'zh' || value === 'ja';
}

export { isValidUiLocale, type UiLocale };

export function useI18n() {
  const storedLocale = useNTripStore((s) => s.locale);
  const currency = useNTripStore((s) => s.currency);
  const setLocale = useNTripStore((s) => s.setLocale);
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams<{ locale?: string }>();

  // Subscribe to async dynamic locale chunk loads so components re-render seamlessly
  const cacheVersion = useSyncExternalStore(
    subscribeLocaleLoaded,
    getLocaleCacheVersion,
    getLocaleCacheVersion
  );

  const pathSeg = params.locale || location.pathname.split('/').filter(Boolean)[0];
  const uiLocale: UiLocale = isValidUiLocale(pathSeg) ? pathSeg : toUiLocale(storedLocale);
  const locale: Locale = toCoreDataLocale(uiLocale);

  useEffect(() => {
    document.documentElement.lang = UI_LOCALE_META[uiLocale].htmlLang;
    if (!getCachedLocale(uiLocale)) {
      void loadLocaleAsync(uiLocale);
    }
  }, [uiLocale]);

  const t = useCallback(
    (key: string, interp?: Record<string, string | number>) => {
      void cacheVersion;
      return translateCached(uiLocale, key, interp);
    },
    [uiLocale, cacheVersion]
  );

  const fmtPrice = useCallback(
    (amountVnd: number) => formatCurrency(amountVnd, currency, locale),
    [currency, locale]
  );

  const lp = useCallback(
    (path: string) => {
      const clean = path.startsWith('/') ? path : `/${path}`;
      if (clean === '/') return `/${uiLocale}`;
      return `/${uiLocale}${clean}`;
    },
    [uiLocale]
  );

  const switchLocale = useCallback(
    (nextLocale: UiLocale | Locale) => {
      const targetUi = toUiLocale(nextLocale);
      persistUiLocale(targetUi);
      setLocale(toCoreDataLocale(targetUi));

      const applyNav = () => {
        const parts = location.pathname.split('/').filter(Boolean);
        if (parts.length > 0 && isValidUiLocale(parts[0])) {
          parts[0] = targetUi;
        } else {
          parts.unshift(targetUi);
        }
        navigate(`/${parts.join('/')}${location.search}${location.hash}`, { replace: true });
      };

      if (getCachedLocale(targetUi)) {
        applyNav();
      } else {
        void loadLocaleAsync(targetUi).then(applyNav);
      }
    },
    [location.hash, location.pathname, location.search, navigate, setLocale]
  );

  return { locale, uiLocale, currency, t, fmtPrice, lp, switchLocale };
}
