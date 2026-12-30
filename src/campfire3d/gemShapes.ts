import type { PaletteId } from './palettes';

/**
 * Every gem colour has its own cut, so you know a stone by its outline and not only by its colour. A shape is a closed
 * outline in a box from -1 to 1 (y up). Both the flat picture and the stone on the ground are drawn from it.
 */
export type Pt = [number, number];
const TAU = Math.PI * 2;

/** A regular polygon with n corners, one corner pointing up before `rot`. */
const poly = (n: number, rot = 0, sx = 1, sy = 1): Pt[] => Array.from({ length: n }, (_, i) => { const a = rot + Math.PI / 2 + (i / n) * TAU; return [Math.cos(a) * sx, Math.sin(a) * sy] as Pt; });
const star = (n: number, inner: number, rot = 0): Pt[] => Array.from({ length: n * 2 }, (_, i) => { const a = rot + Math.PI / 2 + (i / (n * 2)) * TAU; const r = i % 2 ? inner : 1; return [Math.cos(a) * r, Math.sin(a) * r] as Pt; });
const curve = (f: (t: number) => Pt, steps = 20): Pt[] => Array.from({ length: steps }, (_, i) => f((i / steps) * TAU));
/** Cut the corners of a closed outline, to round it. */
const soften = (pts: Pt[], times = 1): Pt[] => {
  let p = pts;
  for (let k = 0; k < times; k++) {
    const out: Pt[] = [];
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    p = out;
  }
  return p;
};
const fit = (pts: Pt[]): Pt[] => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const k = Math.max(...pts.map((p) => Math.max(Math.abs(p[0] - cx), Math.abs(p[1] - cy)))) || 1;
  return pts.map(([x, y]) => [(x - cx) / k, (y - cy) / k] as Pt);
};

const SHAPES: Record<string, () => Pt[]> = {
  drop: () => curve((t) => [Math.sin(t) * Math.sin(t / 2) * 1.05, Math.cos(t)], 18),
  pear: () => curve((t) => [Math.sin(t) * Math.pow(Math.sin(t / 2), 0.5) * 0.85, Math.cos(t) * 0.95], 18),
  egg: () => curve((t) => [Math.sin(t) * (1 + 0.18 * Math.cos(t)) * 0.9, Math.cos(t)], 18),
  heart: () => curve((t) => [16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)], 22),
  circle: () => curve((t) => [Math.cos(t), Math.sin(t)], 16),
  pebble: () => curve((t) => [Math.cos(t), Math.sin(t) * 0.68], 14),
  oval: () => curve((t) => [Math.cos(t) * 0.68, Math.sin(t)], 14),
  lens: () => curve((t) => [Math.cos(t), Math.sin(t) * 0.78 * Math.pow(Math.abs(Math.cos(t / 2)), 0.5)], 18),
  leaf: () => curve((t) => [Math.sin(t) * Math.pow(Math.sin(t / 2), 0.6) * 0.62, Math.cos(t)], 18).map(([x, y]) => [x * 0.87 + y * 0.5, -x * 0.5 + y * 0.87] as Pt),
  flower5: () => curve((t) => { const r = 0.68 + 0.32 * Math.cos(5 * t); return [Math.cos(t) * r, Math.sin(t) * r]; }, 30),
  flower3: () => curve((t) => { const r = 0.62 + 0.38 * Math.cos(3 * t); return [Math.cos(t) * r, Math.sin(t) * r]; }, 24),
  clover: () => curve((t) => { const r = 0.55 + 0.45 * Math.pow(Math.abs(Math.cos(2 * t)), 0.7); return [Math.cos(t) * r, Math.sin(t) * r]; }, 28),
  scallop: () => curve((t) => { const r = 0.9 + 0.1 * Math.cos(10 * t); return [Math.cos(t) * r, Math.sin(t) * r]; }, 40),
  crescent: () => { const out: Pt[] = []; for (let i = 0; i <= 10; i++) { const a = 0.9 + (i / 10) * (TAU - 1.8); out.push([Math.cos(a) * 0.9 + 0.1, Math.sin(a) * 0.9 + 0.1 * 0]); } for (let i = 10; i >= 0; i--) { const a = 0.9 + (i / 10) * (TAU - 1.8); out.push([Math.cos(a) * 0.62 + 0.38, Math.sin(a) * 0.62]); } return out; },
  arch: () => [...curve((t) => [Math.cos(t / 2) * 0.8, Math.sin(t / 2) * 0.8 + 0.2], 0).slice(0, 0), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.8, Math.sin(a) * 0.8 + 0.2] as Pt; }), [-0.8, -0.95], [0.8, -0.95]].reverse() as Pt[],
  squircle: () => curve((t) => { const c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.pow(Math.abs(c), 0.5), Math.sign(s) * Math.pow(Math.abs(s), 0.5)]; }, 24),
  shield: () => soften([[-0.85, 0.85], [0.85, 0.85], [0.85, 0.05], [0, -1], [-0.85, 0.05]], 1),
  kite: () => [[0, 1], [0.7, 0.2], [0, -1], [-0.7, 0.2]],
  rhombus: () => poly(4, 0, 0.62, 1),
  pentagon: () => poly(5),
  pentaDown: () => poly(5, Math.PI),
  hexagon: () => poly(6, Math.PI / 6),
  hexPrism: () => poly(6),
  heptagon: () => poly(7),
  octagon: () => poly(8, Math.PI / 8),
  decagon: () => poly(10),
  triUp: () => soften(poly(3), 1),
  triDown: () => soften(poly(3, Math.PI), 1),
  emeraldTall: () => [[-0.45, 1], [0.45, 1], [0.7, 0.7], [0.7, -0.7], [0.45, -1], [-0.45, -1], [-0.7, -0.7], [-0.7, 0.7]],
  emeraldWide: () => [[-0.7, 0.7], [-0.45, 0.95], [0.45, 0.95], [0.7, 0.7], [0.7, -0.7], [0.45, -0.95], [-0.45, -0.95], [-0.7, -0.7]].map(([x, y]) => [x * 1.4, y * 0.9] as Pt),
  star5: () => star(5, 0.45),
  star6: () => star(6, 0.58),
  star8: () => star(8, 0.5),
  starSaw: () => star(12, 0.76),
  sparkle: () => star(4, 0.4),
  shard: () => [[0.1, 1], [0.55, 0.3], [0.4, -0.2], [0.8, -0.7], [-0.1, -1], [-0.45, -0.4], [-0.7, 0.15], [-0.3, 0.55]],
  splinter: () => [[-0.2, 1], [0.35, 0.45], [0.75, -0.1], [0.2, -1], [-0.35, -0.55], [-0.8, -0.05], [-0.55, 0.5]],
};

