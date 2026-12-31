import {
  assertAuthorized,
  buildAuditEvent,
  resolveRequestPrincipal,
} from '../../../server/lib/auth.js';
import { sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId, ip }) => {
  const principal = await resolveRequestPrincipal(req.headers, config);
  assertAuthorized(principal, ['customer', 'creator', 'partner_staff', 'partner_owner', 'finance', 'admin', 'super_admin']);

  const audit = buildAuditEvent({
    principal,
    action: 'ACCOUNT_DATA_EXPORT_REQUESTED',
    targetType: 'user',
    targetId: principal!.userId,
    ip,
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    exportedAtIso: new Date().toISOString(),
    profile: {
      userId: principal!.userId,
      role: principal!.role,
      emailVerified: principal!.emailVerified,
      organizationIds: principal!.organizationIds,
    },
    auditRecorded: Boolean(audit.createdAt),
  });
});
