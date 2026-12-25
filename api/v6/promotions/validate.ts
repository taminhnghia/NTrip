import { z } from 'zod';
import { ApiError } from '../../../server/lib/errors';
import { validatePromotionApplication, type PromotionRuleInput } from '../../../server/lib/v6Commercial';
import { readJsonBody, sendJson, withApiHandler } from '../../_utils';

const ValidatePromoRequestSchema = z.object({
  code: z.string().trim().min(2).max(40),
  orderSubtotalVnd: z.number().int().positive(),
  alreadyAppliedCodes: z.array(z.string()).default([]),
  destinationSlug: z.string().max(80).optional(),
  guests: z.number().int().min(1).max(100).optional(),
});

const PUBLIC_DEMO_RULES: Record<string, PromotionRuleInput> = {
  NTRIPWELCOME: {
    code: 'NTRIPWELCOME',
    kind: 'discount_code',
    discountType: 'fixed_vnd',
    discountValue: 100_000,
    minSpendVnd: 500_000,
    budgetCapVnd: 50_000_000,
    budgetSpentVnd: 12_400_000,
    usageLimit: 500,
    usedCount: 124,
    startsAtIso: '2026-01-01T00:00:00.000Z',
    endsAtIso: '2027-12-31T23:59:59.000Z',
    stackable: false,
  },
  DALATGROUP: {
    code: 'DALATGROUP',
    kind: 'group_booking',
    discountType: 'percent',
    discountValue: 10,
    minSpendVnd: 1_500_000,
    maxDiscountVnd: 400_000,
    budgetCapVnd: 30_000_000,
    budgetSpentVnd: 6_200_000,
    usageLimit: 200,
    usedCount: 41,
    startsAtIso: '2026-01-01T00:00:00.000Z',
    endsAtIso: '2027-12-31T23:59:59.000Z',
    eligibleDestinationSlug: 'da-lat',
    minGuests: 4,
    stackable: false,
  },
};

export default withApiHandler(['POST'], async ({ req, res, config, correlationId }) => {
  const raw = await readJsonBody(req);
  const parsed = ValidatePromoRequestSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid promotion validation request.');
  }

  if (config.isProduction && !config.flags.enableRealDatabase) {
    throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'Promotion validation requires PostgreSQL in PRODUCTION.');
  }

  const rule = PUBLIC_DEMO_RULES[parsed.data.code.toUpperCase()];
  if (!rule) {
    sendJson(res, 200, { ok: true, correlationId, valid: false, discountVnd: 0, reason: 'PROMO_NOT_FOUND' });
    return;
  }

  const result = validatePromotionApplication({
    promo: rule,
    orderSubtotalVnd: parsed.data.orderSubtotalVnd,
    alreadyAppliedCodes: parsed.data.alreadyAppliedCodes,
    destinationSlug: parsed.data.destinationSlug,
    guests: parsed.data.guests,
  });

  sendJson(res, 200, {
    ok: true,
    correlationId,
    dataScope: config.allowDemoData ? 'DEMO_RULES' : 'PRODUCTION_DB',
    code: rule.code,
    ...result,
  });
});
