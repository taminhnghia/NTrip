import { z } from 'zod';
import {
  assertAuthorized,
  buildAuditEvent,
  extractBearerToken,
  verifySupabaseBearerToken,
} from '../../../../server/lib/auth.js';
import { ApiError } from '../../../../server/lib/errors.js';
import { createSupabaseAdminClient } from '../../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils.js';

const TransitionRefundSchema = z.object({
  refundId: z.string().uuid(),
  nextStatus: z.enum(['APPROVED', 'PROCESSING', 'COMPLETED', 'FAILED', 'REJECTED']),
  providerRefundRef: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId, ip }) => {
  const token = extractBearerToken(req.headers.authorization);
  const principal = token ? await verifySupabaseBearerToken(token, config) : null;
  const authed = assertAuthorized(principal, ['finance', 'admin', 'super_admin']);

  const raw = await readJsonBody(req);
  const parsed = TransitionRefundSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid refund status transition payload.');
  }

  if (parsed.data.nextStatus === 'COMPLETED' && (!parsed.data.providerRefundRef || parsed.data.providerRefundRef.length < 4)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Completing a cash refund requires a verified providerRefundRef settlement reference.'
    );
  }

  if (!config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Refund state transitions require configured PostgreSQL database.'
    );
  }

  const db = createSupabaseAdminClient(config);
  const result = await db.transitionRefundStatusAtomic({
    refundId: parsed.data.refundId,
    actorUserId: authed.userId,
    actorRole: authed.role,
    nextStatus: parsed.data.nextStatus,
    providerRefundRef: parsed.data.providerRefundRef ?? null,
    note: parsed.data.note ?? null,
  });

  const audit = buildAuditEvent({
    principal: authed,
    action: 'ADMIN_REFUND_TRANSITION',
    targetType: 'refund',
    targetId: parsed.data.refundId,
    ip,
    metadata: {
      previousStatus: result.previousStatus,
      nextStatus: result.status,
      hasSettlementRef: Boolean(result.providerRefundRef),
    },
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    persistedToDatabase: true,
    refund: result,
    auditRecorded: Boolean(audit.createdAt),
  });
});
