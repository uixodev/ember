import { RARITIES, type Collection, type Rarity } from './collection';
import type { PaletteId } from './palettes';

/**
 * Potions: brewed from gems, kept in a small rack, dragged onto a fire. They change time, looks and comfort, never XP
 * directly, so they cannot buy levels. Gems you spend stay counted in the collection as "found"; what is left to spend is
 * the found count minus what went into potions.
 */
export type PotionKind = 'heat' | 'everwarm' | 'gift' | 'chameleon' | 'treat' | 'lucky' | 'fireworks' | 'moonlight' | 'golden' | 'time' | 'ashes' | 'chatter';
export const POTION_KINDS: PotionKind[] = ['heat', 'everwarm', 'gift', 'chameleon', 'treat', 'lucky', 'fireworks', 'moonlight', 'golden', 'time', 'ashes', 'chatter'];

export interface PotionInfo {
  id: PotionKind; name: string; liquid: string; blurb: (power: number) => string;
  /** The one combination of gems that makes it. */
  recipe: string;
}
const HOURS = (p: number) => 12 + 6 * p;
export const POTIONS: Record<PotionKind, PotionInfo> = {
  heat: { id: 'heat', name: 'Warmth', liquid: '#FF9B3D', recipe: 'Gems worth 4 together', blurb: (p) => `Raises a fire's heat by ${heatBoost(p)} percent at once. No XP.` },
  everwarm: { id: 'everwarm', name: 'Everwarm', liquid: '#FFD84D', recipe: 'Gems worth 9 together', blurb: (p) => `The fire cools half as fast for ${HOURS(p)} hours.` },
  gift: { id: 'gift', name: 'Gift', liquid: '#7BE0A4', recipe: 'Gems worth 10 together', blurb: (p) => `The next wood fed to a fire gives ${giftMultiplier(p)}× XP.` },
  chameleon: { id: 'chameleon', name: 'Chameleon', liquid: '#9CC8FF', recipe: 'Gems worth 8 together', blurb: (p) => `Dyes a fire in the colour of your brightest other gem for ${HOURS(p)} hours.` },
  treat: { id: 'treat', name: 'Treat', liquid: '#FFB6E1', recipe: 'Gems worth 5 together', blurb: () => 'A sweet for Cinder, who runs over and cheers.' },
  lucky: { id: 'lucky', name: 'Lucky', liquid: '#B8F27B', recipe: 'Gems worth 11 together', blurb: () => 'The next wood fed to a fire is sure to drop a gem.' },
  fireworks: { id: 'fireworks', name: 'Fireworks', liquid: '#FF6FB5', recipe: 'Gems worth 3 together', blurb: () => 'A burst of sparks over the fire, just for joy. Changes nothing else.' },
  moonlight: { id: 'moonlight', name: 'Moonlight', liquid: '#C9D6FF', recipe: 'Gems worth 7 together', blurb: (p) => `The fire glows brighter for ${HOURS(p)} hours.` },
  golden: { id: 'golden', name: 'Golden flame', liquid: '#FFC93A', recipe: 'Gems worth 14 or 15 together', blurb: (p) => `Turns the flame gold for ${HOURS(p) * 2} hours.` },
  time: { id: 'time', name: 'Time', liquid: '#8FD3FF', recipe: 'Gems worth 12 together', blurb: (p) => `Pushes every deadline of the tasks burning in a fire back ${p >= 3 ? 2 : 1} day${p >= 3 ? 's' : ''}.` },
  ashes: { id: 'ashes', name: 'Phoenix ash', liquid: '#B0A8C8', recipe: 'Gems worth 13 together', blurb: (p) => `Puts ${p >= 3 ? 'the two newest tasks' : 'the newest task'} from the ash of a fire back into the flames.` },
  chatter: { id: 'chatter', name: 'Chatter', liquid: '#FF9EC4', recipe: 'Gems worth 6 together', blurb: (p) => `Cinder tells ${4 + p} little stories, one after another.` },
};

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

/** What a gem is worth when you add three up: Common 1, Uncommon 2, Rare 3, Epic 4, Legendary 5. */
export const gemValue = (key: string): number => rarityIndex(key.split(':')[1] as Rarity) + 1;

/** Which potion each total makes. The colours of the gems do not matter, only how rare they are. */
export const POTION_BY_VALUE: Record<number, PotionKind> = { 3: 'fireworks', 4: 'heat', 5: 'treat', 6: 'chatter', 7: 'moonlight', 8: 'chameleon', 9: 'everwarm', 10: 'gift', 11: 'lucky', 12: 'time', 13: 'ashes', 14: 'golden', 15: 'golden' };
/** One way to reach each total, for the guide: rarity indexes. */
export const VALUE_EXAMPLES: Record<number, [number, number, number]> = { 3: [0, 0, 0], 4: [0, 0, 1], 5: [0, 1, 1], 6: [1, 1, 1], 7: [1, 1, 2], 8: [1, 2, 2], 9: [2, 2, 2], 10: [2, 2, 3], 11: [2, 3, 3], 12: [3, 3, 3], 13: [3, 3, 4], 14: [3, 4, 4], 15: [4, 4, 4] };

/** Every three gems make exactly one potion, whatever the order: add up what they are worth. */
export function potionFor(picks: string[]): PotionKind | null {
  if (picks.length !== BREW_GEMS) return null;
  return POTION_BY_VALUE[picks.reduce((n, k) => n + gemValue(k), 0)] ?? null;
}

/** What three gems make: the potion, its strength (the best gem) and its colour (the colour of the best gem). Null when they make nothing. */
export function brewResult(picks: string[]): { kind: PotionKind; power: number; color: PaletteId } | null {
  const kind = potionFor(picks);
  if (!kind) return null;
  let best = -1; let color = '';
  for (const k of picks) { const i = rarityIndex(k.split(':')[1] as Rarity); if (i > best) { best = i; color = colorOfKey(k); } }
  return { kind, power: best, color: color as PaletteId };
}

/** Spend the gems and the flux and put a new potion in the rack. With `overcharge` the potion is one step stronger for extra flux. Null when a gem or the flux is missing, or the rack is full. */
export function brew(c: Collection, kind: PotionKind, picks: string[], id: string, overcharge = false): { collection: Collection; potion: Potion } | null {
  const r = brewResult(picks);
  if (!r || r.kind !== kind || c.potions.length >= MAX_POTIONS) return null;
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

export interface PotionUse {
  /** The potion matched the fire's colour and was one step stronger. */
  match?: boolean; effects: FireEffects; /** New heat in percent, when the potion changes it. */ heat?: number; text: string; cheer?: boolean; burst?: boolean; /** Cinder chats this many times. */ chat?: number }

/** What a potion does to a fire. `heat` is the fire's heat right now, `max` the most it can hold. */
export function usePotion(potion: Potion, fx: FireEffects, heat: number, max: number, now: number, fireColor?: string): PotionUse {
  const match = !!fireColor && fireColor === potion.color && potion.power < 4;
  const r = applyPotion(match ? { ...potion, power: potion.power + 1 } : potion, fx, heat, max, now);
  return match ? { ...r, match } : r;
}

function applyPotion(p: Potion, fx: FireEffects, heat: number, max: number, now: number): PotionUse {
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
