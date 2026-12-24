import { z } from 'zod';
import { ApiError } from '../../../../server/lib/errors';
import { createPayOSPaymentLink } from '../../../../server/lib/payos';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils';

const CreatePayOSBodySchema = z.object({
  orderCode: z.number().int().positive(),
  amountVnd: z.number().int().positive().max(500_000_000),
  description: z.string().min(2).max(25),
  returnUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  const raw = await readJsonBody(req);
  const parsed = CreatePayOSBodySchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid PayOS link request.');
  }

  const result = await createPayOSPaymentLink(
    {
      orderCode: parsed.data.orderCode,
      amount: parsed.data.amountVnd,
      description: parsed.data.description,
      returnUrl: parsed.data.returnUrl,
      cancelUrl: parsed.data.cancelUrl,
    },
    config
  );

  if (!result.ok) {
    throw new ApiError(503, 'INTEGRATION_DISABLED', result.message, {
      errorCode: result.errorCode ?? 'PAYOS_NOT_CONFIGURED',
    });
  }
  sendJson(res, 201, { ok: true, correlationId, payment: result });
});
