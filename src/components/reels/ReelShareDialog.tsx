import { useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import type { ReelItem } from '@/types';
import { buildReelShareUrl, copyTextToClipboard, shareUrl } from '@/utils/share';
import { useI18n } from '@/hooks/useI18n';

interface ReelShareDialogProps {
  reel: ReelItem;
  open: boolean;
  onClose: () => void;
  onShared?: () => void;
}

export function ReelShareDialog({ reel, open, onClose, onShared }: ReelShareDialogProps) {
  const { locale, t } = useI18n();
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'info' | 'err' } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const url = buildReelShareUrl(locale, reel.slug);

  const handleNativeShare = async () => {
    const res = await shareUrl({
      title: reel.localizedTitle[locale],
      text: reel.localizedCaption[locale],
      url,
    });
    if (res.ok) {
      setStatusMsg({
        text: res.method === 'web_share' ? t('reels.sharedSuccess') : t('property.copied'),
        tone: 'ok',
      });
      if (res.method !== 'web_share') setCopied(true);
      onShared?.();
    } else if (res.method === 'cancelled') {
      setStatusMsg({ text: t('reels.shareCancelled'), tone: 'info' });
    } else {
      setStatusMsg({ text: t('reels.shareFailed'), tone: 'err' });
    }
  };

  const handleCopy = async () => {
    const res = await copyTextToClipboard(url);
    if (res.ok) {
      setCopied(true);
      setStatusMsg({ text: t('property.copied'), tone: 'ok' });
      onShared?.();
    } else {
      setCopied(false);
      setStatusMsg({ text: t('reels.shareFailed'), tone: 'err' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('property.share')}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white text-[#172B4D] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#10233F]">{t('reels.shareTitle')}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="h-8 w-8 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#64748B] line-clamp-2">{reel.localizedTitle[locale]}</p>

        <div className="flex items-center gap-2 rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] p-2">
          <input
            type="text"
            readOnly
            value={url}
            aria-label={t('reels.shareUrlLabel')}
            className="flex-1 bg-transparent text-xs text-[#10233F] outline-none truncate"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10233F] text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? t('reels.copiedShort') : t('reels.copyLink')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white py-2.5 text-xs font-semibold"
        >
          <Share2 className="h-4 w-4" />
          {t('reels.shareDevice')}
        </button>

        {statusMsg && (
          <p
            className={`text-xs font-medium text-center ${
              statusMsg.tone === 'ok'
                ? 'text-[#16A34A]'
                : statusMsg.tone === 'err'
                  ? 'text-[#DC2626]'
                  : 'text-[#64748B]'
            }`}
          >
            {statusMsg.text}
          </p>
        )}
      </div>
    </div>
  );
}
