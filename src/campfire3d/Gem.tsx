import { useState } from 'react';
import { PALETTES, type PaletteId } from './palettes';
import type { Rarity } from './collection';
import { gemOutline } from './gemShapes';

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
  const light_ = (c: string) => shade(c, 0.55);
  const [id] = useState(() => `gem${gemCount++}`);
  const f = (c: string) => (dim ? '#2C2778' : c);
  const edge = dim ? '#3B3590' : '#fff';
  const stars = rarity === 'common' ? 0 : rarity === 'uncommon' ? 1 : rarity === 'rare' ? 2 : rarity === 'epic' ? 3 : 4;
  const outline = gemOutline(color);
  const fmt = (pts: [number, number][]) => pts.map(([x, y]) => `${(16 + x * 13).toFixed(2)} ${(17 - y * 13).toFixed(2)}`);
  const at = (k: number) => outline.map(([x, y]) => [x * k, y * k] as [number, number]);
  const outer = fmt(outline);
  // rarity sets how finely the stone is cut: a rough stone has one ring of facets, a fine one has two and a star on the table
  const rings = rarity === 'common' ? [0.58] : rarity === 'uncommon' ? [0.6] : [0.74, 0.46];
  const ringPts = rings.map((k) => fmt(at(k)));
  const light = (i: number, j: number, pts: [number, number][]): number => {
    const a = pts[i], b = pts[j];
    const nx = b[1] - a[1], ny = a[0] - b[0];          // outward normal of this edge
    const l = Math.hypot(nx, ny) || 1;
    return (nx * -0.55 + ny * 0.83) / l;                // light from the upper left
  };
  const n = outline.length;
  const facets: { d: string; fill: string }[] = [];
  const layers = [outline, ...rings.map((k) => at(k))];
  const strings = [outer, ...ringPts];
  for (let L = 0; L < layers.length - 1; L++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const lum = light(i, j, layers[L]) * (L === 0 ? 0.42 : 0.3);
      facets.push({ d: `M${strings[L][i]}L${strings[L][j]}L${strings[L + 1][j]}L${strings[L + 1][i]}Z`, fill: f(shade(base, lum > 0 ? lum : lum * 1.1)) });
    }
  }
  const outlinePath = `M${outer.join('L')}Z`;
  const table = `M${ringPts[ringPts.length - 1].join('L')}Z`;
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
        <path d={outlinePath} fill={f(base)} />
        {facets.map((x, i) => <path key={i} d={x.d} fill={x.fill} />)}
        <path d={table} fill={f(light_(base))} />
        {rarity !== 'common' && <path d={`M${ringPts[ringPts.length - 1].map((p, i) => (i % 2 === 0 ? p : '')).filter(Boolean).join('L')}Z`} fill="none" stroke={edge} strokeWidth=".45" opacity=".6" />}
        <path d={outlinePath} fill="none" stroke={rarity === 'legendary' && !dim ? `url(#${id})` : edge} strokeWidth={rarity === 'legendary' ? 1.9 : 1.2} strokeLinejoin="round" />
        {outline.map((_, i) => <path key={i} d={`M${outer[i]}L${ringPts[0][i]}`} stroke={edge} strokeWidth=".4" opacity=".5" />)}
      </g>
      {!dim && stars >= 1 && <path d="M27 2.500v5M24.500 5h5" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" />}
      {!dim && stars >= 2 && <path d="M4 22v4M2 24h4" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" />}
      {!dim && stars >= 3 && <path d="M5 4.500v3M3.500 6h3" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />}
      {!dim && stars >= 4 && <path d="M28 21v3M26.500 22.500h3" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />}
    </svg>
  );
}
