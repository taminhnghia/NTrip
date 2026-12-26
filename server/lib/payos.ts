/**
 * NTrip V5.5 — Official PayOS v2 Payment Gateway Adapter
 * Spec: https://api-merchant.payos.vn/v2/payment-requests
 * - Alphabetically sorted key=value HMAC-SHA256 signature verification
 * - Timing-safe signature comparison (crypto.timingSafeEqual)
 * - Integer VND only (zero floating-point arithmetic)
 * - Idempotent webhook replay protection & duplicate payment prevention
 * - Fail-closed when ENABLE_REAL_PAYMENTS is false or credentials are missing
 */

import crypto from 'node:crypto';
import { ApiError } from './errors.js';
import type { ServerConfig } from '../../src/config/serverEnv.js';

export interface PayOSCreateLinkRequest {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  expiredAt?: number;
  items?: Array<{ name: string; quantity: number; price: number }>;
}

export interface PayOSCreateLinkResult {
  ok: boolean;
  status: 'CREATED' | 'DISABLED';
  providerOrderCode: number;
  paymentLinkId?: string;
  checkoutUrl?: string;
  qrCode?: string;
  expiresAtIso?: string;
  errorCode?: string;
  message: string;
}

export interface PayOSWebhookPayload {
  code: string;
  desc: string;
  success?: boolean;
  data: {
    orderCode: number;
    amount: number;
    description: string;
    accountNumber?: string;
    reference?: string;
    transactionDateTime?: string;
    currency?: string;
    paymentLinkId?: string;
    code?: string;
    desc?: string;
    [key: string]: unknown;
  };
  signature: string;
}

/** Build PayOS canonical query string: keys sorted alphabetically, joined with '&'. */
export function buildPayOSSignatureString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const raw = data[key];
      let val = '';
      if (raw === null || raw === undefined || raw === 'null' || raw === 'undefined') {
        val = '';
      } else if (Array.isArray(raw)) {
        val = JSON.stringify(
          raw.map((entry) =>
            entry && typeof entry === 'object'
              ? Object.keys(entry as Record<string, unknown>)
                  .sort((a, b) => a.localeCompare(b))
                  .reduce<Record<string, unknown>>((acc, k) => {
                    acc[k] = (entry as Record<string, unknown>)[k];
                    return acc;
                  }, {})
              : entry
          )
        );
      } else if (typeof raw === 'object') {
        val = JSON.stringify(raw);
      } else {
        val = String(raw);
      }
      return `${key}=${val}`;
    })
    .join('&');
}

export function signPayOSData(data: Record<string, unknown>, checksumKey: string): string {
  const canonical = buildPayOSSignatureString(data);
  return crypto.createHmac('sha256', checksumKey).update(canonical, 'utf8').digest('hex');
}

export function verifyPayOSWebhookSignature(payload: PayOSWebhookPayload, checksumKey: string): boolean {
  if (!checksumKey || !payload?.data || typeof payload.signature !== 'string') {
    return false;
  }
  const expected = signPayOSData(payload.data as Record<string, unknown>, checksumKey);
  const actualBuf = Buffer.from(payload.signature.trim().toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expected.toLowerCase(), 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function assertValidPayOSAmountVnd(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'PayOS amount must be a positive safe integer in VND.');
  }
}

