# DESIGN SYSTEM — NTrip v1.2.0

## Brand Palette
- Primary Blue: `#0066FF` (hover `#0052CC`)
- Deep Navy: `#10233F`
- Accent Teal: `#00B8A9` (highlight `#00E0CE` on dark surfaces)
- Warm Coral/Orange: `#FF681F` (saved hearts, promo codes, urgent remaining counts)
- Canvas Background: `#F6F8FC`
- Border Neutral: `#E2E8F0`
- Body Ink: `#172B4D` / Muted Ink: `#64748B`

## Tokens (`src/config/designTokens.ts` & `src/index.css`)
- CSS variables for border radii (`--radius-*`) and elevation (`--shadow-*`).
- Numeric alignment: `tabular-nums` applied to prices, ratings, countdowns, dates, coordinates, and room counts.
- Safe-area utilities: `.pb-safe` and `.bottom-nav-offset` for mobile bottom navigation.
- Horizontal overflow guard: `overflow-x: clip` on `html`/`body`.

## Layout & UX Rules
- Single-line top navigation links (`whitespace-nowrap shrink-0`).
- Compact scroll-triggered search summary header on desktop.
- Sticky 8-section anchor navigation on property detail pages.
- Honest inline metadata using middle-dot separators rather than cluttered pill badges.
- Reduced-motion respected for animated marquees and transitions.
- WCAG AA contrast maintained for body copy, primary actions, and alert banners.
