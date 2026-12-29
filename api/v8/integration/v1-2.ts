/**
 * NTRIP V8.0 UNIFIED — Hardened Integration Contract v1.2.0 Endpoint
 * - GET: Returns standardized 12-endpoint contract metadata & replay mode (no secrets).
 * - POST: Enforces REAL endpoint-level HMAC-SHA256 verification (crypto.timingSafeEqual),
 *   strict +/- 300s timestamp freshness guard, and durable PostgreSQL replay protection
 *   via ntrip_record_integration_webhook_atomic RPC in real-database mode.
 *   Fails closed in PRODUCTION when secret or database is missing.
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '../../../server/lib/errors.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

const NTRIP_V1_2_ENDPOINTS = [
  'GET /catalog/services',
  'GET /catalog/services/:serviceId',
  'POST /availability',
  'POST /quotes',
  'POST /bookings/holds',
  'POST /bookings/:bookingId/confirm',
  'GET /bookings/:bookingId',
  'POST /bookings/:bookingId/cancel',
  'POST /partners/notifications',
  'GET /customers/:customerId/itinerary',
  'GET /payments/:bookingId/status',
  'POST /reviews',
] as const;

const WebhookSchema = z.object({
  eventId: z.string().trim().min(3).max(128),
  sourceSystem: z.string().trim().min(2).max(64).default('ntrip-pro-os'),
  tenantId: z.string().trim().min(1).max(128).optional(),
  idempotencyKey: z.string().trim().min(3).max(160).optional(),
  nonce: z.string().trim().min(3).max(128),
  timestampEpochSec: z.number().int().positive(),
  payload: z.record(z.string(), z.unknown()).default({}),
  signature: z.string().trim().min(32).max(128),
});

// Bounded non-production replay guard ONLY (never authoritative in PRODUCTION).
const MAX_DEMO_REPLAY_KEYS = 2_000;
const demoSeenNonces = new Set<string>();
const demoSeenIdempotencyKeys = new Set<string>();

function rememberDemoKey(set: Set<string>, key: string) {
  if (set.size >= MAX_DEMO_REPLAY_KEYS) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(key);
}

/** Deterministic canonical JSON stringifier (sorted keys) for HMAC signing. */
export function canonicalizePayloadV12(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalizePayloadV12(v)).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalizePayloadV12(obj[k])}`).join(',')}}`;
}

export function computeIntegrationSignatureV12(
  secret: string,
  parts: {
    timestampEpochSec: number;
    nonce: string;
    eventId: string;
    sourceSystem?: string;
    idempotencyKey?: string;
    tenantId?: string;
    payload: Record<string, unknown>;
  }
): string {
  const sourceSystem = (parts.sourceSystem || 'ntrip-pro-os').trim();
  const idempotencyKey = (parts.idempotencyKey || `${sourceSystem}:${parts.eventId}`).trim();
  const tenantId = (parts.tenantId || '').trim();
  const signingInput = [
    parts.timestampEpochSec,
    parts.nonce,
    parts.eventId,
    sourceSystem,
    idempotencyKey,
    tenantId,
    canonicalizePayloadV12(parts.payload),
  ].join('.');
  return crypto.createHmac('sha256', secret).update(signingInput, 'utf8').digest('hex');
}

