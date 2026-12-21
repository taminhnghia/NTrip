import { useState } from 'react';
import { CornerDownRight, Send, Trash2, X } from 'lucide-react';
import type { ReelCommentItem, ReelItem } from '@/types';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';

interface ReelCommentsProps {
  reel: ReelItem;
  open: boolean;
  onClose: () => void;
}

export function ReelComments({ reel, open, onClose }: ReelCommentsProps) {
  const { t } = useI18n();
  const user = useNTripStore((s) => s.user);
  const storeComments = useNTripStore((s) => s.reelComments[reel.id]);
  const addReelComment = useNTripStore((s) => s.addReelComment);
  const addReelCommentReply = useNTripStore((s) => s.addReelCommentReply);
  const deleteOwnReelComment = useNTripStore((s) => s.deleteOwnReelComment);
  const deleteOwnReelReply = useNTripStore((s) => s.deleteOwnReelReply);

  const [commentText, setCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  if (!open) return null;

  // Merge seed comments with locally added replies (avoiding duplicate seed rows)
  const localRows = storeComments ?? [];
  const mergedSeed: ReelCommentItem[] = reel.comments.map((sc) => {
    const replyContainer = localRows.find((lc) => lc.id === sc.id && !lc.isOwn);
    return replyContainer
      ? { ...sc, replies: [...(sc.replies ?? []), ...(replyContainer.replies ?? [])] }
      : sc;
  });
  const ownComments = localRows.filter((lc) => lc.isOwn);
  const allComments = [...mergedSeed, ...ownComments];

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addReelComment(reel.id, user.name, commentText.trim());
    setCommentText('');
  };

  const handleSubmitReply = (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addReelCommentReply(reel.id, commentId, user.name, replyText.trim());
    setReplyText('');
    setReplyingToId(null);
  };

  return (
    <div className="flex flex-col w-full md:w-80 h-[62vh] md:h-[72vh] rounded-t-3xl md:rounded-3xl bg-white text-[#172B4D] p-5 shadow-2xl">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-sm text-[#10233F]">
          {t('reels.comments')} ({allComments.length})
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="h-7 w-7 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {allComments.length === 0 ? (
          <p className="text-xs text-[#64748B] text-center py-6">{t('reels.noComments')}</p>
        ) : (
          allComments.map((c) => (
            <div key={c.id} className="rounded-xl bg-[#F6F8FC] p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#10233F] truncate">{c.author}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReplyingToId((prev) => (prev === c.id ? null : c.id))}
                    className="text-[10px] font-semibold text-[#0066FF] hover:underline"
                  >
                    {t('reels.reply')}
                  </button>
                  {c.isOwn && (
                    <button
                      type="button"
                      onClick={() => deleteOwnReelComment(reel.id, c.id)}
                      aria-label={t('common.delete')}
                      className="text-[#94A3B8] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[#475569] leading-relaxed">{c.text}</p>

              {/* Replies */}
              {c.replies && c.replies.length > 0 && (
                <div className="mt-2 space-y-1.5 pl-3 border-l border-[#CBD5E1]">
                  {c.replies.map((r) => (
                    <div key={r.id} className="text-[11px]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-[#10233F] inline-flex items-center gap-1">
                          <CornerDownRight className="h-3 w-3 text-[#94A3B8]" />
                          {r.author}
                        </span>
                        {r.isOwn && (
                          <button
                            type="button"
                            onClick={() => deleteOwnReelReply(reel.id, c.id, r.id)}
                            aria-label={t('common.delete')}
                            className="text-[#94A3B8] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[#64748B] pl-4">{r.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {replyingToId === c.id && (
                <form onSubmit={(e) => handleSubmitReply(e, c.id)} className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={t('reels.replyPlaceholder')}
                    className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0066FF] text-white px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    {t('reels.send')}
                  </button>
                </form>
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmitComment} className="mt-3 flex gap-2">
        <input
          type="text"
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder={t('reels.addComment')}
          className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#0066FF] text-white px-3 py-2 hover:bg-[#0052CC]"
          aria-label={t('reels.send')}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
