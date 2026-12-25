import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';

interface MediaGalleryLightboxProps {
  images: string[];
  alt: string;
  aspectClassName?: string;
  demoCaption?: string;
}

/**
 * Multi-image gallery with thumbnail strip, keyboard-navigable lightbox,
 * and honest illustrative-demo labeling.
 */
export function MediaGalleryLightbox({
  images,
  alt,
  aspectClassName = 'aspect-[16/10]',
  demoCaption = 'Illustrative demo media',
}: MediaGalleryLightboxProps) {
  const safeImages = images.length > 0 ? images : [''];
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const clampedIdx = activeIndex >= safeImages.length ? 0 : activeIndex;

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') setActiveIndex((i) => (i + 1) % safeImages.length);
      if (e.key === 'ArrowLeft') setActiveIndex((i) => (i - 1 + safeImages.length) % safeImages.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, safeImages.length]);

  return (
    <div className="space-y-2.5">
      <div className={`relative ${aspectClassName} rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F1F5F9] group`}>
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="block w-full h-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
          aria-label={`Open gallery for ${alt}`}
        >
          <SmartImage src={safeImages[clampedIdx]} alt={`${alt} (${clampedIdx + 1}/${safeImages.length})`} className="w-full h-full object-cover" />
        </button>
        <div className="absolute bottom-2.5 left-2.5 rounded-md bg-[#10233F]/75 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          {demoCaption}
        </div>
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#10233F] shadow-sm hover:bg-white"
        >
          <Expand className="h-3.5 w-3.5" />
          {clampedIdx + 1}/{safeImages.length}
        </button>
        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((i) => (i - 1 + safeImages.length) % safeImages.length)}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/85 flex items-center justify-center text-[#10233F] shadow hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((i) => (i + 1) % safeImages.length)}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/85 flex items-center justify-center text-[#10233F] shadow hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative h-14 w-20 shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                idx === clampedIdx ? 'border-[#0066FF]' : 'border-transparent opacity-75 hover:opacity-100'
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              <SmartImage src={src} alt={`${alt} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/90 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-w-4xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white text-xs">
              <span>{alt} ({clampedIdx + 1}/{safeImages.length}) · {demoCaption}</span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close lightbox"
                className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-black">
              <SmartImage src={safeImages[clampedIdx]} alt={`${alt} full`} className="w-full h-full object-contain" />
              {safeImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((i) => (i - 1 + safeImages.length) % safeImages.length)}
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((i) => (i + 1) % safeImages.length)}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
