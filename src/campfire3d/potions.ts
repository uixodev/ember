import { RARITIES, type Collection, type Rarity } from './collection';
import type { PaletteId } from './palettes';

/**
 * Potions: brewed from gems, kept in a small rack, dragged onto a fire. They change time, looks and comfort, never XP
 * directly, so they cannot buy levels. Gems you spend stay counted in the collection as "found"; what is left to spend is
 * the found count minus what went into potions.
 */
export type PotionKind = 'heat' | 'everwarm' | 'gift' | 'chameleon' | 'treat' | 'lucky' | 'fireworks' | 'moonlight' | 'golden' | 'time' | 'ashes' | 'chatter';
export const POTION_KINDS: PotionKind[] = ['heat', 'everwarm', 'gift', 'chameleon', 'treat', 'lucky', 'fireworks', 'moonlight', 'golden', 'time', 'ashes', 'chatter'];

/** Gem colours come in families, and each potion wants gems of one family. */
export type Family = 'flame' | 'blossom' | 'tide' | 'forest' | 'moon';
export const FAMILIES: Record<Family, { name: string; ids: PaletteId[] }> = {
  flame: { name: 'Flame', ids: ['classic', 'lava', 'ember', 'crimson', 'copper', 'mahogany', 'amber', 'citrus', 'gold'] },
  blossom: { name: 'Blossom', ids: ['rose', 'pink', 'magenta', 'orchid', 'purple', 'violet', 'lavender'] },
  tide: { name: 'Tide', ids: ['sapphire', 'midnight', 'cobalt', 'blue', 'sky', 'cyan', 'turquoise', 'teal', 'aurora'] },
  forest: { name: 'Forest', ids: ['forest', 'green', 'emerald', 'jade', 'mint', 'lime'] },
  moon: { name: 'Moon', ids: ['arctic', 'ice', 'silver', 'star', 'black', 'obsidian'] },
};
export const familyOf = (color: string): Family | null => (Object.keys(FAMILIES) as Family[]).find((f) => (FAMILIES[f].ids as string[]).includes(color)) ?? null;

/** What a recipe asks for. */
export type Rule =
  | { type: 'family'; family: Family; min: number }
  /** Three gems from three different families. */
  | { type: 'rainbow' }
  /** Three gems of one colour, any rarity. */
  | { type: 'same' }
  /** At least `min` gems of epic or better. */
  | { type: 'bright'; min: number };

