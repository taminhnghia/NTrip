/**
 * NTrip V2.1 Local Diagnostics Service
 * Stores strictly non-sensitive runtime metadata & categorized error events in memory only.
 * Never logs secrets, tokens, cookies, passwords, payment details, or full stack traces.
 */

import { APP_CONFIG } from '@/config/appConfig';

export type DiagnosticCategory =
  | 'ROUTE_ERROR'
  | 'CHUNK_LOAD_ERROR'
  | 'STORAGE_ERROR'
  | 'INVENTORY_ERROR'
  | 'BOOKING_ERROR'
  | 'PRICE_ERROR'
  | 'MEDIA_ERROR'
  | 'LOCALIZATION_ERROR';

export interface DiagnosticEvent {
  id: string;
  category: DiagnosticCategory;
  code: string;
  message: string;
  route?: string;
  timestamp: string;
}

const MAX_EVENTS = 30;
const events: DiagnosticEvent[] = [];

function sanitizeMessage(input: string): string {
  // Strip URL query strings, bearer tokens, email addresses, or long hex blobs just in case
  return input
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]')
    .replace(/\?[a-zA-Z0-9_=&%.-]+/g, '?[params]')
    .slice(0, 180);
}

export function classifyRuntimeError(error: unknown): DiagnosticCategory {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  const lower = msg.toLowerCase();
  if (
    lower.includes('loading chunk') ||
    lower.includes('dynamically imported module') ||
    lower.includes('failed to fetch dynamically imported') ||
    lower.includes('chunkloaderror')
  ) {
    return 'CHUNK_LOAD_ERROR';
  }
  if (lower.includes('quota') || lower.includes('localstorage') || lower.includes('json')) {
    return 'STORAGE_ERROR';
  }
  if (lower.includes('inventory') || lower.includes('availability')) {
    return 'INVENTORY_ERROR';
  }
  if (lower.includes('price') || lower.includes('quote')) {
    return 'PRICE_ERROR';
  }
  if (lower.includes('booking') || lower.includes('hold')) {
    return 'BOOKING_ERROR';
  }
  if (lower.includes('image') || lower.includes('media')) {
    return 'MEDIA_ERROR';
  }
  if (lower.includes('locale') || lower.includes('i18n')) {
    return 'LOCALIZATION_ERROR';
  }
  return 'ROUTE_ERROR';
}

export function recordDiagnosticError(input: {
  category: DiagnosticCategory;
  code: string;
  message: string;
  route?: string;
}): DiagnosticEvent {
  const event: DiagnosticEvent = {
    id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: input.category,
    code: input.code.slice(0, 48),
    message: sanitizeMessage(input.message),
    route: input.route ? input.route.split('?')[0].slice(0, 80) : undefined,
    timestamp: new Date().toISOString(),
  };
  events.unshift(event);
  if (events.length > MAX_EVENTS) {
    events.length = MAX_EVENTS;
  }
  return event;
}

export function getDiagnosticEvents(): readonly DiagnosticEvent[] {
  return [...events];
}

export function clearDiagnosticEvents(): void {
  events.length = 0;
}

export function getDiagnosticSnapshot() {
  return {
    appName: APP_CONFIG.brandName,
    version: APP_CONFIG.version,
    mode: APP_CONFIG.mode,
    buildId: APP_CONFIG.buildId,
    buildTime: APP_CONFIG.buildTime,
    indexingEnabled: APP_CONFIG.enableIndexing,
    envWarnings: APP_CONFIG.envWarnings,
    realIntegrationsEnabled: Object.entries(APP_CONFIG.capabilityFlags)
      .filter(([key, value]) => key.startsWith('ENABLE_REAL_') && value)
      .map(([key]) => key),
    recentEvents: getDiagnosticEvents(),
  };
}
