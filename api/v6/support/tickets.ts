import crypto from 'node:crypto';
import { z } from 'zod';
import {
  assertAuthorized,
  extractBearerToken,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { createSupabaseAdminClient, type SupabaseSupportTicketRow } from '../../../server/lib/supabaseDb.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const CreateTicketSchema = z.object({
  category: z.enum(['booking', 'payment_dispute', 'refund_inquiry', 'provider_complaint', 'account', 'general']),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  bookingRef: z.string().trim().max(64).optional(),
  subject: z.string().trim().min(4).max(160),
  description: z.string().trim().min(10).max(2000),
});

const PatchTicketSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('reply'),
    ticketId: z.string().uuid(),
    body: z.string().trim().min(2).max(2000),
  }),
  z.object({
    action: z.literal('update'),
    ticketId: z.string().uuid(),
    newStatus: z.enum(['OPEN', 'IN_REVIEW', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED']).optional(),
    assignedAdminId: z.string().uuid().optional(),
    resolutionNote: z.string().trim().max(1000).optional(),
  }),
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPrivilegedSupport(role: string): boolean {
  return role === 'support' || role === 'admin' || role === 'super_admin';
}

export default withApiHandler(['GET', 'POST', 'PATCH'], async ({ req, res, config, correlationId }) => {
  let principal: AuthenticatedPrincipal | null = null;
  if (config.flags.enableRealAuth || config.flags.enableRealDatabase || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    principal = token ? await verifySupabaseBearerToken(token, config) : null;
    principal = assertAuthorized(principal, ['customer', 'partner_owner', 'support', 'admin', 'super_admin']);
  }

  // Fail closed in PRODUCTION if PostgreSQL is not configured
  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Support ticket persistence requires configured PostgreSQL.');
  }

  // GET — List tickets (paginated) or fetch ticket detail with messages & audit history
  if (req.method === 'GET') {
    if (!config.flags.enableRealDatabase || !principal) {
      sendJson(res, 200, {
        ok: true,
        correlationId,
        dataScope: 'DEMO_CLIENT_LOCAL',
        persistedToDatabase: false,
        tickets: [],
        pagination: { limit: 25, offset: 0, returned: 0 },
      });
      return;
    }

    const db = createSupabaseAdminClient(config);
    const ticketId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';

    if (ticketId) {
      if (!UUID_REGEX.test(ticketId)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid ticket id format.');
      }
      const ticket = await db.selectOne<SupabaseSupportTicketRow>('ntrip_support_tickets', { id: ticketId });
      if (!ticket) {
        throw new ApiError(404, 'NOT_FOUND', 'Support ticket not found.');
      }
      if (!isPrivilegedSupport(principal.role) && ticket.user_id !== principal.userId) {
        throw new ApiError(403, 'FORBIDDEN', 'You may only view your own support tickets.');
      }
      const [messages, history] = await Promise.all([
        db.selectMany<Record<string, unknown>>('ntrip_support_messages', { ticket_id: ticketId }, { order: 'created_at.asc', limit: 200 }),
        db.selectMany<Record<string, unknown>>('ntrip_support_ticket_history', { ticket_id: ticketId }, { order: 'created_at.asc', limit: 200 }),
      ]);
      sendJson(res, 200, {
        ok: true,
        correlationId,
        dataScope: 'POSTGRESQL',
        persistedToDatabase: true,
        ticket,
        messages,
        history,
      });
      return;
    }

    const rawLimit = Number(typeof req.query?.limit === 'string' ? req.query.limit : 25);
    const rawOffset = Number(typeof req.query?.offset === 'string' ? req.query.offset : 0);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.floor(rawLimit), 100)) : 25;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const statusFilter = typeof req.query?.status === 'string' ? req.query.status.trim() : '';

    const filters: Record<string, string> = {};
    if (!isPrivilegedSupport(principal.role)) {
      filters.user_id = principal.userId;
    }
    if (statusFilter && ['OPEN', 'IN_REVIEW', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'].includes(statusFilter)) {
      filters.status = statusFilter;
    }

    const tickets = await db.selectMany<SupabaseSupportTicketRow>('ntrip_support_tickets', filters, {
      limit,
      offset,
      order: 'created_at.desc',
    });
    sendJson(res, 200, {
      ok: true,
      correlationId,
      dataScope: 'POSTGRESQL',
      persistedToDatabase: true,
      tickets,
      pagination: { limit, offset, returned: tickets.length },
    });
    return;
  }

  // PATCH — Reply, status transition, agent assignment, or resolution (DB-backed only)
  if (req.method === 'PATCH') {
    if (!config.flags.enableRealDatabase || !principal) {
      throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Ticket updates require configured PostgreSQL and authentication.');
    }
    const raw = await readJsonBody(req);
    const parsed = PatchTicketSchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid support ticket update payload.');
    }
    const db = createSupabaseAdminClient(config);

    if (parsed.data.action === 'reply') {
      const result = await db.replySupportTicketAtomic({
        ticketId: parsed.data.ticketId,
        actorUserId: principal.userId,
        actorRole: principal.role,
        body: parsed.data.body,
      });
      sendJson(res, 200, { ok: true, correlationId, persistedToDatabase: true, reply: result });
      return;
    }

    if (!isPrivilegedSupport(principal.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Only support staff or administrators may update ticket status or assignment.');
    }
    const updated = await db.updateSupportTicketAtomic({
      ticketId: parsed.data.ticketId,
      actorUserId: principal.userId,
      actorRole: principal.role,
      newStatus: parsed.data.newStatus,
      assignedAdminId: parsed.data.assignedAdminId,
      resolutionNote: parsed.data.resolutionNote,
    });
    sendJson(res, 200, { ok: true, correlationId, persistedToDatabase: true, ticket: updated });
    return;
  }

  // POST — Create support ticket
  const raw = await readJsonBody(req);
  const parsed = CreateTicketSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid support ticket payload.');
  }

  if (config.flags.enableRealDatabase && principal) {
    const db = createSupabaseAdminClient(config);
    const created = await db.createSupportTicketAtomic({
      userId: principal.userId,
      actorRole: principal.role,
      category: parsed.data.category,
      priority: parsed.data.priority,
      subject: parsed.data.subject,
      description: parsed.data.description,
      bookingRef: parsed.data.bookingRef ?? null,
    });
    // persistedToDatabase is true ONLY after the atomic PostgreSQL RPC succeeds
    sendJson(res, 201, {
      ok: true,
      correlationId,
      dataScope: 'POSTGRESQL',
      persistedToDatabase: true,
      ticket: created,
    });
    return;
  }

  // PUBLIC_DEMO mode: clearly label non-persisted client simulation (never fake DB persistence)
  const ticketNumber = `NTR-SUP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  sendJson(res, 201, {
    ok: true,
    correlationId,
    dataScope: 'DEMO_CLIENT_LOCAL',
    persistedToDatabase: false,
    ticket: {
      ticketNumber,
      ...parsed.data,
      status: 'OPEN',
      createdAtIso: new Date().toISOString(),
    },
  });
});
