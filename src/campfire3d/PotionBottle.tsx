import type { ReactNode } from 'react';
import { RARITIES } from './collection';
import { POTIONS, type PotionKind } from './potions';
import { PALETTES, type PaletteId } from './palettes';

/**
 * Every potion has its own bottle, so you know it by its outline: a round flask for Warmth, a heart for the Treat, an
 * hourglass for Time. The liquid is the potion's own colour (the gem's colour for a chameleon) and the glow shows
 * how strong it is. Drawn on a 48 by 48 board.
 */
interface Shape {
  /** The glass: the liquid is clipped to it. */
  body: string;
  /** Where the liquid starts, from the top. */
  level?: number;
  /** Corks, lids, handles and the like, drawn white around the glass. */
  trim?: ReactNode;
  /** A small mark on the liquid. */
  mark?: ReactNode;
}

const W = '#fff';
const star = (cx: number, cy: number, outer: number, inner: number, n: number): string =>
  Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n; const r = i % 2 ? inner : outer; return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join('') + 'Z';

const SHAPES: Record<PotionKind, Shape> = {
  // a round flask with a flame
  heat: {
    body: 'M20 8h8v9.500a14 14 0 1 1-8 0Z', level: 24,
    trim: <rect x="18" y="4" width="12" height="5" rx="2" fill={W} />,
    mark: <path d="M24 26c3 3 5 5 5 8a5 5 0 0 1-10 0c0-1.500.700-2.500 1.500-3.500.300 1.500 1 2 1.800 2-.500-2.500 0-4.500 1.700-6.500Z" fill={W} opacity=".9" />,
  },
  // a tall slim vial with a clock
  everwarm: {
    body: 'M19 7h10v32a5 5 0 0 1-10 0Z', level: 14,
    trim: <rect x="17" y="3" width="14" height="5" rx="2" fill={W} />,
    mark: <g stroke={W} strokeWidth="1.600" strokeLinecap="round" fill="none" opacity=".95"><circle cx="24" cy="30" r="3.800" /><path d="M24 28v2.200l1.600 1" /></g>,
  },
  // a square jar with a bow
  gift: {
    body: 'M12 14h24v24a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z', level: 22,
    trim: <><rect x="10" y="7" width="28" height="8" rx="3" fill={W} /><path d="M24 7c-4-5-9-3-7 0M24 7c4-5 9-3 7 0" stroke={W} strokeWidth="2" fill="none" strokeLinecap="round" /></>,
    mark: <path d="M24 24v14M17 31h14" stroke={W} strokeWidth="2.200" strokeLinecap="round" opacity=".9" />,
  },
  // a triangular flask with a swirl
  chameleon: {
    body: 'M19 7h10v10l10 19a6 6 0 0 1-5.300 8.800H14.300A6 6 0 0 1 9 36l10-19Z', level: 24,
    trim: <rect x="17" y="4" width="14" height="4" rx="2" fill={W} />,
    mark: <path d="M24 38a5 5 0 1 1 5-5 3 3 0 1 1-3-3" stroke={W} strokeWidth="1.800" fill="none" strokeLinecap="round" opacity=".9" />,
  },
  // a heart
  treat: {
    body: 'M24 43C11 34 6 26 6 19a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 7-5 15-18 24Z', level: 14,
    trim: <path d="M24 9c-2.500-5-8-4-6-1M24 9c2.500-5 8-4 6-1" stroke={W} strokeWidth="2" fill="none" strokeLinecap="round" />,
    mark: <path d="M17 24c1.500 2 4 3.500 7 4" stroke={W} strokeWidth="1.800" fill="none" strokeLinecap="round" opacity=".85" />,
  },
  // a hexagon with a clover
  lucky: {
    body: 'M24 6l15 8.500v17L24 43 9 31.500v-17Z', level: 20,
    mark: <g fill={W} opacity=".92"><circle cx="21" cy="25" r="3.200" /><circle cx="27" cy="25" r="3.200" /><circle cx="21" cy="31" r="3.200" /><circle cx="27" cy="31" r="3.200" /><path d="M24 28l1 8" stroke={W} strokeWidth="1.400" /></g>,
  },
  // a burst with a fuse
  fireworks: {
    body: star(24, 26, 19, 11, 8), level: 18,
    trim: <><path d="M24 9V3" stroke={W} strokeWidth="2" strokeLinecap="round" /><circle cx="24" cy="2.600" r="1.800" fill="#FFD84D" /></>,
    mark: <g fill={W} opacity=".9"><circle cx="24" cy="26" r="2.200" /><circle cx="18" cy="30" r="1.100" /><circle cx="30" cy="22" r="1.100" /></g>,
  },
  // a crescent
  moonlight: {
    body: 'M31 6A19 19 0 1 0 31 42 15 15 0 1 1 31 6Z', level: 20,
    mark: <path d="M31 13l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1Z" fill={W} opacity=".95" />,
  },
  // a vase with handles and a star
  golden: {
    body: 'M20 7h8v5c8 3 12 9 10 17-1.500 7-6 12-14 13-8-1-12.500-6-14-13-2-8 2-14 10-17Z', level: 20,
    trim: <><rect x="18" y="4" width="12" height="4" rx="2" fill={W} /><path d="M10 20c-5 0-6 8 0 9M38 20c5 0 6 8 0 9" stroke={W} strokeWidth="2.200" fill="none" strokeLinecap="round" /></>,
    mark: <path d={star(24, 29, 5.500, 2.400, 5)} fill={W} opacity=".95" />,
  },
  // an hourglass
  time: {
    body: 'M15 8h18v5c0 8-6 8-6 11s6 3 6 11v5H15v-5c0-8 6-8 6-11s-6-3-6-11Z', level: 30,
    trim: <><rect x="12" y="4" width="24" height="5" rx="2" fill={W} /><rect x="12" y="39" width="24" height="5" rx="2" fill={W} /></>,
  },
  // an urn with a glowing crack
  ashes: {
    body: 'M15 14h18l4 13c1.500 8-5 15-13 15S10 35 11 27Z', level: 22,
    trim: <><rect x="13" y="8" width="22" height="7" rx="3" fill={W} /><circle cx="24" cy="6" r="2.200" fill={W} /></>,
    mark: <path d="M26 24l-4 5 4 2-3 6" stroke={W} strokeWidth="1.800" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />,
  },
  // a speech bubble
  chatter: {
    body: 'M10 8h28a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H23l-9 9v-9h-4a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z', level: 18,
    mark: <g fill={W} opacity=".95"><circle cx="17" cy="24" r="2.200" /><circle cx="24" cy="24" r="2.200" /><circle cx="31" cy="24" r="2.200" /></g>,
  },
};

