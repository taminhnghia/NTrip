/**
 * NTRIP V8.0 UNIFIED — One Core Architecture & Canonical Registries
 * Consolidates NTrip (v7.3.0 baseline) and NTrip Pro (commit b9fd21c7, v1.9.2).
 *
 * Includes:
 * - 12 Integrated Product Pillars
 * - 4 Unified Workspaces (Customer, Business, Partner, Administration)
 * - 5 Server-Controlled Operating Modes
 * - Ported NTrip Pro Integration Contract v1.2.0 (12 endpoints, constant-time HMAC,
 *   timestamp freshness window, nonce replay guard, transactional outbox retry/DLQ)
 * - 12 TIM Ecosystem Connect Adapters (truthfully UNCONFIGURED until authorized)
 * - Canonical Identity & Role Taxonomy (17 roles; zero auto-elevation!)
 */

export const NTRIP_UNIFIED_LABEL = 'NTRIP V8.0 UNIFIED' as const;
export const NTRIP_TAGLINE = 'One Platform. Endless Experiences.' as const;
export const NTRIP_PRO_SOURCE_COMMIT = 'b9fd21c751d5b16f1ff458fd5ff186810f8d108f' as const;
export const NTRIP_PRO_SOURCE_VERSION = '1.9.2' as const;
export const NTRIP_CANONICAL_COMMIT_REF = '62b4b754bf5fdcae658e7596f889d7cb48aaf927' as const;
export const NTRIP_OFFICIAL_DOMAIN = 'https://ntrip.asia' as const;

/**
 * Designated bootstrap Super Admin email reference.
 * SECURITY INVARIANT: Never grant super_admin merely because a user enters this email.
 * Privileged provisioning must run through verified server-side Supabase bootstrap SQL/RPC.
 */
export const INITIAL_SUPER_ADMIN_BOOTSTRAP_REF = 'taminhnghia.com@gmail.com' as const;

export type UnifiedOperatingMode =
  | 'EXPERIENCE'
  | 'LIVE_PILOT'
  | 'COMMERCIAL'
  | 'MAINTENANCE'
  | 'READ_ONLY';

export type WorkspaceId = 'customer' | 'business' | 'partner' | 'admin';

export type UnifiedRole =
  | 'customer'
  | 'business_owner'
  | 'branch_manager'
  | 'front_desk'
  | 'cashier'
  | 'service_staff'
  | 'housekeeping'
  | 'maintenance_staff'
  | 'finance_staff'
  | 'marketing_staff'
  | 'local_guide'
  | 'creator'
  | 'affiliate'
  | 'support_agent'
  | 'moderator'
  | 'platform_admin'
  | 'super_admin';

export const UNIFIED_ROLES: readonly UnifiedRole[] = [
  'customer',
  'business_owner',
  'branch_manager',
  'front_desk',
  'cashier',
  'service_staff',
  'housekeeping',
  'maintenance_staff',
  'finance_staff',
  'marketing_staff',
  'local_guide',
  'creator',
  'affiliate',
  'support_agent',
  'moderator',
  'platform_admin',
  'super_admin',
] as const;

export interface PillarDefinition {
  number: string;
  id:
    | 'explore'
    | 'geo'
    | 'planner'
    | 'booking'
    | 'commerce'
    | 'social'
    | 'rewards'
    | 'business'
    | 'partner'
    | 'trust'
    | 'navi'
    | 'connect';
  name: string;
  workspace: WorkspaceId;
  primaryRoute: string;
  status: 'IMPLEMENTED' | 'PARTIALLY_COMPLETE' | 'CONFIGURATION_REQUIRED';
  summaryKey: string;
}

