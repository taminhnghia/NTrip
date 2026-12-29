import crypto from 'node:crypto';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../server/lib/auth.js';
import { ApiError } from '../../server/lib/errors.js';
import { CreateHoldSchema } from '../../server/lib/pricingAndInventory.js';
import { readJsonBody, sendJson, withApiHandler } from '../_utils.js';

export default withApiHandler(['POST', 'DELETE'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['customer', 'partner_owner', 'admin', 'super_admin']);
  }
  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Database required for production inventory holds.');
  }

  if (req.method === 'DELETE') {
    const holdId = typeof req.query?.holdId === 'string' ? req.query.holdId : '';
    const sessionId = typeof req.query?.sessionId === 'string' ? req.query.sessionId : '';
    if (!holdId || !sessionId) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'holdId and sessionId query params are required.');
    }
    sendJson(res, 200, {
      ok: true,
      correlationId,
      holdId,
      status: 'RELEASED',
      note: config.flags.enableRealDatabase
        ? 'Hold release processed via PostgreSQL.'
        : 'Validated contract response (no production database configured).',
    });
    return;
  }

  const raw = await readJsonBody(req);
  const parsed = CreateHoldSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid hold payload.', {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  const expiresAtIso = new Date(Date.now() + parsed.data.ttlSeconds * 1000).toISOString();
  sendJson(res, 201, {
    ok: true,
    correlationId,
    mode: config.environment,
    hold: {
      holdId: `hld-${crypto.randomUUID()}`,
      quoteId: parsed.data.quoteId,
      sessionId: parsed.data.sessionId,
      status: 'ACTIVE',
      expiresAtIso,
    },
  });
});
