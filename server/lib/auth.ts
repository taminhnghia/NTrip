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
  fullName?: string;
  phone?: string;
  role: ServerRole;
  organizationIds: string[];
  emailVerified: boolean;
}

export const SESSION_ACCESS_COOKIE = 'ntrip_at';
export const SESSION_REFRESH_COOKIE = 'ntrip_rt';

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

export function parseCookieHeader(cookieHeader?: string | string[]): Record<string, string> {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function extractSessionCookies(cookieHeader?: string | string[]): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  const parsed = parseCookieHeader(cookieHeader);
  const accessToken = parsed[SESSION_ACCESS_COOKIE] && parsed[SESSION_ACCESS_COOKIE].length > 10 ? parsed[SESSION_ACCESS_COOKIE] : null;
  const refreshToken = parsed[SESSION_REFRESH_COOKIE] && parsed[SESSION_REFRESH_COOKIE].length > 10 ? parsed[SESSION_REFRESH_COOKIE] : null;
  return { accessToken, refreshToken };
}

export function isSecureCookieRequest(
  headers: Record<string, string | string[] | undefined>,
  config: ServerConfig
): boolean {
  if (config.isProduction) return true;
  const proto = headers['x-forwarded-proto'];
  const protoStr = Array.isArray(proto) ? proto[0] : proto;
  if (typeof protoStr === 'string' && protoStr.toLowerCase().includes('https')) return true;
  return config.appUrl.startsWith('https://');
}

function formatSessionCookie(name: string, value: string, maxAgeSeconds: number, isSecure: boolean): string {
  const encoded = encodeURIComponent(value);
  const attrs = [
    `${name}=${encoded}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    isSecure ? 'Secure' : '',
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
    isSecure ? 'Partitioned' : '',
  ].filter(Boolean);
  return attrs.join('; ');
}

export function buildSessionCookieHeaders(
  tokens: { accessToken: string; refreshToken?: string | null; expiresIn?: number },
  isSecure: boolean
): string[] {
  const accessMaxAge =
    typeof tokens.expiresIn === 'number' && Number.isFinite(tokens.expiresIn) && tokens.expiresIn > 60
      ? Math.min(Math.floor(tokens.expiresIn), 60 * 60 * 24 * 7)
      : 60 * 60;
  const headers = [formatSessionCookie(SESSION_ACCESS_COOKIE, tokens.accessToken, accessMaxAge, isSecure)];
  if (tokens.refreshToken && tokens.refreshToken.length > 10) {
    headers.push(formatSessionCookie(SESSION_REFRESH_COOKIE, tokens.refreshToken, 60 * 60 * 24 * 30, isSecure));
  }
  return headers;
}

export function buildClearSessionCookieHeaders(isSecure: boolean): string[] {
  return [
    formatSessionCookie(SESSION_ACCESS_COOKIE, '', 0, isSecure),
    formatSessionCookie(SESSION_REFRESH_COOKIE, '', 0, isSecure),
  ];
}

export function assertSameOriginOrCustomHeader(
  headers: Record<string, string | string[] | undefined>,
  config: ServerConfig
): void {
  const requestedWith = headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.trim().length > 0) {
    return;
  }
  const originRaw = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  const hostRaw = Array.isArray(headers['x-forwarded-host'])
    ? headers['x-forwarded-host'][0]
    : headers['x-forwarded-host'] || (Array.isArray(headers.host) ? headers.host[0] : headers.host);
  if (typeof originRaw === 'string' && originRaw.trim()) {
    const cleanOrigin = originRaw.trim().replace(/\/+$/, '');
    if (config.security.allowedOrigins.includes(cleanOrigin)) return;
    if (typeof hostRaw === 'string' && hostRaw.trim()) {
      try {
        const originHost = new URL(cleanOrigin).host.toLowerCase();
        const reqHost = hostRaw.split(',')[0].trim().toLowerCase();
        if (originHost === reqHost) return;
      } catch {
        // Fall through to reject
      }
    }
  }
  throw new ApiError(403, 'FORBIDDEN', 'Cross-origin session mutation rejected.');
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

interface DbProfileRow {
  id?: string;
  email?: string;
  full_name?: string;
  phone?: string | null;
  role?: string;
  email_verified?: boolean;
}

async function fetchAuthoritativeUserProfile(
  userId: string,
  config: ServerConfig,
  fetchImpl: typeof fetch
): Promise<DbProfileRow | null> {
  if (!config.supabase.url || !config.supabase.serviceRoleKey || !config.flags.enableRealDatabase) {
    return null;
  }
  try {
    const resp = await fetchImpl(
      `${config.supabase.url}/rest/v1/ntrip_users?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,phone,role,email_verified&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: config.supabase.serviceRoleKey,
          Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
          Accept: 'application/json',
        },
      }
    );
    if (!resp.ok) return null;
    const rows = (await resp.json()) as DbProfileRow[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return rows[0];
  } catch {
    return null;
  }
}

export async function refreshSupabaseSession(
  refreshToken: string,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number } | null> {
  if (!config.flags.enableRealAuth || !config.supabase.url || !config.supabase.anonKey || !refreshToken) {
    return null;
  }
  try {
    const resp = await fetchImpl(`${config.supabase.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabase.anonKey,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!json.access_token || json.access_token.length <= 10) return null;
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token || refreshToken,
      expiresIn: typeof json.expires_in === 'number' && json.expires_in > 0 ? json.expires_in : 3600,
    };
  } catch {
    return null;
  }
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
    user_metadata?: { full_name?: string; phone?: string };
    app_metadata?: { role?: string; organization_ids?: string[] };
  };
  if (!user.id || !user.email) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Malformed identity response.');
  }

  // Never trust client user_metadata.role; check server-signed app_metadata + authoritative DB row
  const appMetaRole = user.app_metadata?.role;
  const authRole: ServerRole =
    appMetaRole && appMetaRole in ROLE_ORDER ? (appMetaRole as ServerRole) : 'customer';

  const dbProfile = await fetchAuthoritativeUserProfile(user.id, config, fetchImpl);
  const dbRole =
    dbProfile?.role && dbProfile.role in ROLE_ORDER ? (dbProfile.role as ServerRole) : null;

  // Authoritative DB role wins when present (protected by RLS + role-guard triggers);
  // falls back to server-signed app_metadata.role when profile row is not yet backfilled.
  const role: ServerRole = dbRole ?? authRole;

  const organizationIds = Array.isArray(user.app_metadata?.organization_ids)
    ? user.app_metadata!.organization_ids.filter((x): x is string => typeof x === 'string')
    : [];

  const fullName =
    (dbProfile?.full_name || '').trim() ||
    (user.user_metadata?.full_name || '').trim() ||
    user.email.split('@')[0] ||
    '';
  const phone = (dbProfile?.phone || user.user_metadata?.phone || '').trim();

  return {
    userId: user.id,
    email: user.email,
    fullName,
    phone,
    role,
    organizationIds,
    emailVerified: Boolean(user.email_confirmed_at) || Boolean(dbProfile?.email_verified),
  };
}

export async function resolveRequestPrincipal(
  headers: Record<string, string | string[] | undefined>,
  config: ServerConfig,
  fetchImpl: typeof fetch = fetch
): Promise<AuthenticatedPrincipal | null> {
  const bearer = extractBearerToken(headers.authorization);
  if (bearer) {
    return verifySupabaseBearerToken(bearer, config, fetchImpl);
  }
  const { accessToken } = extractSessionCookies(headers.cookie);
  if (accessToken) {
    return verifySupabaseBearerToken(accessToken, config, fetchImpl);
  }
  return null;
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
