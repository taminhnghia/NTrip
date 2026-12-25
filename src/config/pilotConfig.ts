/**
 * NTrip V6.0.0 — Commercial Pilot Controls Configuration (Gate 16)
 * Keeps PUBLIC_DEMO completely independent and commercial pilot mode OFF by default.
 * All limits are server-enforced before live commercial transactions can execute.
 */

export type PilotCategory =
  | 'stay'
  | 'tour'
  | 'experience'
  | 'rental'
  | 'transfer'
  | 'restaurant'
  | 'wellness';

export interface PilotConfig {
  /** Master emergency kill-switch. Must stay false in PUBLIC_DEMO. */
  enabled: boolean;
  /** Allowlisted provider IDs approved for pilot transactions. Empty = deny all in pilot mode. */
  approvedProviderIds: string[];
  /** Service categories approved for pilot onboarding. */
  approvedCategories: PilotCategory[];
  /** Pilot destination slugs. */
  pilotDestinations: string[];
  /** When true, only allowlisted customer IDs/emails may complete pilot bookings. */
  customerAllowlistOnly: boolean;
  /** Maximum single-order transaction value (integer VND). */
  maxSingleOrderVnd: number;
  /** Maximum cumulative daily pilot transaction volume (integer VND). */
  maxDailyVolumeVnd: number;
  /** Maximum cumulative promotional discount budget (integer VND). */
  promoBudgetCapVnd: number;
  /** Require manual finance sign-off for refunds and affiliate payouts. */
  requireManualPayoutApproval: boolean;
}

export interface PilotEligibilityInput {
  providerId: string;
  category: PilotCategory;
  destinationSlug: string;
  orderTotalVnd: number;
  currentDailyVolumeVnd: number;
  promoDiscountVnd?: number;
  currentPromoSpendVnd?: number;
  customerAllowlisted?: boolean;
}

export interface PilotEligibilityResult {
  allowed: boolean;
  reason?:
    | 'PILOT_DISABLED'
    | 'INVALID_AMOUNT'
    | 'CUSTOMER_NOT_ALLOWLISTED'
    | 'PROVIDER_NOT_APPROVED'
    | 'CATEGORY_NOT_APPROVED'
    | 'DESTINATION_NOT_IN_PILOT'
    | 'SINGLE_ORDER_CAP_EXCEEDED'
    | 'DAILY_VOLUME_CAP_EXCEEDED'
    | 'PROMO_BUDGET_CAP_EXCEEDED';
}

function parseCsvList(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseSafeNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (!raw || !raw.trim()) return fallback;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num >= 0 ? num : fallback;
}

export function loadPilotConfig(env: NodeJS.ProcessEnv = process.env): PilotConfig {
  const appEnv = (env.NTRIP_ENV || env.VITE_APP_MODE || 'PUBLIC_DEMO').trim().toUpperCase();
  const isDemo = appEnv === 'PUBLIC_DEMO' || appEnv === 'DEMO';
  const rawCategories = parseCsvList(env.PILOT_APPROVED_CATEGORIES) as PilotCategory[];
  const defaultCategories: PilotCategory[] = ['stay', 'tour', 'experience', 'transfer'];

  return {
    enabled: !isDemo && ['true', '1', 'yes'].includes((env.ENABLE_PILOT_MODE || '').trim().toLowerCase()),
    approvedProviderIds: parseCsvList(env.PILOT_APPROVED_PROVIDER_IDS),
    approvedCategories: rawCategories.length > 0 ? rawCategories : defaultCategories,
    pilotDestinations:
      parseCsvList(env.PILOT_DESTINATIONS).length > 0
        ? parseCsvList(env.PILOT_DESTINATIONS)
        : ['da-lat', 'phu-quoc', 'da-nang'],
    customerAllowlistOnly: (env.PILOT_CUSTOMER_ALLOWLIST_ONLY || 'true').trim().toLowerCase() !== 'false',
    maxSingleOrderVnd: parseSafeNonNegativeInt(env.PILOT_MAX_SINGLE_ORDER_VND, 15_000_000),
    maxDailyVolumeVnd: parseSafeNonNegativeInt(env.PILOT_MAX_DAILY_VOLUME_VND, 100_000_000),
    promoBudgetCapVnd: parseSafeNonNegativeInt(env.PILOT_PROMO_BUDGET_CAP_VND, 20_000_000),
    requireManualPayoutApproval: true,
  };
}

export function evaluatePilotBookingEligibility(
  config: PilotConfig,
  input: PilotEligibilityInput
): PilotEligibilityResult {
  if (!config.enabled) {
    return { allowed: false, reason: 'PILOT_DISABLED' };
  }
  if (!Number.isSafeInteger(input.orderTotalVnd) || input.orderTotalVnd <= 0) {
    return { allowed: false, reason: 'INVALID_AMOUNT' };
  }
  if (config.customerAllowlistOnly && !input.customerAllowlisted) {
    return { allowed: false, reason: 'CUSTOMER_NOT_ALLOWLISTED' };
  }
  if (!config.approvedProviderIds.includes(input.providerId)) {
    return { allowed: false, reason: 'PROVIDER_NOT_APPROVED' };
  }
  if (!config.approvedCategories.includes(input.category)) {
    return { allowed: false, reason: 'CATEGORY_NOT_APPROVED' };
  }
  if (!config.pilotDestinations.includes(input.destinationSlug)) {
    return { allowed: false, reason: 'DESTINATION_NOT_IN_PILOT' };
  }
  if (input.orderTotalVnd > config.maxSingleOrderVnd) {
    return { allowed: false, reason: 'SINGLE_ORDER_CAP_EXCEEDED' };
  }
  if (input.currentDailyVolumeVnd + input.orderTotalVnd > config.maxDailyVolumeVnd) {
    return { allowed: false, reason: 'DAILY_VOLUME_CAP_EXCEEDED' };
  }
  const discount = input.promoDiscountVnd ?? 0;
  const spent = input.currentPromoSpendVnd ?? 0;
  if (discount > 0 && spent + discount > config.promoBudgetCapVnd) {
    return { allowed: false, reason: 'PROMO_BUDGET_CAP_EXCEEDED' };
  }
  return { allowed: true };
}
