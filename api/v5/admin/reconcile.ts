import { assertAuthorized, buildAuditEvent, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth';
import { AppendOnlyFinancialLedger } from '../../../server/lib/financialLedger';
import { sendJson, withApiHandler } from '../../_utils';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId, ip }) => {
  const token = extractBearerToken(req.headers.authorization);
  const principal = token ? await verifySupabaseBearerToken(token, config) : null;
  assertAuthorized(principal, ['admin', 'finance', 'super_admin']);

  const ledger = new AppendOnlyFinancialLedger();
  const audit = buildAuditEvent({
    principal,
    action: 'ADMIN_RECONCILE_READ',
    targetType: 'financial_ledger',
    targetId: 'platform',
    ip,
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    report: ledger.reconcile(),
    auditRecorded: Boolean(audit.createdAt),
  });
});