export interface PotionInfo {
  id: PotionKind; name: string; liquid: string; blurb: (power: number) => string;
  rule: Rule;
  /** One line about the recipe. */
  recipe: string;
}
const HOURS = (p: number) => 12 + 6 * p;
const fam = (family: Family, min: number): Rule => ({ type: 'family', family, min });
export const POTIONS: Record<PotionKind, PotionInfo> = {
  heat: { id: 'heat', name: 'Warmth', liquid: '#FF9B3D', rule: fam('flame', 2), recipe: '2 Flame gems (reds, oranges, yellows) and any other', blurb: (p) => `Raises a fire's heat by ${heatBoost(p)} percent at once. No XP.` },
  everwarm: { id: 'everwarm', name: 'Everwarm', liquid: '#FFD84D', rule: fam('tide', 2), recipe: '2 Tide gems (blues and teals) and any other', blurb: (p) => `The fire cools half as fast for ${HOURS(p)} hours.` },
  gift: { id: 'gift', name: 'Gift', liquid: '#7BE0A4', rule: fam('forest', 2), recipe: '2 Forest gems (greens) and any other', blurb: (p) => `The next wood fed to a fire gives ${giftMultiplier(p)}× XP.` },
  chameleon: { id: 'chameleon', name: 'Chameleon', liquid: '#9CC8FF', rule: fam('moon', 1), recipe: '1 Moon gem (white, silver, black) and any two others', blurb: (p) => `Dyes a fire in the colour of your brightest other gem for ${HOURS(p)} hours.` },
  treat: { id: 'treat', name: 'Treat', liquid: '#FFB6E1', rule: fam('blossom', 2), recipe: '2 Blossom gems (pinks and purples) and any other', blurb: () => 'A sweet for Cinder, who runs over and cheers.' },
  lucky: { id: 'lucky', name: 'Lucky', liquid: '#B8F27B', rule: { type: 'rainbow' }, recipe: 'Three gems from three different families', blurb: () => 'The next wood fed to a fire is sure to drop a gem.' },
  fireworks: { id: 'fireworks', name: 'Fireworks', liquid: '#FF6FB5', rule: { type: 'same' }, recipe: 'Three gems of the same colour', blurb: () => 'A burst of sparks over the fire, just for joy. Changes nothing else.' },
  moonlight: { id: 'moonlight', name: 'Moonlight', liquid: '#C9D6FF', rule: fam('moon', 2), recipe: '2 Moon gems (white, silver, black) and any other', blurb: (p) => `The fire glows brighter for ${HOURS(p)} hours.` },
  golden: { id: 'golden', name: 'Golden flame', liquid: '#FFC93A', rule: { type: 'bright', min: 2 }, recipe: '2 Epic or Legendary gems and any other', blurb: (p) => `Turns the flame gold for ${HOURS(p) * 2} hours.` },
  time: { id: 'time', name: 'Time', liquid: '#8FD3FF', rule: fam('tide', 3), recipe: '3 Tide gems (blues and teals)', blurb: (p) => `Pushes every deadline of the tasks burning in a fire back ${p >= 3 ? 2 : 1} day${p >= 3 ? 's' : ''}.` },
  ashes: { id: 'ashes', name: 'Phoenix ash', liquid: '#B0A8C8', rule: fam('flame', 3), recipe: '3 Flame gems (reds, oranges, yellows)', blurb: (p) => `Puts ${p >= 3 ? 'the two newest tasks' : 'the newest task'} from the ash of a fire back into the flames.` },
  chatter: { id: 'chatter', name: 'Chatter', liquid: '#FF9EC4', rule: fam('blossom', 3), recipe: '3 Blossom gems (pinks and purples)', blurb: (p) => `Cinder tells ${4 + p} little stories, one after another.` },
};

/** A few of the colours a recipe wants, for the little dots in the recipe book. */
export function recipeSwatchIds(rule: Rule): PaletteId[] {
  if (rule.type === 'family') return FAMILIES[rule.family].ids.slice(0, 6);
  if (rule.type === 'rainbow') return ['lava', 'pink', 'sky', 'green', 'silver'];
  return [];
}

export interface Potion { id: string; kind: PotionKind; /** The colour of the best gem that went in. */ color: PaletteId; /** 0 (common) to 4 (legendary): how strong. */ power: number }

export const MAX_POTIONS = 5;

/** Flux a potion burns before the gems' strength is counted, and the extra flux for each step of power. */
const BASE_FLUX: Record<PotionKind, number> = { heat: 3, everwarm: 4, gift: 4, chameleon: 3, treat: 3, lucky: 4, fireworks: 2, moonlight: 3, golden: 6, time: 5, ashes: 5, chatter: 3 };
/** Extra flux to push a potion one step stronger. */
export const OVERCHARGE_FLUX = 4;
export const brewCost = (kind: PotionKind, power: number, overcharge = false): number => BASE_FLUX[kind] + 2 * power + (overcharge ? OVERCHARGE_FLUX : 0);
/** Gems in one brew. */
export const BREW_GEMS = 3;

export const heatBoost = (power: number): number => 20 + 8 * power;
export const giftMultiplier = (power: number): number => (power >= 3 ? 3 : 2);
export const effectHours = HOURS;

export const rarityIndex = (r: Rarity): number => RARITIES.findIndex((x) => x.id === r);
export const gemAvailable = (c: Collection, key: string): number => Math.max(0, (c.gems[key] ?? 0) - (c.spent[key] ?? 0));

const colorOfKey = (k: string): string => k.split(':')[0];

