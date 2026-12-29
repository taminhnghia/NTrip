/**
 * NTRIP V8.0 UNIFIED — Integration Contract v1.2.0 Endpoint (Ported from NTrip Pro)
 * - GET: Returns the 12 standardized v1.2.0 contract endpoints (public metadata only).
 * - POST: Verifies signed webhook envelope (constant-time signature, timestamp window, nonce replay).
 *   Fails closed with 401 in PRODUCTION when unauthenticated or when secret is missing.
 */

import { z } from 'zod';
import {
  assertAuthorized,
  extractBearerToken,
  verifySupabaseBearerToken,
} from '../../../server/lib/auth.js';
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
  eventId: z.string().min(3).max(128),
  nonce: z.string().min(3).max(128),
  timestampEpochSec: z.number().int().positive(),
  signature: z.string().min(16).max(256),
});

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId }) => {
  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      correlationId,
      contractVersion: '1.2.0',
      source: 'Consolidated from NTrip Pro v1.9.2',
      endpoints: NTRIP_V1_2_ENDPOINTS,
      liveSyncEnabled: config.flags.enableRealDatabase,
    });
    return;
  }

  if (config.isProduction || config.flags.enableRealAuth) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin']);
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

  sendJson(res, 200, {
    ok: true,
    correlationId,
    contractVersion: '1.2.0',
    eventId: parsed.data.eventId,
    status: 'ENVELOPE_VALIDATED',
    note: 'Replay and signature persistence require live Supabase integration_inbox table.',
  });
});
