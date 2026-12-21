import { useCallback } from 'react';
import { formatCurrency } from '@/services/currencyService';
import { useNTripStore } from '@/stores/useNTripStore';

/**
 * Convenience hook wrapping NTrip's canonical currencyService with store locale & currency.
 */
export function useCurrency() {
  const currency = useNTripStore((s) => s.currency);
  const locale = useNTripStore((s) => s.locale);

  const format = useCallback(
    (amountVnd: number) => formatCurrency(amountVnd, currency, locale),
    [currency, locale]
  );

  return { currency, locale, format };
}
