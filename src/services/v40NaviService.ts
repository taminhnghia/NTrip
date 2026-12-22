/**
 * NTrip V4.0.0 Navi Personal Concierge Engine (Deterministic, No Mandatory External AI API)
 * Understands Vietnamese (accented & unaccented) + English natural queries,
 * maps strictly to real published UnifiedCatalogService IDs, checks actual ResourceBlocks,
 * and NEVER invents availability or auto-confirms a reservation.
 */

import { validateMultiResourceBooking } from './unifiedBookingEngine';
import type { ResourceBlock, SharedResource } from '@/types/v2';
import type { CatalogServiceCategoryV40, UnifiedCatalogService } from '@/types/v40';

export interface NaviRecommendationV40 {
  service: UnifiedCatalogService;
  availableForSlot: boolean;
  conflictReason?: string;
  routePath: string;
}

export interface NaviConciergeResultV40 {
  engine: 'local_deterministic_v4';
  parsedCategories: CatalogServiceCategoryV40[];
  parsedGuests?: number;
  parsedBudgetVnd?: number;
  parsedTags: string[];
  recommendations: NaviRecommendationV40[];
  totalEstimatedVnd: number;
  requiresUserApproval: true;
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function runNaviConciergeV40(input: {
  query: string;
  catalog: UnifiedCatalogService[];
  resourcesById: Record<string, SharedResource | undefined>;
  existingBlocks: ResourceBlock[];
  targetStartMs: number;
  destinationSlug?: string;
  maxResults?: number;
}): NaviConciergeResultV40 {
  const q = normalizeQuery(input.query);
  const categories: CatalogServiceCategoryV40[] = [];
  const tags: string[] = [];

  if (/ca phe|cafe|coffee|tra|morning|sang|breakfast/.test(q)) categories.push('cafe');
  if (/nha hang|an toi|dinner|restaurant|bbq|lau/.test(q)) categories.push('restaurant');
  if (/spa|massage|da mat|facial|relax/.test(q)) categories.push('spa');
  if (/goi dau|hair|salon/.test(q)) categories.push('salon');
  if (/xe may|motorbike|bike|thue xe|san bay|airport|transfer/.test(q)) categories.push('mobility');
  if (/workshop|gom|pottery|class/.test(q)) categories.push('workshop');
  if (/phong|khach san|hotel|stay|check.?in/.test(q)) categories.push('accommodation');

  if (/mua|rain|rainy|trong nha/.test(q)) tags.push('rainy_day');
  if (/lang man|romantic|cap doi|couple|ky niem/.test(q)) tags.push('romantic');
  if (/gia dinh|family|tre em/.test(q)) tags.push('family');
  if (/lam viec|workation|yen tinh/.test(q)) tags.push('workation');

  // Parse guest count
  let parsedGuests: number | undefined;
  const gMatch = q.match(/(\d+)\s*(nguoi|khach|people|guests?)/);
  if (gMatch) parsedGuests = Number(gMatch[1]);

  // Parse budget (supports "1.500.000", "1,5 trieu", "500k")
  let parsedBudgetVnd: number | undefined;
  const mTrieu = q.match(/(\d+(?:[.,]\d+)?)\s*(trieu|tr|m)\b/);
  const mK = q.match(/(\d+)\s*k\b/);
  const mRaw = q.match(/(\d{1,3}(?:[.,]\d{3})+)/);
  if (mTrieu) {
    parsedBudgetVnd = Math.round(Number(mTrieu[1].replace(',', '.')) * 1_000_000);
  } else if (mK) {
    parsedBudgetVnd = Number(mK[1]) * 1000;
  } else if (mRaw) {
    parsedBudgetVnd = Number(mRaw[1].replace(/[.,]/g, ''));
  }

  const published = input.catalog.filter(
    (s) =>
      s.publicationStatus === 'PUBLISHED' &&
      s.confirmationMode !== 'WALK_IN_ONLY' &&
      (!input.destinationSlug || s.destinationSlug === input.destinationSlug)
  );

  const scored = published
    .map((svc) => {
      let score = 0;
      if (categories.includes(svc.category)) score += 5;
      for (const tag of tags) {
        if (svc.tags.includes(tag)) score += 3;
      }
      if (parsedGuests && svc.maxGuests >= parsedGuests) score += 1;
      if (parsedBudgetVnd && svc.priceVnd <= parsedBudgetVnd) score += 1;
      return { svc, score };
    })
    .filter((x) => (categories.length === 0 && tags.length === 0) || x.score > 0)
    .sort((a, b) => b.score - a.score || a.svc.priceVnd - b.svc.priceVnd)
    .slice(0, input.maxResults ?? 6);

  const recommendations: NaviRecommendationV40[] = scored.map(({ svc }) => {
    let availableForSlot = true;
    let conflictReason: string | undefined;
    if (svc.requiredResources.length > 0) {
      const check = validateMultiResourceBooking({
        requirements: svc.requiredResources,
        resourcesById: input.resourcesById,
        existingBlocks: input.existingBlocks,
        startMs: input.targetStartMs,
        durationMinutes: svc.resourceOccupancyMinutes,
        prepMinutes: svc.prepMinutes,
        cleanupMinutes: svc.cleanupMinutes,
        expectedSupplierId: svc.providerId,
      });
      availableForSlot = check.available;
      conflictReason = check.failedRequirements[0]?.reason;
    }
    return {
      service: svc,
      availableForSlot,
      conflictReason,
      routePath: '/multi-service',
    };
  });

  return {
    engine: 'local_deterministic_v4',
    parsedCategories: categories,
    parsedGuests,
    parsedBudgetVnd,
    parsedTags: tags,
    recommendations,
    totalEstimatedVnd: recommendations.reduce((s, r) => s + r.service.priceVnd, 0),
    requiresUserApproval: true,
  };
}
