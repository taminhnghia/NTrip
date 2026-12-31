/**
 * NTrip V7.3.1 — Real Supabase Authentication Client Adapter (Browser-Safe)
 * - Uses ONLY public VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (never service_role!)
 * - Stores access token strictly in JS memory (never persists raw bearer tokens in localStorage)
 * - Supports Sign Up, Sign In, Sign Out, Email Verification + Resend, Forgot/Reset/Change Password,
 *   Auth Callback hash consumption, server-verified session lookup, Data Export & Deletion.
 * - Never trusts client user_metadata.role; roles come exclusively from server verification.
 */

import { APP_CONFIG, CAPABILITY_FLAGS } from '@/config/appConfig';

export interface SupabaseAuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  emailVerified: boolean;
  role: string;
}

export interface SupabaseAuthResult<T = unknown> {
  ok: boolean;
  status: 'OK' | 'DISABLED' | 'ERROR';
  data?: T;
  message: string;
  errorCode?: string;
}

const env =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Partial<Record<string, string | undefined>>)
    : {};

export function getPublicSupabaseConfig() {
  const url = (env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || '').trim();
  const enabled = Boolean(CAPABILITY_FLAGS.ENABLE_REAL_AUTH && url && anonKey);
  const googleOAuthEnabled = enabled && env.VITE_ENABLE_GOOGLE_OAUTH === 'true';
  return { url, anonKey, enabled, googleOAuthEnabled };
}

export function isRealAuthConfigured(): boolean {
  return getPublicSupabaseConfig().enabled;
}

export function isGoogleOAuthConfigured(): boolean {
  return getPublicSupabaseConfig().googleOAuthEnabled;
}

/** Validates internal post-login redirects to prevent open-redirect vulnerabilities. */
export function isSafeInternalRedirect(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.includes('://')) return false;
  if (trimmed.includes('\\')) return false;
  return true;
}

export function buildAuthCallbackUrl(locale: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : APP_CONFIG.siteUrl;
  return origin ? `${origin}/${locale}/auth/callback` : `/${locale}/auth/callback`;
}

// Keep access token strictly in JS memory rather than localStorage/sessionStorage.
// Persistent reload sessions use server-set HttpOnly cookies via /api/v5/auth/session.
let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
let inMemoryExpiresAtMs: number | null = null;
let pendingSessionRestore: Promise<SupabaseAuthResult<SupabaseAuthUser>> | null = null;

export function getInMemoryAccessToken(): string | null {
  if (!inMemoryAccessToken) return null;
  if (inMemoryExpiresAtMs && Date.now() >= inMemoryExpiresAtMs) {
    inMemoryAccessToken = null;
    inMemoryExpiresAtMs = null;
    return null;
  }
  return inMemoryAccessToken;
}

export function isInMemorySessionExpired(): boolean {
  return Boolean(inMemoryExpiresAtMs && Date.now() >= inMemoryExpiresAtMs);
}

export function clearInMemorySession(): void {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
  inMemoryExpiresAtMs = null;
  pendingSessionRestore = null;
}

function setInMemorySession(accessToken: string, expiresInSeconds?: number, refreshToken?: string | null): void {
  inMemoryAccessToken = accessToken;
  if (refreshToken && refreshToken.length > 10) {
    inMemoryRefreshToken = refreshToken;
  }
  inMemoryExpiresAtMs =
    typeof expiresInSeconds === 'number' && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
      ? Date.now() + expiresInSeconds * 1000
      : null;
}

interface RawSessionUserPayload {
  userId?: string;
  id?: string;
  email?: string;
  fullName?: string;
  phone?: string;
  role?: string;
  emailVerified?: boolean;
}

function normalizeServerSessionUser(raw?: RawSessionUserPayload | null): SupabaseAuthUser | null {
  if (!raw) return null;
  const resolvedId = (raw.userId || raw.id || '').trim();
  if (!resolvedId) return null;
  const email = (raw.email || '').trim();
  return {
    id: resolvedId,
    email,
    fullName: (raw.fullName || '').trim() || (email ? email.split('@')[0] : ''),
    phone: (raw.phone || '').trim(),
    emailVerified: Boolean(raw.emailVerified),
    role: raw.role || 'customer',
  };
}

