/**
 * NTrip V5.6 — Server-Side Supabase PostgREST & RPC Repository Layer
 * Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server (never bundled to frontend).
 * Parameterized query strings via URLSearchParams prevent filter injection.
 */

import type { ServerConfig } from '../../src/config/serverEnv';
import { ApiError } from './errors';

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

export function createSupabaseAdminClient(config: ServerConfig, fetchImpl: typeof fetch = fetch) {
  function assertConfigured() {
    if (!config.flags.enableRealDatabase || !config.supabase.url || !config.supabase.serviceRoleKey) {
      throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Supabase database is not configured.');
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

  async function selectOne<T>(table: string, filters: Record<string, string>): Promise<T | null> {
    assertConfigured();
    const qs = new URLSearchParams({ select: '*', limit: '1' });
    for (const [col, val] of Object.entries(filters)) {
      if (!/^[a-z_][a-z0-9_]*$/i.test(col)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid query column.');
      }
      qs.set(col, `eq.${val}`);
    }
    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/${table}?${qs.toString()}`, {
      method: 'GET',
      headers: headers(),
    });
    if (!resp.ok) {
      throw new ApiError(502, 'INTERNAL_ERROR', `Supabase read failed (${resp.status}).`);
    }
    const rows = (await resp.json()) as T[];
    return rows[0] ?? null;
  }

  async function insertRow<T>(table: string, row: Record<string, unknown>): Promise<T> {
    assertConfigured();
    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/${table}`, {
      method: 'POST',
      headers: headers({ Prefer: 'return=representation' }),
      body: JSON.stringify(row),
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
    if (!/^[a-z_][a-z0-9_]*$/i.test(fnName)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid RPC function name.');
    }
    const resp = await fetchImpl(`${config.supabase.url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(params),
    });
    if (!resp.ok) {
      throw new ApiError(502, 'INTERNAL_ERROR', `Supabase RPC ${fnName} failed (${resp.status}).`);
    }
    return (await resp.json()) as T;
  }

  return {
    getPaymentByOrderCode: (orderCode: number) =>
      selectOne<SupabasePaymentRow>('ntrip_payments', { provider_order_code: String(orderCode) }),
    getQuoteById: (quoteId: string) =>
      selectOne<SupabaseQuoteRow>('ntrip_quotes', { id: quoteId }),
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
    insertRow,
    selectOne,
    callRpc,
  };
}
