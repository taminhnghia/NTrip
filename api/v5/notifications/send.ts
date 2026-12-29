import { z } from 'zod';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken, type AuthenticatedPrincipal } from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { EMAIL_TEMPLATES, sendTransactionalEmail } from '../../../server/lib/email.js';
import { createSupabaseAdminClient } from '../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const SendNotificationSchema = z.object({
  to: z.string().email().max(180),
  template: z.enum(EMAIL_TEMPLATES as unknown as [string, ...string[]]),
  locale: z.enum(['vi', 'en', 'zh', 'ja']).default('vi'),
  variables: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  // Require authenticated privileged role when real email sending is enabled to prevent open relay abuse.
  let principal: AuthenticatedPrincipal | null = null;
  if (config.flags.enableRealEmail || config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['partner_owner', 'support', 'finance', 'admin', 'super_admin']);
  }

  const raw = await readJsonBody(req);
  const parsed = SendNotificationSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid notification payload.');
  }
  const result = await sendTransactionalEmail(
    {
      to: parsed.data.to,
      template: parsed.data.template as (typeof EMAIL_TEMPLATES)[number],
      locale: parsed.data.locale,
      variables: parsed.data.variables,
      idempotencyKey: parsed.data.idempotencyKey,
    },
    config
  );

  let loggedToDatabase = false;
  if (config.flags.enableRealDatabase) {
    const db = createSupabaseAdminClient(config);
    await db.insertRow('ntrip_email_deliveries', {
      user_id: principal?.userId ?? null,
      template_key: result.template,
      recipient_masked: result.recipientMasked,
      locale: parsed.data.locale,
      delivery_status: result.deliveryStatus,
      provider_event_status: result.providerEventStatus,
      provider_message_id: result.messageId ?? null,
      idempotency_key: parsed.data.idempotencyKey ?? null,
      attempts: 1,
      error_code: result.ok ? null : 'PROVIDER_SEND_FAILED',
    });
    loggedToDatabase = true;
  }

  sendJson(res, result.ok ? 200 : 502, {
    ok: result.ok,
    correlationId,
    loggedToDatabase,
    notification: result,
  });
});
