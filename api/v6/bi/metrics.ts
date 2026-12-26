import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth.js';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb.js';
import { BI_METRIC_DEFINITIONS } from '../../../server/lib/v6Commercial.js';
import { sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.flags.enableRealDatabase || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'finance', 'super_admin']);
  }

  if (config.flags.enableRealDatabase) {
    const db = createSupabaseAdminClient(config);
    const liveMetrics = await db.getBiMetricsSummary();
    sendJson(res, 200, {
      ok: true,
      correlationId,
      environment: config.environment,
      dataScope: 'PRODUCTION_DATABASE',
      liveDatabaseConnected: true,
      definitions: BI_METRIC_DEFINITIONS,
      metrics: liveMetrics,
    });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    dataScope: 'DEMO_ONLY',
    liveDatabaseConnected: false,
    definitions: BI_METRIC_DEFINITIONS,
    note: 'Production database not configured; live commercial KPIs are intentionally zeroed instead of fabricated.',
    metrics: {
      gbvVnd: 0,
      netPlatformRevenueVnd: 0,
      confirmedBookings: 0,
      completedBookings: 0,
      cancellationRatePct: 0,
      refundRatePct: 0,
      averageBookingValueVnd: 0,
      conversionRatePct: 0,
      repeatBookingRatePct: 0,
      outstandingLiabilitiesVnd: 0,
    },
  });
});
