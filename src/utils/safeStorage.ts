/**
 * NTrip V2.5 Safe Storage Wrapper
 * Zustand-compatible StateStorage that:
 *  - Tracks fallback state PER storage key so a failed persistent write NEVER causes
 *    a subsequent getItem() to return an older stale record from localStorage
 *  - Detects unavailable or quota-exceeded localStorage and falls back to in-memory Map
 *  - Isolates corrupted JSON entries individually without wiping unrelated NTrip keys
 *  - Provides cross-tab storage event listener helper & safe schema check hook
 *  - Never throws uncaught exceptions during read/write/remove
 */

import type { StateStorage } from 'zustand/middleware';
import { recordDiagnosticError } from '@/services/diagnosticsService';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  key?: (index: number) => string | null;
  readonly length?: number;
}

export interface SafeStorageMeta {
  usingMemoryFallback: boolean;
  memoryFallbackKeys: string[];
  isolatedCorruptKeys: string[];
  lastError?: string;
}

export function createSafeStorage(explicitBacking?: StorageLike | null) {
  const memory = new Map<string, string>();
  const memoryFallbackKeys = new Set<string>();
  const isolatedCorruptKeys: string[] = [];
  let globalMemoryFallback = false;
  let lastError: string | undefined;

  const getBacking = (): StorageLike | null => {
    if (explicitBacking !== undefined) return explicitBacking;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      globalMemoryFallback = true;
    }
    return null;
  };

  const storage: StateStorage = {
    getItem(name: string): string | null {
      // CRITICAL V2.5 FIX: If this key fell back to memory after a failed write,
      // memory holds the authoritative latest record — never read older stale data from backing!
      if (memoryFallbackKeys.has(name) && memory.has(name)) {
        return memory.get(name) ?? null;
      }

      const backing = getBacking();
      if (!backing) {
        globalMemoryFallback = true;
        memoryFallbackKeys.add(name);
        return memory.get(name) ?? null;
      }

      try {
        const raw = backing.getItem(name);
        if (raw === null) return memory.get(name) ?? null;
        // Validate JSON syntax so corrupted store state is isolated immediately
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object') {
          throw new Error('Invalid persisted JSON root value');
        }
        memory.set(name, raw);
        return raw;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Corrupted or unreadable storage entry';
        lastError = msg;
        if (!isolatedCorruptKeys.includes(name)) {
          isolatedCorruptKeys.push(name);
        }
        recordDiagnosticError({
          category: 'STORAGE_ERROR',
          code: 'STORAGE_CORRUPT_ISOLATED',
          message: `Isolated corrupted key "${name}": ${msg}`,
        });
        try {
          backing.removeItem(name);
        } catch {
          globalMemoryFallback = true;
          memoryFallbackKeys.add(name);
        }
        return memoryFallbackKeys.has(name) ? (memory.get(name) ?? null) : null;
      }
    },

    setItem(name: string, value: string): void {
      memory.set(name, value);
      const backing = getBacking();
      if (!backing) {
        globalMemoryFallback = true;
        memoryFallbackKeys.add(name);
        return;
      }
      try {
        backing.setItem(name, value);
        // Persistent write succeeded — memory & backing are now synchronized
        memoryFallbackKeys.delete(name);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Storage write failed';
        lastError = msg;
        globalMemoryFallback = true;
        memoryFallbackKeys.add(name);
        recordDiagnosticError({
          category: 'STORAGE_ERROR',
          code: 'STORAGE_WRITE_FALLBACK',
          message: `Switched "${name}" to authoritative memory fallback: ${msg}`,
        });
      }
    },

    removeItem(name: string): void {
      memory.delete(name);
      memoryFallbackKeys.delete(name);
      const backing = getBacking();
      if (!backing) return;
      try {
        backing.removeItem(name);
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Storage remove failed';
      }
    },
  };

  return {
    storage,
    getMeta: (): SafeStorageMeta => ({
      usingMemoryFallback: globalMemoryFallback || memoryFallbackKeys.size > 0,
      memoryFallbackKeys: Array.from(memoryFallbackKeys),
      isolatedCorruptKeys: [...isolatedCorruptKeys],
      lastError,
    }),
  };
}

const singleton = createSafeStorage();

export const safeStorage: StateStorage = singleton.storage;

export function getSafeStorageMeta(): SafeStorageMeta {
  return singleton.getMeta();
}

export function isUsingMemoryFallback(): boolean {
  return singleton.getMeta().usingMemoryFallback;
}

/**
 * Subscribe to cross-tab storage updates for a given persisted key.
 * Returns an unsubscribe callback.
 */
export function subscribeStorageKey(key: string, onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (evt: StorageEvent) => {
    if (evt.key === key && !singleton.getMeta().memoryFallbackKeys.includes(key)) {
      onChange();
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

/**
 * Granular NTrip demo storage keys so users can reset selectively without silent wipes.
 */
export const NTRIP_STORAGE_KEYS = {
  searchPrefs: ['ntrip-recent-searches', 'ntrip-search-filters'],
  bookingsAndOrders: ['ntrip-marketplace-store-v1', 'ntrip-flexible-stay-v1'],
  v2Store: 'ntrip-v2-store-v1',
  primaryStore: 'ntrip-demo-store-v2',
} as const;