export function PotionBottle({ kind, color, power, size = 44 }: { kind: PotionKind; color: PaletteId; power: number; size?: number }) {
  const liquid = kind === 'chameleon' ? PALETTES[color].swatch : POTIONS[kind].liquid;
  const tone = RARITIES[Math.max(0, Math.min(4, power))].tone;
  const s = SHAPES[kind];
  const id = `pt-c-${kind}-${size}`;
  return (
    <svg className="pt-bottle" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ filter: power > 0 ? `drop-shadow(0 0 ${2 + power * 1.5}px ${tone})` : undefined }}>
      <defs><clipPath id={id}><path d={s.body} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y="0" width="48" height="48" fill="rgba(255,255,255,.14)" />
        <rect x="0" y={s.level ?? 24} width="48" height="48" fill={liquid} />
        {kind === 'time' && <path d="M17 12h14c-1 3-4 5-7 6-3-1-6-3-7-6Z" fill={liquid} />}
        <circle cx="20" cy="38" r="1.800" fill="rgba(255,255,255,.6)" /><circle cx="29" cy="35" r="1.200" fill="rgba(255,255,255,.6)" />
        {s.mark}
      </g>
      <path d={s.body} fill="none" stroke={W} strokeWidth="2.400" strokeLinejoin="round" />
      {s.trim}
    </svg>
  );
}
