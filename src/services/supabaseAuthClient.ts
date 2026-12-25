/**
 * NTrip V5.4 — Real Supabase Authentication Client Adapter (Browser-Safe)
 * - Uses ONLY public VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (never service_role!)
 * - Stores session tokens in JS memory by default (never persisting raw bearer tokens to localStorage)
 * - Gracefully disabled in PUBLIC_DEMO when real auth flags or env vars are absent
 */

import { CAPABILITY_FLAGS } from '@/config/appConfig';

export interface SupabaseAuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  role: string;
}

export interface SupabaseAuthResult<T = unknown> {
  ok: boolean;
  status: 'OK' | 'DISABLED' | 'ERROR';
  data?: T;
  message: string;
}

const env =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Partial<Record<string, string | undefined>>)
    : {};

function getPublicSupabaseConfig() {
  const url = (env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || '').trim();
  const enabled = Boolean(CAPABILITY_FLAGS.ENABLE_REAL_AUTH && url && anonKey);
  return { url, anonKey, enabled };
}

// Keep access token strictly in JS memory rather than localStorage
let inMemoryAccessToken: string | null = null;

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function clearInMemorySession(): void {
  inMemoryAccessToken = null;
}

export async function signUpWithEmail(email: string, password: string): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'Real account registration is disabled in PUBLIC_DEMO.',
    };
  }
  const resp = await fetch(`${cfg.url}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
    body: JSON.stringify({ email, password }),
  });
  const json = (await resp.json()) as { id?: string; email?: string; msg?: string; error_description?: string };
  if (!resp.ok || !json.id) {
    return { ok: false, status: 'ERROR', message: json.error_description || json.msg || 'Registration failed.' };
  }
  return {
    ok: true,
    status: 'OK',
    data: { id: json.id, email: json.email || email, emailVerified: false, role: 'customer' },
    message: 'Verification email sent.',
  };
}

export async function signInWithEmail(email: string, password: string): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'Real login is disabled in PUBLIC_DEMO.',
    };
  }
  const resp = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
    body: JSON.stringify({ email, password }),
  });
  const json = (await resp.json()) as {
    access_token?: string;
    user?: { id: string; email: string; email_confirmed_at?: string | null; app_metadata?: { role?: string } };
    error_description?: string;
  };
  if (!resp.ok || !json.access_token || !json.user) {
    return { ok: false, status: 'ERROR', message: json.error_description || 'Invalid credentials.' };
  }
  inMemoryAccessToken = json.access_token;
  return {
    ok: true,
    status: 'OK',
    data: {
      id: json.user.id,
      email: json.user.email,
      emailVerified: Boolean(json.user.email_confirmed_at),
      role: json.user.app_metadata?.role || 'customer',
    },
    message: 'Signed in.',
  };
}

export async function signOutSession(): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  const token = inMemoryAccessToken;
  clearInMemorySession();
  if (!cfg.enabled || !token) {
    return { ok: true, status: cfg.enabled ? 'OK' : 'DISABLED', message: 'Session cleared.' };
  }
  await fetch(`${cfg.url}/auth/v1/logout`, {
    method: 'POST',
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
  });
  return { ok: true, status: 'OK', message: 'Signed out.' };
}

export async function requestPasswordRecovery(email: string): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'Password recovery is disabled in PUBLIC_DEMO.',
    };
  }
  const resp = await fetch(`${cfg.url}/auth/v1/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
    body: JSON.stringify({ email }),
  });
  return resp.ok
    ? { ok: true, status: 'OK', message: 'Recovery instructions sent if account exists.' }
    : { ok: false, status: 'ERROR', message: 'Unable to send recovery email.' };
}

export function getGoogleOAuthAuthorizeUrl(redirectTo: string): SupabaseAuthResult<{ url: string }> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 'DISABLED',
      message: 'Google OAuth is disabled in PUBLIC_DEMO.',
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
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled || !inMemoryAccessToken) {
    return { ok: false, status: 'DISABLED', message: 'Sign in with a real account to export server data.' };
  }
  const resp = await fetch('/api/v5/account/export', {
    method: 'GET',
    headers: { Authorization: `Bearer ${inMemoryAccessToken}` },
  });
  const json = (await resp.json()) as Record<string, unknown>;
  return resp.ok
    ? { ok: true, status: 'OK', data: json, message: 'Data export ready.' }
    : { ok: false, status: 'ERROR', message: 'Data export failed.' };
}

export async function requestAccountDeletion(reason = ''): Promise<SupabaseAuthResult> {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled || !inMemoryAccessToken) {
    return { ok: false, status: 'DISABLED', message: 'Sign in with a real account to request deletion.' };
  }
  const resp = await fetch('/api/v5/account/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${inMemoryAccessToken}` },
    body: JSON.stringify({ confirmPhrase: 'DELETE MY ACCOUNT', reason }),
  });
  return resp.ok
    ? { ok: true, status: 'OK', message: 'Deletion scheduled (30-day retention window).' }
    : { ok: false, status: 'ERROR', message: 'Deletion request failed.' };
}
