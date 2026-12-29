import {
  assertAuthorized,
  extractBearerToken,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import {
  CheckoutOrderSchema,
  generateBookingReference,
  signVoucherToken,
} from '../../../server/lib/pricingAndInventory.js';
import { loadPilotConfig } from '../../../src/config/pilotConfig.js';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  let principal: AuthenticatedPrincipal | null = null;
  if (config.flags.enableRealAuth || config.flags.enableRealDatabase || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    principal = token ? await verifySupabaseBearerToken(token, config) : null;
    principal = assertAuthorized(principal, ['customer', 'partner_owner', 'admin', 'super_admin']);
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
  if (config.isProduction && !config.security.voucherSigningSecret) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Voucher signing secret required in production.');
  }

  const bookingRef = generateBookingReference();
  const initialOrderStatus = parsed.data.paymentMethod === 'payos' ? 'PENDING_PAYMENT' : 'CONFIRMED';

  // Single atomic PostgreSQL transaction: quote lock + hold lock + pilot volume/promo advisory lock + order insert
  if (config.flags.enableRealDatabase) {
    const db = createSupabaseAdminClient(config);
    const quote = await db.getQuoteById(parsed.data.quoteId);
    if (!quote || quote.status !== 'ISSUED' || new Date(quote.expires_at).getTime() <= Date.now()) {
      throw new ApiError(409, 'QUOTE_INVALID_OR_EXPIRED', 'Quote is missing, invalid, or expired.');
    }
    if (quote.session_id !== parsed.data.sessionId) {
      throw new ApiError(403, 'FORBIDDEN', 'Quote session ownership mismatch.');
    }
    const pilotCfg = loadPilotConfig();
    const preliminaryVoucherSig = signVoucherToken(
      bookingRef,
      Number(quote.final_payable_vnd),
      config.security.voucherSigningSecret
    );
    const created = await db.createOrderWithPilotCheckAtomic({
      quoteId: parsed.data.quoteId,
      holdId: parsed.data.holdId,
      sessionId: parsed.data.sessionId,
      idempotencyKey: parsed.data.idempotencyKey,
      bookingRef,
      userId: principal?.userId ?? null,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      customerPhone: parsed.data.customerPhone,
      voucherSignature: preliminaryVoucherSig,
      orderStatus: initialOrderStatus,
      pilotEnabled: pilotCfg.enabled,
      maxSingleVnd: pilotCfg.maxSingleOrderVnd,
      maxDailyVnd: pilotCfg.maxDailyVolumeVnd,
      promoCapVnd: pilotCfg.promoBudgetCapVnd,
    });
    const finalVoucherSig = signVoucherToken(
      created.bookingRef,
      created.totalPayableVnd,
      config.security.voucherSigningSecret
    );

    sendJson(res, created.duplicate ? 200 : 201, {
      ok: true,
      correlationId,
      mode: config.environment,
      persistedToDatabase: true,
      duplicate: created.duplicate,
      order: {
        orderId: created.orderId,
        bookingRef: created.bookingRef,
        idempotencyKey: parsed.data.idempotencyKey,
        quoteId: parsed.data.quoteId,
        holdId: parsed.data.holdId,
        totalPayableVnd: created.totalPayableVnd,
        orderStatus: created.orderStatus,
        paymentMethod: parsed.data.paymentMethod,
        voucherSignature: finalVoucherSig,
      },
    });
    return;
  }

  const voucherSignature = signVoucherToken(bookingRef, 0, config.security.voucherSigningSecret);

  sendJson(res, 201, {
    ok: true,
    correlationId,
    mode: config.environment,
    persistedToDatabase: false,
    order: {
      bookingRef,
      idempotencyKey: parsed.data.idempotencyKey,
      quoteId: parsed.data.quoteId,
      holdId: parsed.data.holdId,
      totalPayableVnd: 0,
      orderStatus: initialOrderStatus,
      paymentMethod: parsed.data.paymentMethod,
      voucherSignature,
    },
  });
});