export const NTRIP_TWELVE_PILLARS: readonly PillarDefinition[] = [
  { number: '01', id: 'explore', name: 'NTRIP EXPLORE', workspace: 'customer', primaryRoute: '/discover', status: 'IMPLEMENTED', summaryKey: 'pillar_explore' },
  { number: '02', id: 'geo', name: 'NTRIP GEO', workspace: 'customer', primaryRoute: '/map', status: 'IMPLEMENTED', summaryKey: 'pillar_geo' },
  { number: '03', id: 'planner', name: 'NTRIP PLANNER', workspace: 'customer', primaryRoute: '/planner', status: 'IMPLEMENTED', summaryKey: 'pillar_planner' },
  { number: '04', id: 'booking', name: 'NTRIP BOOKING', workspace: 'customer', primaryRoute: '/multi-service', status: 'IMPLEMENTED', summaryKey: 'pillar_booking' },
  { number: '05', id: 'commerce', name: 'NTRIP COMMERCE', workspace: 'customer', primaryRoute: '/cart', status: 'IMPLEMENTED', summaryKey: 'pillar_commerce' },
  { number: '06', id: 'social', name: 'NTRIP SOCIAL', workspace: 'customer', primaryRoute: '/reels', status: 'IMPLEMENTED', summaryKey: 'pillar_social' },
  { number: '07', id: 'rewards', name: 'NTRIP REWARDS', workspace: 'customer', primaryRoute: '/rewards', status: 'IMPLEMENTED', summaryKey: 'pillar_rewards' },
  { number: '08', id: 'business', name: 'NTRIP BUSINESS', workspace: 'business', primaryRoute: '/business', status: 'IMPLEMENTED', summaryKey: 'pillar_business' },
  { number: '09', id: 'partner', name: 'NTRIP PARTNER', workspace: 'partner', primaryRoute: '/partner', status: 'IMPLEMENTED', summaryKey: 'pillar_partner' },
  { number: '10', id: 'trust', name: 'NTRIP TRUST', workspace: 'admin', primaryRoute: '/admin', status: 'PARTIALLY_COMPLETE', summaryKey: 'pillar_trust' },
  { number: '11', id: 'navi', name: 'NAVI', workspace: 'customer', primaryRoute: '/ai', status: 'IMPLEMENTED', summaryKey: 'pillar_navi' },
  { number: '12', id: 'connect', name: 'NTRIP CONNECT', workspace: 'admin', primaryRoute: '/unified', status: 'CONFIGURATION_REQUIRED', summaryKey: 'pillar_connect' },
] as const;

export const NTRIP_ONE_CORE_DOMAINS = [
  'identity',
  'authentication',
  'authorization',
  'organizations',
  'tenants',
  'branches',
  'memberships',
  'catalog',
  'locations',
  'resources',
  'availability',
  'reservations',
  'pricing',
  'promotions',
  'orders',
  'fulfillment',
  'payments',
  'financial_ledger',
  'refunds',
  'settlements',
  'crm',
  'staff',
  'inventory',
  'loyalty',
  'affiliate',
  'social',
  'content',
  'search',
  'geo',
  'notifications',
  'analytics',
  'integration',
  'audit',
  'configuration',
] as const;

export type CoreDomainId = (typeof NTRIP_ONE_CORE_DOMAINS)[number];

export interface WorkspaceDefinition {
  id: WorkspaceId;
  route: string;
  requiredRoles: readonly UnifiedRole[] | 'PUBLIC';
  labelKey: string;
  modulesCount: number;
}

export const UNIFIED_WORKSPACES: readonly WorkspaceDefinition[] = [
  { id: 'customer', route: '/', requiredRoles: 'PUBLIC', labelKey: 'ws_customer', modulesCount: 22 },
  {
    id: 'business',
    route: '/business',
    requiredRoles: [
      'business_owner',
      'branch_manager',
      'front_desk',
      'cashier',
      'service_staff',
      'housekeeping',
      'maintenance_staff',
      'finance_staff',
      'marketing_staff',
      'platform_admin',
      'super_admin',
    ],
    labelKey: 'ws_business',
    modulesCount: 26,
  },
  {
    id: 'partner',
    route: '/partner',
    requiredRoles: ['local_guide', 'creator', 'affiliate', 'business_owner', 'platform_admin', 'super_admin'],
    labelKey: 'ws_partner',
    modulesCount: 13,
  },
  {
    id: 'admin',
    route: '/admin',
    requiredRoles: ['support_agent', 'moderator', 'platform_admin', 'super_admin'],
    labelKey: 'ws_admin',
    modulesCount: 19,
  },
] as const;

