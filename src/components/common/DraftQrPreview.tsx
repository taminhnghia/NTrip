import { useMemo } from 'react';

interface DraftQrPreviewProps {
  value: string;
  size?: number;
  label?: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isFinderCell(row: number, col: number, grid: number): boolean | null {
  const corners: Array<[number, number]> = [
    [0, 0],
    [0, grid - 7],
    [grid - 7, 0],
  ];
  for (const [r0, c0] of corners) {
    if (row >= r0 && row < r0 + 7 && col >= c0 && col < c0 + 7) {
      const dr = row - r0;
      const dc = col - c0;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    }
  }
  return null;
}

/**
 * Deterministic client-side SVG matrix preview for DRAFT storefront QR sharing.
 * Zero external image/API requests.
 */
export function DraftQrPreview({ value, size = 120, label = 'QR Preview' }: DraftQrPreviewProps) {
  const grid = 21;
  const cells = useMemo(() => {
    const seed = hashSeed(value);
    const list: Array<{ r: number; c: number }> = [];
    let state = seed || 1;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const finder = isFinderCell(r, c, grid);
        if (finder === true) {
          list.push({ r, c });
        } else if (finder === false) {
          continue;
        } else {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          if (((state >>> 28) & 1) === 1 || (r === 6 && c % 2 === 0) || (c === 6 && r % 2 === 0)) {
            list.push({ r, c });
          }
        }
      }
    }
    return list;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid + 2} ${grid + 2}`}
      role="img"
      aria-label={label}
      className="rounded-lg border border-[#E2E8F0] bg-white p-1 shrink-0"
    >
      <rect x={0} y={0} width={grid + 2} height={grid + 2} fill="#FFFFFF" />
      {cells.map(({ r, c }) => (
        <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width={1} height={1} fill="#10233F" />
      ))}
    </svg>
  );
}
