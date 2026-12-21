import React from 'react';

interface ReelProgressBarProps {
  currentSec: number;
  durationSec: number;
  onSeek: (targetSec: number) => void;
  ariaLabel?: string;
}

export function ReelProgressBar({ currentSec, durationSec, onSeek, ariaLabel = 'Video progress' }: ReelProgressBarProps) {
  const safeDuration = Math.max(1, Number.isFinite(durationSec) ? durationSec : 1);
  const clamped = Math.max(0, Math.min(safeDuration, currentSec));
  const pct = (clamped / safeDuration) * 100;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    if (Number.isFinite(next)) onSeek(next);
  };

  return (
    <div className="relative flex items-center w-full h-4 group">
      <div className="absolute inset-x-0 h-1 rounded-full bg-white/25 overflow-hidden">
        <div
          className="h-full bg-[#00E0CE] transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={safeDuration}
        step={0.1}
        value={clamped}
        onChange={handleChange}
        aria-label={ariaLabel}
        className="relative w-full h-4 opacity-0 cursor-pointer"
      />
    </div>
  );
}
