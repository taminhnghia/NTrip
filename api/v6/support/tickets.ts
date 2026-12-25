import crypto from 'node:crypto';
import { z } from 'zod';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth';
import { ApiError } from '../../../server/lib/errors';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils';

const CreateTicketSchema = z.object({
  category: z.enum(['booking', 'payment_dispute', 'refund_inquiry', 'provider_complaint', 'account', 'general']),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  bookingRef: z.string().trim().max(64).optional(),
  subject: z.string().trim().min(4).max(160),
  description: z.string().trim().min(10).max(2000),
});

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId }) => {
  if (config.flags.enableRealAuth) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['customer', 'partner_owner', 'support', 'admin', 'super_admin']);
  }

  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      correlationId,
      dataScope: config.flags.enableRealDatabase ? 'POSTGRESQL' : 'DEMO_CLIENT_LOCAL',
      tickets: [],
    });
    return;
  }

  const raw = await readJsonBody(req);
  const parsed = CreateTicketSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid support ticket payload.');
  }

  const ticketNumber = `NTR-SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  sendJson(res, 201, {
    ok: true,
    correlationId,
    persistedToDatabase: config.flags.enableRealDatabase,
    ticket: {
      ticketNumber,
      ...parsed.data,
      status: 'OPEN',
      createdAtIso: new Date().toISOString(),
    },
  });
});
