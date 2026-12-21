export const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;
export const MAX_LOCAL_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB local IndexedDB guard
export const MAX_LOCAL_VIDEO_DURATION_SEC = 180; // 3 minutes

export interface StoredMediaRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  blob: Blob;
  createdAt: string;
}

export interface MediaValidationResult {
  valid: boolean;
  errorCode?:
    | 'missing_file'
    | 'unsupported_type'
    | 'file_too_large'
    | 'duration_too_long'
    | 'rights_not_confirmed'
    | 'decode_error';
  message?: string;
}

export function validateLocalVideoFile(
  file: { name?: string; type: string; size: number } | null | undefined,
  options?: { durationSec?: number; rightsConfirmed?: boolean }
): MediaValidationResult {
  if (!file) {
    return { valid: false, errorCode: 'missing_file', message: 'No media file selected.' };
  }
  const normalizedType = (file.type || '').toLowerCase();
  const isAllowedMime = ALLOWED_VIDEO_MIME_TYPES.some((m) => m === normalizedType);
  if (!isAllowedMime) {
    return {
      valid: false,
      errorCode: 'unsupported_type',
      message: `Unsupported file type (${file.type || 'unknown'}). Use MP4, WebM, or MOV.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, errorCode: 'decode_error', message: 'Selected video file is empty.' };
  }
  if (file.size > MAX_LOCAL_VIDEO_BYTES) {
    return {
      valid: false,
      errorCode: 'file_too_large',
      message: `File exceeds ${Math.round(MAX_LOCAL_VIDEO_BYTES / (1024 * 1024))} MB local browser limit.`,
    };
  }
  if (options?.durationSec !== undefined && options.durationSec > MAX_LOCAL_VIDEO_DURATION_SEC) {
    return {
      valid: false,
      errorCode: 'duration_too_long',
      message: `Video exceeds ${MAX_LOCAL_VIDEO_DURATION_SEC}s demo upload limit.`,
    };
  }
  if (options?.rightsConfirmed === false) {
    return {
      valid: false,
      errorCode: 'rights_not_confirmed',
      message: 'Please confirm you hold usage rights for this media file.',
    };
  }
  return { valid: true };
}

const DB_NAME = 'ntrip-media-db-v1';
const STORE_NAME = 'videos';
const DB_VERSION = 1;

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveVideoBlob(
  record: StoredMediaRecord
): Promise<{ ok: true; id: string } | { ok: false; quotaExceeded: boolean; error: string }> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve({ ok: true, id: record.id });
      req.onerror = () => {
        const errName = req.error?.name ?? '';
        const quota = errName === 'QuotaExceededError' || errName === 'NS_ERROR_DOM_QUOTA_REACHED';
        resolve({
          ok: false,
          quotaExceeded: quota,
          error: quota ? 'Browser storage quota exceeded' : (req.error?.message ?? 'Save failed'),
        });
      };
      tx.onabort = () => {
        const errName = tx.error?.name ?? '';
        const quota = errName === 'QuotaExceededError';
        resolve({
          ok: false,
          quotaExceeded: quota,
          error: quota ? 'Browser storage quota exceeded' : (tx.error?.message ?? 'Transaction aborted'),
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: false,
      error: err instanceof Error ? err.message : 'IndexedDB unavailable',
    };
  }
}

export async function getVideoBlob(id: string): Promise<StoredMediaRecord | null> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as StoredMediaRecord) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteVideoBlob(id: string): Promise<boolean> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function getMediaStorageUsageBytes(): Promise<number> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return est.usage ?? 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function probeVideoDurationSec(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      reject(new Error('Browser video probing unavailable'));
      return;
    }
    const video = document.createElement('video');
    video.preload = 'metadata';
    const objUrl = URL.createObjectURL(file);
    const cleanup = () => {
      URL.revokeObjectURL(objUrl);
      video.removeAttribute('src');
    };
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      cleanup();
      resolve(Math.round(dur));
    };
    video.onerror = () => {
      cleanup();
      reject(new Error('Unable to decode video metadata'));
    };
    video.src = objUrl;
  });
}
