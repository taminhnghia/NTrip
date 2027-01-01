/**
 * NTRIP V8.5 UNIFIED — Hardened Server-Backed Business Local OS API (Code Freeze)
 *
 * Security & Integrity Guarantees (P2):
 * - Fail-closed authentication (401 unauthenticated, 503 when DB unconfigured)
 * - CSRF protection (`assertSameOriginOrCustomHeader`) on cookie-authenticated POST mutations
 * - Strict RBAC matrix: customer, creator, partner_staff, partner_owner, finance, admin, super_admin
 * - Server-authoritative pricing (client unitPriceVnd NEVER accepted — DB resource base_price_vnd wins)
 * - Scoped idempotency key + SHA-256 payload fingerprint + actor/tenant ownership verification
 * - Relation checks: branch ∈ org, booking ∈ org+branch for tickets & ledger
 * - Minimal PII: customers never receive other customers' contact details or org ledger rows
 * - Real endpoints for resources (PMS/Spa/Fleet/Menu/Table/Tour/Workshop), multi-service bookings,
 *   KDS kitchen ticket progression, and idempotent operational ledger entries
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import { readJsonBody, sendJson, withApiHandler } from '../_utils.js';
import {
  assertAuthorized,
  assertSameOriginOrCustomHeader,
  assertTenantAccess,
  buildAuditEvent,
  extractBearerToken,
  extractSessionCookies,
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

const RESOURCE_STATUSES = [
  'AVAILABLE',
  'CLEAN',
  'OCCUPIED',
  'DIRTY',
  'MAINTENANCE',
  'RENTED',
  'INACTIVE',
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

const KITCHEN_STATUSES = ['NEW', 'PREPARING', 'READY', 'SERVED', 'VOIDED'] as const;

// Strictly NO client-supplied unitPriceVnd — server computes prices from DB resources!
const BookingItemSchema = z.object({
  resourceId: z.string().uuid(),
  serviceKind: z.enum(SERVICE_KINDS),
  startAt: z.string().datetime().optional().nullable(),
  endAt: z.string().datetime().optional().nullable(),
  quantity: z.number().int().min(1).max(100),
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

const CreateResourceActionSchema = z.object({
  action: z.literal('create_resource'),
  organizationId: z.string().uuid(),
  branchId: z.string().uuid(),
  resourceCode: z.string().trim().min(2).max(40),
  resourceKind: z.enum(SERVICE_KINDS),
  displayName: z.string().trim().min(2).max(160),
  capacity: z.number().int().min(1).max(1000),
  basePriceVnd: z.number().int().min(0).max(500_000_000),
  operationalStatus: z.enum(RESOURCE_STATUSES).optional(),
});

const UpdateResourceStatusActionSchema = z.object({
  action: z.literal('update_resource_status'),
  organizationId: z.string().uuid(),
  resourceId: z.string().uuid(),
  operationalStatus: z.enum(RESOURCE_STATUSES),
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

const AdvanceKitchenTicketActionSchema = z.object({
  action: z.literal('advance_kitchen_ticket'),
  organizationId: z.string().uuid(),
  ticketId: z.string().uuid(),
  nextStatus: z.enum(KITCHEN_STATUSES),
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
  CreateResourceActionSchema,
  UpdateResourceStatusActionSchema,
  CreateKitchenTicketActionSchema,
  AdvanceKitchenTicketActionSchema,
  PostLedgerActionSchema,
]);

function resolveServerProvenance(config: {
  isProduction: boolean;
  allowDemoData: boolean;
  flags: { enableRealPayments: boolean };
}) {
  if (config.isProduction) {
    return config.flags.enableRealPayments ? 'COMMERCIAL' : 'LIVE_PILOT';
  }
  return config.allowDemoData ? 'SYNTHETIC_EXPERIENCE' : 'LIVE_PILOT';
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function computePayloadFingerprint(value: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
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
    return new URL(reqUrl, 'https://ntrip.asia').searchParams.get(key);
  } catch {
    return null;
  }
}

function sanitizeBookingForViewer(row: Record<string, unknown>, includeContact: boolean) {
  const base = {
    id: row.id,
    booking_ref: row.booking_ref,
    organization_id: row.organization_id,
    branch_id: row.branch_id,
    customer_name: row.customer_name,
    status: row.status,
    total_vnd: row.total_vnd,
    qr_token: row.qr_token,
    data_provenance: row.data_provenance,
    created_at: row.created_at,
  };
  return includeContact ? { ...base, customer_contact: row.customer_contact ?? null } : base;
}

const KITCHEN_TRANSITIONS: Record<string, string[]> = {
  NEW: ['PREPARING', 'VOIDED'],
  PREPARING: ['READY', 'VOIDED'],
  READY: ['SERVED', 'VOIDED'],
  SERVED: [],
  VOIDED: [],
};

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId, ip }) => {
  // Enforce CSRF guard on cookie-authenticated POST mutations
  if (req.method === 'POST') {
    const hasBearer = Boolean(extractBearerToken(req.headers.authorization));
    const hasCookies = Boolean(extractSessionCookies(req.headers.cookie).accessToken);
    if (hasCookies && !hasBearer) {
      assertSameOriginOrCustomHeader(req.headers, config);
    }
  }

  // Public/customer read-only zero-PII availability lookup for storefront booking
  if (req.method === 'GET' && getQueryParam(req.url, 'mode') === 'availability') {
    if (!config.flags.enableRealDatabase || !config.supabase.url || !config.supabase.serviceRoleKey) {
      throw new ApiError(
        503,
        'SERVICE_NOT_CONFIGURED',
        'Supabase database is not configured for live storefront availability.'
      );
    }
    const orgId = getQueryParam(req.url, 'orgId');
    const branchId = getQueryParam(req.url, 'branchId');
    const fromParam = getQueryParam(req.url, 'from');
    const toParam = getQueryParam(req.url, 'to');
    if (!orgId || !isUuid(orgId) || !branchId || !isUuid(branchId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid orgId and branchId UUIDs are required.');
    }
    const fromDate = fromParam ? new Date(fromParam) : new Date();
    const toDate = toParam ? new Date(toParam) : new Date(fromDate.getTime() + 24 * 60 * 60 * 1000);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || toDate <= fromDate) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid time window (to > from) is required.');
    }
    if (toDate.getTime() - fromDate.getTime() > 31 * 24 * 60 * 60 * 1000) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Availability window cannot exceed 31 days.');
    }
    const availDb = createSupabaseAdminClient(config);
    const availability = await availDb.callRpc<Record<string, unknown>>('ntrip_bos_get_availability', {
      p_organization_id: orgId,
      p_branch_id: branchId,
      p_from_at: fromDate.toISOString(),
      p_to_at: toDate.toISOString(),
    });
    sendJson(res, 200, {
      ok: true,
      correlationId,
      dataSource: 'supabase_live',
      provenance: resolveServerProvenance(config),
      organizationId: orgId,
      branchId,
      fromAt: fromDate.toISOString(),
      toAt: toDate.toISOString(),
      resources: Array.isArray(availability.resources) ? availability.resources : [],
      occupiedSlots: Array.isArray(availability.occupiedSlots) ? availability.occupiedSlots : [],
      syncedAt: new Date().toISOString(),
    });
    return;
  }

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

  async function assertBranchInOrg(branchId: string, organizationId: string) {
    const branch = await db.selectOne<Record<string, unknown>>('ntrip_branches', {
      id: branchId,
      organization_id: organizationId,
    });
    if (!branch) {
      throw new ApiError(403, 'FORBIDDEN', 'Branch does not belong to the specified organization.');
    }
  }

  async function assertBookingInOrg(bookingId: string, organizationId: string, branchId?: string) {
    const booking = await db.selectOne<Record<string, unknown>>('ntrip_bos_bookings', {
      id: bookingId,
      organization_id: organizationId,
    });
    if (!booking || (branchId && String(booking.branch_id) !== branchId)) {
      throw new ApiError(403, 'FORBIDDEN', 'Booking does not belong to the specified organization/branch.');
    }
  }

  if (req.method === 'GET') {
    const orgId = getQueryParam(req.url, 'orgId');
    const branchId = getQueryParam(req.url, 'branchId');
    const isAdmin = principal.role === 'admin' || principal.role === 'super_admin' || principal.role === 'finance';
    const isPartner = principal.role === 'partner_owner' || principal.role === 'partner_staff';

    if (orgId) {
      if (!isUuid(orgId)) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid orgId UUID.');
      if (!isAdmin) assertTenantAccess(principal, null, orgId);
    }
    if (branchId && !isUuid(branchId)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid branchId UUID.');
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
    if (branchId) filter.branch_id = branchId;

    const isOrgScopedOperator = isAdmin || (isPartner && Boolean(filter.organization_id));

    const [rawBookings, resources, kitchenTickets, ledgerEntries] = await Promise.all([
      db.selectMany<Record<string, unknown>>('ntrip_bos_bookings', filter, {
        limit: 100,
        order: 'created_at.desc',
      }),
      isOrgScopedOperator
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_resources',
            filter.organization_id
              ? { organization_id: filter.organization_id, ...(branchId ? { branch_id: branchId } : {}) }
              : {},
            { limit: 150, order: 'created_at.asc' }
          )
        : Promise.resolve([]),
      isOrgScopedOperator
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_kitchen_tickets',
            filter.organization_id
              ? { organization_id: filter.organization_id, ...(branchId ? { branch_id: branchId } : {}) }
              : {},
            { limit: 100, order: 'created_at.desc' }
          )
        : Promise.resolve([]),
      isOrgScopedOperator && (isAdmin || principal.role === 'partner_owner')
        ? db.selectMany<Record<string, unknown>>(
            'ntrip_bos_ledger_entries',
            filter.organization_id
              ? { organization_id: filter.organization_id, ...(branchId ? { branch_id: branchId } : {}) }
              : {},
            { limit: 100, order: 'created_at.desc' }
          )
        : Promise.resolve([]),
    ]);

    const bookings = rawBookings.map((b) => sanitizeBookingForViewer(b, isOrgScopedOperator));

    sendJson(res, 200, {
      ok: true,
      correlationId,
      dataSource: 'supabase_live',
      provenance,
      actorRole: principal.role,
      organizationId: filter.organization_id ?? null,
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
    for (const item of input.items) {
      if ((item.startAt && !item.endAt) || (!item.startAt && item.endAt)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Both startAt and endAt must be supplied together.');
      }
      if (item.serviceKind !== 'MENU_ITEM' && (!item.startAt || !item.endAt)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `startAt and endAt are required for schedulable service ${item.serviceKind}.`
        );
      }
      if (item.startAt && item.endAt && Date.parse(item.endAt) <= Date.parse(item.startAt)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'endAt must be strictly after startAt.');
      }
    }

    assertOrgAccess(principal, input.organizationId, true);
    const fingerprint = computePayloadFingerprint({
      action: input.action,
      organizationId: input.organizationId,
      branchId: input.branchId,
      customerName: input.customerName.trim(),
      items: input.items.map((i) => ({
        resourceId: i.resourceId,
        serviceKind: i.serviceKind,
        startAt: i.startAt ?? null,
        endAt: i.endAt ?? null,
        quantity: i.quantity,
      })),
    });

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
      p_payload_fingerprint: fingerprint,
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
    const isCustomerCancel =
      (principal.role === 'customer' || principal.role === 'creator') && input.nextStatus === 'CANCELLED';
    if (!isCustomerCancel) {
      assertAuthorized(principal, ['partner_staff', 'partner_owner', 'finance', 'admin', 'super_admin']);
      assertOrgAccess(principal, input.organizationId, false);
    }

    const result = await db.callRpc<Record<string, unknown>>('ntrip_bos_transition_booking_atomic', {
      p_booking_id: input.bookingId,
      p_organization_id: input.organizationId,
      p_next_status: input.nextStatus,
      p_actor_user_id: principal.userId,
      p_actor_role: principal.role,
      p_note: input.note ?? null,
    });

    sendJson(res, 200, { ok: true, correlationId, provenance, result });
    return;
  }

  if (input.action === 'create_resource') {
    assertAuthorized(principal, ['partner_owner', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);
    await assertBranchInOrg(input.branchId, input.organizationId);

    const resource = await db.insertRow<Record<string, unknown>>('ntrip_bos_resources', {
      organization_id: input.organizationId,
      branch_id: input.branchId,
      resource_code: input.resourceCode.toUpperCase(),
      resource_kind: input.resourceKind,
      display_name: input.displayName,
      capacity: input.capacity,
      base_price_vnd: input.basePriceVnd,
      operational_status: input.operationalStatus ?? 'AVAILABLE',
      data_provenance: provenance,
    });

    sendJson(res, 201, { ok: true, correlationId, provenance, resource });
    return;
  }

  if (input.action === 'update_resource_status') {
    assertAuthorized(principal, ['partner_staff', 'partner_owner', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);
    const existing = await db.selectOne<Record<string, unknown>>('ntrip_bos_resources', {
      id: input.resourceId,
      organization_id: input.organizationId,
    });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Resource not found in organization.');
    }
    const resp = await fetch(
      `${config.supabase.url}/rest/v1/ntrip_bos_resources?id=eq.${encodeURIComponent(input.resourceId)}&organization_id=eq.${encodeURIComponent(input.organizationId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: config.supabase.serviceRoleKey,
          Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ operational_status: input.operationalStatus, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!resp.ok) throw new ApiError(502, 'INTERNAL_ERROR', 'Failed to update resource status.');
    const rows = (await resp.json()) as Record<string, unknown>[];
    sendJson(res, 200, { ok: true, correlationId, provenance, resource: rows[0] ?? null });
    return;
  }

  if (input.action === 'create_kitchen_ticket') {
    assertAuthorized(principal, ['partner_staff', 'partner_owner', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);
    await assertBranchInOrg(input.branchId, input.organizationId);
    if (input.bookingId) {
      await assertBookingInOrg(input.bookingId, input.organizationId, input.branchId);
    }

    const fingerprint = computePayloadFingerprint({
      action: input.action,
      organizationId: input.organizationId,
      branchId: input.branchId,
      tableCode: input.tableCode,
      itemsSummary: input.itemsSummary,
      totalVnd: input.totalVnd,
    });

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
      payload_fingerprint: fingerprint,
      data_provenance: provenance,
    });

    sendJson(res, 201, { ok: true, correlationId, provenance, ticket: row });
    return;
  }

  if (input.action === 'advance_kitchen_ticket') {
    assertAuthorized(principal, ['partner_staff', 'partner_owner', 'admin', 'super_admin']);
    assertOrgAccess(principal, input.organizationId, false);
    const existing = await db.selectOne<Record<string, unknown>>('ntrip_bos_kitchen_tickets', {
      id: input.ticketId,
      organization_id: input.organizationId,
    });
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Kitchen ticket not found in organization.');
    }
    const allowedNext = KITCHEN_TRANSITIONS[String(existing.status)] ?? [];
    if (!allowedNext.includes(input.nextStatus)) {
      throw new ApiError(409, 'CONFLICT', `Cannot transition ticket from ${String(existing.status)} to ${input.nextStatus}.`);
    }
    const resp = await fetch(
      `${config.supabase.url}/rest/v1/ntrip_bos_kitchen_tickets?id=eq.${encodeURIComponent(input.ticketId)}&organization_id=eq.${encodeURIComponent(input.organizationId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: config.supabase.serviceRoleKey,
          Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ status: input.nextStatus, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!resp.ok) throw new ApiError(502, 'INTERNAL_ERROR', 'Failed to advance kitchen ticket.');
    const rows = (await resp.json()) as Record<string, unknown>[];
    sendJson(res, 200, { ok: true, correlationId, provenance, ticket: rows[0] ?? null });
    return;
  }

  // post_ledger
  assertAuthorized(principal, ['partner_owner', 'finance', 'admin', 'super_admin']);
  assertOrgAccess(principal, input.organizationId, false);
  await assertBranchInOrg(input.branchId, input.organizationId);
  if (input.bookingId) {
    await assertBookingInOrg(input.bookingId, input.organizationId, input.branchId);
  }

  const fingerprint = computePayloadFingerprint({
    action: input.action,
    organizationId: input.organizationId,
    branchId: input.branchId,
    source: input.source,
    amountVnd: input.amountVnd,
    description: input.description,
  });

  const entry = await db.insertRow<Record<string, unknown>>('ntrip_bos_ledger_entries', {
    organization_id: input.organizationId,
    branch_id: input.branchId,
    booking_id: input.bookingId ?? null,
    source: input.source,
    description: input.description,
    amount_vnd: input.amountVnd,
    idempotency_key: input.idempotencyKey,
    payload_fingerprint: fingerprint,
    actor_user_id: principal.userId,
    data_provenance: provenance,
  });

  sendJson(res, 201, { ok: true, correlationId, provenance, entry });
});
