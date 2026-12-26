/**
 * NTrip V5.5 — Optional Versioned NTrip Pro Interoperability Adapter
 * NTrip remains 100% independent; remote sync is DISABLED by default and uses HMAC-SHA256 signing.
 */

import crypto from 'node:crypto';
import type { ServerConfig } from '../../src/config/serverEnv.js';
import { ApiError } from './errors.js';

export const NTRIP_PRO_SYNC_API_VERSION = 'v5.5' as const;

export type NTripProSyncTopic =
  | 'partner.profile'
  | 'catalog.service'
  | 'inventory.block'
  | 'booking.created'
  | 'booking.status'
  | 'finance.reconciliation';

export interface NTripProSyncEnvelope {
  apiVersion: typeof NTRIP_PRO_SYNC_API_VERSION;
  topic: NTripProSyncTopic;
  idempotencyKey: string;
  sentAtIso: string;
  payload: Record<string, unknown>;
}

export function signProSyncPayload(rawBody: string, sharedSecret: string): string {
  return crypto.createHmac('sha256', sharedSecret).update(rawBody, 'utf8').digest('hex');
}

export function verifyProSyncSignature(rawBody: string, signature: string, sharedSecret: string): boolean {
  if (!sharedSecret || !signature) return false;
  const expected = signProSyncPayload(rawBody, sharedSecret);
  const a = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(expected.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function dispatchProSyncEvent(
  envelope: NTripProSyncEnvelope,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: 'DISABLED' | 'SYNCED' | 'FAILED'; message: string }> {
  if (!config.flags.enableNtripProSync || !config.ntripPro.configured) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'NTrip Pro interoperability is disabled; NTrip operates independently.',
    };
  }
  const rawBody = JSON.stringify(envelope);
  const signature = signProSyncPayload(rawBody, config.ntripPro.sharedSecret);
  const resp = await fetchImpl(`${config.ntripPro.baseUrl}/api/v1/ntrip-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-NTrip-Sync-Version': NTRIP_PRO_SYNC_API_VERSION,
      'X-NTrip-Signature': signature,
      'Idempotency-Key': envelope.idempotencyKey,
    },
    body: rawBody,
  });
  if (!resp.ok) {
    throw new ApiError(502, 'INTERNAL_ERROR', `NTrip Pro sync failed with HTTP ${resp.status}.`);
  }
  return { ok: true, status: 'SYNCED', message: 'Event synced to NTrip Pro.' };
}