async function syncServerSessionCookie(
  accessToken: string,
  refreshToken?: string | null,
  expiresIn?: number
): Promise<SupabaseAuthUser | null> {
  try {
    const resp = await fetch('/api/v5/auth/session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NTrip',
      },
      body: JSON.stringify({
        accessToken,
        ...(refreshToken ? { refreshToken } : {}),
        ...(typeof expiresIn === 'number' && Number.isFinite(expiresIn) ? { expiresIn } : {}),
      }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { user?: RawSessionUserPayload };
    // Drop refresh token from JS memory once handed off to HttpOnly cookie
    inMemoryRefreshToken = null;
    return normalizeServerSessionUser(json.user);
  } catch {
    return null;
  }
}

export async function syncPendingCallbackSession(): Promise<SupabaseAuthUser | null> {
  const token = getInMemoryAccessToken();
  if (!token) return null;
  const expiresIn = inMemoryExpiresAtMs ? Math.max(60, Math.floor((inMemoryExpiresAtMs - Date.now()) / 1000)) : undefined;
  return syncServerSessionCookie(token, inMemoryRefreshToken, expiresIn);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  options?: { fullName?: string; phone?: string; redirectTo?: string }
): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'AUTH_NOT_CONFIGURED',
      message: 'Real account registration is not enabled in this environment.',
    };
  }
  const cleanEmail = email.trim().toLowerCase();
  const fullName = (options?.fullName || '').trim();
  const phone = (options?.phone || '').trim();
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
      body: JSON.stringify({
        email: cleanEmail,
        password,
        data: {
          full_name: fullName,
          phone,
        },
        ...(options?.redirectTo ? { email_redirect_to: options.redirectTo } : {}),
      }),
    });
    const json = (await resp.json()) as {
      id?: string;
      email?: string;
      user?: { id?: string; email?: string; email_confirmed_at?: string | null };
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      msg?: string;
      error_description?: string;
      error_code?: string;
    };
    const userId = json.user?.id || json.id;
    if (!resp.ok || !userId) {
      const errText = json.error_description || json.msg || 'Registration failed.';
      const isDuplicate =
        resp.status === 422 ||
        errText.toLowerCase().includes('already registered') ||
        errText.toLowerCase().includes('already exists');
      return {
        ok: false,
        status: 'ERROR',
        errorCode: isDuplicate ? 'USER_ALREADY_EXISTS' : json.error_code || 'SIGNUP_FAILED',
        message: errText,
      };
    }
    if (json.access_token) {
      setInMemorySession(json.access_token, json.expires_in, json.refresh_token);
      await syncServerSessionCookie(json.access_token, json.refresh_token, json.expires_in);
    }
    return {
      ok: true,
      status: 'OK',
      data: {
        id: userId,
        email: json.user?.email || json.email || cleanEmail,
        fullName,
        phone,
        emailVerified: Boolean(json.user?.email_confirmed_at),
        // Newly registered accounts strictly start as customer/traveller — never admin
        role: 'customer',
      },
      message: 'Verification email sent.',
    };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to reach authentication service.' };
  }
}

export async function signInWithEmail(email: string, password: string): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'AUTH_NOT_CONFIGURED',
      message: 'Real login is not enabled in this environment.',
    };
  }
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    const json = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: {
        id: string;
        email: string;
        email_confirmed_at?: string | null;
        user_metadata?: { full_name?: string; phone?: string };
        app_metadata?: { role?: string };
      };
      error_description?: string;
      msg?: string;
    };
    if (!resp.ok || !json.access_token || !json.user) {
      return {
        ok: false,
        status: 'ERROR',
        errorCode: 'INVALID_CREDENTIALS',
        message: json.error_description || json.msg || 'Invalid credentials.',
      };
    }
    setInMemorySession(json.access_token, json.expires_in, json.refresh_token);
    const serverVerified = await syncServerSessionCookie(json.access_token, json.refresh_token, json.expires_in);
    if (serverVerified) {
      return {
        ok: true,
        status: 'OK',
        data: {
          ...serverVerified,
          email: serverVerified.email || json.user.email,
          fullName: serverVerified.fullName || json.user.user_metadata?.full_name || json.user.email.split('@')[0] || '',
          phone: serverVerified.phone || json.user.user_metadata?.phone || '',
        },
        message: 'Signed in.',
      };
    }
    // Role is read strictly from server-signed app_metadata, NEVER user_metadata
    return {
      ok: true,
      status: 'OK',
      data: {
        id: json.user.id,
        email: json.user.email,
        fullName: json.user.user_metadata?.full_name || json.user.email.split('@')[0] || '',
        phone: json.user.user_metadata?.phone || '',
        emailVerified: Boolean(json.user.email_confirmed_at),
        role: json.user.app_metadata?.role || 'customer',
      },
      message: 'Signed in.',
    };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to reach authentication service.' };
  }
}

