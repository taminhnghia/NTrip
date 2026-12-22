/**
 * NTrip V5.0.0 — Cloud-Ready Contracts, PostgreSQL Schema Design & Local Adapter Factory
 * All server adapters remain NOT_CONFIGURED / realEnabled: false in PUBLIC_DEMO.
 * Completely independent from NTrip Pro.
 */

import type {
  ApiContractV50,
  CloudRepositorySetV50,
  NaviAIProviderAdapterV50,
} from '@/types/v50';
import type { PromotionEvaluationResult, UnifiedCatalogService } from '@/types/v40';
import type { StructuredMasterOrder, FinancialLedgerEntry } from '@/types/v35';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type {
  AuthoritativeHoldRecordV45,
  AuthoritativeQuoteRecordV45,
  LocalReferralAttributionV45,
  LocalReferralLinkV45,
  MaintenanceBlockV45,
  PersonalDayItemV45,
  TravelPreferencesV45,
} from '@/types/v45';
import type {
  AuditLogEntryV40,
  CommissionAllocationRecord,
  CustomerSupportRequestV40,
  RefundRecordV40,
} from '@/types/v40';
import type { DemoCustomerProfileV50, GiftPassRecordV50 } from '@/types/v50';

export const UNCONFIGURED_SERVER_ADAPTERS_V50 = {
  auth: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  database: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  inventoryLock: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  quoteService: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  holdService: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  bookingOrchestrator: { status: 'LOCAL_BROWSER_ONLY_DEMO', realEnabled: false },
  payments: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  refunds: { status: 'SIMULATED_DEMO_ONLY', realEnabled: false },
  notifications: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  objectStorage: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
  aiConcierge: { status: 'LOCAL_RULE_BASED_DEFAULT', realEnabled: false },
  analytics: { status: 'LOCAL_BROWSER_EVENTS_ONLY', realEnabled: false },
  monitoring: { status: 'NOT_CONFIGURED_PUBLIC_DEMO', realEnabled: false },
} as const;

export const UNCONFIGURED_NAVI_AI_ADAPTER_V50: NaviAIProviderAdapterV50 = {
  id: 'future-cloud-llm',
  status: 'NOT_CONFIGURED_PUBLIC_DEMO',
  realEnabled: false,
};

export const API_CONTRACTS_V50: ApiContractV50[] = [
  { domain: 'auth', method: 'POST', path: '/api/v5/auth/session', idempotencyRequired: false, authRequired: false, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'catalog', method: 'GET', path: '/api/v5/catalog', idempotencyRequired: false, authRequired: false, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'availability', method: 'POST', path: '/api/v5/availability/check', idempotencyRequired: false, authRequired: false, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'quote', method: 'POST', path: '/api/v5/quotes', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'hold', method: 'POST', path: '/api/v5/holds', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'hold', method: 'POST', path: '/api/v5/holds/replace', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'checkout', method: 'POST', path: '/api/v5/orders/checkout', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'booking', method: 'GET', path: '/api/v5/orders/:masterOrderId', idempotencyRequired: false, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'cancellation', method: 'POST', path: '/api/v5/sub-orders/:subOrderId/cancel', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'refund', method: 'POST', path: '/api/v5/refunds/:refundId/complete', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'partner', method: 'POST', path: '/api/v5/partner/services', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'partner', method: 'POST', path: '/api/v5/partner/maintenance-blocks', idempotencyRequired: true, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
  { domain: 'creator', method: 'GET', path: '/api/v5/creator/attributions', idempotencyRequired: false, authRequired: true, status: 'CONTRACT_ONLY_PUBLIC_DEMO' },
];

export const POSTGRES_TABLES_V50 = [
  'ntrip_customers',
  'ntrip_partners',
  'ntrip_branches',
  'ntrip_catalog_services',
  'ntrip_resources',
  'ntrip_resource_blocks',
  'ntrip_maintenance_blocks',
  'ntrip_quotes',
  'ntrip_holds',
  'ntrip_carts',
  'ntrip_master_orders',
  'ntrip_sub_orders',
  'ntrip_booking_items',
  'ntrip_payments',
  'ntrip_refunds',
  'ntrip_ledger_entries',
  'ntrip_commissions',
  'ntrip_promotions',
  'ntrip_gift_passes',
  'ntrip_referral_links',
  'ntrip_referral_attributions',
  'ntrip_audit_events',
] as const;

export function createLocalRepositorySetV50(deps: {
  getCurrentCustomer: () => DemoCustomerProfileV50 | null;
  getPreferences: () => TravelPreferencesV45;
  listSupportRequests: () => CustomerSupportRequestV40[];
  getPartnerCount: () => number;
  getCatalog: () => UnifiedCatalogService[];
  getResources: () => SharedResource[];
  getBlocks: () => ResourceBlock[];
  getMaintenanceBlocks: () => MaintenanceBlockV45[];
  getQuotes: () => AuthoritativeQuoteRecordV45[];
  getHolds: () => AuthoritativeHoldRecordV45[];
  getCartCount: () => number;
  getOrders: () => StructuredMasterOrder[];
  getRefunds: () => RefundRecordV40[];
  getLedger: () => FinancialLedgerEntry[];
  getCommissions: () => CommissionAllocationRecord[];
  getReferralAttributions: () => LocalReferralAttributionV45[];
  getReferralLinks: () => LocalReferralLinkV45[];
  getGiftPasses: () => GiftPassRecordV50[];
  getPersonalDay: () => PersonalDayItemV45[];
  getAuditLogs: () => AuditLogEntryV40[];
  evaluatePromo: (code: string, subtotalVnd: number) => PromotionEvaluationResult;
}): CloudRepositorySetV50 {
  return {
    customers: {
      getCurrent: deps.getCurrentCustomer,
      getPreferences: deps.getPreferences,
      listSupportRequests: deps.listSupportRequests,
    },
    partners: { listCount: deps.getPartnerCount },
    branches: {
      listBranchIds: () => Array.from(new Set(deps.getCatalog().map((c) => c.branchId))),
    },
    catalog: {
      listPublished: () => deps.getCatalog().filter((c) => !c.isArchived && c.publicationStatus === 'PUBLISHED'),
      getById: (id) => deps.getCatalog().find((c) => c.serviceId === id),
    },
    resources: { list: deps.getResources },
    availability: {
      listBlocks: deps.getBlocks,
      listMaintenanceBlocks: deps.getMaintenanceBlocks,
    },
    quotes: { list: deps.getQuotes },
    holds: { list: deps.getHolds },
    carts: { itemCount: deps.getCartCount },
    orders: {
      list: deps.getOrders,
      getStatus: (id) => deps.getOrders().find((o) => o.masterOrderId === id)?.orderStatus,
    },
    bookingItems: {
      count: () => deps.getOrders().reduce((s, o) => s + o.subOrders.reduce((ss, so) => ss + so.items.length, 0), 0),
    },
    payments: {
      totalCollectedVnd: () => deps.getOrders().reduce((s, o) => s + o.totalCollectedVnd, 0),
    },
    refunds: { list: deps.getRefunds },
    ledger: { list: deps.getLedger },
    commissions: {
      listCreator: deps.getCommissions,
      listReferrals: deps.getReferralAttributions,
    },
    promotions: { evaluate: deps.evaluatePromo },
    vouchers: {
      listGiftPasses: deps.getGiftPasses,
      listPersonalDay: deps.getPersonalDay,
    },
    auditEvents: { list: deps.getAuditLogs },
    referralLinks: { list: deps.getReferralLinks },
  };
}
