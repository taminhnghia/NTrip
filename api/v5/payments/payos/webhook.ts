import { ApiError } from '../../../../server/lib/errors.js';
import {
  markWebhookProcessed,
  processPayOSWebhook,
  type PayOSWebhookPayload,
} from '../../../../server/lib/payos.js';
import { createSupabaseAdminClient } from '../../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils.js';

// Fast-path in-process replay cache; durable cross-instance idempotency is enforced
// by the PostgreSQL ntrip_record_payment_webhook_atomic RPC on idempotency_key.
// Keys are ONLY cached after durable DB persistence succeeds so transient failures can retry.
const processedWebhookKeys = new Set<string>();

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (!config.payos.enabled || !config.payos.checksumKey) {
    throw new ApiError(503, 'INTEGRATION_DISABLED', 'PayOS webhook receiver is disabled until configured.');
  }

  const body = (await readJsonBody(req)) as PayOSWebhookPayload;
  if (!body || typeof body !== 'object' || !body.data || typeof body.signature !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Malformed PayOS webhook envelope.');
  }
  if (
    typeof body.data.orderCode !== 'number' ||
    !Number.isSafeInteger(body.data.orderCode) ||
    body.data.orderCode <= 0
  ) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'PayOS webhook orderCode must be a positive safe integer.');
  }

  if (!config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Authoritative order amount lookup requires configured PostgreSQL database.'
    );
  }

  // P0 Fix: Load authoritative expected amount strictly from PostgreSQL (never trust webhook payload amount)
  const db = createSupabaseAdminClient(config);
  const paymentRow = await db.getPaymentByOrderCode(body.data.orderCode);
  if (!paymentRow) {
    throw new ApiError(404, 'NOT_FOUND', 'Payment orderCode not found.');
  }

  const result = processPayOSWebhook({
    payload: body,
    checksumKey: config.payos.checksumKey,
    expectedAmountVnd: Number(paymentRow.amount_vnd),
    processedKeys: processedWebhookKeys,
    deferCache: true,
  });

  // Never call the atomic PAID transition RPC for non-00 / unaccepted payment codes.
  if (!result.accepted) {
    sendJson(res, 200, {
      ok: true,
      correlationId,
      webhook: {
        ...result,
        duplicate: result.duplicate,
        paymentStatus: 'FAILED',
      },
    });
    return;
  }

  const persisted = await db.recordPaymentWebhook({
    idempotencyKey: result.idempotencyKey,
    orderCode: result.orderCode,
    amountVnd: result.amountVnd,
    reference: result.reference,
    signatureValid: true,
    payload: body.data as Record<string, unknown>,
  });

  // Populate fast-path replay cache strictly AFTER PostgreSQL confirms persistence
  markWebhookProcessed(processedWebhookKeys, result.idempotencyKey);

  sendJson(res, 200, {
    ok: true,
    correlationId,
    webhook: {
      ...result,
      duplicate: result.duplicate || Boolean(persisted?.duplicate),
      paymentStatus: persisted?.payment_status ?? 'PAID',
    },
  });
});
