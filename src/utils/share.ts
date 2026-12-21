export type ShareMethod = 'web_share' | 'clipboard' | 'fallback' | 'cancelled' | 'failed';

export interface ShareResult {
  ok: boolean;
  method: ShareMethod;
  url: string;
  error?: string;
}

export interface SharePayload {
  title: string;
  text?: string;
  url: string;
}

export function buildReelShareUrl(locale: string, slug: string, origin?: string): string {
  const base =
    origin ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ntrip.example');
  const cleanBase = base.replace(/\/+$/, '');
  const safeLocale = encodeURIComponent(locale || 'vi');
  const safeSlug = encodeURIComponent(slug.trim());
  return `${cleanBase}/${safeLocale}/reels/${safeSlug}`;
}

export async function copyTextToClipboard(
  text: string,
  nav?: Partial<Navigator>,
  doc?: Document
): Promise<ShareResult> {
  const safeNav = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  const safeDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);

  if (!text) {
    return { ok: false, method: 'failed', url: text, error: 'empty_url' };
  }

  // Primary: Async Clipboard API
  if (safeNav?.clipboard && typeof safeNav.clipboard.writeText === 'function') {
    try {
      await safeNav.clipboard.writeText(text);
      return { ok: true, method: 'clipboard', url: text };
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  // Fallback: hidden textarea + execCommand('copy')
  if (safeDoc && safeDoc.body && typeof safeDoc.execCommand === 'function') {
    const textarea = safeDoc.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    safeDoc.body.appendChild(textarea);
    try {
      textarea.focus();
      textarea.select();
      const copied = safeDoc.execCommand('copy');
      safeDoc.body.removeChild(textarea);
      if (copied) {
        return { ok: true, method: 'fallback', url: text };
      }
      return { ok: false, method: 'failed', url: text, error: 'exec_command_false' };
    } catch (err) {
      try {
        safeDoc.body.removeChild(textarea);
      } catch {
        // Ignore cleanup failure
      }
      return {
        ok: false,
        method: 'failed',
        url: text,
        error: err instanceof Error ? err.message : 'copy_failed',
      };
    }
  }

  return { ok: false, method: 'failed', url: text, error: 'clipboard_unavailable' };
}

export async function shareUrl(
  payload: SharePayload,
  nav?: Partial<Navigator>,
  doc?: Document
): Promise<ShareResult> {
  const safeNav = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);

  // Prefer Web Share API when available and supported for payload
  if (safeNav && typeof safeNav.share === 'function') {
    try {
      const canShare =
        typeof safeNav.canShare === 'function' ? safeNav.canShare(payload) : true;
      if (canShare) {
        await safeNav.share(payload);
        return { ok: true, method: 'web_share', url: payload.url };
      }
    } catch (err) {
      // User dismissed share sheet — do NOT treat as error or copy silently
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, method: 'cancelled', url: payload.url };
      }
      // Other Web Share failure falls back to clipboard
    }
  }

  return copyTextToClipboard(payload.url, safeNav, doc);
}
