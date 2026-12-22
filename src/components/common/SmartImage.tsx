import { useEffect, useRef, useState } from 'react';
import {
  BedDouble,
  CarFront,
  Coffee,
  Compass,
  Film,
  Palette,
  Plane,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { recordDiagnosticError } from '@/services/diagnosticsService';
import { resolveMediaSrc } from '@/config/media';

const loadedUrls = new Set<string>();

export type SmartImageCategory =
  | 'stay'
  | 'coffee'
  | 'restaurant'
  | 'spa'
  | 'vehicle'
  | 'transfer'
  | 'workshop'
  | 'tour'
  | 'video'
  | 'generic';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fallbackLabel?: string;
  category?: SmartImageCategory;
}

function CategoryIcon({ category }: { category: SmartImageCategory }) {
  const iconClass = 'h-7 w-7 text-[#0066FF] mb-2';
  switch (category) {
    case 'stay':
      return <BedDouble className={iconClass} strokeWidth={1.75} />;
    case 'coffee':
      return <Coffee className={iconClass} strokeWidth={1.75} />;
    case 'restaurant':
      return <UtensilsCrossed className={iconClass} strokeWidth={1.75} />;
    case 'spa':
      return <Sparkles className={iconClass} strokeWidth={1.75} />;
    case 'vehicle':
      return <CarFront className={iconClass} strokeWidth={1.75} />;
    case 'transfer':
      return <Plane className={iconClass} strokeWidth={1.75} />;
    case 'workshop':
      return <Palette className={iconClass} strokeWidth={1.75} />;
    case 'video':
      return <Film className={iconClass} strokeWidth={1.75} />;
    default:
      return <Compass className={iconClass} strokeWidth={1.75} />;
  }
}

export function SmartImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  loading = 'lazy',
  fallbackLabel,
  category = 'generic',
}: SmartImageProps) {
  const resolvedSrc = resolveMediaSrc(src);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(
    () => loading === 'eager' || Boolean(resolvedSrc && loadedUrls.has(resolvedSrc))
  );

  useEffect(() => {
    setFailed(false);
    if (!resolvedSrc) {
      setLoaded(false);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedUrls.add(resolvedSrc);
      setLoaded(true);
      return;
    }
    if (loadedUrls.has(resolvedSrc) || loading === 'eager') {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [resolvedSrc, loading]);

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E8EFFA] p-4 text-center text-[#10233F] ${className}`}
        role="img"
        aria-label={alt}
      >
        <CategoryIcon category={category} />
        {(fallbackLabel || alt) && (
          <span className="line-clamp-2 text-xs font-medium text-[#475569]">
            {fallbackLabel || alt}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!loaded && <div className="absolute inset-0 ntrip-skeleton pointer-events-none" aria-hidden="true" />}
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => {
          loadedUrls.add(resolvedSrc);
          setLoaded(true);
        }}
        onError={() => {
          setFailed(true);
          recordDiagnosticError({
            category: 'MEDIA_ERROR',
            code: 'IMAGE_LOAD_FAILED',
            message: `Fallback rendered for ${category} image (${alt})`,
          });
        }}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
