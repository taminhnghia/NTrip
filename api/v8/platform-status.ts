/**
 * NTRIP V8.0 UNIFIED — Consolidated Platform Status API
 * Reports version, synchronized operating mode, official domain (https://ntrip.asia),
 * 12 pillars, 6 locales, 8 currencies, 50 industries, 100 templates & commercial locks.
 * NEVER exposes secrets or stack traces.
 */

import { sendJson, withApiHandler } from '../_utils.js';

export default withApiHandler(['GET'], async ({ res, config, correlationId }) => {
  const operatingMode = config.isProduction
    ? config.flags.enableRealPayments
      ? 'COMMERCIAL'
      : 'LIVE_PILOT'
    : config.allowDemoData
      ? 'EXPERIENCE'
      : 'LIVE_PILOT';

  sendJson(res, 200, {
    ok: true,
    correlationId,
    platform: 'NTRIP V8.0 UNIFIED',
    packageVersion: '7.3.0',
    operatingMode,
    officialDomain: config.officialDomain,
    indexingEnabled: false,
    commercialActivated: false,
    pillars: 12,
    workspaces: 4,
    industries: 50,
    businessTemplates: 100,
    locales: ['vi-VN', 'en', 'zh-CN', 'ja-JP', 'ko-KR', 'es-419'],
    displayCurrencies: ['VND', 'USD', 'CNY', 'JPY', 'KRW', 'EUR', 'MXN', 'BRL'],
    settlementCurrency: 'VND',
    integrationContractVersion: '1.2.0',
    replayProtectionMode: config.flags.enableRealDatabase
      ? 'supabase_durable'
      : config.isProduction
        ? 'unconfigured_fail_closed'
        : 'memory_demo_only',
    capabilities: {
      realAuthEnabled: config.flags.enableRealAuth,
      realDatabaseEnabled: config.flags.enableRealDatabase,
      realPaymentsEnabled: config.flags.enableRealPayments,
      realEmailEnabled: config.flags.enableRealEmail,
      integrationHmacConfigured: Boolean(config.security.integrationHmacSecret),
      allowDemoData: config.allowDemoData,
      googleMapsAllowed: false,
      mapboxAllowed: false,
    },
    sourceConsolidation: {
      canonicalRepo: 'https://github.com/taminhnghia/NTrip.git',
      integratedSourceRepo: 'https://github.com/taminhnghia/NTrip-Pro.git',
      integratedSourceCommit: 'b9fd21c751d5b16f1ff458fd5ff186810f8d108f',
    },
  });
});
