import { z } from 'zod';
import {
  assertAuthorized,
  buildAuditEvent,
  extractBearerToken,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../../../server/lib/auth.js';
import { ApiError } from '../../../../server/lib/errors.js';
import { createPayOSPaymentLink } from '../../../../server/lib/payos.js';
import { createSupabaseAdminClient } from '../../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../../_utils.js';

const CreatePayOSBodySchema = z.object({
  orderCode: z.number().int().positive().refine(Number.isSafeInteger, 'orderCode must be a safe integer'),
  amountVnd: z.number().int().positive().max(500_000_000),
  description: z.string().min(2).max(25),
  returnUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

function assertAllowedRedirectUrl(rawUrl: string, allowedOrigins: readonly string[], isProduction: boolean): void {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid redirect URL.');
  }
  const isLocalDev =
    !isProduction && (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1');
  if (parsedUrl.protocol !== 'https:' && !isLocalDev) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Redirect URLs must use HTTPS.');
  }
  const origin = parsedUrl.origin.replace(/\/+$/, '');
  const normalizedAllowed = allowedOrigins.map((o) => o.replace(/\/+$/, ''));
  if (!isLocalDev && !normalizedAllowed.includes(origin)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Redirect URL origin is not in the allowed origins list.');
  }
}

export default withApiHandler(['POST'], async ({ req, res, config, correlationId, ip }) => {
  let principal: AuthenticatedPrincipal | null = null;
  if (config.flags.enableRealAuth || config.payos.enabled || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['customer', 'partner_owner', 'finance', 'admin', 'super_admin']);
  }

  const raw = await readJsonBody(req);
  const parsed = CreatePayOSBodySchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid PayOS link request.');
  }

  assertAllowedRedirectUrl(parsed.data.returnUrl, config.security.allowedOrigins, config.isProduction);
  assertAllowedRedirectUrl(parsed.data.cancelUrl, config.security.allowedOrigins, config.isProduction);

  let authoritativeAmountVnd = parsed.data.amountVnd;
  if (config.flags.enableRealDatabase || config.payos.enabled) {
    const db = createSupabaseAdminClient(config);
    const paymentRow = await db.getPaymentByOrderCode(parsed.data.orderCode);
    if (!paymentRow) {
      throw new ApiError(404, 'NOT_FOUND', 'Payment orderCode not found in database.');
    }
    if (paymentRow.status === 'PAID') {
      throw new ApiError(409, 'CONFLICT', 'Payment order is already settled.');
    }
    if (principal && !['admin', 'super_admin', 'finance'].includes(principal.role)) {
      const orderRow = await db.getMasterOrderById(paymentRow.master_order_id);
      if (!orderRow || orderRow.user_id !== principal.userId) {
        throw new ApiError(403, 'FORBIDDEN', 'You may only create payment links for your own orders.');
      }
    }
    authoritativeAmountVnd = Number(paymentRow.amount_vnd);
    if (parsed.data.amountVnd !== authoritativeAmountVnd) {
      throw new ApiError(409, 'PAYMENT_AMOUNT_MISMATCH', 'Requested amount does not match authoritative order total.');
    }
  }

  const result = await createPayOSPaymentLink(
    {
      orderCode: parsed.data.orderCode,
      amount: authoritativeAmountVnd,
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

  const audit = buildAuditEvent({
    principal,
    action: 'PAYOS_PAYMENT_LINK_CREATED',
    targetType: 'payment',
    targetId: String(parsed.data.orderCode),
    ip,
    metadata: { amountVnd: authoritativeAmountVnd },
  });

  sendJson(res, 201, {
    ok: true,
    correlationId,
    payment: result,
    auditRecorded: Boolean(audit.createdAt),
  });
});
