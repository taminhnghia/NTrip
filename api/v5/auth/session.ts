import { extractBearerToken, verifySupabaseBearerToken } from '../../../server/lib/auth.js';
import { ApiError } from '../../../server/lib/errors.js';
import { sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['GET', 'POST'], async ({ req, res, config, correlationId }) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Missing Bearer access token.');
  }
  const principal = await verifySupabaseBearerToken(token, config);
  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    user: {
      userId: principal.userId,
      role: principal.role,
      emailVerified: principal.emailVerified,
      organizationIds: principal.organizationIds,
    },
  });
});
