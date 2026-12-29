import { z } from 'zod';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { evaluateMarketingDispatch, MARKETING_TRIGGERS } from '../../../server/lib/v6Commercial.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const PreviewMarketingSchema = z.object({
  campaignId: z.string().trim().min(2).max(80),
  trigger: z.enum(MARKETING_TRIGGERS),
  userId: z.string().trim().min(1).max(80),
  channel: z.enum(['email', 'in_app']),
  consentGranted: z.boolean(),
  unsubscribed: z.boolean().default(false),
  alreadySentKeys: z.array(z.string()).default([]),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin']);
  }

  const raw = await readJsonBody(req);
  const parsed = PreviewMarketingSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid marketing dispatch preview payload.');
  }

  const evaluation = evaluateMarketingDispatch({
    campaignId: parsed.data.campaignId,
    userId: parsed.data.userId,
    channel: parsed.data.channel,
    consentGranted: parsed.data.consentGranted,
    unsubscribed: parsed.data.unsubscribed,
    alreadySentKeys: new Set(parsed.data.alreadySentKeys),
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    deliveryMode: config.flags.enableRealEmail ? 'LIVE_READY' : 'SIMULATED_DRY_RUN',
    trigger: parsed.data.trigger,
    ...evaluation,
  });
});