export async function signOutSession(): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  const token = getInMemoryAccessToken();
  clearInMemorySession();
  try {
    await fetch('/api/v5/auth/session', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'NTrip',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    // Also attempt direct logout below if token was present
  }
  if (!cfg.enabled || !token) {
    return { ok: true, status: cfg.enabled ? 'OK' : 'DISABLED', message: 'Session cleared.' };
  }
  try {
    await fetch(`${cfg.url}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
    });
  } catch {
    // Local session is already cleared in memory
  }
  return { ok: true, status: 'OK', message: 'Signed out.' };
}

export async function requestPasswordRecovery(
  email: string,
  redirectTo?: string
): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'AUTH_NOT_CONFIGURED',
      message: 'Password recovery is not enabled in this environment.',
    };
  }
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/recover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        ...(redirectTo ? { redirect_to: redirectTo } : {}),
      }),
    });
    return resp.ok
      ? { ok: true, status: 'OK', message: 'Recovery instructions sent if account exists.' }
      : { ok: false, status: 'ERROR', errorCode: 'RECOVERY_FAILED', message: 'Unable to send recovery email.' };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to reach authentication service.' };
  }
}

export async function resendVerificationEmail(
  email: string,
  redirectTo?: string
): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'AUTH_NOT_CONFIGURED',
      message: 'Email verification is not enabled in this environment.',
    };
  }
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/resend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
      body: JSON.stringify({
        type: 'signup',
        email: email.trim().toLowerCase(),
        ...(redirectTo ? { email_redirect_to: redirectTo } : {}),
      }),
    });
    return resp.ok
      ? { ok: true, status: 'OK', message: 'Verification email resent.' }
      : { ok: false, status: 'ERROR', errorCode: 'RESEND_FAILED', message: 'Unable to resend verification email.' };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to reach authentication service.' };
  }
}

export async function updatePassword(newPassword: string): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  const token = getInMemoryAccessToken();
  if (!cfg.enabled || !token) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'SESSION_REQUIRED',
      message: 'Valid authenticated session is required to update password.',
    };
  }
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ password: newPassword }),
    });
    const json = (await resp.json().catch(() => ({}))) as { msg?: string; error_description?: string };
    return resp.ok
      ? { ok: true, status: 'OK', message: 'Password updated successfully.' }
      : { ok: false, status: 'ERROR', errorCode: 'PASSWORD_UPDATE_FAILED', message: json.error_description || json.msg || 'Unable to update password.' };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to reach authentication service.' };
  }
}

/**
 * Safely consumes Supabase Auth callback parameters from URL fragment (#access_token=...&type=...)
 * into JS memory and IMMEDIATELY removes them from the browser URL bar via replaceState.
 */
export function consumeAuthCallbackFromHash(): {
  hasToken: boolean;
  type: string | null;
  error: string | null;
} {
  if (typeof window === 'undefined' || !window.location.hash) {
    return { hasToken: false, type: null, error: null };
  }
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  if (!hash.includes('access_token=') && !hash.includes('error=')) {
    return { hasToken: false, type: null, error: null };
  }
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const expiresInRaw = params.get('expires_in');
  const type = params.get('type');
  const error = params.get('error_description') || params.get('error');

  // Always strip sensitive auth tokens from URL immediately
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // Ignore history restriction
  }

  if (accessToken) {
    const expiresIn = expiresInRaw ? Number(expiresInRaw) : undefined;
    setInMemorySession(accessToken, Number.isFinite(expiresIn) ? expiresIn : undefined, refreshToken);
    return { hasToken: true, type, error: null };
  }
  return { hasToken: false, type, error };
}

/**
 * Verifies the active session against the NTrip backend (/api/v5/auth/session).
 * Sends in-memory Bearer token when available AND always sends same-origin HttpOnly cookies
 * so F5 reload, new tabs, and direct /admin URLs restore the server-verified session.
 * Never trusts client-stored roles.
 */
export async function fetchCurrentSessionUser(): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const token = getInMemoryAccessToken();
  try {
    const resp = await fetch('/api/v5/auth/session', {
      method: 'GET',
      credentials: 'same-origin',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (resp.status === 401) {
      clearInMemorySession();
      return { ok: false, status: 'ERROR', errorCode: 'SESSION_EXPIRED', message: 'No active session.' };
    }
    if (!resp.ok) {
      // Fallback to Supabase /auth/v1/user ONLY if we have a live in-memory token
      const cfg = getPublicSupabaseConfig();
      if (!cfg.enabled || !token) {
        return { ok: false, status: 'ERROR', errorCode: 'VERIFY_FAILED', message: 'Unable to verify session.' };
      }
      const userResp = await fetch(`${cfg.url}/auth/v1/user`, {
        method: 'GET',
        headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
      });
      if (!userResp.ok) {
        clearInMemorySession();
        return { ok: false, status: 'ERROR', errorCode: 'SESSION_EXPIRED', message: 'Session expired.' };
      }
      const u = (await userResp.json()) as {
        id: string;
        email?: string;
        email_confirmed_at?: string | null;
        user_metadata?: { full_name?: string; phone?: string };
        app_metadata?: { role?: string };
      };
      return {
        ok: true,
        status: 'OK',
        data: {
          id: u.id,
          email: u.email || '',
          fullName: u.user_metadata?.full_name || (u.email || '').split('@')[0] || '',
          phone: u.user_metadata?.phone || '',
          emailVerified: Boolean(u.email_confirmed_at),
          role: u.app_metadata?.role || 'customer',
        },
        message: 'Verified.',
      };
    }
    const json = (await resp.json()) as { user?: RawSessionUserPayload };
    const normalized = normalizeServerSessionUser(json.user);
    if (!normalized) {
      return { ok: false, status: 'ERROR', errorCode: 'VERIFY_FAILED', message: 'Invalid session payload.' };
    }
    return {
      ok: true,
      status: 'OK',
      data: normalized,
      message: 'Verified.',
    };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Unable to verify session.' };
  }
}

/** Deduplicated session bootstrap helper used by App mount and route guards. */
export function restoreSessionOnce(): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  if (!pendingSessionRestore) {
    pendingSessionRestore = fetchCurrentSessionUser().finally(() => {
      pendingSessionRestore = null;
    });
  }
  return pendingSessionRestore;
}

export function getGoogleOAuthAuthorizeUrl(redirectTo: string): SupabaseAuthResult<{ url: string }> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.googleOAuthEnabled) {
    return {
      ok: false,
      status: 'DISABLED',
      errorCode: 'OAUTH_NOT_CONFIGURED',
      message: 'Google OAuth is not configured in this environment.',
    };
  }
  const safeRedirect = encodeURIComponent(redirectTo);
  return {
    ok: true,
    status: 'OK',
    data: { url: `${cfg.url}/auth/v1/authorize?provider=google&redirect_to=${safeRedirect}` },
    message: 'OAuth redirect ready.',
  };
}

export async function requestAccountDataExport(): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  const token = getInMemoryAccessToken();
  try {
    const resp = await fetch('/api/v5/account/export', {
      method: 'GET',
      credentials: 'same-origin',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (resp.status === 401) {
      return { ok: false, status: 'DISABLED', message: 'Sign in with a real account to export server data.' };
    }
    const json = (await resp.json()) as Record<string, unknown>;
    return resp.ok
      ? { ok: true, status: 'OK', data: json, message: 'Data export ready.' }
      : { ok: false, status: 'ERROR', message: 'Data export failed.' };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Data export failed.' };
  }
}

export async function requestAccountDeletion(reason = ''): Promise<SupabaseAuthResult> {
  const token = getInMemoryAccessToken();
  try {
    const resp = await fetch('/api/v5/account/delete', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NTrip',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ confirmPhrase: 'DELETE MY ACCOUNT', reason }),
    });
    if (resp.status === 401) {
      return { ok: false, status: 'DISABLED', message: 'Sign in with a real account to request deletion.' };
    }
    return resp.ok
      ? { ok: true, status: 'OK', message: 'Deletion scheduled (30-day retention window).' }
      : { ok: false, status: 'ERROR', message: 'Deletion request failed.' };
  } catch {
    return { ok: false, status: 'ERROR', errorCode: 'NETWORK_ERROR', message: 'Deletion request failed.' };
  }
}
