/**
 * NTrip V9.0 — Server-Side Voucher / E-Ticket Signature Verification Endpoint
 * - Uses existing VOUCHER_SIGNING_SECRET strictly on the backend (never exposed to client).
 * - Enforces Partner / Admin RBAC in PRODUCTION or whenever ENABLE_REAL_AUTH=true.
 * - Uses timing-safe HMAC-SHA256 verification via verifyVoucherToken().
 */

import { z } from 'zod';
import {
  assertAuthorized,
  extractBearerToken,
  verifySupabaseBearerToken,
} from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { verifyVoucherToken } from '../../../server/lib/pricingAndInventory.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const VerifyVoucherSchema = z.object({
  bookingRef: z.string().trim().min(5).max(64),
  amountVnd: z.number().int().min(0).max(500_000_000),
  token: z.string().trim().min(16).max(128),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.isProduction) {
    const bearer = extractBearerToken(req.headers.authorization);
    const principal = bearer ? await verifySupabaseBearerToken(bearer, config) : null;
    assertAuthorized(principal, ['partner_owner', 'partner_staff', 'support', 'finance', 'admin', 'super_admin']);
  }

  if (config.isProduction && !config.security.voucherSigningSecret) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Voucher signing secret is not configured in production.');
  }

  const raw = await readJsonBody(req);
  const parsed = VerifyVoucherSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid voucher verification payload.');
  }

  const valid = verifyVoucherToken(
    parsed.data.bookingRef,
    parsed.data.amountVnd,
    parsed.data.token,
    config.security.voucherSigningSecret
  );

  sendJson(res, valid ? 200 : 400, {
    ok: valid,
    correlationId,
    bookingRef: parsed.data.bookingRef,
    signatureValid: valid,
    note: valid
      ? 'Voucher signature verified server-side.'
      : 'Invalid or tampered voucher token.',
  });
});