/** Do these gems satisfy the recipe? */
export function fits(kind: PotionKind, picks: string[]): boolean {
  if (picks.length !== BREW_GEMS) return false;
  const rule = POTIONS[kind].rule;
  switch (rule.type) {
    case 'family': return picks.filter((k) => familyOf(colorOfKey(k)) === rule.family).length >= rule.min;
    case 'rainbow': { const f = new Set(picks.map((k) => familyOf(colorOfKey(k)))); return f.size === BREW_GEMS && !f.has(null); }
    case 'same': return new Set(picks.map(colorOfKey)).size === 1;
    default: return picks.filter((k) => rarityIndex(k.split(':')[1] as Rarity) >= 3).length >= rule.min;
  }
}

/** What a brew gives: the power of the best gem, and the colour (for a chameleon, of the best gem that is not a Moon gem). Null when the gems do not fit. */
export function brewResult(kind: PotionKind, picks: string[]): { power: number; color: PaletteId } | null {
  if (!fits(kind, picks)) return null;
  let best = -1; let color = ''; let bestOther = -1; let otherColor = '';
  for (const k of picks) {
    const i = rarityIndex(k.split(':')[1] as Rarity);
    if (i > best) { best = i; color = colorOfKey(k); }
    if (familyOf(colorOfKey(k)) !== 'moon' && i > bestOther) { bestOther = i; otherColor = colorOfKey(k); }
  }
  if (best < 0) return null;
  return { power: best, color: (kind === 'chameleon' && otherColor ? otherColor : color) as PaletteId };
}

/** Choose gems for a recipe from what you have, always the cheapest that fit, so rare gems are kept. Swap in better ones by hand for a stronger potion. Null when you cannot make it. */
export function autoPicks(c: Collection, kind: PotionKind): string[] | null {
  const rule = POTIONS[kind].rule;
  const keys = Object.keys(c.gems).filter((k) => gemAvailable(c, k) > 0);
  const left: Record<string, number> = {};
  for (const k of keys) left[k] = gemAvailable(c, k);
  const rar = (k: string) => rarityIndex(k.split(':')[1] as Rarity);
  const cheap = (a: string, b: string) => rar(a) - rar(b);
  const take = (list: string[], n: number): string[] => {
    const out: string[] = [];
    for (const k of list) while (left[k] > 0 && out.length < n) { out.push(k); left[k]--; }
    return out;
  };
  const fill = (own: string[]): string[] | null => { const all = [...own, ...take(keys.filter((k) => left[k] > 0).sort(cheap), BREW_GEMS - own.length)]; return all.length === BREW_GEMS && fits(kind, all) ? all : null; };
  if (rule.type === 'family') {
    const own = take(keys.filter((k) => familyOf(colorOfKey(k)) === rule.family).sort(cheap), rule.min);
    return own.length < rule.min ? null : fill(own);
  }
  if (rule.type === 'bright') {
    const own = take(keys.filter((k) => rar(k) >= 3).sort(cheap), rule.min);
    return own.length < rule.min ? null : fill(own);
  }
  if (rule.type === 'same') {
    const colours = [...new Set(keys.map(colorOfKey))];
    const options = colours.map((col) => { const mine = keys.filter((k) => colorOfKey(k) === col).sort(cheap); const out: string[] = []; for (const k of mine) for (let i = 0; i < left[k] && out.length < 3; i++) out.push(k); return out; }).filter((o) => o.length === 3);
    options.sort((a, b) => a.reduce((n, k) => n + rar(k), 0) - b.reduce((n, k) => n + rar(k), 0));
    return options[0] ?? null;
  }
  // rainbow: the cheapest gem of each of three different families
  const perFamily = new Map<Family, string>();
  for (const k of [...keys].sort(cheap)) { const f = familyOf(colorOfKey(k)); if (f && !perFamily.has(f)) perFamily.set(f, k); }
  return perFamily.size >= 3 ? [...perFamily.values()].slice(0, 3) : null;
}

