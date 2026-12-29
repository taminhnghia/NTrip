import type { Locale } from '@/types';
import { RELEASE_VERSION_FALLBACK } from './releaseMeta';

export type AppMode = 'DEMO' | 'PUBLIC_DEMO' | 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
export type DataMode = 'demo' | 'live';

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

function parseExplicitBool(raw: string | boolean | undefined | null): boolean | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'boolean') return raw;
  const val = String(raw).trim().toLowerCase();
  if (val === 'true' || val === '1' || val === 'yes') return true;
  if (val === 'false' || val === '0' || val === 'no') return false;
  return undefined;
}

function resolveBoolFlag(
  key: string,
  fallback: boolean,
  options: { forceFalse?: boolean } = {}
): boolean {
  if (options.forceFalse) return false;
  const parsed = parseExplicitBool(env[key]);
  if (parsed !== undefined) return parsed;
  if (env[key] !== undefined && env[key] !== null && env[key] !== '') {
    envWarnings.push(`Invalid boolean env "${key}"; using default ${fallback}.`);
  }
  return fallback;
}

const rawMode = typeof env.VITE_APP_MODE === 'string' ? env.VITE_APP_MODE : undefined;
const resolvedMode = resolveAppMode(rawMode);
if (resolvedMode.warning) envWarnings.push(resolvedMode.warning);

const appMode: AppMode = resolvedMode.mode;
const isProduction = appMode === 'PRODUCTION';
const isDemoModeFlag = appMode === 'DEMO' || appMode === 'PUBLIC_DEMO';

const rawDataMode = typeof env.VITE_DATA_MODE === 'string' ? env.VITE_DATA_MODE.trim().toLowerCase() : '';
const explicitAllowDemo = parseExplicitBool(env.VITE_ALLOW_DEMO_DATA ?? env.ALLOW_DEMO_DATA);

// Unified V7.3 policy:
// - PRODUCTION NEVER allows demo data, regardless of VITE_DATA_MODE or VITE_ALLOW_DEMO_DATA.
// - Explicit VITE_DATA_MODE=live or VITE_ALLOW_DEMO_DATA=false disables demo data in ANY mode.
// - Demo data is active ONLY in DEMO/PUBLIC_DEMO (or DEVELOPMENT when explicitly enabled).
const allowDemoData =
  !isProduction &&
  rawDataMode !== 'live' &&
  explicitAllowDemo !== false &&
  (isDemoModeFlag || (appMode === 'DEVELOPMENT' && explicitAllowDemo === true));

const dataMode: DataMode = allowDemoData ? 'demo' : 'live';
const isDemoLike = isDemoModeFlag && allowDemoData;

if (isProduction && rawDataMode === 'demo') {
  envWarnings.push('VITE_DATA_MODE=demo is ignored in PRODUCTION; live mode is strictly enforced.');
}
if (isProduction && explicitAllowDemo === true) {
  envWarnings.push('VITE_ALLOW_DEMO_DATA=true is ignored in PRODUCTION; demo data is strictly disabled.');
}

const compiledVersion =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : RELEASE_VERSION_FALLBACK;
const compiledBuildId = typeof __BUILD_ID__ !== 'undefined' && __BUILD_ID__ ? __BUILD_ID__ : 'local';
const compiledBuildTime =
  typeof __BUILD_TIME__ !== 'undefined' && __BUILD_TIME__ ? __BUILD_TIME__ : new Date().toISOString();

