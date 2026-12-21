import type { Locale, SubtitleTrack, VttCue } from '@/types';

const TIMESTAMP_RE = /^(?:(\d{2,}):)?(\d{2}):(\d{2})\.(\d{3})$/;

export function parseVttTimestamp(raw: string): number | null {
  const trimmed = raw.trim();
  const match = TIMESTAMP_RE.exec(trimmed);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const mins = Number(match[2]);
  const secs = Number(match[3]);
  const ms = Number(match[4]);
  if (Number.isNaN(hours) || Number.isNaN(mins) || Number.isNaN(secs) || Number.isNaN(ms)) {
    return null;
  }
  if (mins >= 60 || secs >= 60) return null;
  return hours * 3600 + mins * 60 + secs + ms / 1000;
}

export function formatVttTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hrs = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export interface VttParseResult {
  valid: boolean;
  cues: VttCue[];
  errors: string[];
}

export function parseWebVtt(raw: string): VttParseResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'string') {
    return { valid: false, cues: [], errors: ['Empty WebVTT content'] };
  }

  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() ?? '';
  if (!firstNonEmpty.startsWith('WEBVTT')) {
    errors.push('Missing WEBVTT header');
    return { valid: false, cues: [], errors };
  }

  const blocks = normalized.split(/\n{2,}/);
  const cues: VttCue[] = [];

  for (let i = 0; i < blocks.length; i += 1) {
    const blockLines = blocks[i].split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    if (blockLines.length === 0) continue;
    if (blockLines[0].startsWith('WEBVTT') || blockLines[0].startsWith('NOTE')) continue;

    let id = `cue-${cues.length + 1}`;
    let timingLineIdx = 0;
    if (!blockLines[0].includes('-->')) {
      id = blockLines[0];
      timingLineIdx = 1;
    }

    const timingLine = blockLines[timingLineIdx];
    if (!timingLine || !timingLine.includes('-->')) {
      errors.push(`Block ${i + 1}: missing timing arrow`);
      continue;
    }

    const [startRaw, endAndSettings] = timingLine.split('-->');
    const endRaw = (endAndSettings ?? '').trim().split(/\s+/)[0] ?? '';
    const startSec = parseVttTimestamp(startRaw);
    const endSec = parseVttTimestamp(endRaw);

    if (startSec === null || endSec === null) {
      errors.push(`Block ${i + 1}: invalid timestamp (${timingLine})`);
      continue;
    }
    if (endSec <= startSec) {
      errors.push(`Block ${i + 1}: end timestamp must be after start`);
      continue;
    }

    const text = blockLines.slice(timingLineIdx + 1).join('\n').trim();
    if (!text) {
      errors.push(`Block ${i + 1}: empty cue text`);
      continue;
    }

    cues.push({ id, startSec, endSec, text });
  }

  cues.sort((a, b) => a.startSec - b.startSec);
  return {
    valid: errors.length === 0 && cues.length > 0,
    cues,
    errors,
  };
}

export function serializeWebVtt(cues: VttCue[]): string {
  const header = 'WEBVTT\n\n';
  const body = cues
    .slice()
    .sort((a, b) => a.startSec - b.startSec)
    .map((c, idx) => `${c.id || idx + 1}\n${formatVttTimestamp(c.startSec)} --> ${formatVttTimestamp(c.endSec)}\n${c.text.trim()}`)
    .join('\n\n');
  return header + body;
}

export function findActiveCue(cues: VttCue[], currentTimeSec: number): VttCue | null {
  if (!Number.isFinite(currentTimeSec) || cues.length === 0) return null;
  return cues.find((c) => currentTimeSec >= c.startSec && currentTimeSec < c.endSec) ?? null;
}

export function resolveSubtitleTrack(tracks: SubtitleTrack[], preferredLocale: Locale): SubtitleTrack | null {
  if (!tracks || tracks.length === 0) return null;
  return (
    tracks.find((tr) => tr.lang === preferredLocale) ??
    tracks.find((tr) => tr.isOriginal) ??
    tracks[0]
  );
}

export function getTrackCues(track: SubtitleTrack | null): VttCue[] {
  if (!track) return [];
  if (track.cues && track.cues.length > 0) return track.cues;
  if (track.vttContent) {
    return parseWebVtt(track.vttContent).cues;
  }
  return [];
}

/**
 * Future production adapter interface for server-side transcription & translation.
 * Demo mode explicitly does NOT perform automated AI transcription.
 */
export interface TranscriptionAdapter {
  status: 'unavailable_demo';
  reason: string;
}

export function getTranscriptionAdapterStatus(): TranscriptionAdapter {
  return {
    status: 'unavailable_demo',
    reason: 'Automated speech-to-text requires a backend transcription service. Upload or edit WebVTT subtitles manually in Demo mode.',
  };
}
