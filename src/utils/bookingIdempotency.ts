/**
 * NTRIP V8.5 — Persistent Client Idempotency Key Manager
 * Ensures double-clicks, lost responses, network retries, and page reloads reuse
 * the EXACT SAME idempotency key for an identical booking/ticket/ledger payload,
 * and automatically rotates to a new key whenever the payload changes or succeeds.
 */

interface StoredIdempotencyEntry {
  signature: string;
  key: string;
  createdAt: string;
}

const STORAGE_PREFIX = 'ntrip_bos_pending_idem_v1:';
const memoryStore = new Map<string, StoredIdempotencyEntry>();

function generateUuidKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function safeRead(storageKey: string): StoredIdempotencyEntry | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredIdempotencyEntry>;
        if (typeof parsed.signature === 'string' && typeof parsed.key === 'string' && parsed.key.length >= 8) {
          return {
            signature: parsed.signature,
            key: parsed.key,
            createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return memoryStore.get(storageKey) ?? null;
}

function safeWrite(storageKey: string, entry: StoredIdempotencyEntry): void {
  memoryStore.set(storageKey, entry);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(entry));
    }
  } catch {
    // ignore storage errors
  }
}

export function buildCanonicalBookingSignature(payload: {
  organizationId: string;
  branchId: string;
  customerName: string;
  items: Array<{
    resourceId: string;
    serviceKind: string;
    startAt?: string | null;
    endAt?: string | null;
    quantity: number;
  }>;
}): string {
  return JSON.stringify({
    organizationId: payload.organizationId.trim().toLowerCase(),
    branchId: payload.branchId.trim().toLowerCase(),
    customerName: payload.customerName.trim().toLowerCase(),
    items: payload.items.map((item) => ({
      resourceId: item.resourceId.trim().toLowerCase(),
      serviceKind: item.serviceKind,
      startAt: item.startAt ?? null,
      endAt: item.endAt ?? null,
      quantity: Math.max(1, Math.round(item.quantity)),
    })),
  });
}

export function getOrCreatePendingIdempotencyKey(scope: string, prefix: string, signature: string): {
  key: string;
  reused: boolean;
} {
  const storageKey = `${STORAGE_PREFIX}${scope}`;
  const existing = safeRead(storageKey);
  if (existing && existing.signature === signature) {
    return { key: existing.key, reused: true };
  }
  const fresh: StoredIdempotencyEntry = {
    signature,
    key: generateUuidKey(prefix),
    createdAt: new Date().toISOString(),
  };
  safeWrite(storageKey, fresh);
  return { key: fresh.key, reused: false };
}

export function peekPendingIdempotencyKey(scope: string, signature?: string): string | null {
  const existing = safeRead(`${STORAGE_PREFIX}${scope}`);
  if (!existing) return null;
  if (signature !== undefined && existing.signature !== signature) return null;
  return existing.key;
}

export function clearPendingIdempotencyKey(scope: string): void {
  const storageKey = `${STORAGE_PREFIX}${scope}`;
  memoryStore.delete(storageKey);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // ignore storage errors
  }
}
