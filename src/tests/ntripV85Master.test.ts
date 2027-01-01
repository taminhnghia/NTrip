/**
 * NTRIP V8.5 UNIFIED — Master Verification Suite (M19)
 * Covers:
 * - Five Customer Zero blueprints (ROAR Coffee / AG Investment JSC, Malay House, VIVORA, BAKERA, NESTRA)
 * - Ecosystem adapters companion registry (BIZBOX, NEXA, VISTA24) preserving canonical length === 12
 * - Lazy deterministic paginated master data generator (exact counts, reproducibility, .invalid contacts)
 * - Wiki 6-language dictionary key parity & completeness
 * - Single Source of Truth tracker JSON integrity (M01..M20, Gates A..G)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TIM_ECOSYSTEM_CONNECTORS } from '../core/v8/ntripOneCore';
import {
  EXTENDED_ECOSYSTEM_ADAPTERS_V85,
  getAllEcosystemConnectorsV85,
} from '../core/v8/ecosystemAdaptersV85';
import {
  CUSTOMER_ZERO_BLUEPRINTS_V85,
  CUSTOMER_ZERO_UI_COPY_V85,
} from '../core/v8/customerZeroBlueprints';
import {
  generateMasterDataRecordV85,
  getMasterDataPageV85,
  getMasterDataSummaryV85,
  MASTER_DATA_COUNTS_V85,
} from '../core/v8/masterDataGeneratorV85';
import { WIKI_ARTICLES_V85, WIKI_COPY_V85 } from '../core/v8/wikiI18nV85';
import type { UnifiedLocaleCode } from '../core/v8/i18nV8';

const LOCALES: readonly UnifiedLocaleCode[] = ['vi-VN', 'en', 'zh-CN', 'ja-JP', 'ko-KR', 'es-419'];

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Canonical 12 connectors untouched + 3 V8.5 extended adapters = 15', () => {
  assert.equal(TIM_ECOSYSTEM_CONNECTORS.length, 12);
  assert.equal(EXTENDED_ECOSYSTEM_ADAPTERS_V85.length, 3);
  const ids = EXTENDED_ECOSYSTEM_ADAPTERS_V85.map((a) => a.id);
  assert.deepEqual(ids, ['bizbox', 'nexa', 'vista24']);
  for (const adapter of EXTENDED_ECOSYSTEM_ADAPTERS_V85) {
    assert.ok(
      adapter.connectionStatus === 'UNCONFIGURED' || adapter.connectionStatus === 'CONTRACT_READY',
      `Unexpected status for ${adapter.id}: ${adapter.connectionStatus}`
    );
  }
  assert.equal(getAllEcosystemConnectorsV85().length, 15);
});

test('All 5 Customer Zero blueprints strictly DRAFT, payments OFF, integer VND, 6 languages', () => {
  assert.equal(CUSTOMER_ZERO_BLUEPRINTS_V85.length, 5);
  const expectedIds = ['roar-coffee', 'malay-house', 'vivora', 'bakera', 'nestra'];
  assert.deepEqual(
    CUSTOMER_ZERO_BLUEPRINTS_V85.map((b) => b.id),
    expectedIds
  );

  const roar = CUSTOMER_ZERO_BLUEPRINTS_V85.find((b) => b.id === 'roar-coffee');
  assert.ok(roar);
  assert.equal(roar.legalEntityNote, 'Công ty Cổ phần Đầu tư AG');

  for (const bp of CUSTOMER_ZERO_BLUEPRINTS_V85) {
    assert.equal(bp.provenance, 'SYNTHETIC_PILOT');
    assert.equal(bp.publicationStatus, 'DRAFT_NOT_PUBLISHED');
    assert.equal(bp.realPaymentsEnabled, false);
    assert.ok(bp.contactEmail.endsWith('.invalid'), `${bp.id} contact must use .invalid`);
    assert.equal(bp.promoDraft.status, 'DRAFT_ONLY');
    assert.equal(bp.promoDraft.active, false);
    for (const loc of LOCALES) {
      assert.ok(bp.tagline[loc].trim().length > 0);
      assert.ok(bp.workflowSummary[loc].trim().length > 0);
      assert.ok(bp.promoDraft.title[loc].trim().length > 0);
      assert.ok(CUSTOMER_ZERO_UI_COPY_V85[loc].copyLinkBtn.trim().length > 0);
    }
    assert.ok(bp.offerings.length >= 2);
    for (const item of bp.offerings) {
      assert.ok(Number.isInteger(item.priceVnd) && item.priceVnd > 0);
      for (const loc of LOCALES) {
        assert.ok(item.name[loc].trim().length > 0);
        assert.ok(item.description[loc].trim().length > 0);
      }
    }
  }
});

test('M16 lazy paginated generator matches exact target counts & reproducibility', () => {
  assert.deepEqual(MASTER_DATA_COUNTS_V85, {
    provinces: 34,
    destinations: 500,
    attractions: 1000,
    stays: 300,
    restaurants_cafes: 500,
    tours_experiences: 300,
    transport_services: 200,
    spa_local_services: 200,
    storefront_templates: 100,
    products_services: 5000,
  });

  const summary = getMasterDataSummaryV85();
  assert.equal(summary.totalRecords, 8134);
  assert.equal(summary.lazyPaginated, true);
  assert.equal(summary.contactDomain, '.invalid');

  // Reproducibility & pagination checks
  const p1a = getMasterDataPageV85('products_services', 1, 25);
  const p1b = getMasterDataPageV85('products_services', 1, 25);
  assert.deepEqual(p1a, p1b);
  assert.equal(p1a.total, 5000);
  assert.equal(p1a.totalPages, 200);
  assert.equal(p1a.items.length, 25);

  const uniqueIds = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const rec = generateMasterDataRecordV85('attractions', i);
    assert.equal(rec.provenance, 'SYNTHETIC_EXPERIENCE');
    assert.ok(rec.contactEmail.endsWith('.invalid'));
    assert.ok(Number.isInteger(rec.priceVnd) && rec.priceVnd >= 0);
    uniqueIds.add(rec.id);
  }
  assert.equal(uniqueIds.size, 100);
});

test('M18 Wiki 6-language dictionary maintains 100% key parity & non-empty copy', () => {
  const baseKeys = Object.keys(WIKI_COPY_V85.en).sort();
  for (const loc of LOCALES) {
    const locCopy = WIKI_COPY_V85[loc];
    assert.deepEqual(Object.keys(locCopy).sort(), baseKeys);
    assert.ok(locCopy.title.trim().length > 0);
    assert.ok(locCopy.allRoles.trim().length > 0);
    assert.equal(Object.keys(locCopy.roles).length, 5);
    for (const val of Object.values(locCopy.roles)) {
      assert.ok(val.trim().length > 0);
    }
  }

  assert.equal(WIKI_ARTICLES_V85.length, 5);
  for (const article of WIKI_ARTICLES_V85) {
    for (const loc of LOCALES) {
      assert.ok(article.title[loc].trim().length > 0);
      assert.ok(article.summary[loc].trim().length > 0);
      assert.ok(article.steps[loc].length >= 2);
      for (const step of article.steps[loc]) {
        assert.ok(step.trim().length > 0);
      }
    }
  }
});

test('M20 docs/NTRIP_IMPLEMENTATION_TRACKER.json contains M01..M20 and Gates A..G', () => {
  const trackerPath = path.resolve(process.cwd(), 'docs/NTRIP_IMPLEMENTATION_TRACKER.json');
  const raw = fs.readFileSync(trackerPath, 'utf-8');
  const tracker = JSON.parse(raw) as {
    packageVersionLock: string;
    safetyLocks: Record<string, boolean>;
    items: Array<{ id: string }>;
    gates: Record<string, string>;
  };

  assert.equal(tracker.packageVersionLock, '7.3.0');
  assert.equal(tracker.safetyLocks.payosLive, false);
  assert.equal(tracker.safetyLocks.realPayments, false);
  assert.equal(tracker.safetyLocks.commercialActivation, false);
  assert.equal(tracker.safetyLocks.searchIndexing, false);
  assert.equal(tracker.items.length, 20);
  for (let i = 1; i <= 20; i++) {
    const id = `M${String(i).padStart(2, '0')}`;
    assert.ok(tracker.items.some((item) => item.id === id), `Missing tracker item ${id}`);
  }
  assert.equal(Object.keys(tracker.gates).length, 7);
});

console.log(`\nALL V8.5 MASTER CHECKS PASSED (${passed}/${passed}).`);
