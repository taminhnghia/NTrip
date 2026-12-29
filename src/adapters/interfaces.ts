import type {
  DemoBooking,
  Destination,
  NaviMessage,
  PartnerApplication,
  Property,
  SearchState,
} from '@/types';

/**
 * Production integration contracts.
 * Demo implementations run locally; production implementations will sit behind server-side API routes.
 */
export interface DatabaseAdapter {
  kind: 'demo_local' | 'postgresql' | 'supabase';
  listDestinations(): Promise<Destination[]>;
  searchProperties(filters: Partial<SearchState>): Promise<Property[]>;
  getPropertyBySlug(slug: string): Promise<Property | null>;
}

export interface AuthProviderAdapter {
  kind: 'demo_auth' | 'oidc' | 'supabase_auth';
  getCurrentSession(): Promise<{ userId: string; role: string } | null>;
  signOut(): Promise<void>;
}

export interface PaymentProviderAdapter {
  kind: 'demo_simulator' | 'vnpay' | 'momo' | 'stripe';
  createIntent(amountVnd: number, bookingRef: string): Promise<{ intentId: string; mode: 'DEMO' | 'LIVE' }>;
}

export interface StorageProviderAdapter {
  kind: 'demo_memory' | 's3' | 'gcs';
  getPublicUrl(key: string): string;
}

export interface MapProviderAdapter {
  kind: 'maplibre_openfreemap' | 'leaflet_osm' | 'self_hosted_tiles' | 'demo_svg_map';
  isLiveEnabled(): boolean;
}

export interface AIProviderAdapter {
  kind: 'demo_deterministic' | 'server_gemini_api';
  reply(prompt: string, context: { locale: string; properties: Property[] }): Promise<NaviMessage>;
}

export interface EmailProviderAdapter {
  kind: 'demo_log' | 'resend' | 'sendgrid';
  sendBookingConfirmation(booking: DemoBooking): Promise<boolean>;
}

export interface NotificationProviderAdapter {
  kind: 'demo_local' | 'web_push' | 'fcm';
  notify(title: string, body: string): Promise<void>;
}

export interface VideoDeliveryAdapter {
  kind: 'demo_poster_preview' | 'cloudflare_stream' | 'mux';
  getPlaybackUrl(videoId: string): string | null;
}

export interface NTripProApiAdapter {
  kind: 'demo_local' | 'rest_v1';
  baseUrl: string;
  submitPartnerApplication(application: PartnerApplication): Promise<{ applicationId: string; accepted: boolean }>;
  syncPropertyAvailability(propertyId: string): Promise<{ lastSyncedAt: string; availableRooms: number }>;
}

export interface AuditEvent {
  eventType: string;
  actorId: string;
  actorRole: string;
  timestamp: string;
  mode: 'DEMO' | 'PRODUCTION';
  metadata?: Record<string, string | number | boolean>;
}
