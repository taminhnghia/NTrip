/**
 * NTrip V6.0.0 — Commercial Operations, Control Center, Rewards, Promotions,
 * Affiliate Fraud Guard, Marketing Automation, BI Metrics & NTrip Connect Contracts.
 * Server-authoritative pure logic with zero hardcoded credentials.
 */

import type { ServerConfig } from '../../src/config/serverEnv.js';

export type IntegrationLifecycleState = 'verified' | 'configured' | 'implemented' | 'unavailable';
export type ServiceConfigStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_UNVERIFIED'
  | 'VERIFIED'
  | 'FAILED'
  | 'OPTIONAL_DISABLED';

export interface ControlCenterCheckItem {
  key: string;
  label: string;
  state: IntegrationLifecycleState;
  configStatus: ServiceConfigStatus;
  detail: string;
}

export interface ReadinessChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  blocking: boolean;
}

export const V6_REWARD_TIERS = [
  { name: 'Explorer', minPoints: 0, earnMultiplier: 1.0, birthdayBonusPoints: 100, perkSummary: 'Early deal alerts & saved trip history' },
  { name: 'Voyager', minPoints: 2500, earnMultiplier: 1.25, birthdayBonusPoints: 250, perkSummary: 'Priority support & seasonal partner offers' },
  { name: 'Adventurer', minPoints: 10000, earnMultiplier: 1.5, birthdayBonusPoints: 500, perkSummary: 'Flexible check-in perks & member vouchers' },
  { name: 'Elite', minPoints: 25000, earnMultiplier: 2.0, birthdayBonusPoints: 1000, perkSummary: 'Dedicated concierge & exclusive launches' },
] as const;

export type V6RewardTierName = (typeof V6_REWARD_TIERS)[number]['name'];

export function resolveV6RewardTier(lifetimePoints: number): V6RewardTierName {
  if (lifetimePoints >= 25000) return 'Elite';
  if (lifetimePoints >= 10000) return 'Adventurer';
  if (lifetimePoints >= 2500) return 'Voyager';
  return 'Explorer';
}

export function canRedeemMonetaryRewards(config: ServerConfig): { allowed: boolean; reason: string } {
  if (!config.flags.enableMonetaryRewardsRedemption) {
    return {
      allowed: false,
      reason: 'Monetary reward redemption is disabled until business rules and financial liabilities are approved.',
    };
  }
  if (!config.flags.enableRealDatabase) {
    return { allowed: false, reason: 'Authoritative database ledger required for monetary redemption.' };
  }
  return { allowed: true, reason: 'Enabled by server policy.' };
}

export function evaluateSelfReferralFraud(input: {
  affiliateUserId: string;
  referredUserId: string;
  affiliateCode: string;
  referredCode?: string;
  affiliateEmail?: string;
  referredEmail?: string;
}): { flagged: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (input.affiliateUserId && input.referredUserId && input.affiliateUserId === input.referredUserId) {
    reasons.push('SAME_USER_ID');
  }
  if (
    input.affiliateCode &&
    input.referredCode &&
    input.affiliateCode.trim().toUpperCase() === input.referredCode.trim().toUpperCase()
  ) {
    reasons.push('SAME_REFERRAL_CODE');
  }
  if (
    input.affiliateEmail &&
    input.referredEmail &&
    input.affiliateEmail.trim().toLowerCase() === input.referredEmail.trim().toLowerCase()
  ) {
    reasons.push('SAME_EMAIL_ADDRESS');
  }
  return { flagged: reasons.length > 0, reasons };
}

export type PromotionCampaignKind =
  | 'discount_code'
  | 'service_voucher'
  | 'gift_card'
  | 'seasonal'
  | 'destination'
  | 'early_booking'
  | 'group_booking'
  | 'last_minute'
  | 'customer_specific';

