import type { Locale } from '@/types';
import { RELEASE_VERSION_FALLBACK } from './releaseMeta';

export type AppMode = 'DEMO' | 'PUBLIC_DEMO' | 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';

const VALID_APP_MODES: readonly AppMode[] = [
  'DEMO',
  'PUBLIC_DEMO',
  'DEVELOPMENT',
  'STAGING',
  'PRODUCTION',
] as const;

const env: Partial<Record<string, string | boolean | undefined>> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Partial<Record<string, string | boolean | undefined>>)
    : {};

const envWarnings: string[] = [];

export function resolveAppMode(raw?: string | null): { mode: AppMode; warning?: string } {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return { mode: 'PUBLIC_DEMO' };
  }
  const normalized = raw.trim().toUpperCase() as AppMode;
  if (VALID_APP_MODES.includes(normalized)) {
    return { mode: normalized };
  }
  return {
    mode: 'PUBLIC_DEMO',
    warning: `Invalid VITE_APP_MODE "${raw}"; safely falling back to PUBLIC_DEMO.`,
  };
}

function resolveBoolFlag(key: string, fallback: boolean, forceFalseInDemo = false, mode: AppMode = 'PUBLIC_DEMO'): boolean {
  if (forceFalseInDemo && (mode === 'DEMO' || mode === 'PUBLIC_DEMO')) {
    return false;
  }
  const raw = env[key];
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'boolean') return raw;
  const val = String(raw).trim().toLowerCase();
  if (val === 'true' || val === '1') return true;
  if (val === 'false' || val === '0') return false;
  envWarnings.push(`Invalid boolean env "${key}"; using default ${fallback}.`);
  return fallback;
}

const rawMode = typeof env.VITE_APP_MODE === 'string' ? env.VITE_APP_MODE : undefined;
const resolvedMode = resolveAppMode(rawMode);
if (resolvedMode.warning) envWarnings.push(resolvedMode.warning);

const appMode: AppMode = resolvedMode.mode;
const isDemoLike = appMode === 'DEMO' || appMode === 'PUBLIC_DEMO';

const compiledVersion =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : RELEASE_VERSION_FALLBACK;
const compiledBuildId = typeof __BUILD_ID__ !== 'undefined' && __BUILD_ID__ ? __BUILD_ID__ : 'local';
const compiledBuildTime =
  typeof __BUILD_TIME__ !== 'undefined' && __BUILD_TIME__ ? __BUILD_TIME__ : new Date().toISOString();

const siteUrl =
  typeof env.VITE_SITE_URL === 'string' && env.VITE_SITE_URL.trim().startsWith('https://')
    ? env.VITE_SITE_URL.trim().replace(/\/+$/, '')
    : 'https://ntrip-virid.vercel.app';

const ntripProUrl =
  typeof env.VITE_NTRIP_PRO_URL === 'string' && env.VITE_NTRIP_PRO_URL.trim().startsWith('https://')
    ? env.VITE_NTRIP_PRO_URL.trim()
    : '';

export const CAPABILITY_FLAGS = {
  // Demo / Experience flags (enabled safely in DEMO & PUBLIC_DEMO)
  ENABLE_DEMO_BOOKING: resolveBoolFlag('VITE_ENABLE_DEMO_BOOKING', true),
  ENABLE_DEMO_PAYMENT: resolveBoolFlag('VITE_ENABLE_DEMO_PAYMENT', true),
  ENABLE_DEMO_LOYALTY: resolveBoolFlag('VITE_ENABLE_DEMO_LOYALTY', true),
  ENABLE_DEMO_AFFILIATE: resolveBoolFlag('VITE_ENABLE_DEMO_AFFILIATE', true),
  ENABLE_DEMO_CREATOR_STUDIO: resolveBoolFlag('VITE_ENABLE_DEMO_CREATOR_STUDIO', true),
  ENABLE_DEMO_PARTNER_PORTAL: resolveBoolFlag('VITE_ENABLE_DEMO_PARTNER_PORTAL', true),
  // Real transactional / external flags (always false in DEMO & PUBLIC_DEMO)
  ENABLE_REAL_PAYMENTS: resolveBoolFlag('VITE_ENABLE_REAL_PAYMENTS', false, true, appMode),
  ENABLE_REAL_AUTH: resolveBoolFlag('VITE_ENABLE_REAL_AUTH', false, true, appMode),
  ENABLE_REAL_DATABASE: resolveBoolFlag('VITE_ENABLE_REAL_DATABASE', false, true, appMode),
  ENABLE_REAL_AI: resolveBoolFlag('VITE_ENABLE_REAL_AI', false, true, appMode),
  ENABLE_REAL_VIDEO_STREAMING: resolveBoolFlag('VITE_ENABLE_REAL_VIDEO_STREAMING', false, true, appMode),
  ENABLE_REAL_MAPS: resolveBoolFlag('VITE_ENABLE_REAL_MAPS', false, true, appMode),
  ENABLE_REAL_EMAIL: resolveBoolFlag('VITE_ENABLE_REAL_EMAIL', false, true, appMode),
  ENABLE_REAL_SMS: resolveBoolFlag('VITE_ENABLE_REAL_SMS', false, true, appMode),
  ENABLE_REAL_PUSH: resolveBoolFlag('VITE_ENABLE_REAL_PUSH', false, true, appMode),
} as const;

export const APP_CONFIG = {
  brandName: 'NTrip',
  assistantName: 'Navi',
  version: compiledVersion,
  buildId: compiledBuildId,
  buildTime: compiledBuildTime,
  mode: appMode,
  isPublicDemo: appMode === 'PUBLIC_DEMO',
  isDemoLike,
  siteUrl,
  defaultLocale: 'vi' as Locale,
  supportedLocales: ['vi', 'en', 'zh', 'ja'] as const,
  baseCurrency: 'VND' as const,
  supportedCurrencies: ['VND', 'USD', 'CNY', 'JPY'] as const,
  ntripProUrl,
  enableIndexing: isDemoLike ? false : env.VITE_ENABLE_INDEXING === 'true',
  envWarnings: [...envWarnings],
  capabilityFlags: CAPABILITY_FLAGS,
  featureFlags: {
    realPayments: CAPABILITY_FLAGS.ENABLE_REAL_PAYMENTS,
    realVideoStreaming: CAPABILITY_FLAGS.ENABLE_REAL_VIDEO_STREAMING,
    liveAiApi: CAPABILITY_FLAGS.ENABLE_REAL_AI,
    collaborativeTrips: false,
    groupVoting: false,
    ntripProRedirect: Boolean(ntripProUrl),
    partnerSubmissionsDemo: CAPABILITY_FLAGS.ENABLE_DEMO_PARTNER_PORTAL,
    affiliateProgramDemo: CAPABILITY_FLAGS.ENABLE_DEMO_AFFILIATE,
    creatorStudioDemo: CAPABILITY_FLAGS.ENABLE_DEMO_CREATOR_STUDIO,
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