function resolveSiteUrl(): string {
  const configured = typeof env.VITE_SITE_URL === 'string' ? env.VITE_SITE_URL.trim() : '';
  if (configured.startsWith('https://') || (!isProduction && configured.startsWith('http://'))) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

const siteUrl = resolveSiteUrl();

const ntripProUrl =
  typeof env.VITE_NTRIP_PRO_URL === 'string' && env.VITE_NTRIP_PRO_URL.trim().startsWith('https://')
    ? env.VITE_NTRIP_PRO_URL.trim()
    : '';

const hasClientSupabaseEnv = Boolean(
  typeof env.VITE_SUPABASE_URL === 'string' &&
    env.VITE_SUPABASE_URL.trim() &&
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' &&
    env.VITE_SUPABASE_ANON_KEY.trim()
);

// Exported helper for unit testing unified mode resolution without mutating module state
export function evaluateUnifiedClientMode(input: {
  viteAppMode?: string;
  viteDataMode?: string;
  viteAllowDemoData?: string;
}): {
  mode: AppMode;
  dataMode: DataMode;
  isProduction: boolean;
  allowDemoData: boolean;
  isDemoLike: boolean;
  enableDemoFlags: boolean;
} {
  const m = resolveAppMode(input.viteAppMode).mode;
  const prod = m === 'PRODUCTION';
  const dmRaw = (input.viteDataMode || '').trim().toLowerCase();
  const explicitDemo = parseExplicitBool(input.viteAllowDemoData);
  const demoMode = m === 'DEMO' || m === 'PUBLIC_DEMO';
  const allowDemo =
    !prod && dmRaw !== 'live' && explicitDemo !== false && (demoMode || (m === 'DEVELOPMENT' && explicitDemo === true));
  return {
    mode: m,
    dataMode: allowDemo ? 'demo' : 'live',
    isProduction: prod,
    allowDemoData: allowDemo,
    isDemoLike: demoMode && allowDemo,
    enableDemoFlags: allowDemo,
  };
}

export const CAPABILITY_FLAGS = {
  // Demo / Experience flags — ALWAYS false in PRODUCTION, live data mode, or when ALLOW_DEMO_DATA=false
  ENABLE_DEMO_BOOKING: resolveBoolFlag('VITE_ENABLE_DEMO_BOOKING', allowDemoData, { forceFalse: !allowDemoData }),
  ENABLE_DEMO_PAYMENT: resolveBoolFlag('VITE_ENABLE_DEMO_PAYMENT', allowDemoData, { forceFalse: !allowDemoData }),
  ENABLE_DEMO_LOYALTY: resolveBoolFlag('VITE_ENABLE_DEMO_LOYALTY', allowDemoData, { forceFalse: !allowDemoData }),
  ENABLE_DEMO_AFFILIATE: resolveBoolFlag('VITE_ENABLE_DEMO_AFFILIATE', allowDemoData, { forceFalse: !allowDemoData }),
  ENABLE_DEMO_CREATOR_STUDIO: resolveBoolFlag('VITE_ENABLE_DEMO_CREATOR_STUDIO', allowDemoData, {
    forceFalse: !allowDemoData,
  }),
  ENABLE_DEMO_PARTNER_PORTAL: resolveBoolFlag('VITE_ENABLE_DEMO_PARTNER_PORTAL', allowDemoData, {
    forceFalse: !allowDemoData,
  }),
  // Real transactional / external flags — ALWAYS false in isolated Demo mode
  // In PRODUCTION / live mode, Auth & Database default to true when Supabase public env is configured
  ENABLE_REAL_PAYMENTS: resolveBoolFlag('VITE_ENABLE_REAL_PAYMENTS', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_AUTH: resolveBoolFlag('VITE_ENABLE_REAL_AUTH', !isDemoLike && hasClientSupabaseEnv, {
    forceFalse: isDemoLike,
  }),
  ENABLE_REAL_DATABASE: resolveBoolFlag('VITE_ENABLE_REAL_DATABASE', !isDemoLike && hasClientSupabaseEnv, {
    forceFalse: isDemoLike,
  }),
  ENABLE_REAL_AI: resolveBoolFlag('VITE_ENABLE_REAL_AI', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_VIDEO_STREAMING: resolveBoolFlag('VITE_ENABLE_REAL_VIDEO_STREAMING', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_MAPS: resolveBoolFlag('VITE_ENABLE_REAL_MAPS', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_EMAIL: resolveBoolFlag('VITE_ENABLE_REAL_EMAIL', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_SMS: resolveBoolFlag('VITE_ENABLE_REAL_SMS', false, { forceFalse: isDemoLike }),
  ENABLE_REAL_PUSH: resolveBoolFlag('VITE_ENABLE_REAL_PUSH', false, { forceFalse: isDemoLike }),
} as const;

export const APP_CONFIG = {
  brandName: 'NTrip',
  assistantName: 'Navi',
  version: compiledVersion,
  buildId: compiledBuildId,
  buildTime: compiledBuildTime,
  mode: appMode,
  dataMode,
  isProduction,
  allowDemoData,
  isPublicDemo: appMode === 'PUBLIC_DEMO' && allowDemoData,
  isDemoLike,
  hasClientSupabaseEnv,
  siteUrl,
  defaultLocale: 'vi' as Locale,
  supportedLocales: ['vi', 'en', 'zh', 'ja'] as const,
  baseCurrency: 'VND' as const,
  supportedCurrencies: ['VND', 'USD', 'CNY', 'JPY'] as const,
  ntripProUrl,
  enableIndexing: isDemoLike || isProduction ? env.VITE_ENABLE_INDEXING === 'true' && !isDemoLike : env.VITE_ENABLE_INDEXING === 'true',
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
