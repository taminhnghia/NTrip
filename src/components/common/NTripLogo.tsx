import { useId } from 'react';

interface NTripLogoProps {
  variant?: 'horizontal' | 'symbol';
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * Balanced geometric NTrip brand mark:
 * - Symmetrical monogram N centered on a 64x64 grid (origin (20.5, 44.5) <-> destination (43.5, 19.5))
 * - Teal origin dot (#00D4BA) -> crisp folded white route N -> coral destination dot (#FF6B2B)
 * - 180-degree rotational symmetry matching favicon, app icon, avatar, and social share thumbnail
 */
export function NTripLogo({ variant = 'horizontal', theme = 'light', className = '' }: NTripLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ntrip-bg-${uid}`;
  const foldId = `ntrip-fold-${uid}`;
  const textColor = theme === 'dark' ? '#FFFFFF' : '#10233F';

  const symbol = (
    <svg
      width={variant === 'symbol' ? 38 : 34}
      height={variant === 'symbol' ? 38 : 34}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#107CFF" />
          <stop offset="100%" stopColor="#004ECC" />
        </linearGradient>
        <linearGradient id={foldId} x1="20.5" y1="19.5" x2="43.5" y2="44.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAF4FF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="8.1">
        <path d="M20.5 46V21M43.5 46V21M20.5 21L43.5 46" stroke="#00226E" strokeOpacity="0.18" />
        <path d="M20.5 44.5V19.5" stroke="#FFFFFF" />
        <path d="M43.5 44.5V19.5" stroke="#FFFFFF" />
        <path d="M20.5 19.5L43.5 44.5" stroke={`url(#${foldId})`} />
      </g>
      <circle cx="20.5" cy="44.5" r="4.1" fill="#00D4BA" />
      <circle cx="43.5" cy="19.5" r="4.1" fill="#FF6B2B" />
    </svg>
  );

  if (variant === 'symbol') {
    return <span className={`inline-flex items-center ${className}`}>{symbol}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      {symbol}
      <span
        className="text-[21px] font-bold tracking-[-0.025em] leading-none"
        style={{ color: textColor }}
      >
        NTrip
      </span>
    </span>
  );
}
