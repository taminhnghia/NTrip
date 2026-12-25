/**
 * NTrip Canonical Release Version Helper (Node / API / Scripts / Playwright)
 * Reads directly from package.json — single source of truth for release version.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface ReleaseMetadata {
  name: string;
  version: string;
  swCacheName: string;
  footerLabel: string;
}

export function deriveSwCacheName(version: string): string {
  const digits = version.replace(/[^0-9]/g, '');
  return `ntrip-static-v${digits}`;
}

export function readReleaseMetadata(rootDir: string = process.cwd()): ReleaseMetadata {
  const pkgPath = path.resolve(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { name: string; version: string };
  if (!pkg.version || !/^\d+\.\d+\.\d+$/.test(pkg.version)) {
    throw new Error(`Invalid package.json version: "${pkg.version}"`);
  }
  return {
    name: pkg.name,
    version: pkg.version,
    swCacheName: deriveSwCacheName(pkg.version),
    footerLabel: `NTrip v${pkg.version}`,
  };
}

export function getReleaseVersion(rootDir: string = process.cwd()): string {
  return readReleaseMetadata(rootDir).version;
}
