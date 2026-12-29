import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Eye,
  Film,
  Heart,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { ModerationStatus, ReelCategory, ReelItem, SponsorshipStatus } from '@/types';
import { DEMO_CREATORS, getCreatorBySlug } from '@/data/creatorsData';
import { DEMO_REELS } from '@/data/contentData';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { VERTICAL_MEDIA_POOL } from '@/config/media';
import {
  deleteVideoBlob,
  probeVideoDurationSec,
  saveVideoBlob,
  validateLocalVideoFile,
} from '@/services/mediaStorageService';
import { getTranscriptionAdapterStatus, parseWebVtt } from '@/utils/vttParser';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { APP_CONFIG } from '@/config/appConfig';
import { SmartImage } from '@/components/common/SmartImage';
import { RelatedReelsSection } from '@/components/reels/RelatedReelsSection';

function StudioNav({ active }: { active: 'overview' | 'videos' | 'upload' | 'analytics' }) {
  const { t, lp } = useI18n();
  const links: Array<{ id: typeof active; to: string; label: string }> = [
    { id: 'overview', to: '/creator', label: t('creator.tabOverview') },
    { id: 'videos', to: '/creator/videos', label: t('creator.tabVideos') },
    { id: 'upload', to: '/creator/upload', label: t('creator.tabUpload') },
    { id: 'analytics', to: '/creator/analytics', label: t('creator.tabAnalytics') },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3">
      {links.map((item) => (
        <Link
          key={item.id}
          to={lp(item.to)}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            active === item.id ? 'bg-[#10233F] text-white' : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
          }`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export function CreatorProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { locale, t, lp } = useI18n();
  const followedCreatorIds = useNTripStore((s) => s.followedCreatorIds);
  const toggleFollowCreator = useNTripStore((s) => s.toggleFollowCreator);
  const customReels = useNTripStore((s) => s.customReels);
  const moderationOverrides = useNTripStore((s) => s.moderationOverrides);

  const creator = slug ? getCreatorBySlug(slug) : undefined;

  if (!creator) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#10233F]">{t('creator.notFoundTitle')}</h1>
        <Link to={lp('/reels')} className="inline-flex rounded-xl bg-[#0066FF] px-5 py-2.5 text-xs font-semibold text-white">
          {t('reels.backToFeed')}
        </Link>
      </div>
    );
  }

  const isFollowing = followedCreatorIds.includes(creator.id);
  const creatorReels = [...customReels, ...DEMO_REELS]
    .map((r) => (moderationOverrides[r.id] ? { ...r, moderationStatus: moderationOverrides[r.id] } : r))
    .filter((r) => r.creatorId === creator.id && r.moderationStatus === 'APPROVED');

  const linkedProps = PROPERTIES.filter((p) => creator.linkedPropertyIds.includes(p.id)).slice(0, 4);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Cover + Profile Header */}
      <div className="rounded-3xl bg-white border border-[#E2E8F0] overflow-hidden">
        <div className="relative h-44 sm:h-56 bg-[#10233F]">
          <SmartImage src={creator.coverImage} alt={creator.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        </div>
        <div className="p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative">
          <div className="flex items-end gap-4 min-w-0">
            <div className="h-20 w-20 rounded-2xl overflow-hidden border-4 border-white bg-[#0066FF] shrink-0 shadow-md">
              <SmartImage src={creator.avatarImage} alt={creator.name} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 pb-1">
              <h1 className="text-xl font-bold text-[#10233F] truncate">{creator.name}</h1>
              <p className="text-xs text-[#64748B]">
                {creator.handle} · {t(`creator.type_${creator.creatorType}`)} ·{' '}
                <span className="tabular-nums">{(creator.seedFollowers + (isFollowing ? 1 : 0)).toLocaleString()}</span> {t('creator.followersLabel')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleFollowCreator(creator.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold shrink-0 ${
              isFollowing ? 'bg-[#E2E8F0] text-[#10233F]' : 'bg-[#0066FF] text-white hover:bg-[#0052CC]'
            }`}
          >
            {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {isFollowing ? t('reels.following') : t('reels.follow')}
          </button>
        </div>

        <div className="px-6 pb-6 space-y-3 text-sm text-[#475569]">
          <p className="max-w-2xl leading-relaxed">{creator.bio[locale]}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
            <span>{t('creator.languagesLabel')}: {creator.languages.map((l) => l.toUpperCase()).join(', ')}</span>
            <span>·</span>
            <span>{t('creator.demoNotice')}</span>
          </div>
          {creator.sponsorshipDisclosure && (
            <p className="text-xs text-[#B45309] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl px-3.5 py-2 inline-block">
              {creator.sponsorshipDisclosure[locale]}
            </p>
          )}
        </div>
      </div>

      {/* Published Stories */}
      <RelatedReelsSection title={t('creator.publishedStories')} reels={creatorReels} limit={12} />

      {/* Linked Stays */}
      {linkedProps.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#10233F]">{t('creator.linkedProperties')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {linkedProps.map((prop) => (
              <Link
                key={prop.id}
                to={lp(`/stays/${prop.slug}`)}
                className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="aspect-[4/3]">
                  <SmartImage src={prop.images[0]} alt={prop.name[locale]} className="h-full w-full object-cover" />
                </div>
                <div className="p-3">
                  <div className="text-sm font-bold text-[#10233F] line-clamp-1">{prop.name[locale]}</div>
                  <div className="text-xs text-[#64748B] mt-0.5">{prop.destinationSlug}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function CreatorStudioPage() {
  const { locale, t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const customReels = useNTripStore((s) => s.customReels);
  const moderationOverrides = useNTripStore((s) => s.moderationOverrides);
  const moderationEvents = useNTripStore((s) => s.moderationEvents);
  const reelReports = useNTripStore((s) => s.reelReports);
  const transitionReelModeration = useNTripStore((s) => s.transitionReelModeration);
  const switchDemoRole = useNTripStore((s) => s.switchDemoRole);
  const showToast = useNTripStore((s) => s.showToast);

  const allReels = useMemo(
    () =>
      [...customReels, ...DEMO_REELS].map((r) =>
        moderationOverrides[r.id] ? { ...r, moderationStatus: moderationOverrides[r.id] } : r
      ),
    [customReels, moderationOverrides]
  );

  const pendingQueue = allReels.filter((r) => r.moderationStatus === 'PENDING_REVIEW' || r.moderationStatus === 'DRAFT' || r.moderationStatus === 'HIDDEN');
  const canModerate = user.role === 'moderator' || user.role === 'admin' || user.role === 'super_admin';

  const handleModerate = (reelId: string, status: ModerationStatus) => {
    const ok = transitionReelModeration(reelId, status, `studio_action_${status.toLowerCase()}`);
    if (ok) showToast(t('moderation.statusUpdated'));
    else showToast(t('moderation.roleRequired'));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#10233F]">{t('creator.studioTitle')}</h1>
          <p className="text-sm text-[#64748B] mt-1">{t('creator.studioSubtitle')}</p>
        </div>
        <Link
          to={lp('/creator/upload')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-4 py-2.5 text-xs font-semibold"
        >
          <Upload className="h-4 w-4" />
          {t('creator.tabUpload')}
        </Link>
      </div>

      <StudioNav active="overview" />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-xs text-[#64748B]">{t('creator.kpiPublished')}</div>
          <div className="text-2xl font-bold text-[#10233F] mt-1">
            {allReels.filter((r) => r.moderationStatus === 'APPROVED').length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-xs text-[#64748B]">{t('creator.kpiPending')}</div>
          <div className="text-2xl font-bold text-[#FF681F] mt-1">
            {allReels.filter((r) => r.moderationStatus === 'PENDING_REVIEW').length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-xs text-[#64748B]">{t('creator.kpiReports')}</div>
          <div className="text-2xl font-bold text-[#DC2626] mt-1">
            {reelReports.filter((r) => r.status === 'OPEN').length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5">
          <div className="text-xs text-[#64748B]">{t('creator.kpiCustom')}</div>
          <div className="text-2xl font-bold text-[#0066FF] mt-1">{customReels.length}</div>
        </div>
      </div>

      {/* Moderation Queue */}
      <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0066FF]" />
            <h2 className="text-base font-bold text-[#10233F]">{t('moderation.queueTitle')}</h2>
          </div>
          {APP_CONFIG.allowDemoData && !canModerate && (
            <button
              type="button"
              onClick={() => switchDemoRole('moderator')}
              className="rounded-xl bg-[#E8EFFA] text-[#0066FF] px-3 py-1.5 text-xs font-semibold"
            >
              {t('moderation.switchModeratorDemo')}
            </button>
          )}
        </div>

        <p className="text-xs text-[#64748B]">{t('moderation.queueDesc')}</p>

        {pendingQueue.length === 0 ? (
          <p className="text-xs text-[#64748B] py-4">{t('moderation.queueEmpty')}</p>
        ) : (
          <div className="space-y-3">
            {pendingQueue.map((reel) => (
              <div key={reel.id} className="rounded-2xl bg-[#F6F8FC] border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 bg-[#10233F]">
                    <SmartImage src={reel.posterImage} alt={reel.localizedTitle[locale]} className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#10233F] truncate">{reel.localizedTitle[locale]}</div>
                    <div className="text-xs text-[#64748B]">
                      {reel.creator.name} · {reel.mediaType} · {t(`moderation.status_${reel.moderationStatus}`)}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!canModerate}
                    onClick={() => handleModerate(reel.id, 'APPROVED')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] disabled:bg-[#CBD5E1] text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t('moderation.approve')}
                  </button>
                  <button
                    type="button"
                    disabled={!canModerate}
                    onClick={() => handleModerate(reel.id, 'REJECTED')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#DC2626] disabled:bg-[#CBD5E1] text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {t('moderation.reject')}
                  </button>
                  <button
                    type="button"
                    disabled={!canModerate}
                    onClick={() => handleModerate(reel.id, 'HIDDEN')}
                    className="rounded-xl border border-[#CBD5E1] disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-[#475569]"
                  >
                    {t('moderation.hide')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recent Moderation Events */}
        {moderationEvents.length > 0 && (
          <div className="pt-4 border-t border-[#E2E8F0] space-y-2">
            <h3 className="text-xs font-bold text-[#10233F]">{t('moderation.historyTitle')}</h3>
            <div className="space-y-1.5 text-xs text-[#64748B]">
              {moderationEvents.slice(0, 6).map((evt) => (
                <div key={evt.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    <strong className="text-[#10233F]">{evt.reelId}</strong>: {evt.fromStatus} → {evt.toStatus} ({evt.actorRole})
                  </span>
                  <span className="tabular-nums">{new Date(evt.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function CreatorVideosPage() {
  const { locale, t, lp } = useI18n();
  const customReels = useNTripStore((s) => s.customReels);
  const moderationOverrides = useNTripStore((s) => s.moderationOverrides);
  const deleteCustomReel = useNTripStore((s) => s.deleteCustomReel);
  const showToast = useNTripStore((s) => s.showToast);

  const allReels = [...customReels, ...DEMO_REELS].map((r) =>
    moderationOverrides[r.id] ? { ...r, moderationStatus: moderationOverrides[r.id] } : r
  );

  const handleDelete = async (reel: ReelItem) => {
    if (reel.indexedDbMediaId) {
      await deleteVideoBlob(reel.indexedDbMediaId);
    }
    deleteCustomReel(reel.id);
    showToast(t('creator.deletedToast'));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('creator.tabVideos')}</h1>
        <Link to={lp('/creator/upload')} className="rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold">
          {t('creator.tabUpload')}
        </Link>
      </div>
      <StudioNav active="videos" />

      <div className="overflow-x-auto rounded-2xl bg-white border border-[#E2E8F0]">
        <table className="w-full text-left text-xs min-w-[680px]">
          <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B]">
            <tr>
              <th className="p-3 font-semibold">{t('creator.colStory')}</th>
              <th className="p-3 font-semibold">{t('creator.colType')}</th>
              <th className="p-3 font-semibold">{t('creator.colStatus')}</th>
              <th className="p-3 font-semibold">{t('creator.colMetrics')}</th>
              <th className="p-3 font-semibold text-right">{t('creator.colActions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {allReels.map((r) => (
              <tr key={r.id} className="hover:bg-[#F8FAFC]">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-14 rounded-lg overflow-hidden bg-[#10233F] shrink-0">
                      <SmartImage src={r.posterImage} alt={r.localizedTitle[locale]} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <Link to={lp(`/reels/${r.slug}`)} className="font-bold text-[#10233F] hover:text-[#0066FF] line-clamp-1">
                        {r.localizedTitle[locale]}
                      </Link>
                      <div className="text-[#64748B]">{r.creator.name} · {r.destinationSlug}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-[#475569]">{r.mediaType}</td>
                <td className="p-3 font-semibold text-[#10233F]">{t(`moderation.status_${r.moderationStatus}`)}</td>
                <td className="p-3 tabular-nums text-[#64748B]">
                  {r.seedStats.views.toLocaleString()} {t('creator.viewsShort')} · {r.seedStats.likes.toLocaleString()} {t('creator.likesShort')}
                </td>
                <td className="p-3 text-right">
                  {r.isLocalUpload ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      aria-label={t('common.delete')}
                      className="inline-flex items-center gap-1 text-[#DC2626] hover:underline font-semibold"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('common.delete')}
                    </button>
                  ) : (
                    <Link to={lp(`/reels/${r.slug}`)} className="text-[#0066FF] font-semibold hover:underline">
                      {t('creator.previewLink')}
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CreatorUploadPage() {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const addCustomReel = useNTripStore((s) => s.addCustomReel);
  const showToast = useNTripStore((s) => s.showToast);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [destinationSlug, setDestinationSlug] = useState(DESTINATIONS[0]?.slug ?? 'da-lat');
  const [propertyId, setPropertyId] = useState(PROPERTIES[0]?.id ?? '');
  const [category, setCategory] = useState<ReelCategory>('stay');
  const [sponsorship, setSponsorship] = useState<SponsorshipStatus>('organic');
  const [hashtagsText, setHashtagsText] = useState('#NTripDemo #VietnamTravel');
  const [vttText, setVttText] = useState('WEBVTT\n\n1\n00:00:00.000 --> 00:00:05.000\nSample subtitle line.');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [probedDuration, setProbedDuration] = useState<number>(15);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const adapterStatus = getTranscriptionAdapterStatus();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const baseCheck = validateLocalVideoFile(file);
    if (!baseCheck.valid) {
      setErrorMsg(baseCheck.message ?? t('creator.invalidMedia'));
      setSelectedFile(null);
      return;
    }
    try {
      const dur = await probeVideoDurationSec(file);
      const durCheck = validateLocalVideoFile(file, { durationSec: dur });
      if (!durCheck.valid) {
        setErrorMsg(durCheck.message ?? t('creator.invalidMedia'));
        setSelectedFile(null);
        return;
      }
      setProbedDuration(Math.max(1, dur));
      setSelectedFile(file);
    } catch {
      setErrorMsg(t('creator.decodeError'));
      setSelectedFile(null);
    }
  };

  const handleVttUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseWebVtt(text);
    if (!parsed.valid) {
      setErrorMsg(parsed.errors[0] ?? t('creator.invalidVtt'));
      return;
    }
    setVttText(text);
    setErrorMsg(null);
    showToast(t('creator.vttLoadedToast'));
  };

  const handleSubmit = async (submitForReview: boolean) => {
    setErrorMsg(null);
    if (!title.trim()) {
      setErrorMsg(t('creator.titleRequired'));
      return;
    }
    if (!rightsConfirmed) {
      setErrorMsg(t('creator.rightsRequired'));
      return;
    }
    setSaving(true);

    let indexedDbMediaId: string | undefined;
    if (selectedFile) {
      const mediaId = `local-vid-${Date.now()}`;
      const saved = await saveVideoBlob({
        id: mediaId,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        sizeBytes: selectedFile.size,
        durationSec: probedDuration,
        blob: selectedFile,
        createdAt: new Date().toISOString(),
      });
      if (!saved.ok) {
        setSaving(false);
        setErrorMsg(saved.quotaExceeded ? t('creator.quotaExceeded') : saved.error);
        return;
      }
      indexedDbMediaId = mediaId;
    }

    const parsedVtt = parseWebVtt(vttText);
    const prop = PROPERTIES.find((p) => p.id === propertyId);
    const dest = DESTINATIONS.find((d) => d.slug === destinationSlug);
    const creator = DEMO_CREATORS[0];
    const nowIso = new Date().toISOString();
    const id = `reel-local-${Date.now()}`;
    const slug = `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const localizedText = { vi: title.trim(), en: title.trim(), zh: title.trim(), ja: title.trim() };
    const localizedCap = {
      vi: caption.trim() || title.trim(),
      en: caption.trim() || title.trim(),
      zh: caption.trim() || title.trim(),
      ja: caption.trim() || title.trim(),
    };
    const tags = hashtagsText.split(/\s+/).filter(Boolean);

    const newReel: ReelItem = {
      id,
      slug,
      creatorId: creator.id,
      creatorType: creator.creatorType,
      propertyId: prop?.id ?? PROPERTIES[0].id,
      destinationId: dest?.id ?? 'dest-1',
      destinationSlug,
      relatedPropertyIds: [],
      relatedExperienceIds: [],
      category,
      tags,
      title: localizedText,
      caption: localizedCap,
      localizedTitle: localizedText,
      localizedCaption: localizedCap,
      localizedHashtags: { vi: tags, en: tags, zh: tags, ja: tags },
      creator: {
        id: creator.id,
        slug: creator.slug,
        name: creator.name,
        handle: creator.handle,
        followers: creator.seedFollowers,
        creatorType: creator.creatorType,
        avatarImage: creator.avatarImage,
      },
      mediaType: indexedDbMediaId ? 'VIDEO' : 'IMAGE_PREVIEW',
      indexedDbMediaId,
      posterImage: prop?.images[0] ?? VERTICAL_MEDIA_POOL[0],
      thumbnailImage: prop?.images[0] ?? VERTICAL_MEDIA_POOL[0],
      aspectRatio: '9:16',
      durationSec: probedDuration,
      durationSeconds: probedDuration,
      subtitleTracks: parsedVtt.valid
        ? [{ lang: locale, label: `${locale.toUpperCase()} (Custom VTT)`, vttContent: vttText, cues: parsedVtt.cues, isOriginal: true }]
        : [],
      publishedAt: nowIso,
      updatedAt: nowIso,
      moderationStatus: submitForReview ? 'PENDING_REVIEW' : 'DRAFT',
      sponsorshipStatus: sponsorship,
      affiliateEligibility: true,
      sourceAttribution: 'Local browser import (IndexedDB)',
      mediaLicense: 'User-confirmed local demo rights',
      verificationStatus: 'community_demo',
      seedStats: { views: 0, likes: 0, saves: 0, shares: 0, comments: 0 },
      likes: 0,
      views: 0,
      comments: [],
      isTrending: false,
      isImagePreviewOnly: !indexedDbMediaId,
      isDemoContent: true,
      isLocalUpload: true,
      rightsConfirmed: true,
    };

    addCustomReel(newReel);
    setSaving(false);
    showToast(submitForReview ? t('creator.submittedToast') : t('creator.draftSavedToast'));
    navigate(lp('/creator'));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#10233F]">{t('creator.uploadTitle')}</h1>
        <p className="text-xs text-[#64748B] mt-1">{t('creator.uploadSubtitle')}</p>
      </div>
      <StudioNav active="upload" />

      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 space-y-5 text-xs">
        <div className="space-y-2">
          <label className="block font-bold text-[#10233F]">{t('creator.videoFileLabel')}</label>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            className="block w-full rounded-xl border border-dashed border-[#CBD5E1] bg-[#F6F8FC] p-3"
          />
          <p className="text-[11px] text-[#64748B]">
            {t('creator.videoFileHint')}
            {selectedFile && ` · ${selectedFile.name} (${probedDuration}s)`}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldTitle')}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldCategory')}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReelCategory)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
            >
              {(['stay', 'villa', 'luxury', 'food', 'coffee', 'experience', 'adventure', 'hidden_gems', 'budget', 'couple', 'family', 'local_life'] as ReelCategory[]).map((c) => (
                <option key={c} value={c}>{t(`reels.cat_${c}`)}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldCaption')}</label>
          <textarea
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldDestination')}</label>
            <select
              value={destinationSlug}
              onChange={(e) => setDestinationSlug(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
            >
              {DESTINATIONS.map((d) => (
                <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldProperty')}</label>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
            >
              {PROPERTIES.slice(0, 30).map((p) => (
                <option key={p.id} value={p.id}>{p.name[locale]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldSponsorship')}</label>
            <select
              value={sponsorship}
              onChange={(e) => setSponsorship(e.target.value as SponsorshipStatus)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5"
            >
              <option value="organic">Organic</option>
              <option value="partner_hosted">Partner Hosted</option>
              <option value="sponsored">Sponsored</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[#64748B] mb-1">{t('creator.fieldHashtags')}</label>
          <input
            type="text"
            value={hashtagsText}
            onChange={(e) => setHashtagsText(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
          />
        </div>

        {/* WebVTT Subtitle Editor & Import */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-bold text-[#10233F]">{t('creator.vttLabel')}</label>
            <label className="text-[#0066FF] font-semibold cursor-pointer hover:underline">
              {t('creator.importVtt')}
              <input type="file" accept=".vtt,text/vtt" onChange={handleVttUpload} className="hidden" />
            </label>
          </div>
          <textarea
            rows={4}
            value={vttText}
            onChange={(e) => setVttText(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 font-mono text-[11px]"
          />
          <p className="text-[11px] text-[#64748B]">{adapterStatus.reason}</p>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={rightsConfirmed}
            onChange={(e) => setRightsConfirmed(e.target.checked)}
            className="mt-0.5 accent-[#0066FF]"
          />
          <span className="text-[#475569]">{t('creator.rightsCheckbox')}</span>
        </label>

        {errorMsg && <p className="text-xs font-semibold text-[#DC2626]">{errorMsg}</p>}

        <div className="flex flex-wrap gap-3 justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit(false)}
            className="rounded-xl border border-[#E2E8F0] px-5 py-2.5 text-xs font-semibold text-[#172B4D]"
          >
            {t('creator.saveDraft')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-5 py-2.5 text-xs font-semibold"
          >
            <Film className="h-4 w-4" />
            {t('creator.submitModeration')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CreatorAnalyticsPage() {
  const { t, fmtPrice } = useI18n();
  const events = useNTripStore((s) => s.reelAnalyticsEvents);
  const attributionRecords = useNTripStore((s) => s.attributionRecords);

  const [daysWindow, setDaysWindow] = useState<number>(30);

  const cutoffMs = Date.now() - daysWindow * 86400000;
  const filteredEvents = events.filter((e) => new Date(e.createdAt).getTime() >= cutoffMs);

  const countBy = (type: string) => filteredEvents.filter((e) => e.type === type).length;
  const uniqueSessions = new Set(filteredEvents.map((e) => e.sessionId)).size;
  const seedTotalViews = DEMO_REELS.reduce((s, r) => s + r.seedStats.views, 0);
  const seedTotalLikes = DEMO_REELS.reduce((s, r) => s + r.seedStats.likes, 0);

  const totalAttributedValue = attributionRecords
    .filter((r) => r.status === 'CONFIRMED' || r.status === 'COMPLETED' || r.status === 'ELIGIBLE' || r.status === 'SETTLED')
    .reduce((s, r) => s + r.bookingValueVnd, 0);
  const totalPayableCommission = attributionRecords.reduce((s, r) => s + r.payableCommissionVnd, 0);
  const totalEstimatedCommission = attributionRecords
    .filter((r) => r.status !== 'CANCELLED' && r.status !== 'REFUNDED')
    .reduce((s, r) => s + r.estimatedCommissionVnd, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#10233F]">{t('analytics.title')}</h1>
          <p className="text-xs text-[#64748B] mt-1">{t('analytics.subtitle')}</p>
        </div>
        <select
          value={daysWindow}
          onChange={(e) => setDaysWindow(Number(e.target.value))}
          className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value={7}>{t('analytics.range7')}</option>
          <option value={30}>{t('analytics.range30')}</option>
          <option value={90}>{t('analytics.range90')}</option>
        </select>
      </div>

      <StudioNav active="analytics" />

      {/* Section A: Real Local Browser Demo Events */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#0066FF]" />
          <h2 className="text-base font-bold text-[#10233F]">{t('analytics.localSectionTitle')}</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          {[
            { label: t('analytics.views'), value: countBy('view') },
            { label: t('analytics.sessions'), value: uniqueSessions },
            { label: t('analytics.completes'), value: countBy('complete') },
            { label: t('analytics.likes'), value: countBy('like') },
            { label: t('analytics.propertyClicks'), value: countBy('property_click') },
            { label: t('analytics.confirmedBookings'), value: countBy('booking_confirmed') },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-2xl bg-white border border-[#E2E8F0] p-4">
              <div className="text-[11px] text-[#64748B]">{kpi.label}</div>
              <div className="text-xl font-bold text-[#10233F] mt-1">{kpi.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section B: Synthetic Sample Seed Totals (clearly separated) */}
      <section className="rounded-2xl bg-[#F6F8FC] border border-[#E2E8F0] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#10233F]">{t('analytics.seedSectionTitle')}</h2>
          <span className="text-[11px] text-[#64748B]">{t('analytics.syntheticBadge')}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums text-xs">
          <div className="rounded-xl bg-white p-3.5 border border-[#E2E8F0]">
            <div className="flex items-center gap-1 text-[#64748B]"><Eye className="h-3.5 w-3.5" /> {t('analytics.views')}</div>
            <div className="text-lg font-bold text-[#10233F] mt-1">{seedTotalViews.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-white p-3.5 border border-[#E2E8F0]">
            <div className="flex items-center gap-1 text-[#64748B]"><Heart className="h-3.5 w-3.5" /> {t('analytics.likes')}</div>
            <div className="text-lg font-bold text-[#10233F] mt-1">{seedTotalLikes.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-white p-3.5 border border-[#E2E8F0]">
            <div className="text-[#64748B]">{t('attribution.attributedValue')}</div>
            <div className="text-lg font-bold text-[#0066FF] mt-1">{fmtPrice(totalAttributedValue)}</div>
          </div>
          <div className="rounded-xl bg-white p-3.5 border border-[#E2E8F0]">
            <div className="text-[#64748B]">{t('attribution.payableCommission')}</div>
            <div className="text-lg font-bold text-[#16A34A] mt-1">{fmtPrice(totalPayableCommission)}</div>
          </div>
        </div>
        <p className="text-[11px] text-[#64748B]">
          {t('attribution.estimatedNote', { amount: fmtPrice(totalEstimatedCommission) })}
        </p>
      </section>

      {/* Attribution Ledger */}
      <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6 space-y-3">
        <h2 className="text-base font-bold text-[#10233F]">{t('attribution.ledgerTitle')}</h2>
        {attributionRecords.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('attribution.ledgerEmpty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[600px] tabular-nums">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">{t('attribution.colRef')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('attribution.colStatus')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('attribution.colValue')}</th>
                  <th className="py-2 pr-3 font-semibold">{t('attribution.colEstComm')}</th>
                  <th className="py-2 font-semibold">{t('attribution.colPayable')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {attributionRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#10233F]">{rec.bookingReference ?? rec.reelSlug}</td>
                    <td className="py-2.5 pr-3">{rec.status}</td>
                    <td className="py-2.5 pr-3">{fmtPrice(rec.bookingValueVnd)}</td>
                    <td className="py-2.5 pr-3">{fmtPrice(rec.estimatedCommissionVnd)}</td>
                    <td className="py-2.5 font-semibold text-[#16A34A]">{fmtPrice(rec.payableCommissionVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