// ============================================================================
// PORTED FROM NTRIP-PRO (src/contracts/ntripIntegrationContract.ts v1.2.0)
// ============================================================================

export const NTRIP_API_V1_2_VERSION = '1.2.0' as const;

export const NTRIP_V1_2_ENDPOINTS = [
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

export interface OutboxEventV8 {
  eventId: string;
  eventType: string;
  tenantId: string;
  correlationId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: 'PENDING' | 'DELIVERED' | 'FAILED' | 'DEAD_LETTER';
  attemptCount: number;
  maxAttempts: number;
  nextRetryAt?: string;
  lastErrorCode?: string;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export interface WebhookVerificationInput {
  signature: string;
  expectedSignature: string;
  timestampEpochSec: number;
  nonceKey: string;
  seenNonces: Set<string>;
  nowEpochSec?: number;
  maxSkewSeconds?: number;
}

export interface WebhookVerificationResult {
  ok: boolean;
  code: 'OK' | 'INVALID_SIGNATURE' | 'TIMESTAMP_EXPIRED' | 'REPLAY_DETECTED';
  message: string;
}

export function verifyWebhookEnvelope(input: WebhookVerificationInput): WebhookVerificationResult {
  const nowSec = input.nowEpochSec ?? Math.floor(Date.now() / 1000);
  const maxSkew = input.maxSkewSeconds ?? 300;
  if (!Number.isFinite(input.timestampEpochSec) || Math.abs(nowSec - input.timestampEpochSec) > maxSkew) {
    return {
      ok: false,
      code: 'TIMESTAMP_EXPIRED',
      message: `Webhook timestamp outside allowed +/- ${maxSkew}s window.`,
    };
  }
  if (!input.signature || !input.expectedSignature || !constantTimeEqual(input.signature, input.expectedSignature)) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      message: 'Webhook signature mismatch.',
    };
  }
  if (input.seenNonces.has(input.nonceKey)) {
    return {
      ok: false,
      code: 'REPLAY_DETECTED',
      message: 'Webhook nonce has already been processed.',
    };
  }
  input.seenNonces.add(input.nonceKey);
  return { ok: true, code: 'OK', message: 'Webhook envelope verified.' };
}

export function computeRetryDelayMs(attemptIndex: number): number {
  const baseMs = 1_000;
  return Math.min(baseMs * 2 ** Math.max(0, attemptIndex), 60_000);
}

export function advanceOutboxRetry(
  event: OutboxEventV8,
  outcome: 'SUCCESS' | 'TRANSIENT_FAILURE',
  nowMs: number = Date.now(),
  errorCode = 'UPSTREAM_UNAVAILABLE'
): OutboxEventV8 {
  if (outcome === 'SUCCESS') {
    return { ...event, status: 'DELIVERED', nextRetryAt: undefined, lastErrorCode: undefined };
  }
  const nextAttempts = (event.attemptCount ?? 0) + 1;
  const maxAttempts = event.maxAttempts ?? 6;
  if (nextAttempts >= maxAttempts) {
    return {
      ...event,
      status: 'DEAD_LETTER',
      attemptCount: nextAttempts,
      nextRetryAt: undefined,
      lastErrorCode: errorCode,
    };
  }
  return {
    ...event,
    status: 'FAILED',
    attemptCount: nextAttempts,
    nextRetryAt: new Date(nowMs + computeRetryDelayMs(nextAttempts - 1)).toISOString(),
    lastErrorCode: errorCode,
  };
}

// ============================================================================
// TIM ECOSYSTEM CONNECT — Versioned Integration Contracts (Zero fake live!)
// ============================================================================

export interface EcosystemConnector {
  id: string;
  name: string;
  category: 'platform' | 'erp' | 'hospitality' | 'fb' | 'wellness' | 'talent' | 'education';
  contractVersion: string;
  entityOwner: string;
  connectionStatus: 'CONTRACT_READY' | 'SYNTHETIC_PILOT' | 'UNCONFIGURED';
  dataScopes: readonly string[];
  customerZero: boolean;
}

