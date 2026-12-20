interface NTripLogoProps {
  variant?: 'horizontal' | 'symbol';
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * Original NTrip flat-color SVG logo combining:
 * - Letter N
 * - Travel route path
 * - Location pin
 * - Forward directional arrow
 * No gradients are used.
 */
export function NTripLogo({ variant = 'horizontal', theme = 'light', className = '' }: NTripLogoProps) {
  const textColor = theme === 'dark' ? '#FFFFFF' : '#10233F';

  const symbol = (
    <svg
      width={variant === 'symbol' ? 36 : 34}
      height={variant === 'symbol' ? 36 : 34}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#0066FF" />
      <path
        d="M15 46V21C15 19.3431 16.3431 18 18 18H22.2C23.5 18 24.6 18.8 25 20L35.2 44L38 39"
        stroke="#FFFFFF"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40.5 15.5C35.8056 15.5 32 19.3056 32 24C32 30.3 40.5 39.5 40.5 39.5C40.5 39.5 49 30.3 49 24C49 19.3056 45.1944 15.5 40.5 15.5Z"
        fill="#FF681F"
      />
      <circle cx="40.5" cy="24" r="3.4" fill="#FFFFFF" />
      <path
        d="M43.5 45.5H50.5M47.5 42.5L51 45.5L47.5 48.5"
        stroke="#00B8A9"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variant === 'symbol') {
    return <span className={`inline-flex items-center ${className}`}>{symbol}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      {symbol}
      <span
        className="text-xl font-bold tracking-tight"
        style={{ color: textColor }}
      >
        NTrip
      </span>
    </span>
  );
}
