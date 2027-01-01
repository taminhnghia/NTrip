/**
 * NTRIP V8.5 UNIFIED — Server-Backed Business Local OS & Multi-Service Booking API
 *
 * Security & Integrity Guarantees:
 * - Fail-closed authentication (401 when unauthenticated, 503 when DB unconfigured)
 * - Strict RBAC & tenant isolation (cross-org / cross-customer reads & mutations denied 403)
 * - Never trusts client-supplied `dataProvenance`, `role`, or `paymentStatus`
 * - Multi-service bookings (room, table, spa, staff, vehicle, tour, workshop, menu) execute
 *   atomically via `ntrip_bos_create_booking_atomic` with FOR UPDATE overlap locking
 * - Booking lifecycle transitions execute atomically via `ntrip_bos_transition_booking_atomic`
 *   and write append-only ledger & audit entries on reconciliation
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import { readJsonBody, sendJson, withApiHandler } from '../_utils.js';
import {
  assertAuthorized,
  assertTenantAccess,
  buildAuditEvent,
  resolveRequestPrincipal,
  type AuthenticatedPrincipal,
} from '../../server/lib/auth.js';
import { ApiError } from '../../server/lib/errors.js';
import { createSupabaseAdminClient } from '../../server/lib/supabaseDb.js';

const SERVICE_KINDS = [
  'ROOM',
  'TABLE',
  'SPA_ROOM',
  'STAFF',
  'VEHICLE',
  'TOUR',
  'WORKSHOP',
  'MENU_ITEM',
] as const;

const BOOKING_STATUSES = [
  'REQUESTED',
  'CONFIRMED',
  'CHECKED_IN',
  'IN_SERVICE',
  'COMPLETED',
  'RECONCILED',
  'CANCELLED',
] as const;

const BookingItemSchema = z.object({
  resourceId: z.string().uuid().optional().nullable(),
  serviceKind: z.enum(SERVICE_KINDS),
  title: z.string().trim().min(1).max(160),
  startAt: z.string().datetime().optional().nullable(),
  endAt: z.string().datetime().optional().nullable(),
  quantity: z.number().int().min(1).max(100),
  unitPriceVnd: z.number().int().min(0).max(500_000_000),
});

const CreateBookingActionSchema = z.object({
  action: z.literal('create_booking'),
  organizationId: z.string().uuid(),
  branchId: z.string().uuid(),
  customerName: z.string().trim().min(2).max(120),
  customerContact: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
  items: z.array(BookingItemSchema).min(1).max(20),
});

const TransitionBookingActionSchema = z.object({
  action: z.literal('transition_booking'),
  organizationId: z.string().uuid(),
  bookingId: z.string().uuid(),
  nextStatus: z.enum(BOOKING_STATUSES),
  note: z.string().trim().max(300).optional().nullable(),
});

const CreateKitchenTicketActionSchema = z.object({
  action: z.literal('create_kitchen_ticket'),
  organizationId: z.string().uuid(),
  branchId: z.string().uuid(),
  bookingId: z.string().uuid().optional().nullable(),
  tableCode: z.string().trim().min(1).max(40),
  channel: z.enum(['DINE_IN', 'QR_ORDER', 'TAKEAWAY']),
  itemsSummary: z.string().trim().min(1).max(400),
  totalVnd: z.number().int().min(0).max(200_000_000),
  idempotencyKey: z.string().trim().min(8).max(120),
});

const PostLedgerActionSchema = z.object({
  action: z.literal('post_ledger'),
  organizationId: z.string().uuid(),
  branchId: z.string().uuid(),
  bookingId: z.string().uuid().optional().nullable(),
  source: z.enum(['PMS_FOLIO', 'POS_ORDER', 'FLEET_RENTAL', 'MULTI_BOOKING']),
  description: z.string().trim().min(2).max(240),
  amountVnd: z.number().int().min(1).max(500_000_000),
  idempotencyKey: z.string().trim().min(8).max(120),
});

const BusinessOsMutationSchema = z.discriminatedUnion('action', [
  CreateBookingActionSchema,
  TransitionBookingActionSchema,
  CreateKitchenTicketActionSchema,
  PostLedgerActionSchema,
]);

function resolveServerProvenance(config: { isProduction: boolean; allowDemoData: boolean; flags: { enableRealPayments: boolean } }) {
  if (config.isProduction) {
    return config.flags.enableRealPayments ? 'COMMERCIAL' : 'LIVE_PILOT';
  }
  return config.allowDemoData ? 'SYNTHETIC_EXPERIENCE' : 'LIVE_PILOT';
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function assertOrgAccess(principal: AuthenticatedPrincipal, organizationId: string, allowCustomerSelf = false) {
  if (principal.role === 'admin' || principal.role === 'super_admin' || principal.role === 'finance') return;
  if (principal.organizationIds.includes(organizationId)) return;
  if (allowCustomerSelf) return;
  throw new ApiError(403, 'FORBIDDEN', 'Cross-organization access denied.');
}

function getQueryParam(reqUrl: string | undefined, key: string): string | null {
  if (!reqUrl) return null;
  try {
    const parsed = new URL(reqUrl, 'https://ntrip.asia');
    return parsed.searchParams.get(key);
  } catch {
    return null;
  }
}

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId, ip }) => {
  const principal = await resolveRequestPrincipal(req.headers, config);
  if (!principal) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required for Business OS.');
  }

  if (!config.flags.enableRealDatabase || !config.supabase.url || !config.supabase.serviceRoleKey) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Supabase database is not configured for server-backed Business OS.'
    );
  }

  const db = createSupabaseAdminClient(config);
  const provenance = resolveServerProvenance(config);

  if (req.method === 'GET') {
    const orgId = getQueryParam(req.url, 'orgId');
    const isAdmin = principal.role === 'admin' || principal.role === 'super_admin' || principal.role === 'finance';
    const isPartner = principal.role === 'partner_owner' || principal.role === 'partner_staff';

    if (orgId) {
      if (!isUuid(orgId)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid orgId UUID.');
      }
      if (!isAdmin) {
        assertTenantAccess(principal, null, orgId);
      }
    } else if (!isAdmin && !isPartner && principal.role !== 'customer' && principal.role !== 'creator') {
      throw new ApiError(403, 'FORBIDDEN', 'Insufficient permissions.');
    }

    const filter: Record<string, string> = {};
    if (orgId) {
      filter.organization_id = orgId;
    } else if (!isAdmin) {
      if (isPartner && principal.organizationIds.length > 0) {
        filter.organization_id = principal.organizationIds[0];
      } else {
        filter.customer_user_id = principal.userId;
      }
    }

    const isOrgScopedOperator = isAdmin || (isPartner && Boolean(filter.organization_id));

    const [bookings, resources, kitchenTickets, ledgerEntries] = await Promise.all([
      db.selectMany<Record<string, unknown>>('ntrip_bos_bookings', filter, {
        limit: 100,
        order: 'created_at.desc',
      }),
      isOrgScopedOperator
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_resources',
            filter.organization_id ? { organization_id: filter.organization_id } : {},
            { limit: 150, order: 'created_at.asc' }
          )
        : Promise.resolve([]),
      isOrgScopedOperator
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_kitchen_tickets',
            filter.organization_id ? { organization_id: filter.organization_id } : {},
            { limit: 100, order: 'created_at.desc' }
          )
        : Promise.resolve([]),
      isOrgScopedOperator
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_ledger_entries',
            filter.organization_id ? { organization_id: filter.organization_id } : {},
            { limit: 100, order: 'created_at.desc' }
          )
        : Promise.resolve([]),
    ]);

    sendJson(res, 200, {
      ok: true,
      correlationId,
      dataSource: 'supabase_live',
      provenance,
      actorRole: principal.role,
      bookings,
      resources,
      kitchenTickets,
      ledgerEntries,
      syncedAt: new Date().toISOString(),
    });
    return;
  }

  // POST mutations
  const rawBody = await readJsonBody(req);
  const parsed = BusinessOsMutationSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid Business OS payload.', {
      issues: parsed.error.issues.slice(0, 6).map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  const input = parsed.data;

  if (input.action === 'create_booking') {
    // Validate any timed items strictly have endAt > startAt
    for (const item of input.items) {
      if ((item.startAt && !item.endAt) || (!item.startAt && item.endAt)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Both startAt and endAt must be supplied together.');
      }
      if (item.startAt && item.endAt && Date.parse(item.endAt) <= Date.parse(item.startAt)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'endAt must be strictly after startAt.');
      }
    }

    assertOrgAccess(principal, input.organizationId, true);

    const bookingRef = `NTR-BOS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const qrToken = crypto.randomBytes(16).toString('hex');

    const result = await db.callRpc<Record<string, unknown>>('ntrip_bos_create_booking_atomic', {
      p_organization_id: input.organizationId,
      p_branch_id: input.branchId,
      p_customer_user_id: principal.userId,
      p_customer_name: input.customerName,
      p_customer_contact: input.customerContact ?? null,
      p_booking_ref: bookingRef,
      p_idempotency_key: input.idempotencyKey,
      p_qr_token: qrToken,
      p_data_provenance: provenance,
      p_notes: input.notes ?? null,
      p_actor_user_id: principal.userId,
      p_actor_role: principal.role,
      p_items: input.items,
    });

    const audit = buildAuditEvent({
      principal,
      action: 'BOS_BOOKING_CREATED',
      targetType: 'ntrip_bos_bookings',
      targetId: String(result.bookingId ?? bookingRef),
      ip,
      metadata: { provenance, itemCount: input.items.length, duplicate: Boolean(result.duplicate) },
    });

    sendJson(res, result.duplicate ? 200 : 201, {
      ok: true,
      correlationId,
      provenance,
      result,
      auditAction: audit.action,
    });
    return;
  }

  if (input.action === 'transition_booking') {
    assertAuthorized(principal, ['partner_staff', 'partner_owner', 'finance', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);

    const result = await db.callRpc<Record<string, unknown>>('ntrip_bos_transition_booking_atomic', {
      p_booking_id: input.bookingId,
      p_organization_id: input.organizationId,
      p_next_status: input.nextStatus,
      p_actor_user_id: principal.userId,
      p_actor_role: principal.role,
      p_note: input.note ?? null,
    });

    sendJson(res, 200, {
      ok: true,
      correlationId,
      provenance,
      result,
    });
    return;
  }

  if (input.action === 'create_kitchen_ticket') {
    assertAuthorized(principal, ['partner_staff', 'partner_owner', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);

    const row = await db.insertRow<Record<string, unknown>>('ntrip_bos_kitchen_tickets', {
      organization_id: input.organizationId,
      branch_id: input.branchId,
      booking_id: input.bookingId ?? null,
      table_code: input.tableCode,
      channel: input.channel,
      items_summary: input.itemsSummary,
      total_vnd: input.totalVnd,
      status: 'NEW',
      idempotency_key: input.idempotencyKey,
      data_provenance: provenance,
    });

    sendJson(res, 201, { ok: true, correlationId, provenance, ticket: row });
    return;
  }

  // post_ledger
  assertAuthorized(principal, ['partner_owner', 'finance', 'admin', 'super_admin']);
  assertOrgAccess(principal, input.organizationId, false);

  const entry = await db.insertRow<Record<string, unknown>>('ntrip_bos_ledger_entries', {
    organization_id: input.organizationId,
    branch_id: input.branchId,
    booking_id: input.bookingId ?? null,
    source: input.source,
    description: input.description,
    amount_vnd: input.amountVnd,
    idempotency_key: input.idempotencyKey,
    actor_user_id: principal.userId,
    data_provenance: provenance,
  });

  sendJson(res, 201, { ok: true, correlationId, provenance, entry });
});
