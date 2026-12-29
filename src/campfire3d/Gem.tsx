import { useState } from 'react';
import { PALETTES, type PaletteId } from './palettes';
import type { Rarity } from './collection';

/** Mix a #RRGGBB colour toward white (amount > 0) or black (amount < 0). */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (t - v) * k).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

let gemCount = 0;

const SCALE: Record<Rarity, number> = { common: 0.8, uncommon: 0.88, rare: 0.96, epic: 1, legendary: 1.04 };

/**
 * A cut diamond in the colour of a fire. Every rarity is the same brilliant cut with a white edge, so the colour is
 * always easy to read. The rarity shows in the size, the sparkles, a glow, and for a legendary one a shimmering
 * rainbow edge that moves around the stone.
 */
export function Gem({ color, rarity, size = 40, dim = false }: { color: string; rarity: Rarity; size?: number; dim?: boolean }) {
  const base = PALETTES[color as PaletteId]?.swatch ?? '#9FB0D0';
  const [id] = useState(() => `gem${gemCount++}`);
  const light = shade(base, 0.42), lighter = shade(base, 0.72), dark = shade(base, -0.28), darker = shade(base, -0.5);
  const f = (c: string) => (dim ? '#2C2778' : c);
  const edge = dim ? '#3B3590' : '#fff';
  const stars = rarity === 'common' ? 0 : rarity === 'uncommon' ? 1 : rarity === 'rare' ? 2 : rarity === 'epic' ? 3 : 4;
  return (
    <svg className={`gem gem-${rarity}${dim ? ' dim' : ''}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {rarity === 'legendary' && !dim && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1" spreadMethod="repeat">
            {['#FFB8DC', '#D9C6FF', '#A9DCFF', '#B4F5E4', '#FFF2B0', '#FFB8DC'].map((c, i, a) => <stop key={i} offset={i / (a.length - 1)} stopColor={c} />)}
            <animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1 0" dur="3s" repeatCount="indefinite" />
          </linearGradient>
        </defs>
      )}
      {(rarity === 'epic' || rarity === 'legendary') && !dim && <circle cx="16" cy="17" r="14.500" fill={base} opacity=".3" />}
      <g transform={`translate(16 17) scale(${SCALE[rarity]}) translate(-16 -17)`}>
        <path d="M5 12 10 4h12l5 8-11 18Z" fill={f(base)} />
        <path d="M5 12h22L16 30Z" fill={f(dark)} />
        <path d="M5 12 10 4l3 8Z" fill={f(light)} />
        <path d="M10 4h12l-3 8h-6Z" fill={f(lighter)} />
        <path d="M22 4l5 8h-8Z" fill={f(shade(base, 0.28))} />
        <path d="M5 12h8l3 18ZM19 12h8l-11 18Z" fill={f(shade(base, 0.06))} />
        <path d="M13 12l3 18 3-18Z" fill={f(darker)} opacity=".35" />
        <path d="M5 12 10 4h12l5 8-11 18Z" fill="none" stroke={rarity === 'legendary' && !dim ? `url(#${id})` : edge} strokeWidth={rarity === 'legendary' ? 1.9 : 1.2} strokeLinejoin="round" />
        <path d="M5 12h22M10 4l3 8M22 4l-3 8M13 12l3 18 3-18" stroke={edge} strokeWidth=".55" fill="none" opacity=".55" />
      </g>
      {!dim && stars >= 1 && <path d="M27 2.500v5M24.500 5h5" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" />}
      {!dim && stars >= 2 && <path d="M4 22v4M2 24h4" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" />}
      {!dim && stars >= 3 && <path d="M5 4.500v3M3.500 6h3" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />}
      {!dim && stars >= 4 && <path d="M28 21v3M26.500 22.500h3" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />}
    </svg>
  );
}
