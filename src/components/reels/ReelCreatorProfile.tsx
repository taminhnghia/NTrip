import { Link } from 'react-router-dom';
import { UserCheck, UserPlus } from 'lucide-react';
import type { ReelItem } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { SmartImage } from '@/components/common/SmartImage';

interface ReelCreatorProfileProps {
  reel: ReelItem;
  destinationName: string;
  isFollowing: boolean;
  onToggleFollow: () => void;
}

export function ReelCreatorProfile({
  reel,
  destinationName,
  isFollowing,
  onToggleFollow,
}: ReelCreatorProfileProps) {
  const { t, lp } = useI18n();

  return (
    <div className="flex items-center justify-between gap-2">
      <Link
        to={lp(`/creators/${reel.creator.slug}`)}
        className="flex items-center gap-2 min-w-0 group"
      >
        <div className="h-9 w-9 rounded-full overflow-hidden bg-[#0066FF] text-white flex items-center justify-center font-bold text-xs shrink-0 border border-white/25">
          {reel.creator.avatarImage ? (
            <SmartImage
              src={reel.creator.avatarImage}
              alt={reel.creator.name}
              className="h-full w-full object-cover"
            />
          ) : (
            reel.creator.name.slice(0, 1)
          )}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate group-hover:underline">
            {reel.creator.name}
          </div>
          <div className="text-[11px] text-white/75 truncate">
            {destinationName}
            {reel.sponsorshipStatus === 'sponsored' && ` · ${t('reels.sponsoredLabel')}`}
            {reel.sponsorshipStatus === 'partner_hosted' && ` · ${t('reels.partnerHostedLabel')}`}
            {reel.sponsorshipStatus === 'editorial' && ` · ${t('reels.editorialLabel')}`}
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={onToggleFollow}
        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
          isFollowing ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-[#FF681F] text-white hover:bg-[#e55a16]'
        }`}
      >
        {isFollowing ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
        {isFollowing ? t('reels.following') : t('reels.follow')}
      </button>
    </div>
  );
}
