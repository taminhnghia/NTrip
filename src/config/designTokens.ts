/**
 * Centralized NTrip v1.2.0 Design System Tokens.
 * Mirrors semantic CSS variables in src/index.css for JS/canvas/map/component reuse.
 */
export const DESIGN_TOKENS = {
  colors: {
    brandPrimary: '#0066FF',
    brandPrimaryHover: '#0052CC',
    accentOrange: '#FF681F',
    accentTeal: '#00B8A9',
    brandNavy: '#10233F',
    surfaceCanvas: '#F6F8FC',
    surfaceCard: '#FFFFFF',
    textPrimary: '#172B4D',
    textMuted: '#64748B',
    borderSubtle: '#E2E8F0',
    success: '#16A34A',
    warning: '#F59E0B',
    danger: '#DC2626',
  },
  radius: {
    control: '12px',
    card: '16px',
    panel: '24px',
  },
  motion: {
    fastMs: 150,
    baseMs: 250,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  layout: {
    containerMaxWidth: '1440px',
    headerHeightDefault: '64px',
    headerHeightCompact: '56px',
    mobileNavHeight: '64px',
  },
  typography: {
    viEn: '"Be Vietnam Pro", system-ui, sans-serif',
    zh: '"Noto Sans SC", "Be Vietnam Pro", system-ui, sans-serif',
    ja: '"Noto Sans JP", "Be Vietnam Pro", system-ui, sans-serif',
  },
} as const;
