import { z } from 'zod';
import {
  assertAuthorized,
  assertSameOriginOrCustomHeader,
  buildAuditEvent,
  extractBearerToken,
  resolveRequestPrincipal,
} from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const DeleteAccountSchema = z.object({
  confirmPhrase: z.literal('DELETE MY ACCOUNT'),
  reason: z.string().max(300).optional(),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId, ip }) => {
  if (!extractBearerToken(req.headers.authorization)) {
    assertSameOriginOrCustomHeader(req.headers, config);
  }
  const principal = await resolveRequestPrincipal(req.headers, config);
  assertAuthorized(principal, ['customer', 'creator', 'partner_staff', 'partner_owner']);

  const raw = await readJsonBody(req);
  const parsed = DeleteAccountSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Confirmation phrase "DELETE MY ACCOUNT" is required.');
  }

  const audit = buildAuditEvent({
    principal,
    action: 'ACCOUNT_DELETION_REQUESTED',
    targetType: 'user',
    targetId: principal!.userId,
    ip,
    metadata: { reason: parsed.data.reason ?? '' },
  });

  sendJson(res, 202, {
    ok: true,
    correlationId,
    status: 'DELETION_SCHEDULED',
    retentionWindowDays: 30,
    auditRecorded: Boolean(audit.createdAt),
  });
});
