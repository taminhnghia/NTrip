import { ApiError } from '../../../server/lib/errors.js';
import { verifyProSyncSignature } from '../../../server/lib/ntripProSync.js';
import { readRawAndJsonBody, sendJson, withApiHandler } from '../../_utils.js';

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  if (!config.flags.enableNtripProSync || !config.ntripPro.sharedSecret) {
    throw new ApiError(
      503,
      'INTEGRATION_DISABLED',
      'NTrip Pro interoperability is disabled; NTrip operates independently.'
    );
  }
  const sig = typeof req.headers['x-ntrip-signature'] === 'string' ? req.headers['x-ntrip-signature'] : '';
  // P0 fix: verify HMAC over exact received raw UTF-8 body bytes (not re-serialized JSON)
  const { raw } = await readRawAndJsonBody(req);
  if (!verifyProSyncSignature(raw, sig, config.ntripPro.sharedSecret)) {
    throw new ApiError(401, 'PAYMENT_SIGNATURE_INVALID', 'Invalid NTrip Pro sync signature.');
  }
  sendJson(res, 200, {
    ok: true,
    correlationId,
    status: 'ACCEPTED',
  });
});