/** One cut for each of the 37 colours, none repeated. */
export const GEM_SHAPE: Record<PaletteId, keyof typeof SHAPES> = {
  classic: 'drop', lava: 'hexPrism', ember: 'pebble', crimson: 'heart', copper: 'octagon', mahogany: 'emeraldTall', amber: 'pear', citrus: 'circle', gold: 'star6',
  rose: 'flower5', pink: 'clover', magenta: 'sparkle', orchid: 'oval', purple: 'pentagon', violet: 'triUp', lavender: 'crescent',
  sapphire: 'kite', midnight: 'arch', cobalt: 'squircle', blue: 'shield', sky: 'lens', cyan: 'hexagon', turquoise: 'egg', teal: 'heptagon', aurora: 'star8',
  forest: 'leaf', green: 'flower3', emerald: 'emeraldWide', jade: 'scallop', mint: 'triDown', lime: 'splinter',
  arctic: 'starSaw', ice: 'shard', silver: 'decagon', star: 'star5', black: 'rhombus', obsidian: 'pentaDown',
} as Record<PaletteId, keyof typeof SHAPES>;

const cache = new Map<string, Pt[]>();
/** The outline of a colour's cut, fitted to the box from -1 to 1. */
export function gemOutline(color: string): Pt[] {
  const id = (GEM_SHAPE as Record<string, string>)[color] ?? 'circle';
  let o = cache.get(id);
  if (!o) { o = fit(SHAPES[id]()); cache.set(id, o); }
  return o;
}

const hash = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };

/** The same cut, but as a rough, chipped stone that has not been polished: extra corners nudged in and out, always the same for a colour. */
export function roughOutline(color: string): Pt[] {
  const o = gemOutline(color);
  const seed = hash(color) * 100;
  const out: Pt[] = [];
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length];
    const k = 1 - 0.07 * (0.5 + 0.5 * Math.sin(i * 2.1 + seed));
    out.push([a[0] * k, a[1] * k]);
    const m = 1 - 0.1 * (0.5 + 0.5 * Math.sin(i * 3.7 + seed * 1.3)) - 0.03;
    out.push([(a[0] + b[0]) / 2 * m, (a[1] + b[1]) / 2 * m]);
  }
  return out;
}
