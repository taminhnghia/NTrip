import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Locale, ReelItem } from '@/types';
import { getVideoBlob } from '@/services/mediaStorageService';
import { getTrackCues, resolveSubtitleTrack } from '@/utils/vttParser';
import { useI18n } from '@/hooks/useI18n';
import { SmartImage } from '@/components/common/SmartImage';
import { ReelProgressBar } from './ReelProgressBar';
import { ReelSubtitles } from './ReelSubtitles';
import { ReelMediaFallback } from './ReelMediaFallback';

// Global event name ensuring at most one player plays audio at any moment
const AUDIO_CLAIM_EVENT = 'ntrip:reel-audio-claim';

export interface HlsPlaybackAdapter {
  isSupported: boolean;
  attach: (videoEl: HTMLVideoElement, src: string) => () => void;
}

const DEFAULT_HLS_ADAPTER: HlsPlaybackAdapter = {
  isSupported: false,
  attach: () => () => undefined,
};

interface TravelVideoPlayerProps {
  reel: ReelItem;
  isActive: boolean;
  pausedByOverlay?: boolean;
  dataSaver?: boolean;
  hlsAdapter?: HlsPlaybackAdapter;
  onWatchProgress?: (durationSec: number, completed: boolean) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

export function TravelVideoPlayer({
  reel,
  isActive,
  pausedByOverlay = false,
  dataSaver = false,
  hlsAdapter = DEFAULT_HLS_ADAPTER,
  onWatchProgress,
}: TravelVideoPlayerProps) {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // NEVER autoplay with sound
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(Math.max(1, reel.durationSeconds || reel.durationSec || 18));
  const [speedIdx, setSpeedIdx] = useState(1); // 1x default
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [selectedLang, setSelectedLang] = useState<Locale>(locale);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [resolvedBlobUrl, setResolvedBlobUrl] = useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [completedSent, setCompletedSent] = useState(false);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Resolve IndexedDB local uploaded video blob when needed
  useEffect(() => {
    let revokeUrl: string | null = null;
    let cancelled = false;
    if (reel.mediaType === 'VIDEO' && reel.indexedDbMediaId) {
      setLoadingMedia(true);
      getVideoBlob(reel.indexedDbMediaId)
        .then((rec) => {
          if (cancelled) return;
          if (!rec) {
            setMediaError(t('videoPlayer.localVideoMissing'));
          } else {
            const url = URL.createObjectURL(rec.blob);
            revokeUrl = url;
            setResolvedBlobUrl(url);
            setMediaError(null);
            if (rec.durationSec > 0) setDurationSec(rec.durationSec);
          }
        })
        .catch(() => {
          if (!cancelled) setMediaError(t('videoPlayer.loadError'));
        })
        .finally(() => {
          if (!cancelled) setLoadingMedia(false);
        });
    } else {
      setResolvedBlobUrl(null);
      setMediaError(null);
    }
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [reel.id, reel.mediaType, reel.indexedDbMediaId, t]);

  const effectiveVideoUrl = reel.mediaType === 'VIDEO' ? (resolvedBlobUrl ?? reel.videoUrl ?? null) : null;
  const activeTrack = useMemo(
    () => resolveSubtitleTrack(reel.subtitleTracks ?? [], selectedLang),
    [reel.subtitleTracks, selectedLang]
  );
  const cues = useMemo(() => getTrackCues(activeTrack), [activeTrack]);

  // Keep subtitle language synced when locale changes
  useEffect(() => {
    setSelectedLang(locale);
  }, [locale]);

  // Reset state when Reel changes
  useEffect(() => {
    setCurrentTimeSec(0);
    setCarouselIdx(0);
    setCompletedSent(false);
    setDurationSec(Math.max(1, reel.durationSeconds || reel.durationSec || 18));
    setIsPlaying(isActive && !pausedByOverlay && !dataSaver && !prefersReducedMotion);
  }, [reel.id, isActive, pausedByOverlay, dataSaver, prefersReducedMotion, reel.durationSeconds, reel.durationSec]);

  // Single active audio stream coordination
  useEffect(() => {
    const handler = (ev: Event) => {
      const ce = ev as CustomEvent<{ reelId: string }>;
      if (ce.detail?.reelId !== reel.id) {
        setIsMuted(true);
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.pause();
        }
        setIsPlaying(false);
      }
    };
    window.addEventListener(AUDIO_CLAIM_EVENT, handler);
    return () => window.removeEventListener(AUDIO_CLAIM_EVENT, handler);
  }, [reel.id]);

  // Pause on hidden tab or window blur
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        videoRef.current?.pause();
        setIsPlaying(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      videoRef.current?.pause();
    };
  }, []);

  // Optional HLS adapter hook
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !effectiveVideoUrl) return;
    if (effectiveVideoUrl.endsWith('.m3u8') && hlsAdapter.isSupported) {
      return hlsAdapter.attach(el, effectiveVideoUrl);
    }
  }, [effectiveVideoUrl, hlsAdapter]);

  // Sync HTML5 video play/pause/mute/speed
  useEffect(() => {
    const el = videoRef.current;
    if (!el || reel.mediaType !== 'VIDEO' || !effectiveVideoUrl) return;
    el.muted = isMuted;
    el.playbackRate = SPEEDS[speedIdx];
    if (isActive && !pausedByOverlay && isPlaying) {
      el.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  }, [isActive, pausedByOverlay, isPlaying, isMuted, speedIdx, reel.mediaType, effectiveVideoUrl]);

  // Simulated timeline timer for IMAGE_PREVIEW and PHOTO_CAROUSEL so subtitles & seek bar work honestly
  useEffect(() => {
    if (reel.mediaType === 'VIDEO') return;
    if (!isActive || pausedByOverlay || !isPlaying || prefersReducedMotion) return;
    const stepMs = 250;
    const id = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + (stepMs / 1000) * SPEEDS[speedIdx];
        if (next >= durationSec) {
          if (!completedSent) {
            setCompletedSent(true);
            onWatchProgress?.(durationSec, true);
          }
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [reel.mediaType, isActive, pausedByOverlay, isPlaying, prefersReducedMotion, speedIdx, durationSec, completedSent, onWatchProgress]);

  // Auto-advance PHOTO_CAROUSEL gently when playing
  useEffect(() => {
    if (reel.mediaType !== 'PHOTO_CAROUSEL' || !reel.carouselImages?.length) return;
    const total = reel.carouselImages.length;
    const seg = durationSec / total;
    const nextIdx = Math.min(total - 1, Math.floor(currentTimeSec / Math.max(1, seg)));
    setCarouselIdx(nextIdx);
  }, [reel.mediaType, reel.carouselImages, currentTimeSec, durationSec]);

  const handleTogglePlay = () => {
    if (!isPlaying) {
      window.dispatchEvent(new CustomEvent(AUDIO_CLAIM_EVENT, { detail: { reelId: reel.id } }));
    }
    setIsPlaying((v) => !v);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    if (!nextMuted) {
      window.dispatchEvent(new CustomEvent(AUDIO_CLAIM_EVENT, { detail: { reelId: reel.id } }));
    }
    setIsMuted(nextMuted);
  };

  const handleSeek = (target: number) => {
    setCurrentTimeSec(target);
    if (videoRef.current && reel.mediaType === 'VIDEO') {
      videoRef.current.currentTime = target;
    }
  };

  const handleReplay = () => {
    handleSeek(0);
    setCompletedSent(false);
    setIsPlaying(true);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => undefined);
    } else {
      el.requestFullscreen?.().catch(() => undefined);
    }
  };

  const mediaBadgeLabel =
    reel.mediaType === 'VIDEO'
      ? t('videoPlayer.typeVideo')
      : reel.mediaType === 'PHOTO_CAROUSEL'
        ? t('videoPlayer.typeCarousel')
        : t('videoPlayer.typeImagePreview');

  const carouselImages = reel.carouselImages && reel.carouselImages.length > 0 ? reel.carouselImages : [reel.posterImage];

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full bg-[#0F1E33] overflow-hidden select-none"
      tabIndex={0}
      aria-label={reel.localizedTitle[locale]}
    >
      {/* Visual Surface */}
      {mediaError ? (
        <ReelMediaFallback
          posterImage={reel.posterImage}
          alt={reel.localizedTitle[locale]}
          message={mediaError}
          retryLabel={t('videoPlayer.retry')}
          onRetry={() => setMediaError(null)}
        />
      ) : reel.mediaType === 'VIDEO' && effectiveVideoUrl ? (
        <video
          ref={videoRef}
          src={effectiveVideoUrl}
          poster={reel.posterImage}
          playsInline
          muted={isMuted}
          loop={false}
          preload={isActive && !dataSaver ? 'metadata' : 'none'}
          className="h-full w-full object-cover"
          onClick={handleTogglePlay}
          onTimeUpdate={(e) => {
            const cur = e.currentTarget.currentTime;
            setCurrentTimeSec(cur);
            if (!completedSent && durationSec > 0 && cur >= durationSec * 0.9) {
              setCompletedSent(true);
              onWatchProgress?.(cur, true);
            }
          }}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDurationSec(e.currentTarget.duration);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (!completedSent) {
              setCompletedSent(true);
              onWatchProgress?.(durationSec, true);
            }
          }}
          onError={() => setMediaError(t('videoPlayer.loadError'))}
        />
      ) : reel.mediaType === 'PHOTO_CAROUSEL' ? (
        <div className="relative h-full w-full" onClick={handleTogglePlay}>
          <SmartImage
            src={carouselImages[carouselIdx] ?? reel.posterImage}
            alt={reel.localizedTitle[locale]}
            className="h-full w-full object-cover transition-opacity duration-300"
          />
          {carouselImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label={t('reels.prev')}
                onClick={(e) => {
                  e.stopPropagation();
                  setCarouselIdx((i) => (i - 1 + carouselImages.length) % carouselImages.length);
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/45 text-white flex items-center justify-center hover:bg-black/65"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={t('reels.next')}
                onClick={(e) => {
                  e.stopPropagation();
                  setCarouselIdx((i) => (i + 1) % carouselImages.length);
                }}
                className="absolute right-14 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/45 text-white flex items-center justify-center hover:bg-black/65"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="absolute top-16 inset-x-4 flex gap-1 pointer-events-none">
                {carouselImages.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-0.5 flex-1 rounded-full ${idx === carouselIdx ? 'bg-white' : 'bg-white/35'}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="relative h-full w-full overflow-hidden" onClick={handleTogglePlay}>
          <SmartImage
            src={reel.posterImage}
            alt={reel.localizedTitle[locale]}
            className={`h-full w-full object-cover ${
              isPlaying && !prefersReducedMotion && !dataSaver ? 'scale-105 transition-transform duration-[4000ms] ease-out' : 'scale-100'
            }`}
          />
        </div>
      )}

      {/* Subtle scrim for WCAG contrast on overlaid metadata */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/45" />

      {/* Honest media-type indicator (plain micro-label, zero pill clutter) */}
      <div className="absolute top-14 left-4 pointer-events-none flex items-center gap-2 text-[10px] font-medium text-white/80 tracking-wide">
        <span>{mediaBadgeLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{Math.round(durationSec)}s</span>
        {loadingMedia && <span>· {t('common.loading')}</span>}
      </div>

      {/* Center tap pause glyph when paused */}
      {!isPlaying && !mediaError && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={t('videoPlayer.play')}
          className="absolute inset-0 flex items-center justify-center pointer-events-auto"
        >
          <span className="h-14 w-14 rounded-full bg-black/50 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black/65 transition-colors">
            <Play className="h-6 w-6 ml-0.5 fill-white" />
          </span>
        </button>
      )}

      {/* Subtitles positioned cleanly above bottom metadata */}
      <div className="absolute inset-x-0 bottom-40 sm:bottom-44 z-10">
        <ReelSubtitles
          enabled={subtitlesOn}
          cues={cues}
          currentTimeSec={currentTimeSec}
          track={activeTrack}
        />
      </div>

      {/* Compact Control Strip pinned above caption */}
      <div className="absolute inset-x-4 bottom-[148px] sm:bottom-[156px] z-20 flex flex-col gap-1">
        <ReelProgressBar
          currentSec={currentTimeSec}
          durationSec={durationSec}
          onSeek={handleSeek}
          ariaLabel={t('videoPlayer.seek')}
        />
        <div className="flex items-center justify-between text-white/90 text-[10px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? t('videoPlayer.pause') : t('videoPlayer.play')}
              className="p-1 hover:text-white"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label={t('videoPlayer.replay')}
              className="p-1 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {reel.mediaType === 'VIDEO' && (
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? t('videoPlayer.unmute') : t('videoPlayer.mute')}
                className="p-1 hover:text-white"
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            )}
            <span className="tabular-nums text-white/75">
              {Math.floor(currentTimeSec)}s / {Math.round(durationSec)}s
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
              aria-label={t('videoPlayer.speed')}
              className="px-1.5 py-0.5 rounded bg-black/40 hover:bg-black/60 font-semibold tabular-nums"
            >
              {SPEEDS[speedIdx]}x
            </button>
            <button
              type="button"
              onClick={() => setSubtitlesOn((v) => !v)}
              aria-label={t('videoPlayer.subtitles')}
              className={`p-1 rounded ${subtitlesOn ? 'text-[#00E0CE]' : 'text-white/60'}`}
            >
              <Subtitles className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFullscreen}
              aria-label={t('videoPlayer.fullscreen')}
              className="p-1 hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
