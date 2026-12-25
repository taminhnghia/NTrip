/**
 * NTrip V5.4–V5.5 — Isolated Server-Side Environment Architecture
 * Enforces strict separation between PUBLIC_DEMO, DEVELOPMENT, STAGING, and PRODUCTION.
 * Server-only secrets are read exclusively from process.env and NEVER exposed to client bundles.
 */

export type ServerEnvironment = 'PUBLIC_DEMO' | 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';

const VALID_SERVER_ENVS: readonly ServerEnvironment[] = [
  'PUBLIC_DEMO',
  'DEVELOPMENT',
  'STAGING',
  'PRODUCTION',
] as const;

export interface ServerConfig {
  environment: ServerEnvironment;
  isDemoLike: boolean;
  isProduction: boolean;
  appUrl: string;
  allowDemoData: boolean;
  supabase: {
    url: string;
    anonKey: string;
    serviceRoleKey: string;
    configured: boolean;
  };
  payos: {
    enabled: boolean;
    clientId: string;
    apiKey: string;
    checksumKey: string;
    endpoint: string;
    configured: boolean;
  };
  email: {
    enabled: boolean;
    provider: 'resend' | 'webhook' | 'none';
    apiKey: string;
    fromAddress: string;
    configured: boolean;
  };
  ntripPro: {
    enabled: boolean;
    baseUrl: string;
    sharedSecret: string;
    configured: boolean;
  };
  sentry: {
    enabled: boolean;
    dsn: string;
    environment: ServerEnvironment;
  };
  googleMaps: {
    serverKeyConfigured: boolean;
    serverKey: string;
  };
  ai: {
    configured: boolean;
  };
  security: {
    voucherSigningSecret: string;
    cronSecret: string;
    rateLimitPerMinute: number;
    allowedOrigins: string[];
  };
  flags: {
    enableRealPayments: boolean;
    enableRealAuth: boolean;
    enableRealDatabase: boolean;
    enableRealEmail: boolean;
    enableNtripProSync: boolean;
    enableSentry: boolean;
    enableMonetaryRewardsRedemption: boolean;
    enableAutoAffiliatePayouts: boolean;
  };
  validationErrors: string[];
}

function parseBool(value: string | undefined, fallback = false): boolean {
  if (!value) return fallback;
  const v = value.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'yes';
}

