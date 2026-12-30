import { useState } from 'react';
import { PALETTES, type PaletteId } from './palettes';
import type { Rarity } from './collection';
import { gemOutline, roughOutline } from './gemShapes';

/** Mix a #RRGGBB colour toward white (amount > 0) or black (amount < 0). */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (t - v) * k).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

let gemCount = 0;

const SCALE: Record<Rarity, number> = { common: 0.8, uncommon: 0.88, rare: 0.96, epic: 1, legendary: 0.72 };

/**
 * A stone in the colour of a fire, cut in the shape of that colour. The cut shows the rarity: a rough stone, a polished one,
 * a faceted one with a shine, then gold-set stones, and for a legendary one an orbiting ring and a shimmering
 * rainbow edge that moves around the stone.
 */
export function Gem({ color, rarity, size = 40, dim = false }: { color: string; rarity: Rarity; size?: number; dim?: boolean }) {
  const base = PALETTES[color as PaletteId]?.swatch ?? '#9FB0D0';
  const [id] = useState(() => `gem${gemCount++}`);
  const f = (c: string) => (dim ? '#2C2778' : c);
  const edge = dim ? '#3B3590' : '#fff';
  const rough = rarity === 'common';
  const outline = rough ? roughOutline(color) : gemOutline(color);
  const fmt = (pts: [number, number][], k = 1) => pts.map(([x, y]) => `${(16 + x * 13 * k).toFixed(2)} ${(17 - y * 13 * k).toFixed(2)}`);
  const at = (k: number) => outline.map(([x, y]) => [x * k, y * k] as [number, number]);
  const outer = fmt(outline);
  // How a stone is cut tells its rarity:
  //   common: a rough, matte, chipped stone with no facets
  //   uncommon: polished, one ring of facets
  //   rare: two rings of facets and a shine that crosses it
  //   epic: set in a gold claw setting with a glowing heart
  //   legendary: the same, with an orbiting ring and a rainbow that turns inside
  const rings = rough ? [] : rarity === 'uncommon' ? [0.58] : [0.76, 0.46];
  const ringPts = rings.map((k) => fmt(at(k)));
  const edgeLight = (i: number, j: number, pts: [number, number][]): number => {
    const a = pts[i], b = pts[j];
    const nx = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nx, ny) || 1;
    return (nx * -0.55 + ny * 0.83) / l;
  };
  const n = outline.length;
  const facets: { d: string; fill: string }[] = [];
  const layers = [outline, ...rings.map((k) => at(k))];
  const strings = [outer, ...ringPts];
  for (let L = 0; L < layers.length - 1; L++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const lum = edgeLight(i, j, layers[L]) * (L === 0 ? 0.42 : 0.3);
      facets.push({ d: `M${strings[L][i]}L${strings[L][j]}L${strings[L + 1][j]}L${strings[L + 1][i]}Z`, fill: f(shade(base, lum > 0 ? lum : lum * 1.1)) });
    }
  }
  const outlinePath = `M${outer.join('L')}Z`;
  const table = ringPts.length ? `M${ringPts[ringPts.length - 1].join('L')}Z` : '';
  const gold = dim ? '#3B3590' : '#FFD84D';
  const settingPath = `M${fmt(outline, 1.13).join('L')}Z`;
  // the claws of a setting sit at four spread-out corners
  const claws = [0, 1, 2, 3].map((q) => outline[Math.floor((q / 4) * n)]);

  // legendary: a bright four-point star circles the stone on a tilted orbit, passing behind it and then in front
  const ORBIT = 'M4.200 17a11.800 5 0 1 0 23.600 0a11.800 5 0 1 0 -23.600 0Z';
  const orbitLayer = (front: boolean) => (
    <g transform="rotate(-24 16 17)" clipPath={`url(#${id}${front ? 'f' : 'b'})`}>
      <path d={ORBIT} fill="none" stroke="#fff" strokeWidth=".7" strokeDasharray="1.600 1.600" opacity={front ? 0.85 : 0.45} />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d="M0-1L.18-.18L1 0L.18.18L0 1L-.18.18L-1 0L-.18-.18Z" transform={`scale(${[3.400, 2.500, 1.800, 1.200][k]})`} fill={['#fff', '#FFE3F2', '#C9E4FF', '#C9F5E8'][k]} opacity={[1, 0.8, 0.6, 0.4][k]}>
          <animateMotion dur="3.600s" begin={`${-k * 0.16}s`} repeatCount="indefinite" path={ORBIT} />
        </path>
      ))}
    </g>
  );
  return (
    <svg className={`gem gem-${rarity}${dim ? ' dim' : ''}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <clipPath id={`${id}b`}><rect x="-10" y="-10" width="60" height="27" /></clipPath>
        <clipPath id={`${id}f`}><rect x="-10" y="17" width="60" height="30" /></clipPath>
        <clipPath id={`${id}c`}><path d={outlinePath} /></clipPath>
        {rarity === 'legendary' && !dim && (
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1" spreadMethod="repeat">
            {['#FFB8DC', '#D9C6FF', '#A9DCFF', '#B4F5E4', '#FFF2B0', '#FFB8DC'].map((c, i, a) => <stop key={i} offset={i / (a.length - 1)} stopColor={c} />)}
            <animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1 0" dur="3s" repeatCount="indefinite" />
          </linearGradient>
        )}
        <radialGradient id={`${id}h`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".55" stopColor="#fff" stopOpacity=".25" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      {(rarity === 'epic' || rarity === 'legendary') && !dim && <circle cx="16" cy="17" r="15" fill={base} opacity=".28" />}
      {rarity === 'legendary' && !dim && orbitLayer(false)}
      <g transform={`translate(16 17) scale(${SCALE[rarity]}) translate(-16 -17)`}>
        {rarity === 'epic' && <path d={settingPath} fill="none" stroke={gold} strokeWidth="2.600" strokeLinejoin="round" />}
        {rarity === 'rare' && !dim && <path d={settingPath} fill="none" stroke={shade(base, 0.6)} strokeWidth="1" strokeLinejoin="round" opacity=".85" />}
        {rarity === 'legendary' && !dim && <path d={settingPath} fill="none" stroke={`url(#${id})`} strokeWidth="2.200" strokeLinejoin="round" opacity=".9" />}
        <path d={outlinePath} fill={f(base)} />
        {rough && !dim && (
          <>
            <path d={outlinePath} fill={shade(base, -0.22)} opacity=".55" clipPath={`url(#${id}c)`} transform="translate(1.200 1.800)" />
            <path d={outlinePath} fill="none" stroke={shade(base, -0.4)} strokeWidth="2.400" opacity=".45" clipPath={`url(#${id}c)`} />
            <ellipse cx="12.500" cy="13" rx="3.200" ry="1.700" fill="#fff" opacity=".32" transform="rotate(-30 12.500 13)" clipPath={`url(#${id}c)`} />
            <path d="M18 11l-2 4 2 2M13 21l3-1" stroke={shade(base, -0.5)} strokeWidth=".7" fill="none" strokeLinecap="round" opacity=".7" />
          </>
        )}
        {facets.map((x, i) => <path key={i} d={x.d} fill={x.fill} />)}
        {table && <path d={table} fill={f(shade(base, 0.55))} />}
        {rarity !== 'common' && outline.map((_, i) => <path key={i} d={`M${outer[i]}L${ringPts[0][i]}`} stroke={edge} strokeWidth=".4" opacity=".5" />)}
        {(rarity === 'rare' || rarity === 'epic' || rarity === 'legendary') && !dim && (
          <g clipPath={`url(#${id}c)`}>
            <rect x="-4" y="6" width="5" height="30" fill="#fff" opacity=".5" transform="rotate(35 16 16) translate(10 0)">
              <animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;20 0;0 0" dur="4.200s" repeatCount="indefinite" />
            </rect>
            {rarity === 'rare' && <path d="M16 11.500l1.200 4.300 4.300 1.200-4.300 1.200L16 22.500l-1.200-4.300-4.300-1.200 4.300-1.200Z" fill="#fff" opacity=".85" />}
            {(rarity === 'epic' || rarity === 'legendary') && <circle cx="16" cy="17" r="6.500" fill={`url(#${id}h)`} />}
            {rarity === 'legendary' && <rect x="0" y="0" width="32" height="32" fill={`url(#${id})`} opacity=".3" />}
          </g>
        )}
        <path d={outlinePath} fill="none" stroke={rarity === 'legendary' && !dim ? `url(#${id})` : edge} strokeWidth={rarity === 'legendary' ? 1.6 : rough ? 0.9 : 1.2} strokeLinejoin="round" opacity={rough ? 0.8 : 1} />
        {rarity === 'epic' && claws.map((c, i) => <circle key={i} cx={16 + c[0] * 13 * 1.13} cy={17 - c[1] * 13 * 1.13} r="1.500" fill={gold} stroke={dim ? '#3B3590' : '#fff'} strokeWidth=".5" />)}
      </g>
      {rarity === 'legendary' && !dim && orbitLayer(true)}
      {!dim && (rarity === 'rare' || rarity === 'epic') && <path d="M27 2.500v5M24.500 5h5" stroke="#fff" strokeWidth="1.500" strokeLinecap="round" />}
      {!dim && (rarity === 'epic' || rarity === 'legendary') && <path d="M4 22v4M2 24h4" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" />}
    </svg>
  );
}
