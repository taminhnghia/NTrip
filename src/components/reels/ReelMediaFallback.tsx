import { AlertTriangle, ImageOff, RefreshCw } from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';

interface ReelMediaFallbackProps {
  posterImage?: string;
  alt: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ReelMediaFallback({ posterImage, alt, message, retryLabel, onRetry }: ReelMediaFallbackProps) {
  return (
    <div className="relative h-full w-full bg-[#172B4D] flex items-center justify-center overflow-hidden">
      {posterImage && (
        <SmartImage src={posterImage} alt={alt} className="h-full w-full object-cover opacity-35" />
      )}
      <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
        {posterImage ? (
          <AlertTriangle className="h-8 w-8 text-[#FF681F]" />
        ) : (
          <ImageOff className="h-8 w-8 text-white/60" />
        )}
        <p className="text-xs leading-relaxed text-white/90 max-w-[240px]">{message}</p>
        {onRetry && retryLabel && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 hover:bg-white/30 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}