export interface PromotionRuleInput {
  code: string;
  kind: PromotionCampaignKind;
  discountType: 'fixed_vnd' | 'percent';
  discountValue: number;
  minSpendVnd: number;
  maxDiscountVnd?: number;
  budgetCapVnd: number;
  budgetSpentVnd: number;
  usageLimit: number;
  usedCount: number;
  startsAtIso: string;
  endsAtIso: string;
  eligibleDestinationSlug?: string;
  minGuests?: number;
  allowedUserId?: string;
  stackable: false;
}

export function validatePromotionApplication(input: {
  promo: PromotionRuleInput;
  orderSubtotalVnd: number;
  alreadyAppliedCodes: readonly string[];
  destinationSlug?: string;
  guests?: number;
  userId?: string;
  nowMs?: number;
}): { valid: boolean; discountVnd: number; reason?: string } {
  const { promo } = input;
  const nowMs = input.nowMs ?? Date.now();
  if (input.alreadyAppliedCodes.length > 0) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_STACKING_NOT_ALLOWED' };
  }
  if (nowMs < new Date(promo.startsAtIso).getTime() || nowMs > new Date(promo.endsAtIso).getTime()) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_OUTSIDE_ACTIVE_WINDOW' };
  }
  if (promo.usedCount >= promo.usageLimit) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_USAGE_LIMIT_REACHED' };
  }
  if (promo.eligibleDestinationSlug && input.destinationSlug && promo.eligibleDestinationSlug !== input.destinationSlug) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_DESTINATION_MISMATCH' };
  }
  if (promo.minGuests && (input.guests ?? 1) < promo.minGuests) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_MIN_GUESTS_NOT_MET' };
  }
  if (promo.allowedUserId && promo.allowedUserId !== input.userId) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_CUSTOMER_NOT_ELIGIBLE' };
  }
  if (input.orderSubtotalVnd < promo.minSpendVnd) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_MIN_SPEND_NOT_MET' };
  }
  const raw =
    promo.discountType === 'percent'
      ? Math.round((input.orderSubtotalVnd * promo.discountValue) / 100)
      : promo.discountValue;
  const capped = promo.maxDiscountVnd ? Math.min(raw, promo.maxDiscountVnd) : raw;
  const budgetRemaining = Math.max(0, promo.budgetCapVnd - promo.budgetSpentVnd);
  if (budgetRemaining <= 0) {
    return { valid: false, discountVnd: 0, reason: 'PROMO_BUDGET_EXHAUSTED' };
  }
  const discountVnd = Math.min(input.orderSubtotalVnd, capped, budgetRemaining);
  return { valid: discountVnd > 0, discountVnd };
}

export const MARKETING_TRIGGERS = [
  'welcome',
  'abandoned_checkout',
  'upcoming_trip',
  'post_trip_review',
  'returning_offer',
  'loyalty_update',
  'destination_rec',
  'seasonal',
] as const;

export type MarketingTriggerType = (typeof MARKETING_TRIGGERS)[number];

export function evaluateMarketingDispatch(input: {
  campaignId: string;
  userId: string;
  channel: 'email' | 'in_app';
  consentGranted: boolean;
  unsubscribed: boolean;
  alreadySentKeys: ReadonlySet<string>;
}): { status: 'QUEUED' | 'SKIPPED_NO_CONSENT' | 'UNSUBSCRIBED' | 'DUPLICATE_SUPPRESSED'; dedupeKey: string } {
  const dedupeKey = `${input.campaignId}:${input.userId}:${input.channel}`;
  if (input.unsubscribed) return { status: 'UNSUBSCRIBED', dedupeKey };
  if (!input.consentGranted) return { status: 'SKIPPED_NO_CONSENT', dedupeKey };
  if (input.alreadySentKeys.has(dedupeKey)) return { status: 'DUPLICATE_SUPPRESSED', dedupeKey };
  return { status: 'QUEUED', dedupeKey };
}

export const NTRIP_CONNECT_CONTRACT = {
  apiVersion: 'v1.0',
  independentDeployable: true,
  publicDemoRequiresConnection: false,
  signatureAlgorithm: 'HMAC-SHA256',
  retryPolicy: { maxAttempts: 3, backoffSeconds: [5, 30, 120] },
  topics: [
    'partner.onboarded',
    'service.synced',
    'inventory.synced',
    'pricing.synced',
    'booking.requested',
    'booking.confirmed',
    'booking.cancelled',
    'settlement.reported',
    'provider.performance',
  ],
} as const;

