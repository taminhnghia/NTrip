import type { HomepageSectionConfig } from '@/types';

/**
 * CMS-ready declarative homepage configuration for NTrip v1.2.0.
 * Allows reordering, hiding, limiting, and theming all 20 homepage bands cleanly.
 */
export const HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { id: 'hero', titleKey: 'hero.headline', subtitleKey: 'hero.subtitle', visible: true, order: 1, limit: 1, background: 'navy' },
  { id: 'categories', titleKey: 'nav.explore', visible: true, order: 2, limit: 14, background: 'white' },
  { id: 'personalized', titleKey: 'homepage.forYouTitle', subtitleKey: 'homepage.forYouSubtitle', visible: true, order: 3, limit: 4, background: 'default', ctaTo: '/travel-dna', ctaKey: 'travelDna.ctaShort' },
  { id: 'curatedCollections', titleKey: 'collections.sectionTitle', subtitleKey: 'collections.sectionSubtitle', visible: true, order: 4, limit: 4, background: 'white', ctaTo: '/collections', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'trendingReels', titleKey: 'sections.trendingReelsTitle', subtitleKey: 'sections.trendingReelsSubtitle', visible: true, order: 5, limit: 6, background: 'default', ctaTo: '/reels', ctaKey: 'sections.viewAll' },
  { id: 'popularDestinations', titleKey: 'sections.popularDestinationsTitle', subtitleKey: 'sections.popularDestinationsSubtitle', visible: true, order: 6, limit: 8, background: 'white', ctaTo: '/destinations', ctaKey: 'sections.viewAll' },
  { id: 'flashDeals', titleKey: 'sections.flashDealsTitle', subtitleKey: 'sections.flashDealsSubtitle', visible: true, order: 7, limit: 4, background: 'default', ctaTo: '/deals', ctaKey: 'sections.viewAll' },
  { id: 'weekendPicks', titleKey: 'sections.weekendTitle', visible: true, order: 8, limit: 4, background: 'default', ctaTo: '/stays', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'uniqueStays', titleKey: 'sections.uniqueStaysTitle', visible: true, order: 9, limit: 4, background: 'white', ctaTo: '/stays', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'naviPicks', titleKey: 'homepage.naviPicksTitle', subtitleKey: 'homepage.naviPicksSubtitle', visible: true, order: 10, limit: 4, background: 'default', ctaTo: '/ai', ctaKey: 'sections.tryNavi', lazy: true },
  { id: 'budgetAndStyle', titleKey: 'sections.budgetTitle', visible: true, order: 11, limit: 12, background: 'default' },
  { id: 'continueExploring', titleKey: 'homepage.continueTitle', subtitleKey: 'homepage.continueSubtitle', visible: true, order: 12, limit: 4, background: 'white', ctaTo: '/stays', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'experiences', titleKey: 'sections.localExperiencesTitle', visible: true, order: 13, limit: 3, background: 'default', ctaTo: '/experiences', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'foodCoffee', titleKey: 'sections.foodCoffeeTitle', visible: true, order: 14, limit: 3, background: 'white', ctaTo: '/food', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'naviBanner', titleKey: 'sections.naviBannerTitle', subtitleKey: 'sections.naviBannerSubtitle', visible: true, order: 15, limit: 1, background: 'navy' },
  { id: 'mayLike', titleKey: 'homepage.mayLikeTitle', subtitleKey: 'homepage.mayLikeSubtitle', visible: true, order: 16, limit: 4, background: 'default', ctaTo: '/stays', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'guides', titleKey: 'sections.guidesTitle', visible: true, order: 17, limit: 3, background: 'default', ctaTo: '/guides', ctaKey: 'sections.viewAll', lazy: true },
  { id: 'partnerCreator', titleKey: 'sections.partnerTitle', visible: true, order: 18, limit: 2, background: 'white' },
  { id: 'trustNote', titleKey: 'homepage.trustTitle', subtitleKey: 'homepage.trustSubtitle', visible: true, order: 19, limit: 3, background: 'soft' },
  { id: 'faq', titleKey: 'sections.faqTitle', visible: true, order: 20, limit: 3, background: 'default' },
];
