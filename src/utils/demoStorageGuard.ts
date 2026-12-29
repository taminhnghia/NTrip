/**
 * NTrip V7.3 — Selective Stale Demo Storage Guard
 * Runs before store hydration in Production / live data mode.
 * Purges ONLY known NTrip synthetic demo session keys and demo user profiles,
 * while strictly preserving real Supabase Auth session keys (`sb-*-auth-token`)
 * and user UI preferences (`locale`, `currency`).
 */

import { APP_CONFIG } from '@/config/appConfig';

export const NTRIP_DEMO_STORAGE_KEYS = [
  'ntrip-v2-store-v1',
  'ntrip-v35-store-v1',
  'ntrip-v6-commercial-demo',
  'ntrip-flex-stay-store-v1',
  'ntrip-marketplace-store-v1',
] as const;

export const NTRIP_PRIMARY_STORE_KEY = 'ntrip-demo-store-v2';

export interface StorageLike {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isSupabaseAuthKey(key: string): boolean {
  return key.startsWith('sb-') && (key.includes('auth-token') || key.includes('code-verifier'));
}

export function isDemoUserRecord(user: unknown): boolean {
  if (!user || typeof user !== 'object') return false;
  const u = user as { id?: unknown; email?: unknown; name?: unknown };
  const id = typeof u.id === 'string' ? u.id : '';
  const email = typeof u.email === 'string' ? u.email.toLowerCase() : '';
  const name = typeof u.name === 'string' ? u.name : '';
  return (
    id === 'demo-user-1' ||
    id === 'cust-demo-v5' ||
    email.endsWith('.demo@ntrip.example') ||
    email === 'demo@ntrip.local' ||
    name.includes('(Demo)')
  );
}

/**
 * Selectively removes stale demo state from a Storage implementation.
 * NEVER touches `sb-*-auth-token` or any non-NTrip keys.
 * Preserves `locale` and `currency` from primary store when resetting a demo profile.
 */
export function purgeDemoStorageSelective(storage: StorageLike): {
  removedKeys: string[];
  sanitizedPrimaryStore: boolean;
  preservedKeys: string[];
} {
  const removedKeys: string[] = [];
  const preservedKeys: string[] = [];
  let sanitizedPrimaryStore = false;

  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k) keys.push(k);
  }

  for (const key of keys) {
    if (isSupabaseAuthKey(key)) {
      preservedKeys.push(key);
      continue;
    }

    if ((NTRIP_DEMO_STORAGE_KEYS as readonly string[]).includes(key)) {
      storage.removeItem(key);
      removedKeys.push(key);
      continue;
    }

    if (key === NTRIP_PRIMARY_STORE_KEY) {
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as { state?: Record<string, unknown>; version?: number };
        const state = parsed?.state;
        if (!state || typeof state !== 'object') {
          storage.removeItem(key);
          removedKeys.push(key);
          continue;
        }
        const hasDemoUser = isDemoUserRecord(state.user);
        const hasDemoNotifications =
          Array.isArray(state.notifications) &&
          state.notifications.some((n) => typeof n === 'object' && n !== null && (n as { id?: string }).id === 'notif-1');
        const hasDemoItinerary =
          Array.isArray(state.itineraries) &&
          state.itineraries.some(
            (it) => typeof it === 'object' && it !== null && (it as { id?: string }).id === 'trip-default-dalat'
          );

        if (hasDemoUser || hasDemoNotifications || hasDemoItinerary) {
          const cleanLocale = typeof state.locale === 'string' ? state.locale : 'vi';
          const cleanCurrency = typeof state.currency === 'string' ? state.currency : 'VND';
          storage.setItem(
            key,
            JSON.stringify({
              version: parsed.version ?? 0,
              state: {
                locale: cleanLocale,
                currency: cleanCurrency,
                user: {
                  id: '',
                  name: '',
                  email: '',
                  role: 'guest',
                  travelInterests: [],
                  rewardsPoints: 0,
                  joinedYear: new Date().getFullYear(),
                  isSignedIn: false,
                },
                wishlistIds: [],
                wishlistCollections: [],
                bookings: [],
                itineraries: [],
                notifications: [],
                partnerApplications: [],
                holds: [],
                checkoutDraft: null,
              },
            })
          );
          sanitizedPrimaryStore = true;
          preservedKeys.push(`${key}:locale,currency`);
        } else {
          preservedKeys.push(key);
        }
      } catch {
        storage.removeItem(key);
        removedKeys.push(key);
      }
      continue;
    }

    preservedKeys.push(key);
  }

  return { removedKeys, sanitizedPrimaryStore, preservedKeys };
}

export function purgeDemoStorageIfDisallowed(): void {
  if (APP_CONFIG.allowDemoData) return;
  if (typeof window === 'undefined') return;
  try {
    purgeDemoStorageSelective(window.localStorage);
  } catch {
    // Private browsing or blocked storage
  }
  try {
    purgeDemoStorageSelective(window.sessionStorage);
  } catch {
    // Private browsing or blocked storage
  }
}
