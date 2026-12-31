import {
  assertSameOriginOrCustomHeader,
  buildClearSessionCookieHeaders,
  buildSessionCookieHeaders,
  extractBearerToken,
  extractSessionCookies,
  isSecureCookieRequest,
  refreshSupabaseSession,
  verifySupabaseBearerToken,
  type AuthenticatedPrincipal,
} from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils.js';

function formatSessionUser(principal: AuthenticatedPrincipal) {
  return {
    userId: principal.userId,
    id: principal.userId,
    email: principal.email,
    fullName: principal.fullName,
    phone: principal.phone,
    role: principal.role,
    emailVerified: principal.emailVerified,
    organizationIds: principal.organizationIds,
    rewardsPoints: 0,
  };
}

export default withApiHandler(['GET', 'POST', 'DELETE'], async ({ req, res, config, correlationId }) => {
  const isSecure = isSecureCookieRequest(req.headers, config);

  if (req.method === 'DELETE') {
    assertSameOriginOrCustomHeader(req.headers, config);
    const bearer = extractBearerToken(req.headers.authorization);
    const { accessToken } = extractSessionCookies(req.headers.cookie);
    const token = bearer || accessToken;
    if (token && config.flags.enableRealAuth && config.supabase.url && config.supabase.anonKey) {
      try {
        await fetch(`${config.supabase.url}/auth/v1/logout`, {
          method: 'POST',
          headers: { apikey: config.supabase.anonKey, Authorization: `Bearer ${token}` },
        });
      } catch {
        // Cookies will still be cleared below
      }
    }
    res.setHeader('Set-Cookie', buildClearSessionCookieHeaders(isSecure));
    sendJson(res, 200, { ok: true, signedOut: true, correlationId });
    return;
  }

  if (req.method === 'POST') {
    const rawBody = (await readJsonBody(req)) as {
      accessToken?: unknown;
      refreshToken?: unknown;
      expiresIn?: unknown;
    } | null;
    const bodyAccessToken =
      rawBody && typeof rawBody.accessToken === 'string' && rawBody.accessToken.trim().length > 10
        ? rawBody.accessToken.trim()
        : null;

    if (bodyAccessToken) {
      assertSameOriginOrCustomHeader(req.headers, config);
      const principal = await verifySupabaseBearerToken(bodyAccessToken, config);
      const refreshToken =
        rawBody && typeof rawBody.refreshToken === 'string' && rawBody.refreshToken.trim().length > 10
          ? rawBody.refreshToken.trim()
          : null;
      const expiresIn =
        rawBody && typeof rawBody.expiresIn === 'number' && Number.isFinite(rawBody.expiresIn)
          ? rawBody.expiresIn
          : 3600;
      res.setHeader(
        'Set-Cookie',
        buildSessionCookieHeaders({ accessToken: bodyAccessToken, refreshToken, expiresIn }, isSecure)
      );
      sendJson(res, 200, {
        ok: true,
        correlationId,
        environment: config.environment,
        user: formatSessionUser(principal),
      });
      return;
    }

    // Legacy Bearer-only POST caller support
    const bearer = extractBearerToken(req.headers.authorization);
    if (!bearer) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing Bearer access token.');
    }
    const principal = await verifySupabaseBearerToken(bearer, config);
    sendJson(res, 200, {
      ok: true,
      correlationId,
      environment: config.environment,
      user: formatSessionUser(principal),
    });
    return;
  }

  // GET: accept Bearer header first, then HttpOnly cookies with automatic refresh
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) {
    const principal = await verifySupabaseBearerToken(bearer, config);
    sendJson(res, 200, {
      ok: true,
      correlationId,
      environment: config.environment,
      user: formatSessionUser(principal),
    });
    return;
  }

  const { accessToken, refreshToken } = extractSessionCookies(req.headers.cookie);
  if (!accessToken && !refreshToken) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Missing Bearer access token.');
  }

  if (accessToken) {
    try {
      const principal = await verifySupabaseBearerToken(accessToken, config);
      sendJson(res, 200, {
        ok: true,
        correlationId,
        environment: config.environment,
        user: formatSessionUser(principal),
      });
      return;
    } catch (err) {
      const isUnauthorized = err instanceof ApiError && err.status === 401;
      if (!isUnauthorized || !refreshToken) {
        if (isUnauthorized) {
          res.setHeader('Set-Cookie', buildClearSessionCookieHeaders(isSecure));
        }
        throw err;
      }
    }
  }

  // Access token missing or expired — refresh using HttpOnly refresh cookie
  const refreshed = refreshToken ? await refreshSupabaseSession(refreshToken, config) : null;
  if (!refreshed) {
    res.setHeader('Set-Cookie', buildClearSessionCookieHeaders(isSecure));
    throw new ApiError(401, 'UNAUTHORIZED', 'Session expired. Please sign in again.');
  }

  const principal = await verifySupabaseBearerToken(refreshed.accessToken, config);
  res.setHeader('Set-Cookie', buildSessionCookieHeaders(refreshed, isSecure));
  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    user: formatSessionUser(principal),
  });
});
