import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Locale } from '@/types';
import { APP_CONFIG } from '@/config/appConfig';
import { translate } from '@/locales';
import { formatCurrency } from '@/services/currencyService';
import { useNTripStore } from '@/stores/useNTripStore';

export function isValidLocale(value?: string): value is Locale {
  return APP_CONFIG.supportedLocales.includes(value as Locale);
}

export function useI18n() {
  const locale = useNTripStore((s) => s.locale);
  const currency = useNTripStore((s) => s.currency);
  const setLocale = useNTripStore((s) => s.setLocale);
  const location = useLocation();
  const navigate = useNavigate();

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(locale, key, params),
    [locale]
  );

  const fmtPrice = useCallback(
    (amountVnd: number) => formatCurrency(amountVnd, currency, locale),
    [currency, locale]
  );

  const lp = useCallback(
    (path: string) => {
      const clean = path.startsWith('/') ? path : `/${path}`;
      if (clean === '/') return `/${locale}`;
      return `/${locale}${clean}`;
    },
    [locale]
  );

  const switchLocale = useCallback(
    (nextLocale: Locale) => {
      setLocale(nextLocale);
      const parts = location.pathname.split('/').filter(Boolean);
      if (parts.length > 0 && isValidLocale(parts[0])) {
        parts[0] = nextLocale;
      } else {
        parts.unshift(nextLocale);
      }
      navigate(`/${parts.join('/')}${location.search}${location.hash}`, { replace: true });
    },
    [location.hash, location.pathname, location.search, navigate, setLocale]
  );

  return { locale, currency, t, fmtPrice, lp, switchLocale };
}
