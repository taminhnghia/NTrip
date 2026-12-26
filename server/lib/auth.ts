/**
 * NTrip V5.4 — Server-Side Authentication, RBAC & Audit Log Helper
 * Verifies Supabase Bearer JWTs server-side (fail-closed when unconfigured).
 * Never trusts client-supplied role or userId claims without server verification.
 */

import { ApiError, maskEmail, maskIp } from './errors.js';
import type { ServerConfig } from '../../src/config/serverEnv.js';

export type ServerRole =
  | 'customer'
  | 'creator'
  | 'partner_staff'
  | 'partner_owner'
  | 'support'
  | 'finance'
  | 'admin'
  | 'super_admin';

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  role: ServerRole;
  organizationIds: string[];
  emailVerified: boolean;
}

export interface AuditEventRecord {
  actorUserId: string | null;
  actorRole: ServerRole | 'system' | 'anonymous';
  action: string;
  targetType: string;
  targetId: string;
  ipMasked: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const ROLE_ORDER: Record<ServerRole, number> = {
  customer: 1,
  creator: 2,
  partner_staff: 3,
  partner_owner: 4,
  support: 4.5,
  finance: 5,
  admin: 6,
  super_admin: 7,
};

export function extractBearerToken(authorizationHeader?: string | string[]): string | null {
  const raw = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader;
  if (!raw || typeof raw !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match && match[1].trim().length > 10 ? match[1].trim() : null;
}

export function hasRole(principal: AuthenticatedPrincipal, allowed: readonly ServerRole[]): boolean {
  if (principal.role === 'super_admin') return true;
  return allowed.includes(principal.role);
}

export function hasMinRole(principal: AuthenticatedPrincipal, minRole: ServerRole): boolean {
  return ROLE_ORDER[principal.role] >= ROLE_ORDER[minRole];
}

export function assertAuthorized(principal: AuthenticatedPrincipal | null, allowed: readonly ServerRole[]): AuthenticatedPrincipal {
  if (!principal) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  if (!hasRole(principal, allowed)) {
    throw new ApiError(403, 'FORBIDDEN', 'Insufficient permissions for this action.');
  }
  return principal;
}

export function assertTenantAccess(
  principal: AuthenticatedPrincipal,
  resourceOwnerUserId: string | null,
  resourceOrganizationId?: string | null
): void {
  if (principal.role === 'admin' || principal.role === 'super_admin') return;
  if (resourceOwnerUserId && principal.userId === resourceOwnerUserId) return;
  if (resourceOrganizationId && principal.organizationIds.includes(resourceOrganizationId)) return;
  throw new ApiError(403, 'FORBIDDEN', 'Cross-account or cross-organization access denied.');
}

export async function verifySupabaseBearerToken(
  token: string,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<AuthenticatedPrincipal> {
  if (!config.flags.enableRealAuth || !config.supabase.url || !config.supabase.anonKey) {
    throw new ApiError(
      503,
      'SERVICE_NOT_CONFIGURED',
      'Supabase Authentication is not configured in this environment.'
    );
  }
  const resp = await fetchImpl(`${config.supabase.url}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: config.supabase.anonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!resp.ok) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired access token.');
  }
  const user = (await resp.json()) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    app_metadata?: { role?: string; organization_ids?: string[] };
  };
  if (!user.id || !user.email) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Malformed identity response.');
  }
  const candidateRole = user.app_metadata?.role;
  const role: ServerRole =
    candidateRole && candidateRole in ROLE_ORDER ? (candidateRole as ServerRole) : 'customer';
  const organizationIds = Array.isArray(user.app_metadata?.organization_ids)
    ? user.app_metadata!.organization_ids.filter((x): x is string => typeof x === 'string')
    : [];

  return {
    userId: user.id,
    email: user.email,
    role,
    organizationIds,
    emailVerified: Boolean(user.email_confirmed_at),
  };
}

export function buildAuditEvent(params: {
  principal: AuthenticatedPrincipal | null;
  action: string;
  targetType: string;
  targetId: string;
  ip?: string;
  metadata?: Record<string, unknown>;
}): AuditEventRecord {
  const safeMeta: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params.metadata ?? {})) {
    if (/secret|token|password|apikey|checksum|authorization/i.test(k)) {
      safeMeta[k] = '[REDACTED]';
    } else if (/email/i.test(k) && typeof v === 'string') {
      safeMeta[k] = maskEmail(v);
    } else {
      safeMeta[k] = v;
    }
  }
  return {
    actorUserId: params.principal?.userId ?? null,
    actorRole: params.principal?.role ?? 'anonymous',
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    ipMasked: maskIp(params.ip ?? ''),
    metadata: safeMeta,
    createdAt: new Date().toISOString(),
  };
}
