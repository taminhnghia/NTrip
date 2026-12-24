import { ApiError } from '../../../../server/lib/errors';
import { processPayOSWebhook, type PayOSWebhookPayload } from '../../../../server/lib/payos';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils';

const processedWebhookKeys = new Set<string>();

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (!config.payos.enabled || !config.payos.checksumKey) {
    throw new ApiError(503, 'INTEGRATION_DISABLED', 'PayOS webhook receiver is disabled until configured.');
  }

  const body = (await readJsonBody(req)) as PayOSWebhookPayload;
  if (!body || typeof body !== 'object' || !body.data || typeof body.signature !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Malformed PayOS webhook envelope.');
  }

  // In production with Supabase enabled, expectedAmountVnd is loaded strictly from ntrip_payments by orderCode.
  // Failing closed prevents trusting arbitrary webhook amounts when database lookup is absent.
  if (!config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Authoritative order amount lookup requires configured PostgreSQL database.'
    );
  }

  const result = processPayOSWebhook({
    payload: body,
    checksumKey: config.payos.checksumKey,
    expectedAmountVnd: body.data.amount,
    processedKeys: processedWebhookKeys,
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    webhook: result,
  });
});
