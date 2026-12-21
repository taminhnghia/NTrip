import type { SubtitleTrack, VttCue } from '@/types';
import { findActiveCue } from '@/utils/vttParser';

interface ReelSubtitlesProps {
  enabled: boolean;
  cues: VttCue[];
  currentTimeSec: number;
  track: SubtitleTrack | null;
  fallbackText?: string;
}

export function ReelSubtitles({ enabled, cues, currentTimeSec, track, fallbackText }: ReelSubtitlesProps) {
  if (!enabled) return null;
  const activeCue = findActiveCue(cues, currentTimeSec);
  const text = activeCue?.text ?? fallbackText;
  if (!text) return null;

  return (
    <div
      className="pointer-events-none flex justify-center px-3"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="max-w-[92%] rounded-lg bg-black/75 backdrop-blur-sm px-3 py-1.5 text-center text-xs leading-snug text-white shadow-sm">
        <p>{text}</p>
        {track?.isDemoSample && (
          <span className="mt-0.5 block text-[9px] uppercase tracking-wider text-white/60">
            Sample CC · {track.lang.toUpperCase()}
          </span>
        )}
      </div>
    </div>
  );
}