export const BI_METRIC_DEFINITIONS = [
  { key: 'gbvVnd', label: 'Gross Booking Value', formula: 'Sum of all confirmed + completed order totals before refunds.' },
  { key: 'netPlatformRevenueVnd', label: 'Net Platform Revenue', formula: 'Platform commission retained minus reversed commissions and payment fees.' },
  { key: 'confirmedBookings', label: 'Confirmed Bookings', formula: 'Count of bookings currently in CONFIRMED state.' },
  { key: 'completedBookings', label: 'Completed Bookings', formula: 'Count of bookings fulfilled and marked COMPLETED.' },
  { key: 'cancellationRatePct', label: 'Cancellation Rate (%)', formula: 'Cancelled bookings / total bookings × 100.' },
  { key: 'refundRatePct', label: 'Refund Rate (%)', formula: 'Refunded amount / total collected amount × 100.' },
  { key: 'averageBookingValueVnd', label: 'Average Booking Value', formula: 'GBV / max(1, total bookings).' },
  { key: 'conversionRatePct', label: 'Conversion Rate (%)', formula: 'Completed checkouts / checkout starts × 100.' },
  { key: 'repeatBookingRatePct', label: 'Repeat Booking Rate (%)', formula: 'Customers with ≥ 2 orders / unique customers × 100.' },
  { key: 'outstandingLiabilitiesVnd', label: 'Outstanding Provider Liabilities', formula: 'Net payable owed to providers awaiting settlement.' },
] as const;

