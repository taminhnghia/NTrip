/**
 * NTrip V5.5 — Consent-Aware Analytics & Conversion Funnel Tracker
 * - Never sends data to third-party trackers without explicit analytics consent
 * - Never transmits raw PII (email, phone, full card/payment details)
 */

export type FunnelEventName =
  | 'page_view'
  | 'search_performed'
  | 'service_viewed'
  | 'quote_issued'
  | 'hold_created'
  | 'checkout_started'
  | 'booking_confirmed'
  | 'payment_initiated'
  | 'booking_cancelled';

export interface AnalyticsEventRecord {
  name: FunnelEventName;
  locale: 'vi' | 'en' | 'zh' | 'ja';
  properties: Record<string, string | number | boolean>;
  timestampIso: string;
}

const PII_KEY_RE = /email|phone|password|token|secret|address|card|name/i;

export class ConsentAwareAnalytics {
  private consentGranted = false;
  private readonly buffer: AnalyticsEventRecord[] = [];

  setConsent(granted: boolean): void {
    this.consentGranted = granted;
    if (!granted) {
      this.buffer.length = 0;
    }
  }

  hasConsent(): boolean {
    return this.consentGranted;
  }

  track(
    name: FunnelEventName,
    locale: 'vi' | 'en' | 'zh' | 'ja',
    properties: Record<string, string | number | boolean> = {}
  ): boolean {
    if (!this.consentGranted) return false;
    const sanitized: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(properties)) {
      if (PII_KEY_RE.test(k)) continue;
      sanitized[k] = v;
    }
    this.buffer.push({ name, locale, properties: sanitized, timestampIso: new Date().toISOString() });
    if (this.buffer.length > 200) this.buffer.shift();
    return true;
  }

  getEvents(): readonly AnalyticsEventRecord[] {
    return [...this.buffer];
  }
}

export const analyticsTracker = new ConsentAwareAnalytics();
