/**
 * NTRIP V8.0 UNIFIED — Master Data V1.0 Seed Profiles & 500+ Test Scenario Registry
 * Deterministic, reproducible, strictly fictional (.invalid emails, zero real PayOS calls).
 * Explicitly separates AUTHORED scenarios from EXECUTED tests (zero fake PASS counts).
 */

import { NTRIP_INDUSTRIES_50 } from './industryRegistryV8';
import type { PillarDefinition } from './ntripOneCore';

export type SeedProfileId = 'MICRO' | 'STANDARD' | 'RICH' | 'STRESS';

export interface SeedProfileManifest {
  id: SeedProfileId;
  purpose: string;
  targetUploadToFreeDb: boolean;
  checksum: string;
  counts: {
    countries: number;
    destinations: number;
    industries: number;
    businessTemplates: number;
    businesses: number;
    locations: number;
    storefronts: number;
    products: number;
    services: number;
    rooms: number;
    tables: number;
    vehicles: number;
    tours: number;
    workshops: number;
    events: number;
    staffProfiles: number;
    customerProfiles: number;
    orders: number;
    financialRecords: number;
    reviews: number;
    contentRecords: number;
    shortVideos: number;
    packages: number;
    vouchers: number;
    itineraries: number;
    partners: number;
    scenarios: number;
  };
  estimatedJsonMb: number;
}

