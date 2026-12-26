import crypto from 'node:crypto';
import { z } from 'zod';
import {
  assertAuthorized,
  buildAuditEvent,
  extractBearerToken,
  verifySupabaseBearerToken,
} from '../../../../server/lib/auth.js';
import { sendTransactionalEmail } from '../../../../server/lib/email.js';
import { ApiError, maskEmail } from '../../../../server/lib/errors.js';
import { calculateCancellationRefundVnd } from '../../../../server/lib/pricingAndInventory.js';
import { createSupabaseAdminClient } from '../../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils.js';

const CancelBookingSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  locale: z.enum(['vi', 'en', 'zh', 'ja']).default('vi'),
  // Optional preview-only inputs ignored whenever PostgreSQL is authoritative
  collectedVnd: z.number().int().min(0).max(500_000_000).optional(),
  hoursBeforeStart: z.number().min(0).max(8760).optional(),
  policy: z.enum(['FREE_24H', 'FLEXIBLE_50', 'NON_REFUNDABLE']).optional(),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId, ip }) => {
  const token = extractBearerToken(req.headers.authorization);
  const principal = token ? await verifySupabaseBearerToken(token, config) : null;
  const authed = assertAuthorized(principal, ['customer', 'partner_owner', 'support', 'finance', 'admin', 'super_admin']);

  const bookingId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!bookingId || !/^[a-zA-Z0-9_-]{3,80}$/.test(bookingId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Booking id parameter must be 3–80 alphanumeric, underscore, or hyphen characters.');
  }

  const raw = await readJsonBody(req);
  const parsed = CancelBookingSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid cancellation request.');
  }

  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Authoritative cancellation refund execution requires configured PostgreSQL database.'
    );
  }

  // Real PostgreSQL-authoritative cancellation path (never trusts client amounts/policy/hours)
  if (config.flags.enableRealDatabase) {
    const db = createSupabaseAdminClient(config);
    const idempotencyKey =
      parsed.data.idempotencyKey ||
      `cancel:${bookingId}:${crypto.createHash('sha256').update(`${authed.userId}:${parsed.data.reason}`).digest('hex').slice(0, 16)}`;

    const cancelled = await db.cancelBookingAtomic({
      bookingRef: bookingId,
      actorUserId: authed.userId,
      actorRole: authed.role,
      reason: parsed.data.reason,
      idempotencyKey,
    });

    let notificationStatus = 'SKIPPED';
    if (!cancelled.duplicate && cancelled.customerEmail) {
      const emailIdempotencyKey = `cancel-email:${idempotencyKey}`;
      const emailResult = await sendTransactionalEmail(
        {
          to: cancelled.customerEmail,
          template: 'booking_cancellation',
          locale: parsed.data.locale,
          idempotencyKey: emailIdempotencyKey,
          variables: {
            bookingRef: cancelled.bookingRef ?? bookingId,
            customerName: cancelled.customerName ?? 'Guest',
            amountVnd: cancelled.refundVnd,
          },
        },
        config
      );
      notificationStatus = emailResult.deliveryStatus;
      try {
        await db.insertRow('ntrip_email_deliveries', {
          user_id: authed.userId,
          template_key: 'booking_cancellation',
          recipient_masked: maskEmail(cancelled.customerEmail),
          locale: parsed.data.locale,
          delivery_status: emailResult.deliveryStatus,
          provider_event_status: emailResult.providerEventStatus,
          provider_message_id: emailResult.messageId ?? null,
          idempotency_key: emailIdempotencyKey,
          attempts: 1,
        });
      } catch {
        // Non-fatal: durable cancellation already committed atomically
      }
    }

    sendJson(res, 200, {
      ok: true,
      correlationId,
      persistedToDatabase: true,
      bookingId,
      duplicate: cancelled.duplicate,
      policyApplied: cancelled.policyApplied,
      collectedVnd: cancelled.collectedVnd,
      refundId: cancelled.refundId,
      refundVnd: cancelled.refundVnd,
      refundStatus: cancelled.refundStatus,
      notificationStatus,
    });
    return;
  }

  // Non-production preview fallback (clearly marked NOT persisted)
  const refundVnd = calculateCancellationRefundVnd({
    collectedVnd: parsed.data.collectedVnd ?? 0,
    hoursBeforeStart: parsed.data.hoursBeforeStart ?? 0,
    policy: parsed.data.policy ?? 'FREE_24H',
  });
  const audit = buildAuditEvent({
    principal: authed,
    action: 'BOOKING_CANCEL_PREVIEW',
    targetType: 'booking',
    targetId: bookingId,
    ip,
    metadata: { policy: parsed.data.policy ?? 'FREE_24H', refundVnd, mode: 'PREVIEW_ONLY' },
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    persistedToDatabase: false,
    bookingId,
    refundVnd,
    refundStatus: refundVnd > 0 ? 'REQUESTED' : 'NOT_APPLICABLE',
    auditRecorded: Boolean(audit.createdAt),
  });
});
