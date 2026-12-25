import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth';
import { ApiError } from '../../../server/lib/errors';
import {
  CheckoutOrderSchema,
  generateBookingReference,
  signVoucherToken,
} from '../../../server/lib/pricingAndInventory';
import { loadPilotConfig } from '../../../src/config/pilotConfig';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['customer', 'partner_owner', 'admin', 'super_admin']);
  }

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

  // Authoritative quote total lookup & atomic pilot cap enforcement when PostgreSQL is configured
  let authoritativeAmountVnd = 0;
  if (config.flags.enableRealDatabase) {
    const db = createSupabaseAdminClient(config);
    const quote = await db.getQuoteById(parsed.data.quoteId);
    if (!quote || quote.status !== 'ISSUED' || new Date(quote.expires_at).getTime() <= Date.now()) {
      throw new ApiError(409, 'QUOTE_INVALID_OR_EXPIRED', 'Quote is missing, invalid, or expired.');
    }
    if (quote.session_id !== parsed.data.sessionId) {
      throw new ApiError(403, 'FORBIDDEN', 'Quote session ownership mismatch.');
    }
    authoritativeAmountVnd = Number(quote.final_payable_vnd);

    const pilotCfg = loadPilotConfig();
    if (pilotCfg.enabled) {
      const limitCheck = await db.checkPilotLimitsAtomic({
        orderTotalVnd: authoritativeAmountVnd,
        promoDiscountVnd: 0,
        maxSingleVnd: pilotCfg.maxSingleOrderVnd,
        maxDailyVnd: pilotCfg.maxDailyVolumeVnd,
        promoCapVnd: pilotCfg.promoBudgetCapVnd,
      });
      if (!limitCheck.allowed) {
        throw new ApiError(409, 'PILOT_LIMIT_EXCEEDED', 'Order exceeds commercial pilot limits.', {
          reason: limitCheck.reason ?? 'PILOT_LIMIT_EXCEEDED',
        });
      }
    }
  }

  const bookingRef = generateBookingReference();
  const voucherSignature = signVoucherToken(bookingRef, authoritativeAmountVnd, config.security.voucherSigningSecret);

  sendJson(res, 201, {
    ok: true,
    correlationId,
    mode: config.environment,
    order: {
      bookingRef,
      idempotencyKey: parsed.data.idempotencyKey,
      quoteId: parsed.data.quoteId,
      holdId: parsed.data.holdId,
      totalPayableVnd: authoritativeAmountVnd,
      orderStatus: parsed.data.paymentMethod === 'payos' ? 'PENDING_PAYMENT' : 'CONFIRMED',
      paymentMethod: parsed.data.paymentMethod,
      voucherSignature,
    },
  });
});
