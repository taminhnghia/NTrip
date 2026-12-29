import crypto from 'node:crypto';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../server/lib/auth.js';
import { ApiError } from '../../server/lib/errors.js';
import { IssueQuoteSchema, computeAuthoritativeTotalsVnd } from '../../server/lib/pricingAndInventory.js';
import { readJsonBody, sendJson, withApiHandler } from '../_utils.js';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['customer', 'partner_owner', 'admin', 'super_admin']);
  }

  const raw = await readJsonBody(req);
  const parsed = IssueQuoteSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid quote payload.', {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Database required for production quote issuance.');
  }

  const totals = computeAuthoritativeTotalsVnd(parsed.data.items, parsed.data.discountVnd);
  const nowMs = Date.now();
  const quoteId = `qt-${crypto.randomUUID()}`;
  const expiresAtIso = new Date(nowMs + 15 * 60_000).toISOString();

  sendJson(res, 201, {
    ok: true,
    correlationId,
    mode: config.environment,
    authoritative: config.flags.enableRealDatabase,
    quote: {
      quoteId,
      sessionId: parsed.data.sessionId,
      checkoutIntentId: parsed.data.checkoutIntentId,
      currency: parsed.data.currency,
      guestCount: parsed.data.guestCount,
      ...totals,
      expiresAtIso,
      status: 'ISSUED',
    },
  });
});
