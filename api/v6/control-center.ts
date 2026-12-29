import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../server/lib/auth.js';
import { getReleaseVersion } from '../../server/lib/releaseInfo.js';
import { buildControlCenterSnapshot } from '../../server/lib/v6Commercial.js';
import { sendJson, withApiHandler } from '../_utils.js';

export default withApiHandler(['GET'], async ({ req, res, config, correlationId }) => {
  // Enforce admin RBAC whenever real auth is enabled; PUBLIC_DEMO serves non-sensitive status only
  if (config.flags.enableRealAuth || config.isProduction) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin', 'finance']);
  }

  const snapshot = buildControlCenterSnapshot(config, getReleaseVersion());
  sendJson(res, 200, { ok: true, correlationId, ...snapshot });
});