export function resolveServerEnvironment(raw?: string): ServerEnvironment {
  if (!raw || !raw.trim()) return 'PUBLIC_DEMO';
  const upper = raw.trim().toUpperCase();
  if (upper === 'DEMO') return 'PUBLIC_DEMO';
  if ((VALID_SERVER_ENVS as readonly string[]).includes(upper)) {
    return upper as ServerEnvironment;
  }
  return 'PUBLIC_DEMO';
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const environment = resolveServerEnvironment(env.NTRIP_ENV || env.VITE_APP_MODE);
  const isDemoLike = environment === 'PUBLIC_DEMO';
  const isProduction = environment === 'PRODUCTION';

  const supabaseUrl = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (env.SUPABASE_ANON_KEY || '').trim();
  const supabaseServiceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceRoleKey);

  const payosClientId = (env.PAYOS_CLIENT_ID || '').trim();
  const payosApiKey = (env.PAYOS_API_KEY || '').trim();
  const payosChecksumKey = (env.PAYOS_CHECKSUM_KEY || '').trim();
  const payosConfigured = Boolean(payosClientId && payosApiKey && payosChecksumKey);

  const emailApiKey = (env.RESEND_API_KEY || env.EMAIL_API_KEY || '').trim();
  const emailFromAddress = (env.EMAIL_FROM || 'no-reply@ntrip.vn').trim();
  const emailProvider: 'resend' | 'webhook' | 'none' = emailApiKey
    ? env.RESEND_API_KEY
      ? 'resend'
      : 'webhook'
    : 'none';
  const emailConfigured = emailProvider !== 'none';

  const ntripProBaseUrl = (env.NTRIP_PRO_API_URL || '').trim().replace(/\/+$/, '');
  const ntripProSecret = (env.NTRIP_PRO_WEBHOOK_SECRET || '').trim();
  const ntripProConfigured = Boolean(ntripProBaseUrl && ntripProSecret);

  const sentryDsn = (env.SENTRY_DSN || '').trim();
  const googleMapsServerKey = (env.GOOGLE_MAPS_SERVER_API_KEY || '').trim();
  const aiConfigured = Boolean((env.GEMINI_API_KEY || '').trim());

  // Strict server-side flag enforcement: real integrations are ALWAYS false in PUBLIC_DEMO
  const enableRealDatabase = !isDemoLike && supabaseConfigured && parseBool(env.ENABLE_REAL_DATABASE, true);
  const enableRealAuth = !isDemoLike && Boolean(supabaseUrl && supabaseAnonKey) && parseBool(env.ENABLE_REAL_AUTH, true);
  const enableRealPayments = !isDemoLike && payosConfigured && parseBool(env.ENABLE_REAL_PAYMENTS, false);
  const enableRealEmail = !isDemoLike && emailConfigured && parseBool(env.ENABLE_REAL_EMAIL, false);
  const enableNtripProSync = !isDemoLike && ntripProConfigured && parseBool(env.ENABLE_NTRIP_PRO_SYNC, false);
  const enableSentry = !isDemoLike && Boolean(sentryDsn);
  // Governance safety locks: disabled until approved business rules & settlement controls pass
  const enableMonetaryRewardsRedemption = !isDemoLike && parseBool(env.ENABLE_MONETARY_REWARDS_REDEMPTION, false);
  const enableAutoAffiliatePayouts = !isDemoLike && parseBool(env.ENABLE_AUTO_AFFILIATE_PAYOUTS, false);

  const validationErrors: string[] = [];
  if (isProduction) {
    if (!supabaseConfigured) validationErrors.push('MISSING_SUPABASE_CREDENTIALS_IN_PRODUCTION');
    if (!env.VOUCHER_SIGNING_SECRET?.trim()) validationErrors.push('MISSING_VOUCHER_SIGNING_SECRET_IN_PRODUCTION');
    if (parseBool(env.ALLOW_DEMO_DATA, false)) validationErrors.push('DEMO_DATA_FORBIDDEN_IN_PRODUCTION');
    if (env.VITE_DATA_MODE === 'demo') validationErrors.push('DEMO_DATA_MODE_FORBIDDEN_IN_PRODUCTION');
    if (enableRealPayments && !payosConfigured) validationErrors.push('PAYOS_FLAG_ON_WITHOUT_CREDENTIALS');
  }

  const rawRate = Number(env.API_RATE_LIMIT_PER_MINUTE || 60);
  const rateLimitPerMinute = Number.isFinite(rawRate) && rawRate >= 10 && rawRate <= 2000 ? Math.floor(rawRate) : 60;

  const allowedOrigins = (env.ALLOWED_ORIGINS || env.APP_URL || 'https://ntrip-virid.vercel.app')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    environment,
    isDemoLike,
    isProduction,
    appUrl: (env.APP_URL || 'https://ntrip-virid.vercel.app').trim().replace(/\/+$/, ''),
    allowDemoData: !isProduction && (isDemoLike || parseBool(env.ALLOW_DEMO_DATA, true)),
    supabase: {
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
      serviceRoleKey: supabaseServiceRoleKey,
      configured: supabaseConfigured,
    },
    payos: {
      enabled: enableRealPayments,
      clientId: payosClientId,
      apiKey: payosApiKey,
      checksumKey: payosChecksumKey,
      endpoint: (env.PAYOS_API_ENDPOINT || 'https://api-merchant.payos.vn').trim().replace(/\/+$/, ''),
      configured: payosConfigured,
    },
    email: {
      enabled: enableRealEmail,
      provider: emailProvider,
      apiKey: emailApiKey,
      fromAddress: emailFromAddress,
      configured: emailConfigured,
    },
    ntripPro: {
      enabled: enableNtripProSync,
      baseUrl: ntripProBaseUrl,
      sharedSecret: ntripProSecret,
      configured: ntripProConfigured,
    },
    sentry: {
      enabled: enableSentry,
      dsn: sentryDsn,
      environment,
    },
    googleMaps: {
      serverKeyConfigured: Boolean(googleMapsServerKey),
      serverKey: googleMapsServerKey,
    },
    ai: {
      configured: aiConfigured,
    },
    security: {
      voucherSigningSecret: (env.VOUCHER_SIGNING_SECRET || '').trim(),
      cronSecret: (env.CRON_SECRET || '').trim(),
      rateLimitPerMinute,
      allowedOrigins,
    },
    flags: {
      enableRealPayments,
      enableRealAuth,
      enableRealDatabase,
      enableRealEmail,
      enableNtripProSync,
      enableSentry,
      enableMonetaryRewardsRedemption,
      enableAutoAffiliatePayouts,
    },
    validationErrors,
  };
}

/** Public-safe status snapshot — contains zero secret values. */
export function getPublicHealthMetadata(config: ServerConfig, version: string) {
  return {
    app: 'NTRIP',
    version,
    environment: config.environment,
    status: config.validationErrors.length === 0 ? 'ok' : 'misconfigured',
    allowDemoData: config.allowDemoData,
    integrations: {
      supabaseDatabase: config.flags.enableRealDatabase,
      supabaseAuth: config.flags.enableRealAuth,
      payosPayments: config.flags.enableRealPayments,
      transactionalEmail: config.flags.enableRealEmail,
      ntripProSync: config.flags.enableNtripProSync,
      sentryMonitoring: config.flags.enableSentry,
      googleMapsServerKey: config.googleMaps.serverKeyConfigured,
      aiProvider: config.ai.configured,
    },
    validationErrorCodes: config.validationErrors,
    timestamp: new Date().toISOString(),
  };
}
