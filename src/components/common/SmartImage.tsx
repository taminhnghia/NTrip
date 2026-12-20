import { useState } from 'react';
import { Compass } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fallbackLabel?: string;
}

export function SmartImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  loading = 'lazy',
  fallbackLabel,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(loading === 'eager');

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E8EFFA] text-[#10233F] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="h-7 w-7 text-[#0066FF] mb-2" strokeWidth={1.75} />
        {fallbackLabel && (
          <span className="text-xs font-medium text-[#64748B] line-clamp-2">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!loaded && <div className="absolute inset-0 ntrip-skeleton" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
