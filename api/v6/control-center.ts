import fs from 'node:fs';
import path from 'node:path';
import { assertAuthorized, extractBearerToken, verifySupabaseBearerToken } from '../../server/lib/auth';
import { buildControlCenterSnapshot } from '../../server/lib/v6Commercial';
import { sendJson, withApiHandler } from '../_utils';

function readVersion(): string {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as { version?: string };
    return pkg.version || '6.0.1';
  } catch {
    return '6.0.1';
  }
}

export default withApiHandler(['GET'], async ({ req, res, config, correlationId }) => {
  // Enforce admin RBAC whenever real auth is enabled; PUBLIC_DEMO serves non-sensitive status only
  if (config.flags.enableRealAuth) {
    const token = extractBearerToken(req.headers.authorization);
    const principal = token ? await verifySupabaseBearerToken(token, config) : null;
    assertAuthorized(principal, ['admin', 'super_admin', 'finance']);
  }

  const snapshot = buildControlCenterSnapshot(config, readVersion());
  sendJson(res, 200, { ok: true, correlationId, ...snapshot });
});
