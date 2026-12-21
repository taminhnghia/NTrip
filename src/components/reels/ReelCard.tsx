import { useState } from 'react';
import type { ReelItem } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getDestinationBySlug } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { TravelVideoPlayer } from './TravelVideoPlayer';
import { ReelCreatorProfile } from './ReelCreatorProfile';
import { ReelActions } from './ReelActions';
import { ReelCaption } from './ReelCaption';
import { ReelProductOverlay } from './ReelProductOverlay';
import { ReelComments } from './ReelComments';
import { ReelShareDialog } from './ReelShareDialog';
import { ReelReportDialog } from './ReelReportDialog';
import { ReelBookingSheet } from './ReelBookingSheet';
import { VideoToTripModal } from './VideoToTripModal';

interface ReelCardProps {
  reel: ReelItem;
  isActive: boolean;
  reasons?: string[];
  dataSaver?: boolean;
  onSelectHashtag?: (tag: string) => void;
  onDismissed?: () => void;
}

export function ReelCard({
  reel,
  isActive,
  reasons = [],
  dataSaver = false,
  onSelectHashtag,
  onDismissed,
}: ReelCardProps) {
  const { locale, t } = useI18n();
  const likedReelIds = useNTripStore((s) => s.likedReelIds);
  const savedReelIds = useNTripStore((s) => s.savedReelIds);
  const followedCreatorIds = useNTripStore((s) => s.followedCreatorIds);
  const storeComments = useNTripStore((s) => s.reelComments[reel.id]);
  const toggleLikeReel = useNTripStore((s) => s.toggleLikeReel);
  const toggleSaveReel = useNTripStore((s) => s.toggleSaveReel);
  const toggleFollowCreator = useNTripStore((s) => s.toggleFollowCreator);
  const markReelNotInterested = useNTripStore((s) => s.markReelNotInterested);
  const toggleHideReel = useNTripStore((s) => s.toggleHideReel);
  const toggleHideCreator = useNTripStore((s) => s.toggleHideCreator);
  const recordReelWatch = useNTripStore((s) => s.recordReelWatch);
  const recordReelAnalyticsEvent = useNTripStore((s) => s.recordReelAnalyticsEvent);
  const trackReelAttributionClick = useNTripStore((s) => s.trackReelAttributionClick);
  const showToast = useNTripStore((s) => s.showToast);

  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showBooking, setShowBooking] = useState(false);
  const [showTripModal, setShowTripModal] = useState(false);

  const property = PROPERTIES.find((p) => p.id === reel.propertyId);
  const dest = getDestinationBySlug(reel.destinationSlug);
  const isLiked = likedReelIds.includes(reel.id);
  const isSaved = savedReelIds.includes(reel.id);
  const isFollowing = followedCreatorIds.includes(reel.creatorId);
  const ownCommentCount = (storeComments ?? []).filter((c) => c.isOwn).length;
  const totalCommentCount = reel.comments.length + ownCommentCount;
  const pausedByOverlay = showBooking || showTripModal || showReport || showShare;

  // Separate seed stats from local user interaction (never double-count)
  const displayLikes = (reel.seedStats?.likes ?? reel.likes) + (isLiked ? 1 : 0);

  return (
    <div className="flex items-center justify-center gap-5 w-full">
      {/* Vertical 9:16 Stage */}
      <div className="relative w-full max-w-[390px] aspect-[9/16] max-h-[72vh] rounded-3xl overflow-hidden bg-[#10233F] shadow-2xl border border-white/10">
        <TravelVideoPlayer
          reel={reel}
          isActive={isActive}
          pausedByOverlay={pausedByOverlay}
          dataSaver={dataSaver}
          onWatchProgress={(dur, completed) => {
            recordReelWatch(reel.id, reel.category, completed, Math.round(dur));
          }}
        />

        {/* Top Creator Header */}
        <div className="absolute top-3 left-4 right-4 z-20">
          <ReelCreatorProfile
            reel={reel}
            destinationName={dest?.name[locale] ?? reel.destinationSlug}
            isFollowing={isFollowing}
            onToggleFollow={() => toggleFollowCreator(reel.creatorId)}
          />
        </div>

        {/* Right Actions Stack */}
        <div className="absolute right-3 bottom-44 z-20">
          <ReelActions
            likeCount={displayLikes}
            commentCount={totalCommentCount}
            isLiked={isLiked}
            isSaved={isSaved}
            onLike={() => toggleLikeReel(reel.id)}
            onOpenComments={() => setShowComments((v) => !v)}
            onSave={() => toggleSaveReel(reel.id)}
            onShare={() => setShowShare(true)}
            onVideoToTrip={() => setShowTripModal(true)}
            onReport={() => setShowReport(true)}
            onNotInterested={() => {
              markReelNotInterested(reel.id);
              showToast(t('reels.notInterestedToast'));
              onDismissed?.();
            }}
            onHideReel={() => {
              toggleHideReel(reel.id);
              showToast(t('reels.hiddenToast'));
              onDismissed?.();
            }}
            onHideCreator={() => {
              toggleHideCreator(reel.creatorId);
              showToast(t('reels.creatorHiddenToast'));
              onDismissed?.();
            }}
          />
        </div>

        {/* Bottom Caption + Real Property Commerce Overlay */}
        <div className="absolute bottom-3.5 left-4 right-16 z-20 space-y-2">
          <ReelCaption reel={reel} reasons={reasons} onSelectHashtag={onSelectHashtag} />
          <ReelProductOverlay
            reel={reel}
            property={property}
            onPropertyClick={() => {
              if (property) {
                trackReelAttributionClick({
                  reelId: reel.id,
                  reelSlug: reel.slug,
                  creatorId: reel.creatorId,
                  propertyId: property.id,
                });
                recordReelAnalyticsEvent({
                  reelId: reel.id,
                  creatorId: reel.creatorId,
                  type: 'property_click',
                });
              }
            }}
            onQuickBook={() => {
              recordReelAnalyticsEvent({
                reelId: reel.id,
                creatorId: reel.creatorId,
                type: 'availability_check',
              });
              setShowBooking(true);
            }}
          />
        </div>
      </div>

      {/* Desktop Comments Side Panel */}
      {showComments && (
        <div className="hidden md:block">
          <ReelComments reel={reel} open={showComments} onClose={() => setShowComments(false)} />
        </div>
      )}

      {/* Mobile Comments Sheet */}
      {showComments && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-50" onClick={() => setShowComments(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <ReelComments reel={reel} open={showComments} onClose={() => setShowComments(false)} />
          </div>
        </div>
      )}

      {/* Dialogs & Sheets */}
      <ReelShareDialog
        reel={reel}
        open={showShare}
        onClose={() => setShowShare(false)}
        onShared={() =>
          recordReelAnalyticsEvent({
            reelId: reel.id,
            creatorId: reel.creatorId,
            type: 'share',
          })
        }
      />
      <ReelReportDialog reel={reel} open={showReport} onClose={() => setShowReport(false)} />
      <ReelBookingSheet reel={reel} property={property} open={showBooking} onClose={() => setShowBooking(false)} />
      <VideoToTripModal reel={reel} open={showTripModal} onClose={() => setShowTripModal(false)} />
    </div>
  );
}
