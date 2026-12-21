/**
 * NTrip V2.1 Safe Storage Wrapper
 * Zustand-compatible StateStorage that:
 *  - Detects unavailable or quota-exceeded localStorage and falls back to in-memory Map
 *  - Isolates corrupted JSON entries individually without wiping unrelated NTrip keys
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
  isolatedCorruptKeys: string[];
  lastError?: string;
}

export function createSafeStorage(explicitBacking?: StorageLike | null) {
  const memory = new Map<string, string>();
  const isolatedCorruptKeys: string[] = [];
  let usingMemoryFallback = false;
  let lastError: string | undefined;

  const getBacking = (): StorageLike | null => {
    if (explicitBacking !== undefined) return explicitBacking;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      usingMemoryFallback = true;
    }
    return null;
  };

  const storage: StateStorage = {
    getItem(name: string): string | null {
      const backing = getBacking();
      if (!backing) {
        usingMemoryFallback = true;
        return memory.get(name) ?? null;
      }
      try {
        const raw = backing.getItem(name);
        if (raw === null) return memory.get(name) ?? null;
        // Validate JSON syntax so corrupted store state is isolated immediately
        JSON.parse(raw);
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
          usingMemoryFallback = true;
        }
        return null;
      }
    },

    setItem(name: string, value: string): void {
      const backing = getBacking();
      if (!backing) {
        usingMemoryFallback = true;
        memory.set(name, value);
        return;
      }
      try {
        backing.setItem(name, value);
        memory.set(name, value);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Storage write failed';
        lastError = msg;
        usingMemoryFallback = true;
        memory.set(name, value);
        recordDiagnosticError({
          category: 'STORAGE_ERROR',
          code: 'STORAGE_WRITE_FALLBACK',
          message: `Switched "${name}" to memory fallback: ${msg}`,
        });
      }
    },

    removeItem(name: string): void {
      memory.delete(name);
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
      usingMemoryFallback,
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
 * Granular NTrip demo storage keys so users can reset selectively without silent wipes.
 */
export const NTRIP_STORAGE_KEYS = {
  searchPrefs: ['ntrip-recent-searches', 'ntrip-search-filters'],
  bookingsAndOrders: ['ntrip-marketplace-v1', 'ntrip-flexible-stay-v1'],
  v2Store: 'ntrip-v2-store-v1',
  primaryStore: 'ntrip-store-v1',
} as const;