export async function createPayOSPaymentLink(
  req: PayOSCreateLinkRequest,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<PayOSCreateLinkResult> {
  assertValidPayOSAmountVnd(req.amount);
  if (!Number.isSafeInteger(req.orderCode) || req.orderCode <= 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'PayOS orderCode must be a positive safe integer.');
  }

  if (!config.payos.enabled || !config.payos.configured) {
    return {
      ok: false,
      status: 'DISABLED',
      providerOrderCode: req.orderCode,
      errorCode: 'PAYOS_NOT_CONFIGURED',
      message: 'Real PayOS payments are disabled until credentials and verification gates pass.',
    };
  }

  const description = req.description.trim().slice(0, 25);
  const signature = signPayOSData(
    {
      amount: req.amount,
      cancelUrl: req.cancelUrl,
      description,
      orderCode: req.orderCode,
      returnUrl: req.returnUrl,
    },
    config.payos.checksumKey
  );

  const expiredAt = req.expiredAt ?? Math.floor(Date.now() / 1000) + 15 * 60;
  const resp = await fetchImpl(`${config.payos.endpoint}/v2/payment-requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': config.payos.clientId,
      'x-api-key': config.payos.apiKey,
    },
    body: JSON.stringify({
      orderCode: req.orderCode,
      amount: req.amount,
      description,
      returnUrl: req.returnUrl,
      cancelUrl: req.cancelUrl,
      expiredAt,
      items: req.items,
      signature,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const json = (await resp.json()) as {
    code?: string;
    desc?: string;
    data?: { paymentLinkId?: string; checkoutUrl?: string; qrCode?: string };
  };
  if (!resp.ok || json.code !== '00' || !json.data?.checkoutUrl) {
    throw new ApiError(502, 'INTERNAL_ERROR', json.desc || 'PayOS payment link creation failed.');
  }

  return {
    ok: true,
    status: 'CREATED',
    providerOrderCode: req.orderCode,
    paymentLinkId: json.data.paymentLinkId,
    checkoutUrl: json.data.checkoutUrl,
    qrCode: json.data.qrCode,
    expiresAtIso: new Date(expiredAt * 1000).toISOString(),
    message: 'Payment link created via PayOS.',
  };
}

export async function cancelPayOSPaymentLink(
  orderCode: number,
  cancellationReason: string,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: 'CANCELLED' | 'DISABLED'; message: string }> {
  if (!config.payos.enabled || !config.payos.configured) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'Real PayOS payments are disabled.',
    };
  }
  const resp = await fetchImpl(`${config.payos.endpoint}/v2/payment-requests/${orderCode}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': config.payos.clientId,
      'x-api-key': config.payos.apiKey,
    },
    body: JSON.stringify({ cancellationReason: cancellationReason.slice(0, 120) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!resp.ok) {
    throw new ApiError(502, 'INTERNAL_ERROR', 'PayOS payment cancellation failed.');
  }
  return { ok: true, status: 'CANCELLED', message: 'PayOS payment link cancelled.' };
}

export interface WebhookProcessingResult {
  accepted: boolean;
  duplicate: boolean;
  orderCode: number;
  amountVnd: number;
  reference: string;
  idempotencyKey: string;
}

export function markWebhookProcessed(processedKeys: Set<string>, idempotencyKey: string): void {
  processedKeys.add(idempotencyKey);
}

/**
 * Verifies webhook signature, expected integer VND amount, and idempotency key replay safety.
 * When deferCache is true, callers MUST invoke markWebhookProcessed only after PostgreSQL commit.
 */
export function processPayOSWebhook(params: {
  payload: PayOSWebhookPayload;
  checksumKey: string;
  expectedAmountVnd: number;
  processedKeys: Set<string>;
  deferCache?: boolean;
}): WebhookProcessingResult {
  if (!verifyPayOSWebhookSignature(params.payload, params.checksumKey)) {
    throw new ApiError(401, 'PAYMENT_SIGNATURE_INVALID', 'PayOS webhook signature verification failed.');
  }
  const orderCode = params.payload.data.orderCode;
  const amountVnd = params.payload.data.amount;
  const reference = String(params.payload.data.reference || params.payload.data.paymentLinkId || orderCode);
  assertValidPayOSAmountVnd(amountVnd);

  if (amountVnd !== params.expectedAmountVnd) {
    throw new ApiError(409, 'PAYMENT_AMOUNT_MISMATCH', 'Webhook amount does not match authoritative order total.', {
      expectedAmountVnd: params.expectedAmountVnd,
      receivedAmountVnd: amountVnd,
    });
  }

  const idempotencyKey = `payos:${orderCode}:${reference}`;
  if (params.processedKeys.has(idempotencyKey)) {
    return {
      accepted: true,
      duplicate: true,
      orderCode,
      amountVnd,
      reference,
      idempotencyKey,
    };
  }

  const accepted =
    params.payload.code === '00' && (params.payload.data.code ? params.payload.data.code === '00' : true);

  if (accepted && !params.deferCache) {
    params.processedKeys.add(idempotencyKey);
  }
  return {
    accepted,
    duplicate: false,
    orderCode,
    amountVnd,
    reference,
    idempotencyKey,
  };
}
