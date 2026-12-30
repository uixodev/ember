import { RARITIES, type Collection, type Rarity } from './collection';
import type { PaletteId } from './palettes';

/**
 * Potions: brewed from gems, kept in a small rack, dragged onto a fire. They change time, looks and comfort, never XP
 * directly, so they cannot buy levels. Gems you spend stay counted in the collection as "found"; what is left to spend is
 * the found count minus what went into potions.
 */
export type PotionKind = 'heat' | 'everwarm' | 'gift' | 'chameleon' | 'treat';
export const POTION_KINDS: PotionKind[] = ['heat', 'everwarm', 'gift', 'chameleon', 'treat'];

export interface PotionInfo { id: PotionKind; name: string; blurb: (power: number) => string; liquid: string }
const HOURS = (p: number) => 12 + 6 * p;
export const POTIONS: Record<PotionKind, PotionInfo> = {
  heat: { id: 'heat', name: 'Warmth', liquid: '#FF9B3D', blurb: (p) => `Raises a fire's heat by ${heatBoost(p)} percent at once. No XP.` },
  everwarm: { id: 'everwarm', name: 'Everwarm', liquid: '#FFD84D', blurb: (p) => `The fire cools half as fast for ${HOURS(p)} hours.` },
  gift: { id: 'gift', name: 'Gift', liquid: '#7BE0A4', blurb: (p) => `The next wood fed to a fire gives ${giftMultiplier(p)}× XP.` },
  chameleon: { id: 'chameleon', name: 'Chameleon', liquid: '#9CC8FF', blurb: (p) => `Dyes a fire in the colour of the gem for ${HOURS(p)} hours.` },
  treat: { id: 'treat', name: 'Treat', liquid: '#FFB6E1', blurb: () => 'A sweet for Cinder, who runs over and cheers.' },
};

export interface Potion { id: string; kind: PotionKind; /** The colour of the best gem that went in. */ color: PaletteId; /** 0 (common) to 4 (legendary): how strong. */ power: number }

export const MAX_POTIONS = 5;
/** Gems in one brew. */
export const BREW_GEMS = 3;

export const heatBoost = (power: number): number => 20 + 8 * power;
export const giftMultiplier = (power: number): number => (power >= 3 ? 3 : 2);
export const effectHours = HOURS;

export const rarityIndex = (r: Rarity): number => RARITIES.findIndex((x) => x.id === r);
export const gemAvailable = (c: Collection, key: string): number => Math.max(0, (c.gems[key] ?? 0) - (c.spent[key] ?? 0));

/** What a brew gives: the power of the best gem, and the colour it came in. */
export function brewResult(picks: string[]): { power: number; color: PaletteId } | null {
  if (picks.length !== BREW_GEMS) return null;
  let best = -1; let color = '';
  for (const k of picks) {
    const [col, rar] = k.split(':');
    const i = rarityIndex(rar as Rarity);
    if (i > best) { best = i; color = col; }
  }
  return best < 0 ? null : { power: best, color: color as PaletteId };
}

/** Spend the gems and put a new potion in the rack. Null when a gem is missing or the rack is full. */
export function brew(c: Collection, kind: PotionKind, picks: string[], id: string): { collection: Collection; potion: Potion } | null {
  const r = brewResult(picks);
  if (!r || c.potions.length >= MAX_POTIONS) return null;
  const need: Record<string, number> = {};
  for (const k of picks) need[k] = (need[k] ?? 0) + 1;
  for (const [k, n] of Object.entries(need)) if (gemAvailable(c, k) < n) return null;
  const spent = { ...c.spent };
  for (const [k, n] of Object.entries(need)) spent[k] = (spent[k] ?? 0) + n;
  const potion: Potion = { id, kind, color: r.color, power: r.power };
  return { collection: { ...c, spent, potions: [...c.potions, potion] }, potion };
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

export interface PotionUse { effects: FireEffects; /** New heat in percent, when the potion changes it. */ heat?: number; text: string; cheer?: boolean }

/** What a potion does to a fire. `heat` is the fire's heat right now, `max` the most it can hold. */
export function usePotion(p: Potion, fx: FireEffects, heat: number, max: number, now: number): PotionUse {
  const hour = 3_600_000;
  switch (p.kind) {
    case 'heat': { const to = Math.min(max, heat + heatBoost(p.power)); return { effects: fx, heat: to, text: `+${Math.round(to - heat)}% heat` }; }
    case 'everwarm': { const until = Math.max(now, fx.slow?.until ?? 0) + HOURS(p.power) * hour; return { effects: { ...fx, slow: { from: fx.slow && fx.slow.until > now ? fx.slow.from : now, until } }, text: `Cools slowly for ${HOURS(p.power)} hours` }; }
    case 'gift': return { effects: { ...fx, gift: giftMultiplier(p.power) }, text: `Next wood gives ${giftMultiplier(p.power)}× XP` };
    case 'chameleon': return { effects: { ...fx, tint: { color: p.color, until: now + HOURS(p.power) * hour } }, text: `Dyed for ${HOURS(p.power)} hours` };
    default: return { effects: fx, text: 'Cinder loves it!', cheer: true };
  }
}