/** Spend the gems and the flux and put a new potion in the rack. With `overcharge` the potion is one step stronger for extra flux. Null when a gem or the flux is missing, or the rack is full. */
export function brew(c: Collection, kind: PotionKind, picks: string[], id: string, overcharge = false): { collection: Collection; potion: Potion } | null {
  const r = brewResult(kind, picks);
  if (!r || c.potions.length >= MAX_POTIONS) return null;
  const power = Math.min(4, r.power + (overcharge ? 1 : 0));
  const cost = brewCost(kind, r.power, overcharge && power > r.power);
  if (c.flux < cost) return null;
  const need: Record<string, number> = {};
  for (const k of picks) need[k] = (need[k] ?? 0) + 1;
  for (const [k, n] of Object.entries(need)) if (gemAvailable(c, k) < n) return null;
  const spent = { ...c.spent };
  for (const [k, n] of Object.entries(need)) spent[k] = (spent[k] ?? 0) + n;
  const potion: Potion = { id, kind, color: r.color, power };
  return { collection: { ...c, spent, flux: c.flux - cost, potions: [...c.potions, potion] }, potion };
}

export const removePotion = (c: Collection, id: string): Collection => ({ ...c, potions: c.potions.filter((p) => p.id !== id) });

// ---- effects on a fire ---------------------------------------------------------------------------

export interface FireEffects {
  /** Cools at half speed from `from` to `until` (ms). */
  slow?: { from: number; until: number };
  /** The next feeding gives this many times the XP. */
  gift?: number;
  /** Dyed in `color` until `until` (ms). */
  tint?: { color: PaletteId; until: number };
  /** The next feeding is sure to drop a gem. */
  lucky?: boolean;
  /** Glows brighter until this time (ms). */
  glow?: number;
}

/** Elapsed time that counts for cooling between `since` and `at`: half of any stretch inside the slow window. */
export function coolingElapsed(since: number, at: number, slow?: { from: number; until: number }): number {
  const total = Math.max(0, at - since);
  if (!slow) return total;
  const overlap = Math.max(0, Math.min(at, slow.until) - Math.max(since, slow.from));
  return total - overlap * 0.5;
}

/** The colour a fire shows: the potion's dye while it lasts. */
export const shownColor = (base: PaletteId, tint: FireEffects['tint'], now: number): PaletteId => (tint && now < tint.until ? tint.color : base);

export interface PotionUse { effects: FireEffects; /** New heat in percent, when the potion changes it. */ heat?: number; text: string; cheer?: boolean; burst?: boolean; /** Cinder chats this many times. */ chat?: number }

/** What a potion does to a fire. `heat` is the fire's heat right now, `max` the most it can hold. */
export function usePotion(p: Potion, fx: FireEffects, heat: number, max: number, now: number): PotionUse {
  const hour = 3_600_000;
  switch (p.kind) {
    case 'heat': { const to = Math.min(max, heat + heatBoost(p.power)); return { effects: fx, heat: to, text: `+${Math.round(to - heat)}% heat` }; }
    case 'everwarm': { const until = Math.max(now, fx.slow?.until ?? 0) + HOURS(p.power) * hour; return { effects: { ...fx, slow: { from: fx.slow && fx.slow.until > now ? fx.slow.from : now, until } }, text: `Cools slowly for ${HOURS(p.power)} hours` }; }
    case 'gift': return { effects: { ...fx, gift: giftMultiplier(p.power) }, text: `Next wood gives ${giftMultiplier(p.power)}× XP` };
    case 'chameleon': return { effects: { ...fx, tint: { color: p.color, until: now + HOURS(p.power) * hour } }, text: `Dyed for ${HOURS(p.power)} hours` };
    case 'lucky': return { effects: { ...fx, lucky: true }, text: 'The next wood will drop a gem' };
    case 'fireworks': return { effects: fx, text: 'Sparks!', burst: true };
    case 'moonlight': return { effects: { ...fx, glow: Math.max(now, fx.glow ?? 0) + HOURS(p.power) * hour }, text: `Glowing for ${HOURS(p.power)} hours` };
    case 'golden': return { effects: { ...fx, tint: { color: 'gold', until: now + HOURS(p.power) * 2 * hour } }, text: `Golden for ${HOURS(p.power) * 2} hours` };
    case 'chatter': return { effects: fx, text: 'Cinder has stories to tell', chat: 4 + p.power };
    case 'time': case 'ashes': return { effects: fx, text: '' };
    default: return { effects: fx, text: 'Cinder loves it!', cheer: true };
  }
}