export function buildControlCenterSnapshot(config: ServerConfig, version: string) {
  const checks: ControlCenterCheckItem[] = [
    {
      key: 'database',
      label: 'Supabase PostgreSQL',
      state: config.flags.enableRealDatabase ? 'configured' : config.supabase.configured ? 'implemented' : 'unavailable',
      configStatus: config.supabase.configured ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      detail: config.flags.enableRealDatabase
        ? 'Real DB flag enabled (run live probe before commercial launch).'
        : 'Migrations 0001–0007 ready; disabled in current environment.',
    },
    {
      key: 'auth',
      label: 'Authentication (Supabase Auth)',
      state: config.flags.enableRealAuth ? 'configured' : 'implemented',
      configStatus: config.flags.enableRealAuth
        ? 'CONFIGURED_UNVERIFIED'
        : config.supabase.url && config.supabase.anonKey
          ? 'CONFIGURED_UNVERIFIED'
          : 'NOT_CONFIGURED',
      detail: config.flags.enableRealAuth
        ? 'Bearer JWT enforcement active.'
        : 'Demo session simulation active; JWT verifier implemented.',
    },
    {
      key: 'payments',
      label: 'Payment Provider (PayOS)',
      state: config.flags.enableRealPayments ? 'configured' : config.payos.configured ? 'implemented' : 'unavailable',
      configStatus: config.payos.configured ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      detail: config.flags.enableRealPayments
        ? 'Real PayOS adapter enabled.'
        : 'Webhook + DB-authoritative verification implemented; disabled.',
    },
    {
      key: 'email',
      label: 'Transactional Email (Resend)',
      state: config.flags.enableRealEmail ? 'configured' : config.email.configured ? 'implemented' : 'unavailable',
      configStatus: config.email.configured ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      detail: config.flags.enableRealEmail
        ? `Provider ${config.email.provider} enabled (10 multilingual templates).`
        : '10 escaped multilingual templates ready; delivery disabled.',
    },
    {
      key: 'maps',
      label: 'Geo / Maps Provider',
      state: config.googleMaps.serverKeyConfigured ? 'configured' : 'implemented',
      configStatus: config.googleMaps.serverKeyConfigured ? 'CONFIGURED_UNVERIFIED' : 'OPTIONAL_DISABLED',
      detail: config.googleMaps.serverKeyConfigured
        ? 'Server Maps key configured.'
        : 'OpenFreeMap + Leaflet OSM fallback active (zero paid API key required).',
    },
    {
      key: 'ai',
      label: 'NAVI AI Provider',
      state: config.ai.configured ? 'configured' : 'implemented',
      configStatus: config.ai.configured ? 'CONFIGURED_UNVERIFIED' : 'OPTIONAL_DISABLED',
      detail: config.ai.configured
        ? 'Server AI key configured.'
        : 'Grounded local catalog concierge active (no fabricated live prices).',
    },
    {
      key: 'monitoring',
      label: 'Error Monitoring (Sentry)',
      state: config.flags.enableSentry ? 'configured' : 'unavailable',
      configStatus: config.sentry.dsn ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      detail: config.flags.enableSentry
        ? 'PII-scrubbed Sentry adapter enabled.'
        : 'Adapter implemented; awaiting SENTRY_DSN outside PUBLIC_DEMO.',
    },
    {
      key: 'ntripConnect',
      label: 'NTrip Connect (Optional)',
      state: config.flags.enableNtripProSync ? 'configured' : 'implemented',
      configStatus: config.ntripPro.configured ? 'CONFIGURED_UNVERIFIED' : 'OPTIONAL_DISABLED',
      detail: config.flags.enableNtripProSync
        ? 'Versioned HMAC sync enabled.'
        : 'Disabled by default; NTrip operates 100% independently.',
    },
    {
      key: 'jobs',
      label: 'Background Jobs',
      state: config.flags.enableRealDatabase ? 'configured' : 'implemented',
      configStatus: config.security.cronSecret ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
      detail: 'Hold-expiry, reconciliation & marketing queue tracked in ntrip_background_jobs.',
    },
  ];

  const checklist: ReadinessChecklistItem[] = [
    { id: 'env-valid', label: 'Environment config free of validation errors', passed: config.validationErrors.length === 0, blocking: true },
    { id: 'demo-isolated', label: 'Demo data forbidden in PRODUCTION', passed: !config.isProduction || !config.allowDemoData, blocking: true },
    { id: 'monetary-rewards-safe', label: 'Monetary reward redemption gated off', passed: !config.flags.enableMonetaryRewardsRedemption, blocking: false },
    { id: 'auto-payout-safe', label: 'Automatic affiliate payouts disabled', passed: !config.flags.enableAutoAffiliatePayouts, blocking: true },
    { id: 'voucher-secret', label: 'Voucher signing secret configured', passed: Boolean(config.security.voucherSigningSecret), blocking: config.isProduction },
    { id: 'db-live', label: 'Supabase database configured', passed: config.flags.enableRealDatabase, blocking: config.isProduction },
    { id: 'payos-live', label: 'PayOS sandbox/live keys verified', passed: config.flags.enableRealPayments, blocking: config.isProduction },
    { id: 'monitoring-live', label: 'Sentry error monitoring enabled', passed: config.flags.enableSentry, blocking: false },
  ];

  return {
    app: 'NTRIP',
    version,
    environment: config.environment,
    commercialMode: config.flags.enableRealPayments ? 'COMMERCIAL_ACTIVE' : 'COMMERCIAL_DISABLED',
    featureFlags: {
      enableRealDatabase: config.flags.enableRealDatabase,
      enableRealAuth: config.flags.enableRealAuth,
      enableRealPayments: config.flags.enableRealPayments,
      enableRealEmail: config.flags.enableRealEmail,
      enableNtripProSync: config.flags.enableNtripProSync,
      enableSentry: config.flags.enableSentry,
      enableMonetaryRewardsRedemption: config.flags.enableMonetaryRewardsRedemption,
      enableAutoAffiliatePayouts: config.flags.enableAutoAffiliatePayouts,
      allowDemoData: config.allowDemoData,
    },
    integrations: checks,
    checklist,
    validationErrorCodes: config.validationErrors,
    checkedAtIso: new Date().toISOString(),
  };
}
