/**
 * NTrip V6.2.0 Data Quality Validator (`npm run check:data`)
 * Validates uniqueness, referential integrity, WGS-84 + Vietnam coordinates,
 * integer non-negative pricing, valid schedules/capacity, media paths, and 4-locale titles.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ECOSYSTEM_TARGET_COUNTS, generateEcosystemDataset } from '../src/data/ecosystemGeneratorV62';
import { validateLatLng } from '../src/services/geocodingAdapter';
import { evaluateListingCompleteness } from '../src/services/listingCompletenessEngine';

function fail(msg: string): never {
  console.error(`[check:data] FAIL: ${msg}`);
  process.exit(1);
}

const ds = generateEcosystemDataset();

// 1. Validate exact target counts
for (const [k, expected] of Object.entries(ECOSYSTEM_TARGET_COUNTS)) {
  const actual = ds.countsByIndustry[k as keyof typeof ECOSYSTEM_TARGET_COUNTS];
  if (actual !== expected) {
    fail(`Count mismatch for "${k}": expected ${expected}, got ${actual}`);
  }
}

// 2. Validate destination integrity
const destSlugs = new Set<string>();
const destIds = new Set<string>();
for (const d of ds.destinations) {
  if (destSlugs.has(d.slug)) fail(`Duplicate destination slug: ${d.slug}`);
  if (destIds.has(d.id)) fail(`Duplicate destination id: ${d.id}`);
  destSlugs.add(d.slug);
  destIds.add(d.id);
  const coord = validateLatLng(d.lat, d.lng);
  if (!coord.valid || !coord.inVietnamBounds) {
    fail(`Destination ${d.slug} has invalid/out-of-Vietnam coordinates: ${d.lat}, ${d.lng}`);
  }
  if (!d.name.vi || !d.name.en || !d.name.zh || !d.name.ja) {
    fail(`Destination ${d.slug} missing 4-locale name`);
  }
  if (!d.isDemo) fail(`Destination ${d.slug} must set isDemo=true`);
}

// 3. Validate all catalog items
const itemIds = new Set<string>();
const itemSlugs = new Set<string>();
const checkedMedia = new Set<string>();
const publicDir = join(process.cwd(), 'public');
const scheduleRegex = /^\d{2}:\d{2}-\d{2}:\d{2}$/;

for (const it of ds.items) {
  if (itemIds.has(it.id)) fail(`Duplicate item id: ${it.id}`);
  if (itemSlugs.has(it.slug)) fail(`Duplicate item slug: ${it.slug}`);
  itemIds.add(it.id);
  itemSlugs.add(it.slug);

  if (!destSlugs.has(it.destinationSlug)) {
    fail(`Broken destination FK on ${it.id}: "${it.destinationSlug}"`);
  }
  const coord = validateLatLng(it.lat, it.lng);
  if (!coord.valid || !coord.inVietnamBounds) {
    fail(`Item ${it.id} has invalid/out-of-Vietnam coordinates: ${it.lat}, ${it.lng}`);
  }
  if (!Number.isInteger(it.priceVnd) || it.priceVnd < 0) {
    fail(`Item ${it.id} has invalid priceVnd: ${it.priceVnd}`);
  }
  if (!Number.isInteger(it.capacity) || it.capacity < 1) {
    fail(`Item ${it.id} has invalid capacity: ${it.capacity}`);
  }
  if (it.openingHours !== '' && !scheduleRegex.test(it.openingHours)) {
    fail(`Item ${it.id} has invalid openingHours: ${it.openingHours}`);
  }
  if (
    it.openingHours === '' &&
    evaluateListingCompleteness({
      ...it,
      titleVi: it.title.vi,
      titleEn: it.title.en,
      addressVi: it.address?.vi,
    }).listingState === 'TRANSACTION_READY'
  ) {
    fail(`Item ${it.id} has empty openingHours yet evaluated as TRANSACTION_READY`);
  }
  if (!it.title.vi || !it.title.en || !it.title.zh || !it.title.ja) {
    fail(`Item ${it.id} missing 4-locale title`);
  }
  if (!it.isDemo || it.mediaDisclaimer !== 'illustrative_demo_media') {
    fail(`Item ${it.id} missing honest demo/media disclosure`);
  }
  if (!checkedMedia.has(it.image)) {
    const abs = join(publicDir, it.image.replace(/^\//, ''));
    if (!existsSync(abs)) {
      fail(`Missing public media asset referenced by ${it.id}: ${it.image}`);
    }
    checkedMedia.add(it.image);
  }
}

const totalRecords = ds.destinations.length + ds.items.length;
console.log(
  `[check:data] PASS: ${ds.destinations.length} destinations + ${ds.items.length} catalog listings = ${totalRecords} total records validated across ${checkedMedia.size} local media assets (0 errors).`
);
