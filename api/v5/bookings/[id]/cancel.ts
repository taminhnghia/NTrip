import { z } from 'zod';
import {
  assertAuthorized,
  buildAuditEvent,
  extractBearerToken,
  verifySupabaseBearerToken,
} from '../../../../server/lib/auth';
import { ApiError } from '../../../../server/lib/errors';
import { calculateCancellationRefundVnd } from '../../../../server/lib/pricingAndInventory';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils';

const CancelBookingSchema = z.object({
  collectedVnd: z.number().int().min(0).max(500_000_000),
  hoursBeforeStart: z.number().min(0).max(8760),
  policy: z.enum(['FREE_24H', 'FLEXIBLE_50', 'NON_REFUNDABLE']).default('FREE_24H'),
  reason: z.string().min(3).max(300),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId, ip }) => {
  const token = extractBearerToken(req.headers.authorization);
  const principal = token ? await verifySupabaseBearerToken(token, config) : null;
  assertAuthorized(principal, ['customer', 'partner_owner', 'admin', 'super_admin']);

  const bookingId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!bookingId || !/^[a-zA-Z0-9_-]{3,80}$/.test(bookingId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Booking id parameter must be 3–80 alphanumeric, underscore, or hyphen characters.');
  }

  const raw = await readJsonBody(req);
  const parsed = CancelBookingSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid cancellation request.');
  }

  // Never trust client-supplied collectedVnd, policy, or hoursBeforeStart for production refunds.
  if (config.isProduction || config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Authoritative cancellation refund execution requires server-side booking ownership and payment ledger lookup.'
    );
  }

  const refundVnd = calculateCancellationRefundVnd(parsed.data);
  const audit = buildAuditEvent({
    principal,
    action: 'BOOKING_CANCEL_REQUESTED',
    targetType: 'booking',
    targetId: bookingId,
    ip,
    metadata: { policy: parsed.data.policy, refundVnd, mode: 'PREVIEW_ONLY' },
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    bookingId,
    refundVnd,
    refundStatus: refundVnd > 0 ? 'REQUESTED' : 'NOT_APPLICABLE',
    auditRecorded: Boolean(audit.createdAt),
  });
});