export const TIM_ECOSYSTEM_CONNECTORS: readonly EcosystemConnector[] = [
  { id: 'tim-tech-hub', name: 'TIM TECH HUB', category: 'platform', contractVersion: '1.0.0', entityOwner: 'tim_identity', connectionStatus: 'CONTRACT_READY', dataScopes: ['org.read', 'consent.read'], customerZero: false },
  { id: 'nexo-erp', name: 'NEXO ERP', category: 'erp', contractVersion: '1.0.0', entityOwner: 'nexo_ledger', connectionStatus: 'UNCONFIGURED', dataScopes: ['invoice.sync', 'inventory.sync'], customerZero: false },
  { id: 'vinaoffice', name: 'VinaOffice', category: 'erp', contractVersion: '1.0.0', entityOwner: 'vinaoffice_org', connectionStatus: 'UNCONFIGURED', dataScopes: ['staff.sync', 'shift.read'], customerZero: false },
  { id: 'socivi', name: 'SOCIVI', category: 'platform', contractVersion: '1.0.0', entityOwner: 'socivi_social', connectionStatus: 'UNCONFIGURED', dataScopes: ['content.publish', 'profile.link'], customerZero: false },
  { id: 'nestra', name: 'NESTRA', category: 'hospitality', contractVersion: '1.2.0', entityOwner: 'nestra_supply', connectionStatus: 'SYNTHETIC_PILOT', dataScopes: ['property.sync', 'availability.read', 'booking.events'], customerZero: true },
  { id: 'vivora', name: 'VIVORA', category: 'wellness', contractVersion: '1.2.0', entityOwner: 'vivora_ops', connectionStatus: 'SYNTHETIC_PILOT', dataScopes: ['catalog.sync', 'appointment.events', 'staff.read'], customerZero: true },
  { id: 'bakera', name: 'BAKERA', category: 'fb', contractVersion: '1.2.0', entityOwner: 'bakera_ops', connectionStatus: 'SYNTHETIC_PILOT', dataScopes: ['product.sync', 'preorder.events', 'pickup.sync'], customerZero: true },
  { id: 'roar-coffee', name: 'ROAR Coffee', category: 'fb', contractVersion: '1.2.0', entityOwner: 'roar_ops', connectionStatus: 'SYNTHETIC_PILOT', dataScopes: ['menu.sync', 'table.events', 'qr_order.events', 'loyalty.sync'], customerZero: true },
  { id: 'malay-house', name: 'Malay House', category: 'fb', contractVersion: '1.2.0', entityOwner: 'malay_house_ops', connectionStatus: 'SYNTHETIC_PILOT', dataScopes: ['menu.sync', 'table.events', 'pos.events', 'kitchen.events'], customerZero: true },
  { id: 'viecai', name: 'ViecAI', category: 'talent', contractVersion: '1.0.0', entityOwner: 'viecai_hr', connectionStatus: 'UNCONFIGURED', dataScopes: ['job.post', 'staff.refer'], customerZero: false },
  { id: 'hoc-hanh', name: 'Học Hành', category: 'education', contractVersion: '1.0.0', entityOwner: 'hochanh_lms', connectionStatus: 'UNCONFIGURED', dataScopes: ['course.sync', 'workshop.sync'], customerZero: false },
  { id: 'ntrip-pro-os', name: 'NTRIP Business Local OS (ex-NTrip Pro)', category: 'platform', contractVersion: '1.2.0', entityOwner: 'ntrip_unified', connectionStatus: 'CONTRACT_READY', dataScopes: ['catalog.sync', 'availability.sync', 'booking.events', 'payment.events', 'analytics.read'], customerZero: true },
] as const;

export function resolveOperatingMode(
  appMode: string,
  allowDemoData: boolean,
  commercialApproved = false
): UnifiedOperatingMode {
  const normalized = appMode.trim().toUpperCase();
  if (normalized === 'MAINTENANCE') return 'MAINTENANCE';
  if (normalized === 'READ_ONLY') return 'READ_ONLY';
  if (normalized === 'PRODUCTION') {
    return commercialApproved ? 'COMMERCIAL' : 'LIVE_PILOT';
  }
  return allowDemoData ? 'EXPERIENCE' : 'LIVE_PILOT';
}
