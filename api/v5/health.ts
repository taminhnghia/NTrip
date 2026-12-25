import { getReleaseVersion } from '../../server/lib/releaseInfo';
import { getPublicHealthMetadata } from '../../src/config/serverEnv';
import { sendJson, withApiHandler } from '../_utils';

export default withApiHandler(['GET'], async ({ res, config }) => {
  const payload = getPublicHealthMetadata(config, getReleaseVersion());
  sendJson(res, payload.status === 'ok' ? 200 : 503, payload);
});
