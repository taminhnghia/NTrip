import { getReleaseVersion } from '../../server/lib/releaseInfo.js';
import { getPublicHealthMetadata } from '../../src/config/serverEnv.js';
import { sendJson, withApiHandler } from '../_utils.js';

export default withApiHandler(['GET'], async ({ res, config }) => {
  const payload = getPublicHealthMetadata(config, getReleaseVersion());
  sendJson(res, payload.status === 'ok' ? 200 : 503, payload);
});
