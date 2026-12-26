/**
 * NTrip V5.6 — Server-Side Supabase PostgREST & RPC Repository Layer
 * Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server (never bundled to frontend).
 * Parameterized query strings via URLSearchParams prevent filter injection.
 */

import type { ServerConfig } from '../../src/config/serverEnv.js';
import { ApiError } from './errors.js';

export interface SupabasePaymentRow {
  id: string;
  master_order_id: string;
  provider: 'payos' | 'demo_simulated';
  provider_order_code: number;
  amount_vnd: number;
  currency: 'VND';
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';
}

export interface SupabaseQuoteRow {
  id: string;
  session_id: string;
  final_payable_vnd: number;
  status: 'ISSUED' | 'CONVERTED' | 'EXPIRED' | 'INVALIDATED';
  expires_at: string;
}

export interface SupabaseOrderRow {
  id: string;
  booking_ref: string;
  user_id: string | null;
  order_status: string;
  payment_status: string;
  total_charges_vnd: number;
  total_collected_vnd: number;
}

export interface SupabaseSupportTicketRow {
  id: string;
  ticket_number: string;
  user_id: string;
  master_order_id: string | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  assigned_admin_id: string | null;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabasePromotionRow {
  id: string;
  code: string;
  discount_type: 'fixed_vnd' | 'percent_bps';
  discount_value: number;
  min_spend_vnd: number;
  max_discount_vnd: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

export function createSupabaseAdminClient(config: ServerConfig, fetchImpl: typeof fetch = fetch) {
  function assertConfigured() {
    if (!config.flags.enableRealDatabase || !config.supabase.url || !config.supabase.serviceRoleKey) {
      throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Supabase database is not configured.');
    }
  }

  function assertSafeIdent(name: string, label: string) {
    if (!/^[a-z_][a-z0-9_]*$/i.test(name)) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Invalid ${label}.`);
    }
  }

  function headers(extra?: Record<string, string>) {
    return {
      apikey: config.supabase.serviceRoleKey,
      Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...extra,
    };
  }

  async function selectMany<T>(
    table: string,
    filters: Record<string, string>,
    options?: { limit?: number; offset?: number; order?: string }
  ): Promise<T[]> {
    assertConfigured();
    assertSafeIdent(table, 'table name');
    const qs = new URLSearchParams({ select: '*' });
    for (const [col, val] of Object.entries(filters)) {
      assertSafeIdent(col, 'query column');
      qs.set(col, `eq.${val}`);
    }
    if (options?.order) {
      if (!/^[a-z_][a-z0-9_]*\.(asc|desc)$/i.test(options.order)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid sort order.');
      }
      qs.set('order', options.order);
    }
    const limit = Math.max(1, Math.min(options?.limit ?? 50, 200));
    const offset = Math.max(0, options?.offset ?? 0);
    qs.set('limit', String(limit));
    if (offset > 0) qs.set('offset', String(offset));

    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/${table}?${qs.toString()}`, {
      method: 'GET',
      headers: headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      throw new ApiError(502, 'INTERNAL_ERROR', `Supabase read failed (${resp.status}).`);
    }
    return (await resp.json()) as T[];
  }

  async function selectOne<T>(table: string, filters: Record<string, string>): Promise<T | null> {
    const rows = await selectMany<T>(table, filters, { limit: 1 });
    return rows[0] ?? null;
  }

  async function insertRow<T>(table: string, row: Record<string, unknown>): Promise<T> {
    assertConfigured();
    assertSafeIdent(table, 'table name');
    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/${table}`, {
      method: 'POST',
      headers: headers({ Prefer: 'return=representation' }),
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      if (resp.status === 409) {
        throw new ApiError(409, 'CONFLICT', 'Duplicate or conflicting database record.');
      }
      throw new ApiError(502, 'INTERNAL_ERROR', `Supabase insert failed (${resp.status}).`);
    }
    const rows = (await resp.json()) as T[];
    return rows[0];
  }

  async function callRpc<T>(fnName: string, params: Record<string, unknown>): Promise<T> {
    assertConfigured();
    assertSafeIdent(fnName, 'RPC function name');
    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      if (resp.status === 400 || resp.status === 409 || /BOOKING_|TICKET_|PROMO_|INSUFFICIENT_/.test(errText)) {
        const match = /(BOOKING_[A-Z_]+|TICKET_[A-Z_]+|PROMO_[A-Z_]+|INVALID_[A-Z_]+|INSUFFICIENT_[A-Z_]+)/.exec(errText);
        if (match) {
          const isForbidden =
            match[1].includes('OWNERSHIP') || match[1].includes('DENIED') || match[1].includes('INSUFFICIENT');
          const isNotFound = match[1].includes('NOT_FOUND');
          const status = isForbidden ? 403 : isNotFound ? 404 : 409;
          const code = isForbidden ? 'FORBIDDEN' : isNotFound ? 'NOT_FOUND' : 'CONFLICT';
          throw new ApiError(status, code, `Operation rejected: ${match[1]}.`, { dbCode: match[1] });
        }
      }
      throw new ApiError(502, 'INTERNAL_ERROR', `Supabase RPC ${fnName} failed (${resp.status}).`);
    }
    return (await resp.json()) as T;
  }

  return {
    getPaymentByOrderCode: (orderCode: number) =>
      selectOne<SupabasePaymentRow>('ntrip_payments', { provider_order_code: String(orderCode) }),
    getMasterOrderById: (masterOrderId: string) =>
      selectOne<SupabaseOrderRow>('ntrip_master_orders', { id: masterOrderId }),
    getMasterOrderByRef: (bookingRef: string) =>
      selectOne<SupabaseOrderRow>('ntrip_master_orders', { booking_ref: bookingRef }),
    getQuoteById: (quoteId: string) =>
      selectOne<SupabaseQuoteRow>('ntrip_quotes', { id: quoteId }),
    getActivePromotionByCode: (code: string) =>
      selectOne<SupabasePromotionRow>('ntrip_promotions', { code: code.trim().toUpperCase(), is_active: 'true' }),
    recordPaymentWebhook: (params: {
      idempotencyKey: string;
      orderCode: number;
      amountVnd: number;
      reference: string;
      signatureValid: boolean;
      payload: Record<string, unknown>;
    }) =>
      callRpc<{ duplicate: boolean; payment_status: string }>('ntrip_record_payment_webhook_atomic', {
        p_idempotency_key: params.idempotencyKey,
        p_order_code: params.orderCode,
        p_amount_vnd: params.amountVnd,
        p_reference: params.reference,
        p_signature_valid: params.signatureValid,
        p_payload: params.payload,
      }),
    createSupportTicketAtomic: (params: {
      userId: string;
      actorRole: string;
      category: string;
      priority: string;
      subject: string;
      description: string;
      bookingRef?: string | null;
    }) =>
      callRpc<Record<string, unknown>>('ntrip_create_support_ticket_atomic', {
        p_user_id: params.userId,
        p_actor_role: params.actorRole,
        p_category: params.category,
        p_priority: params.priority,
        p_subject: params.subject,
        p_description: params.description,
        p_booking_ref: params.bookingRef ?? null,
      }),
    replySupportTicketAtomic: (params: {
      ticketId: string;
      actorUserId: string;
      actorRole: string;
      body: string;
    }) =>
      callRpc<Record<string, unknown>>('ntrip_reply_support_ticket_atomic', {
        p_ticket_id: params.ticketId,
        p_actor_user_id: params.actorUserId,
        p_actor_role: params.actorRole,
        p_body: params.body,
      }),
    updateSupportTicketAtomic: (params: {
      ticketId: string;
      actorUserId: string;
      actorRole: string;
      newStatus?: string;
      assignedAdminId?: string;
      resolutionNote?: string;
    }) =>
      callRpc<Record<string, unknown>>('ntrip_update_support_ticket_atomic', {
        p_ticket_id: params.ticketId,
        p_actor_user_id: params.actorUserId,
        p_actor_role: params.actorRole,
        p_new_status: params.newStatus ?? null,
        p_assigned_admin_id: params.assignedAdminId ?? null,
        p_resolution_note: params.resolutionNote ?? null,
      }),
    cancelBookingAtomic: (params: {
      bookingRef: string;
      actorUserId: string;
      actorRole: string;
      reason: string;
      idempotencyKey: string;
    }) =>
      callRpc<{
        duplicate: boolean;
        bookingRef?: string;
        policyApplied?: string;
        collectedVnd?: number;
        refundId: string;
        refundVnd: number;
        refundStatus: string;
        customerEmail?: string;
        customerName?: string;
      }>('ntrip_cancel_booking_atomic', {
        p_booking_ref: params.bookingRef,
        p_actor_user_id: params.actorUserId,
        p_actor_role: params.actorRole,
        p_reason: params.reason,
        p_idempotency_key: params.idempotencyKey,
      }),
    reconcileUnappliedPayments: () =>
      callRpc<{ reconciledCount: number; checkedAtIso: string }>('ntrip_reconcile_unapplied_payments', {}),
    expireStaleHolds: () =>
      callRpc<number>('ntrip_expire_stale_holds', {}),
    claimBackgroundJob: (jobName: string, workerId: string, lockSeconds = 120) =>
      callRpc<{ claimed: boolean; runId?: string; reason?: string; retryCount?: number }>(
        'ntrip_claim_background_job_atomic',
        { p_job_name: jobName, p_worker_id: workerId, p_lock_seconds: lockSeconds }
      ),
    completeBackgroundJob: (params: {
      runId: string;
      jobName: string;
      succeeded: boolean;
      processedCount?: number;
      errorCode?: string | null;
    }) =>
      callRpc<{ status: string; deadLetter: boolean; retryCount?: number }>(
        'ntrip_complete_background_job_atomic',
        {
          p_run_id: params.runId,
          p_job_name: params.jobName,
          p_succeeded: params.succeeded,
          p_processed_count: params.processedCount ?? 0,
          p_error_code: params.errorCode ?? null,
        }
      ),
    checkPilotLimitsAtomic: (params: {
      orderTotalVnd: number;
      promoDiscountVnd: number;
      maxSingleVnd: number;
      maxDailyVnd: number;
      promoCapVnd: number;
    }) =>
      callRpc<{
        allowed: boolean;
        reason?: string;
        currentDailyVolumeVnd?: number;
        currentPromoSpendVnd?: number;
      }>('ntrip_check_pilot_limits_atomic', {
        p_order_total_vnd: params.orderTotalVnd,
        p_promo_discount_vnd: params.promoDiscountVnd,
        p_max_single_vnd: params.maxSingleVnd,
        p_max_daily_vnd: params.maxDailyVnd,
        p_promo_cap_vnd: params.promoCapVnd,
      }),
    createOrderWithPilotCheckAtomic: (params: {
      quoteId: string;
      holdId: string;
      sessionId: string;
      idempotencyKey: string;
      bookingRef: string;
      userId: string | null;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      voucherSignature: string;
      orderStatus: 'PENDING_PAYMENT' | 'CONFIRMED';
      pilotEnabled: boolean;
      maxSingleVnd: number;
      maxDailyVnd: number;
      promoCapVnd: number;
    }) =>
      callRpc<{
        duplicate: boolean;
        orderId: string;
        bookingRef: string;
        totalPayableVnd: number;
        orderStatus: string;
      }>('ntrip_create_order_with_pilot_check_atomic', {
        p_quote_id: params.quoteId,
        p_hold_id: params.holdId,
        p_session_id: params.sessionId,
        p_idempotency_key: params.idempotencyKey,
        p_booking_ref: params.bookingRef,
        p_user_id: params.userId,
        p_customer_name: params.customerName,
        p_customer_email: params.customerEmail,
        p_customer_phone: params.customerPhone,
        p_voucher_signature: params.voucherSignature,
        p_order_status: params.orderStatus,
        p_pilot_enabled: params.pilotEnabled,
        p_max_single_vnd: params.maxSingleVnd,
        p_max_daily_vnd: params.maxDailyVnd,
        p_promo_cap_vnd: params.promoCapVnd,
      }),
    transitionRefundStatusAtomic: (params: {
      refundId: string;
      actorUserId: string;
      actorRole: string;
      nextStatus: string;
      providerRefundRef?: string | null;
      note?: string | null;
    }) =>
      callRpc<{
        refundId: string;
        previousStatus: string;
        status: string;
        amountVnd: number;
        providerRefundRef: string | null;
      }>('ntrip_transition_refund_status_atomic', {
        p_refund_id: params.refundId,
        p_actor_user_id: params.actorUserId,
        p_actor_role: params.actorRole,
        p_next_status: params.nextStatus,
        p_provider_refund_ref: params.providerRefundRef ?? null,
        p_note: params.note ?? null,
      }),
    getBiMetricsSummary: () =>
      callRpc<Record<string, number>>('ntrip_get_bi_metrics_summary', {}),
    insertRow,
    selectOne,
    selectMany,
    callRpc,
  };
}
