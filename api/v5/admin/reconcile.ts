import { assertAuthorized, buildAuditEvent, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb.js';
import { sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId, ip }) => {
  const token = extractBearerToken(req.headers.authorization);
  const principal = token ? await verifySupabaseBearerToken(token, config) : null;
  assertAuthorized(principal, ['admin', 'finance', 'super_admin']);

  if (!config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Authoritative financial reconciliation requires configured PostgreSQL database.'
    );
  }

  const db = createSupabaseAdminClient(config);
  const [paymentRepair, summary] = await Promise.all([
    db.reconcileUnappliedPayments(),
    db.getBiMetricsSummary(),
  ]);

  const audit = buildAuditEvent({
    principal,
    action: 'ADMIN_RECONCILE_EXECUTED',
    targetType: 'financial_ledger',
    targetId: 'platform',
    ip,
    metadata: { reconciledPayments: paymentRepair.reconciledCount },
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    dataScope: 'POSTGRESQL',
    paymentReconciliation: paymentRepair,
    summary,
    auditRecorded: Boolean(audit.createdAt),
  });
});