function deterministicChecksum(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export const MASTER_DATA_SEED_PROFILES: readonly SeedProfileManifest[] = (
  [
    {
      id: 'MICRO',
      purpose: 'Local development & rapid CI automated testing',
      targetUploadToFreeDb: false,
      estimatedJsonMb: 0.4,
      counts: {
        countries: 5, destinations: 10, industries: 50, businessTemplates: 100,
        businesses: 25, locations: 30, storefronts: 25, products: 120, services: 120,
        rooms: 40, tables: 40, vehicles: 20, tours: 15, workshops: 10, events: 10,
        staffProfiles: 50, customerProfiles: 60, orders: 100, financialRecords: 100,
        reviews: 40, contentRecords: 30, shortVideos: 10, packages: 15, vouchers: 20,
        itineraries: 15, partners: 15, scenarios: 520,
      },
    },
    {
      id: 'STANDARD',
      purpose: 'Interactive full-platform experience across all 50 industries',
      targetUploadToFreeDb: false,
      estimatedJsonMb: 4.8,
      counts: {
        countries: 15, destinations: 80, industries: 50, businessTemplates: 100,
        businesses: 150, locations: 240, storefronts: 200, products: 1000, services: 1000,
        rooms: 400, tables: 400, vehicles: 200, tours: 180, workshops: 100, events: 100,
        staffProfiles: 450, customerProfiles: 800, orders: 2000, financialRecords: 2000,
        reviews: 800, contentRecords: 400, shortVideos: 60, packages: 150, vouchers: 200,
        itineraries: 120, partners: 120, scenarios: 520,
      },
    },
    {
      id: 'RICH',
      purpose: 'Extensive business workflows, analytics & cross-industry journeys',
      targetUploadToFreeDb: false,
      estimatedJsonMb: 28,
      counts: {
        countries: 30, destinations: 250, industries: 50, businessTemplates: 100,
        businesses: 500, locations: 900, storefronts: 900, products: 4500, services: 4500,
        rooms: 2000, tables: 2000, vehicles: 900, tours: 900, workshops: 450, events: 450,
        staffProfiles: 2000, customerProfiles: 4000, orders: 15000, financialRecords: 15000,
        reviews: 6000, contentRecords: 2000, shortVideos: 200, packages: 800, vouchers: 800,
        itineraries: 400, partners: 400, scenarios: 520,
      },
    },
    {
      id: 'STRESS',
      purpose: 'Isolated environment performance & concurrency target (V1.0 full scale)',
      targetUploadToFreeDb: false,
      estimatedJsonMb: 145,
      counts: {
        countries: 50, destinations: 500, industries: 50, businessTemplates: 100,
        businesses: 1000, locations: 2000, storefronts: 2000, products: 10000, services: 10000,
        rooms: 5000, tables: 5000, vehicles: 2000, tours: 2000, workshops: 1000, events: 1000,
        staffProfiles: 5000, customerProfiles: 10000, orders: 50000, financialRecords: 50000,
        reviews: 20000, contentRecords: 5000, shortVideos: 500, packages: 2000, vouchers: 2000,
        itineraries: 1000, partners: 1000, scenarios: 520,
      },
    },
  ] as const
).map((p) => ({
  ...p,
  checksum: deterministicChecksum(JSON.stringify({ id: p.id, counts: p.counts })),
}));

export interface TestScenarioV8 {
  id: string; // SCN-001 .. SCN-520
  pillar: PillarDefinition['id'];
  industryCode: string;
  category:
    | 'auth_rbac'
    | 'booking_concurrency'
    | 'payment_integrity'
    | 'storefront_map'
    | 'business_ops'
    | 'localization'
    | 'data_isolation'
    | 'ecosystem_webhook'
    | 'cancellation_refund'
    | 'commercial_gate';
  title: string;
  actor: string;
  preconditions: string;
  inputSummary: string;
  expectedResult: string;
  executionStatus: 'AUTHORED'; // Honest: never fabricate EXECUTED/PASS without running it
  cleanupRequirement: string;
}

const SCENARIO_TEMPLATES: Array<{
  category: TestScenarioV8['category'];
  pillar: PillarDefinition['id'];
  actor: string;
  action: (indName: string) => string;
  expected: string;
  cleanup: string;
}> = [
  { category: 'storefront_map', pillar: 'geo', actor: 'customer', action: (n) => `Discover ${n} via /map marker and open /store/:slug`, expected: 'Storefront renders accurate industry modules without demo badge in live mode', cleanup: 'none' },
  { category: 'booking_concurrency', pillar: 'booking', actor: 'customer', action: (n) => `Submit overlapping reservations for ${n} resource capacity=1`, expected: 'Second request fails cleanly with conflict; zero double booking', cleanup: 'release_hold' },
  { category: 'business_ops', pillar: 'business', actor: 'business_owner', action: (n) => `Process check-in & fulfillment for ${n} in Business Local OS`, expected: 'State machine advances confirmed -> checked_in -> completed with audit entry', cleanup: 'reset_synthetic_row' },
  { category: 'payment_integrity', pillar: 'commerce', actor: 'customer', action: (n) => `Attempt checkout replay / tampered amount for ${n}`, expected: 'Server rejects mismatch/replay and keeps ledger balanced in integer VND', cleanup: 'void_synthetic_order' },
  { category: 'auth_rbac', pillar: 'trust', actor: 'customer', action: (n) => `Attempt cross-tenant update on ${n} record`, expected: 'Server returns 403/TENANT_MISMATCH and writes security audit event', cleanup: 'none' },
  { category: 'cancellation_refund', pillar: 'commerce', actor: 'finance_staff', action: (n) => `Cancel & refund ${n} order within policy window`, expected: 'Refund never exceeds collected amount; sibling sub-orders stay intact', cleanup: 'reconcile_ledger' },
  { category: 'localization', pillar: 'explore', actor: 'customer', action: (n) => `Switch 6 locales (vi/en/zh/ja/ko/es-419) on ${n} workflow`, expected: 'No missing key leaks; currency displays indicative non-VND disclaimer', cleanup: 'restore_locale' },
  { category: 'data_isolation', pillar: 'trust', actor: 'platform_admin', action: (n) => `Verify synthetic ${n} order excluded from live revenue report`, expected: 'Scoped query strictly isolates synthetic provenance from live totals', cleanup: 'none' },
  { category: 'ecosystem_webhook', pillar: 'connect', actor: 'integration_service', action: (n) => `Deliver duplicate signed webhook v1.2.0 for ${n}`, expected: 'First event PROCESSED; duplicate nonce returns REPLAY_DETECTED', cleanup: 'clear_test_nonce' },
  { category: 'commercial_gate', pillar: 'business', actor: 'super_admin', action: (n) => `Run commercial activation dry-run check for ${n}`, expected: 'Reports exact missing external gates without modifying live data', cleanup: 'none' },
];

/**
 * Generates 520 deterministic test scenario definitions:
 * - 500 industry x workflow scenarios (50 industries x 10 critical workflows)
 * - 20 core platform / Customer Zero / security / commercial gate scenarios
 */
export function buildTestScenarioRegistryV8(): TestScenarioV8[] {
  const list: TestScenarioV8[] = [];
  let seq = 1;

  for (const ind of NTRIP_INDUSTRIES_50) {
    for (const tpl of SCENARIO_TEMPLATES) {
      list.push({
        id: `SCN-${String(seq++).padStart(3, '0')}`,
        pillar: tpl.pillar,
        industryCode: ind.code,
        category: tpl.category,
        title: `${ind.nameEn}: ${tpl.action(ind.nameEn)}`,
        actor: tpl.actor,
        preconditions: `Seed profile MICRO active; tenant isolated for ${ind.code}`,
        inputSummary: `synthetic-${ind.slug}@ntrip.invalid / ${tpl.category}`,
        expectedResult: tpl.expected,
        executionStatus: 'AUTHORED',
        cleanupRequirement: tpl.cleanup,
      });
    }
  }

  const coreZeroScenarios: Array<[string, PillarDefinition['id'], TestScenarioV8['category'], string, string]> = [
    ['ROAR Coffee: QR order + loyalty redemption + coffee trail', 'commerce', 'business_ops', 'customer', 'Order recorded synthetically; zero real payment call'],
    ['Malay House: Table booking + POS + Kitchen display progression', 'business', 'business_ops', 'cashier', 'Ticket progresses NEW -> PREPARING -> READY -> SERVED'],
    ['VIVORA: Spa appointment + therapist + room dependency check', 'booking', 'booking_concurrency', 'service_staff', 'Prevents double booking therapist or treatment room'],
    ['BAKERA: Scheduled bakery gift box pre-order & pickup slot', 'commerce', 'business_ops', 'customer', 'Pickup slot capacity decremented atomically'],
    ['NESTRA: Supply sync contract v1.2.0 dry-run', 'connect', 'ecosystem_webhook', 'integration_service', 'Unconfigured live endpoint stays truthfully UNCONFIGURED'],
    ['PayOS Trial: VND 2,000 authorized test gate check', 'commerce', 'payment_integrity', 'super_admin', 'Blocked unless ENABLE_REAL_PAYMENTS=true and test account verified'],
    ['PayOS Trial: VND 5,000 authorized test gate check', 'commerce', 'payment_integrity', 'super_admin', 'Enforces max test amount and webhook HMAC verification'],
    ['PayOS Trial: VND 10,000 authorized test gate check', 'commerce', 'payment_integrity', 'super_admin', 'Logs audit record distinct from commercial revenue'],
    ['Super Admin: Email string entry alone grants ZERO privileges', 'trust', 'auth_rbac', 'customer', 'Registering taminhnghia.com@gmail.com without server bootstrap stays customer'],
    ['Outbox DLQ: 6 transient failures transition event to DEAD_LETTER', 'connect', 'ecosystem_webhook', 'integration_service', 'Exponential backoff capped at 60s then DEAD_LETTER'],
    ['Timestamp Guard: Webhook skewed > 300s rejected', 'connect', 'ecosystem_webhook', 'integration_service', 'Returns TIMESTAMP_EXPIRED'],
    ['Voucher Verify: Tampered amount fails timing-safe HMAC check', 'commerce', 'payment_integrity', 'partner_staff', 'Returns 400 signatureValid=false'],
    ['Voucher Secret: Missing VOUCHER_SIGNING_SECRET in PROD fails closed', 'trust', 'payment_integrity', 'customer', 'Checkout returns 401/503, never uses demo fallback key'],
    ['Mobile Nav: 320px/390px viewport has zero horizontal overflow', 'explore', 'localization', 'customer', 'Bottom navigation displays cleanly across all 5 tabs'],
    ['Open Map: Zero Google Maps / Mapbox references in provider adapter', 'geo', 'commercial_gate', 'platform_admin', 'Only OpenFreeMap/OSM/Nominatim/OSRM allowed'],
    ['Commercial Activation: Dry-run never deletes live data', 'trust', 'commercial_gate', 'super_admin', 'Generates gate report only with zero destructive SQL'],
    ['Operating Mode: PRODUCTION forces ALLOW_DEMO_DATA=false', 'trust', 'data_isolation', 'platform_admin', 'Demo accounts, reset button, and role switcher hidden'],
    ['Session Guard: Demo purge preserves real Supabase Auth tokens', 'trust', 'data_isolation', 'customer', 'Authenticated user stays signed in after guard executes'],
    ['Multi-currency: BigInt conversion avoids floating-point drift', 'commerce', 'payment_integrity', 'customer', 'Indicative USD/CNY/JPY/KRW/EUR/MXN/BRL never mutate VND total'],
    ['Backup & Rollback: Rehearsal checklist verified before cutover', 'trust', 'commercial_gate', 'super_admin', 'Rollback plan documented with ENABLE_REAL_PAYMENTS kill switch'],
  ];

  for (const [title, pillar, category, actor, expected] of coreZeroScenarios) {
    list.push({
      id: `SCN-${String(seq++).padStart(3, '0')}`,
      pillar,
      industryCode: 'CORE',
      category,
      title,
      actor,
      preconditions: 'NTRIP V8.0 Unified core registry initialized',
      inputSummary: 'synthetic-core@ntrip.invalid',
      expectedResult: expected,
      executionStatus: 'AUTHORED',
      cleanupRequirement: 'none',
    });
  }

  return list;
}

export const TEST_SCENARIOS_V8: readonly TestScenarioV8[] = buildTestScenarioRegistryV8();

/**
 * Generates deterministic sample businesses for interactive synthetic experience previews.
 * Uses strictly fictional names and .invalid emails.
 */
export interface SyntheticBusinessRecord {
  id: string;
  tenantId: string;
  industryCode: string;
  name: string;
  contactEmail: string;
  city: string;
  provenance: 'SYNTHETIC_EXPERIENCE';
  customerZeroPilot: boolean;
}

export function generateDeterministicMicroBusinesses(count = 25): SyntheticBusinessRecord[] {
  const cities = ['Đà Lạt', 'TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Phú Quốc'];
  const pilotNames = ['ROAR Coffee (Synthetic)', 'Malay House (Synthetic)', 'VIVORA Spa (Synthetic)', 'BAKERA Bakery (Synthetic)', 'NESTRA Stay (Synthetic)'];
  const out: SyntheticBusinessRecord[] = [];
  for (let i = 0; i < count; i++) {
    const ind = NTRIP_INDUSTRIES_50[i % NTRIP_INDUSTRIES_50.length];
    const isPilot = i < pilotNames.length;
    out.push({
      id: `syn-biz-${String(i + 1).padStart(4, '0')}`,
      tenantId: `syn-tenant-${String(i + 1).padStart(4, '0')}`,
      industryCode: ind.code,
      name: isPilot ? pilotNames[i] : `${ind.nameEn} Demo Venue #${i + 1}`,
      contactEmail: `venue-${i + 1}@ntrip.invalid`,
      city: cities[i % cities.length],
      provenance: 'SYNTHETIC_EXPERIENCE',
      customerZeroPilot: isPilot,
    });
  }
  return out;
}
