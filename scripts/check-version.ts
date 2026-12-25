/**
 * NTrip Release Version Consistency Validator (`npm run check:version`)
 * Ensures package.json is the single source of truth across lockfile, SW cache,
 * client fallback metadata, API handlers, UI labels, and E2E specs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { readReleaseMetadata } from '../server/lib/releaseInfo';

const root = process.cwd();
const meta = readReleaseMetadata(root);
const errors: string[] = [];

function check(condition: boolean, message: string) {
  if (!condition) errors.push(message);
}

// 1. package-lock.json
const lockPath = path.resolve(root, 'package-lock.json');
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8')) as {
    version?: string;
    packages?: Record<string, { version?: string }>;
  };
  check(lock.version === meta.version, `package-lock.json root version (${lock.version}) != package.json (${meta.version})`);
  check(
    lock.packages?.['']?.version === meta.version,
    `package-lock.json packages[""].version (${lock.packages?.['']?.version}) != package.json (${meta.version})`
  );
}

// 2. Service worker cache name
const swPath = path.resolve(root, 'public/sw.js');
const sw = fs.readFileSync(swPath, 'utf8');
check(
  sw.includes(`CACHE_NAME = '${meta.swCacheName}'`),
  `public/sw.js must declare CACHE_NAME = '${meta.swCacheName}'`
);

// 3. Client releaseMeta.ts fallback & SW constant
const releaseMetaSrc = fs.readFileSync(path.resolve(root, 'src/config/releaseMeta.ts'), 'utf8');
check(
  releaseMetaSrc.includes(`RELEASE_VERSION_FALLBACK = '${meta.version}'`),
  `src/config/releaseMeta.ts RELEASE_VERSION_FALLBACK must be '${meta.version}'`
);
check(
  releaseMetaSrc.includes(`RELEASE_SW_CACHE_NAME = '${meta.swCacheName}'`),
  `src/config/releaseMeta.ts RELEASE_SW_CACHE_NAME must be '${meta.swCacheName}'`
);

// 4. appConfig.ts must reference RELEASE_VERSION_FALLBACK (no hardcoded semver)
const appConfigSrc = fs.readFileSync(path.resolve(root, 'src/config/appConfig.ts'), 'utf8');
check(
  appConfigSrc.includes('RELEASE_VERSION_FALLBACK'),
  'src/config/appConfig.ts must use RELEASE_VERSION_FALLBACK instead of a hardcoded version string'
);

// 5. Health & Control Center endpoints must use shared getReleaseVersion()
for (const apiFile of ['api/v5/health.ts', 'api/v6/control-center.ts']) {
  const src = fs.readFileSync(path.resolve(root, apiFile), 'utf8');
  check(src.includes('getReleaseVersion'), `${apiFile} must import getReleaseVersion from server/lib/releaseInfo`);
}

// 6. SuperPlatformV5Page must not hardcode stale NTrip v5.0.0 label
const superPlatformSrc = fs.readFileSync(path.resolve(root, 'src/pages/SuperPlatformV5Page.tsx'), 'utf8');
check(
  !/NTrip v\d+\.\d+\.\d+/.test(superPlatformSrc),
  'src/pages/SuperPlatformV5Page.tsx must use APP_CONFIG.version instead of a hardcoded version label'
);

// 7. Footer must render dynamic APP_CONFIG.version
const layoutSrc = fs.readFileSync(path.resolve(root, 'src/layouts/AppLayout.tsx'), 'utf8');
check(
  /NTrip v\{APP_CONFIG\.version\}/.test(layoutSrc),
  'src/layouts/AppLayout.tsx footer must display dynamic NTrip v{APP_CONFIG.version}'
);

// 8. E2E specs must NOT contain hardcoded `toContainText('NTrip vX.Y.Z')` assertions
const e2eDir = path.resolve(root, 'e2e');
if (fs.existsSync(e2eDir)) {
  for (const file of fs.readdirSync(e2eDir)) {
    if (!file.endsWith('.ts')) continue;
    const content = fs.readFileSync(path.join(e2eDir, file), 'utf8');
    const staleMatch = /toContainText\(['"`]NTrip v\d+\.\d+\.\d+['"`]\)/.exec(content);
    check(
      !staleMatch,
      `e2e/${file} contains hardcoded version assertion "${staleMatch?.[0]}" — use readReleaseMetadata().footerLabel instead`
    );
  }
}

if (errors.length > 0) {
  console.error('VERSION CONSISTENCY CHECK FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`VERSION CONSISTENCY OK: v${meta.version} | SW=${meta.swCacheName} | footer="${meta.footerLabel}"`);
