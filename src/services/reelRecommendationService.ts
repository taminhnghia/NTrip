import type { Property, ReelCategory, ReelItem, TravelDNA } from '@/types';

export interface ReelRankingContext {
  travelDNA: TravelDNA | null;
  likedReelIds: string[];
  savedReelIds: string[];
  followedCreatorIds: string[];
  wishlistPropertyIds: string[];
  hiddenReelIds: string[];
  notInterestedReelIds: string[];
  hiddenCreatorIds: string[];
  watchedReelHistory: Array<{ reelId: string; category: ReelCategory; completed: boolean }>;
  personalizationEnabled: boolean;
  properties: Property[];
  availablePropertyIds?: Set<string>;
}

export interface RankedReelItem {
  reel: ReelItem;
  score: number;
  reasons: string[];
}

const DNA_ENV_TO_CATEGORY: Record<string, ReelCategory[]> = {
  beach: ['villa', 'luxury', 'stay'],
  mountain: ['hidden_gems', 'adventure', 'coffee'],
  nature: ['experience', 'adventure', 'hidden_gems'],
  city: ['food', 'coffee', 'local_life'],
  lake: ['couple', 'coffee', 'stay'],
  heritage: ['local_life', 'food', 'hidden_gems'],
};

const DNA_ACTIVITY_TO_CATEGORY: Record<string, ReelCategory[]> = {
  relax: ['stay', 'villa', 'luxury'],
  food: ['food', 'local_life'],
  coffee: ['coffee', 'hidden_gems'],
  culture: ['local_life', 'experience'],
  adventure: ['adventure', 'experience'],
  photography: ['hidden_gems', 'villa', 'luxury'],
  wellness: ['luxury', 'stay', 'couple'],
};

export function isPubliclyVisibleReel(reel: ReelItem): boolean {
  return reel.moderationStatus === 'APPROVED';
}

export function rankReelsForFeed(
  reels: ReelItem[],
  ctx: ReelRankingContext
): RankedReelItem[] {
  // Strictly exclude non-approved, hidden, not-interested, or hidden-creator reels
  const eligible = reels.filter(
    (r) =>
      isPubliclyVisibleReel(r) &&
      !ctx.hiddenReelIds.includes(r.id) &&
      !ctx.notInterestedReelIds.includes(r.id) &&
      !ctx.hiddenCreatorIds.includes(r.creatorId)
  );

  if (!ctx.personalizationEnabled) {
    return eligible
      .slice()
      .sort((a, b) => Number(b.isTrending) - Number(a.isTrending) || b.seedStats.views - a.seedStats.views || a.id.localeCompare(b.id))
      .map((reel) => ({
        reel,
        score: reel.isTrending ? 50 : 25,
        reasons: ['personalization_disabled'],
      }));
  }

  const watchedCatCounts = new Map<ReelCategory, number>();
  for (const w of ctx.watchedReelHistory) {
    watchedCatCounts.set(w.category, (watchedCatCounts.get(w.category) ?? 0) + (w.completed ? 2 : 1));
  }

  const scored: RankedReelItem[] = eligible.map((reel) => {
    let score = 0;
    const reasons: string[] = [];

    if (ctx.followedCreatorIds.includes(reel.creatorId)) {
      score += 32;
      reasons.push('followed_creator');
    }
    if (ctx.wishlistPropertyIds.includes(reel.propertyId)) {
      score += 24;
      reasons.push('saved_property');
    }
    if (ctx.savedReelIds.includes(reel.id)) {
      score += 12;
      reasons.push('saved_video');
    }
    if (ctx.likedReelIds.includes(reel.id)) {
      score += 10;
      reasons.push('liked_video');
    }

    if (ctx.travelDNA) {
      let dnaMatched = false;
      for (const env of ctx.travelDNA.environments) {
        if (DNA_ENV_TO_CATEGORY[env]?.includes(reel.category)) {
          score += 10;
          dnaMatched = true;
        }
      }
      for (const act of ctx.travelDNA.activities) {
        if (DNA_ACTIVITY_TO_CATEGORY[act]?.includes(reel.category)) {
          score += 8;
          dnaMatched = true;
        }
      }
      if (ctx.travelDNA.companion === 'couple' && reel.category === 'couple') {
        score += 16;
        dnaMatched = true;
      }
      if (ctx.travelDNA.companion === 'family' && reel.category === 'family') {
        score += 16;
        dnaMatched = true;
      }
      if (dnaMatched) {
        reasons.push('matches_travel_dna');
      }
    }

    const catWeight = watchedCatCounts.get(reel.category) ?? 0;
    if (catWeight > 0) {
      score += Math.min(18, catWeight * 4);
      reasons.push('watched_category');
    }

    if (ctx.availablePropertyIds?.has(reel.propertyId)) {
      score += 10;
      reasons.push('available_for_dates');
    }

    if (reel.isTrending) {
      score += 8;
      if (reasons.length === 0) reasons.push('trending_story');
    }

    // Deterministic tie-breaker using seed views and stable ID
    score += Math.min(6, reel.seedStats.views / 10000);

    if (reasons.length === 0) reasons.push('editorial_discovery');

    return {
      reel,
      score: Math.round(score * 100) / 100,
      reasons,
    };
  });

  // Sort deterministically
  scored.sort((a, b) => b.score - a.score || a.reel.id.localeCompare(b.reel.id));

  // Avoid consecutive identical creator or property when possible
  const spaced: RankedReelItem[] = [];
  const remaining = [...scored];

  while (remaining.length > 0) {
    const prev = spaced[spaced.length - 1]?.reel;
    if (!prev) {
      spaced.push(remaining.shift()!);
      continue;
    }
    const diffIdx = remaining.findIndex(
      (item) => item.reel.creatorId !== prev.creatorId && item.reel.propertyId !== prev.propertyId
    );
    if (diffIdx >= 0) {
      spaced.push(remaining.splice(diffIdx, 1)[0]);
    } else {
      const diffPropIdx = remaining.findIndex((item) => item.reel.propertyId !== prev.propertyId);
      spaced.push(remaining.splice(diffPropIdx >= 0 ? diffPropIdx : 0, 1)[0]);
    }
  }

  return spaced;
}
