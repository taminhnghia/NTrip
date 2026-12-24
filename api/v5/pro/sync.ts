import { ApiError } from '../../../server/lib/errors';
import { verifyProSyncSignature } from '../../../server/lib/ntripProSync';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (!config.flags.enableNtripProSync || !config.ntripPro.sharedSecret) {
    throw new ApiError(
      503,
      'INTEGRATION_DISABLED',
      'NTrip Pro interoperability is disabled; NTrip operates independently.'
    );
  }
  const sig = typeof req.headers['x-ntrip-signature'] === 'string' ? req.headers['x-ntrip-signature'] : '';
  const body = await readJsonBody(req);
  const rawBody = JSON.stringify(body);
  if (!verifyProSyncSignature(rawBody, sig, config.ntripPro.sharedSecret)) {
    throw new ApiError(401, 'PAYMENT_SIGNATURE_INVALID', 'Invalid NTrip Pro sync signature.');
  }
  sendJson(res, 200, {
    ok: true,
    correlationId,
    status: 'ACCEPTED',
  });
});
