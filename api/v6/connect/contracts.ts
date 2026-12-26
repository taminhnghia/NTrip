import { NTRIP_CONNECT_CONTRACT } from '../../../server/lib/v6Commercial.js';
import { sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['GET'], async ({ res, config, correlationId }) => {
  sendJson(res, 200, {
    ok: true,
    correlationId,
    environment: config.environment,
    enabled: config.flags.enableNtripProSync,
    configured: config.ntripPro.configured,
    contract: NTRIP_CONNECT_CONTRACT,
  });
});