function timingSafeHexEqual(received: string, expected: string): boolean {
  const a = Buffer.from(received.toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function recordDurableInboxReplay(params: {
  supabaseUrl: string;
  serviceRoleKey: string;
  eventId: string;
  sourceSystem: string;
  idempotencyKey: string;
  nonceKey: string;
}): Promise<{ accepted: boolean; duplicate: boolean; reason: string }> {
  const rpcUrl = `${params.supabaseUrl}/rest/v1/rpc/ntrip_record_integration_webhook_atomic`;
  const resp = await fetch(rpcUrl, {
    method: 'POST',
    headers: {
      apikey: params.serviceRoleKey,
      Authorization: `Bearer ${params.serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_event_id: params.eventId,
      p_source_system: params.sourceSystem,
      p_idempotency_key: params.idempotencyKey,
      p_nonce_key: params.nonceKey,
      p_signature_verified: true,
    }),
  });
  if (!resp.ok) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Durable replay protection store unavailable.');
  }
  const data = (await resp.json()) as { accepted?: boolean; duplicate?: boolean; reason?: string };
  return {
    accepted: Boolean(data?.accepted),
    duplicate: Boolean(data?.duplicate),
    reason: typeof data?.reason === 'string' ? data.reason : 'UNKNOWN',
  };
}

export function __resetDemoReplayCacheForTests() {
  demoSeenNonces.clear();
  demoSeenIdempotencyKeys.clear();
}

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId }) => {
  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      correlationId,
      contractVersion: '1.2.0',
      source: 'Consolidated from NTrip Pro v1.9.2',
      endpoints: NTRIP_V1_2_ENDPOINTS,
      liveSyncEnabled: config.flags.enableRealDatabase,
      hmacConfigured: Boolean(config.security.integrationHmacSecret),
      replayProtectionMode: config.flags.enableRealDatabase ? 'supabase_durable' : config.isProduction ? 'unconfigured_fail_closed' : 'memory_demo_only',
    });
    return;
  }

  const secret = config.security.integrationHmacSecret;
  if (!secret) {
    throw new ApiError(
      config.isProduction ? 503 : 401,
      config.isProduction ? 'SERVICE_NOT_CONFIGURED' : 'UNAUTHORIZED',
      'NTRIP_INTEGRATION_HMAC_SECRET is required to verify signed v1.2.0 webhooks.'
    );
  }

  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Durable PostgreSQL replay protection is required in PRODUCTION.'
    );
  }

  const raw = await readJsonBody(req);
  const parsed = WebhookSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid v1.2.0 webhook envelope.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - parsed.data.timestampEpochSec) > 300) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Webhook timestamp outside +/- 300s window.', {
      reason: 'TIMESTAMP_EXPIRED',
    });
  }

  const idempotencyKey = parsed.data.idempotencyKey || `${parsed.data.sourceSystem}:${parsed.data.eventId}`;
  const expectedSig = computeIntegrationSignatureV12(secret, {
    timestampEpochSec: parsed.data.timestampEpochSec,
    nonce: parsed.data.nonce,
    eventId: parsed.data.eventId,
    sourceSystem: parsed.data.sourceSystem,
    idempotencyKey,
    tenantId: parsed.data.tenantId,
    payload: parsed.data.payload,
  });

  if (!timingSafeHexEqual(parsed.data.signature, expectedSig)) {
    throw new ApiError(401, 'PAYMENT_SIGNATURE_INVALID', 'Webhook HMAC-SHA256 signature mismatch.');
  }

  const nonceKey = `${parsed.data.sourceSystem}:${parsed.data.nonce}`;

  if (config.flags.enableRealDatabase) {
    const persisted = await recordDurableInboxReplay({
      supabaseUrl: config.supabase.url,
      serviceRoleKey: config.supabase.serviceRoleKey,
      eventId: parsed.data.eventId,
      sourceSystem: parsed.data.sourceSystem,
      idempotencyKey,
      nonceKey,
    });
    if (!persisted.accepted || persisted.duplicate) {
      throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate webhook event or replayed nonce rejected.', {
        reason: persisted.reason,
      });
    }
    sendJson(res, 200, {
      ok: true,
      correlationId,
      contractVersion: '1.2.0',
      eventId: parsed.data.eventId,
      signatureVerified: true,
      replayStore: 'supabase_durable',
      status: 'ACCEPTED_DURABLE',
    });
    return;
  }

  // Non-production bounded memory replay guard
  if (demoSeenNonces.has(nonceKey) || demoSeenIdempotencyKeys.has(idempotencyKey)) {
    throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate webhook event or replayed nonce rejected (demo guard).', {
      reason: demoSeenNonces.has(nonceKey) ? 'REPLAY_NONCE' : 'DUPLICATE_IDEMPOTENCY_KEY',
    });
  }
  rememberDemoKey(demoSeenNonces, nonceKey);
  rememberDemoKey(demoSeenIdempotencyKeys, idempotencyKey);

  sendJson(res, 200, {
    ok: true,
    correlationId,
    contractVersion: '1.2.0',
    eventId: parsed.data.eventId,
    signatureVerified: true,
    replayStore: 'memory_demo_only',
    status: 'ACCEPTED_EXPERIENCE',
  });
});
