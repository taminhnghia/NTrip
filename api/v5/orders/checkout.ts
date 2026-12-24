import { ApiError } from '../../../server/lib/errors';
import {
  CheckoutOrderSchema,
  generateBookingReference,
  signVoucherToken,
} from '../../../server/lib/pricingAndInventory';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  const raw = await readJsonBody(req);
  const parsed = CheckoutOrderSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid checkout payload.', {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (parsed.data.paymentMethod === 'payos' && !config.flags.enableRealPayments) {
    throw new ApiError(
      503,
      'INTEGRATION_DISABLED',
      'Real PayOS checkout is disabled until credentials and verification gates pass.'
    );
  }
  if (config.isProduction && parsed.data.paymentMethod === 'demo_simulated') {
    throw new ApiError(403, 'FORBIDDEN', 'Simulated payments are strictly forbidden in PRODUCTION.');
  }
  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Database required for production checkout.');
  }

  const bookingRef = generateBookingReference();
  const voucherSignature = signVoucherToken(bookingRef, 0, config.security.voucherSigningSecret);

  sendJson(res, 201, {
    ok: true,
    correlationId,
    mode: config.environment,
    order: {
      bookingRef,
      idempotencyKey: parsed.data.idempotencyKey,
      quoteId: parsed.data.quoteId,
      holdId: parsed.data.holdId,
      orderStatus: parsed.data.paymentMethod === 'payos' ? 'PENDING_PAYMENT' : 'CONFIRMED',
      paymentMethod: parsed.data.paymentMethod,
      voucherSignature,
    },
  });
});
