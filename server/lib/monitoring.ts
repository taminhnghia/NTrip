/**
 * NTrip V5.6 — Privacy-Safe Monitoring & Sentry Adapter
 * No-op unless SENTRY_DSN is configured in a non-demo server environment.
 * Strips PII (email, phone, token, secret, authorization) prior to dispatch.
 */

import type { ServerConfig } from '../../src/config/serverEnv.js';

export interface MonitoringEvent {
  level: 'info' | 'warning' | 'error';
  message: string;
  correlationId?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

const SENSITIVE_KEY_RE = /email|phone|password|token|secret|apikey|checksum|authorization|cookie/i;

export function scrubMonitoringExtra(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(extra)) {
    out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : v;
  }
  return out;
}

export async function reportServerEvent(
  event: MonitoringEvent,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ sent: boolean; status: 'DISABLED' | 'SENT' | 'FAILED' }> {
  if (!config.flags.enableSentry || !config.sentry.dsn) {
    return { sent: false, status: 'DISABLED' };
  }
  try {
    const dsn = new URL(config.sentry.dsn);
    const projectId = dsn.pathname.replace(/^\/+/, '');
    const publicKey = dsn.username;
    const envelopeUrl = `${dsn.protocol}//${dsn.host}/api/${projectId}/envelope/`;
    const header = JSON.stringify({ dsn: config.sentry.dsn, sent_at: new Date().toISOString() });
    const itemHeader = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      level: event.level,
      message: event.message,
      environment: config.sentry.environment,
      tags: { correlationId: event.correlationId ?? '', ...event.tags },
      extra: scrubMonitoringExtra(event.extra),
    });
    const resp = await fetchImpl(envelopeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}`,
      },
      body: `${header}\n${itemHeader}\n${payload}`,
    });
    return resp.ok ? { sent: true, status: 'SENT' } : { sent: false, status: 'FAILED' };
  } catch {
    return { sent: false, status: 'FAILED' };
  }
}
