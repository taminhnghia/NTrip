# MEDIA ASSET GUIDE — NTrip v1.2.0

## Central Registry
All imagery references live in `src/config/media.ts` (`MEDIA_ASSETS`, `VERTICAL_MEDIA_POOL`) and render via `src/components/common/SmartImage.tsx`.

## Standards
- **Lazy Loading**: Homepage below-the-fold sections use `LazySection`; hero media uses `loading="eager"` for immediate LCP.
- **Aspect Ratios**:
  - Hero banners: responsive min-height with gradient scrim for text legibility.
  - Destination & experience cards: `aspect-[4/3]` or `aspect-[16/10]`.
  - NTrip Reels vertical previews: `aspect-[9/16]`.
- **Honest Media Labeling**: In Demo mode, video tabs and Reels explicitly disclose that cards are high-resolution image previews rather than live video streams.
- **Lightbox UX**: `PropertyDetailPage` supports multi-image navigation (prev/next buttons and `ArrowLeft`/`ArrowRight`/`Escape`), counter (`current / total`), thumbnail strip, and an optional video preview tab only when `property.hasVideo` is true.
