import fs from 'node:fs';
import path from 'node:path';
import { getPublicHealthMetadata } from '../../src/config/serverEnv';
import { sendJson, withApiHandler } from '../_utils';

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version?: string;
    };
    return pkg.version || '5.5.0';
  } catch {
    return '5.5.0';
  }
}

export default withApiHandler(['GET'], async ({ res, config }) => {
  const payload = getPublicHealthMetadata(config, readPackageVersion());
  sendJson(res, payload.status === 'ok' ? 200 : 503, payload);
});
