import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth';
import { BI_METRIC_DEFINITIONS } from '../../../server/lib/v6Commercial';
import { sendJson, withApiHandler } from '../../_utils';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'finance', 'super_admin']);
  }

  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    dataScope: config.allowDemoData ? 'DEMO_ONLY' : 'PRODUCTION_DATABASE',
    definitions: BI_METRIC_DEFINITIONS,
    liveDatabaseConnected: config.flags.enableRealDatabase,
    note: config.flags.enableRealDatabase
      ? 'Aggregate metrics must be queried directly from PostgreSQL materialized views.'
      : 'Production database not configured; live commercial KPIs are intentionally zeroed instead of fabricated.',
    metrics: config.flags.enableRealDatabase
      ? null
      : {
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
