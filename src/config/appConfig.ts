import type { Locale } from '@/types';

export type AppMode = 'DEMO' | 'PRODUCTION';

const env: Partial<ImportMetaEnv> =
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const APP_CONFIG = {
  brandName: 'NTrip',
  assistantName: 'Navi',
  version: '1.5.0',
  mode: ((env.VITE_APP_MODE as AppMode) || 'DEMO') as AppMode,
  defaultLocale: 'vi' as Locale,
  supportedLocales: ['vi', 'en', 'zh', 'ja'] as const,
  baseCurrency: 'VND' as const,
  supportedCurrencies: ['VND', 'USD', 'CNY', 'JPY'] as const,
  ntripProUrl: env.VITE_NTRIP_PRO_URL || '',
  enableIndexing: env.VITE_ENABLE_INDEXING === 'true',
  featureFlags: {
    realPayments: false,
    realVideoStreaming: false,
    liveAiApi: false,
    collaborativeTrips: false,
    groupVoting: false,
    ntripProRedirect: Boolean(env.VITE_NTRIP_PRO_URL),
    partnerSubmissionsDemo: true,
    affiliateProgramDemo: true,
    creatorStudioDemo: true,
  },
} as const;

export const LOCALE_META: Record<Locale, { label: string; bcp47: string; htmlLang: string; tagline: string }> = {
  vi: {
    label: 'Tiếng Việt',
    bcp47: 'vi-VN',
    htmlLang: 'vi',
    tagline: 'Xem là thích. Thích là đi.',
  },
  en: {
    label: 'English',
    bcp47: 'en-US',
    htmlLang: 'en',
    tagline: 'See it. Love it. Go.',
  },
  zh: {
    label: '简体中文',
    bcp47: 'zh-CN',
    htmlLang: 'zh-CN',
    tagline: '一眼心动，说走就走。',
  },
  ja: {
    label: '日本語',
    bcp47: 'ja-JP',
    htmlLang: 'ja',
    tagline: '見て、ときめいて、旅に出よう。',
  },
};
