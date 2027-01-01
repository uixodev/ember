import type { StickKind } from './sticks';
import type { Potion } from './potions';

/**
 * What you collect, shared by all your fires: gems. Wood drops common gems in the colour of the fire it was fed to, and
 * you pick them up from the ground. Better gems are made by dragging one gem onto another of the same colour and rarity:
 * they fuse into one of the next rarity. Feeding wood also makes flux, the reagent that potions are brewed with. All creatures are open from the start.
 */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: { id: Rarity; name: string; weight: number; tone: string }[] = [
  { id: 'common', name: 'Common', weight: 60, tone: '#9FB0D0' },
  { id: 'uncommon', name: 'Uncommon', weight: 25, tone: '#6FE36F' },
  { id: 'rare', name: 'Rare', weight: 10, tone: '#4F8EF7' },
  { id: 'epic', name: 'Epic', weight: 4, tone: '#FFB030' },
  { id: 'legendary', name: 'Legendary', weight: 1, tone: '#FFFFFF' },
];

export interface Collection {
  /** Every XP ever earned, kept even when a fire is deleted. */
  lifetimeXp: number;
  feeds: number;
  /** Levels gained in total, across all fires. Each one lights a star. */
  levelUps: number;
  daysFed: number;
  streak: number;
  bestStreak: number;
  /** The last day you fed anything, as YYYY-MM-DD. */
  lastDay: string;
  wood: Partial<Record<StickKind, number>>;
  /** How many of each gem: key is `${colour}:${rarity}`. */
  gems: Record<string, number>;
  /** Where the gems of each colour were found: colour, then the name of the fire, then how many you picked up there. */
  origins: Record<string, Record<string, number>>;
  /** Gems spent on potions or fused away, by the same key. What you can still spend is `gems` minus `spent`. */
  spent: Record<string, number>;
  /** The potions waiting in the rack. */
  potions: Potion[];
  /** Flux, made by feeding wood. Brewing a potion burns it. */
  flux: number;
}

export const emptyCollection = (): Collection => ({ lifetimeXp: 0, feeds: 0, levelUps: 0, daysFed: 0, streak: 0, bestStreak: 0, lastDay: '', wood: {}, gems: {}, origins: {}, spent: {}, potions: [], flux: 0 });

// ---- gems ---------------------------------------------------------------------------------------

/** Chance that a piece of wood drops a gem at all. The big wood always does. */
const DROP_CHANCE: Record<StickKind, number> = { kindling: 0.35, branch: 0.6, split: 0.85, log: 1, big: 1 };
/** Chance of a second gem from the same piece, and half of it for a third. */
const EXTRA_CHANCE: Record<StickKind, number> = { kindling: 0, branch: 0.1, split: 0.2, log: 0.3, big: 0.5 };

export interface GemDrop { color: string; rarity: Rarity }

/** Wood only ever drops common gems, one and sometimes two or three. `heatLevel` is the fire's heat when fed: a hotter
 *  fire drops more. `rng` gives 0 up to 1. Better gems come from fusing. */
export function rollGems(kind: StickKind, heatLevel: 0 | 1 | 2 | 3, color: string, rng: () => number = Math.random): GemDrop[] {
  const heat = heatLevel === 3 ? 1.5 : heatLevel === 2 ? 1.2 : 1;
  if (rng() >= Math.min(1, DROP_CHANCE[kind] * heat)) return [];
  const out: GemDrop[] = [{ color, rarity: 'common' }];
  const extra = Math.min(0.9, EXTRA_CHANCE[kind] * heat);
  if (rng() < extra) { out.push({ color, rarity: 'common' }); if (rng() < extra / 2) out.push({ color, rarity: 'common' }); }
  return out;
}

export const gemKey = (d: GemDrop): string => `${d.color}:${d.rarity}`;
export const gemCount = (c: Collection, color: string, rarity: Rarity): number => c.gems[`${color}:${rarity}`] ?? 0;
export const gemsOfColor = (c: Collection, color: string): number => RARITIES.reduce((n, r) => n + gemCount(c, color, r.id), 0);
export const bestRarity = (c: Collection, color: string): Rarity | null => [...RARITIES].reverse().find((r) => gemCount(c, color, r.id) > 0)?.id ?? null;
export const distinctGemColors = (c: Collection): number => new Set(Object.keys(c.gems).filter((k) => c.gems[k] > 0).map((k) => k.split(':')[0])).size;

// ---- days and streaks ----------------------------------------------------------------------------

export const dayKey = (t: number): string => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const yesterdayOf = (t: number): string => { const d = new Date(t); d.setDate(d.getDate() - 1); return dayKey(d.getTime()); };

/** Count one feeding: wood, XP, levels gained, and the day streak. */
export function recordFeed(c: Collection, feed: { kind: StickKind; xp: number; levelsGained: number; at: number }): Collection {
  const today = dayKey(feed.at);
  const newDay = c.lastDay !== today;
  const streak = !newDay ? c.streak : c.lastDay === yesterdayOf(feed.at) ? c.streak + 1 : 1;
  return {
    ...c,
    lifetimeXp: c.lifetimeXp + feed.xp,
    feeds: c.feeds + 1,
    levelUps: c.levelUps + Math.max(0, feed.levelsGained),
    daysFed: c.daysFed + (newDay ? 1 : 0),
    streak,
    bestStreak: Math.max(c.bestStreak, streak),
    lastDay: today,
    wood: { ...c.wood, [feed.kind]: (c.wood[feed.kind] ?? 0) + 1 },
    flux: c.flux + FLUX_FOR[feed.kind],
  };
}

export function addGem(c: Collection, d: GemDrop, from?: string): Collection {
  const k = gemKey(d);
  const next = { ...c, gems: { ...c.gems, [k]: (c.gems[k] ?? 0) + 1 } };
  if (!from) return next;
  return { ...next, origins: { ...c.origins, [d.color]: { ...(c.origins?.[d.color] ?? {}), [from]: (c.origins?.[d.color]?.[from] ?? 0) + 1 } } };
}

/** A collection for someone who already has fires from before collecting existed. */
export function collectionFromFires(fires: { xp: number; level: number }[], feeds: number): Collection {
  const c = emptyCollection();
  return { ...c, lifetimeXp: fires.reduce((n, f) => n + f.xp, 0), levelUps: fires.reduce((n, f) => n + Math.max(0, f.level - 1), 0), feeds };
}

// ---- fusing, flux -------------------------------------------------------------------------------

/** How much flux a piece of wood makes. */
export const FLUX_FOR: Record<StickKind, number> = { kindling: 1, branch: 1, split: 2, log: 3, big: 5 };

/** Two gems of one colour and rarity fuse into one of the next. It costs nothing but the gems. */
export const FUSE_COUNT = 2;
export const FUSE: Record<Exclude<Rarity, 'legendary'>, { to: Rarity }> = {
  common: { to: 'uncommon' },
  uncommon: { to: 'rare' },
  rare: { to: 'epic' },
  epic: { to: 'legendary' },
};

export const availableGems = (c: Collection, color: string, rarity: Rarity): number => Math.max(0, gemCount(c, color, rarity) - (c.spent[`${color}:${rarity}`] ?? 0));

/** Why a fusion cannot happen, or null when it can. */
export function fuseBlock(c: Collection, color: string, rarity: Rarity): string | null {
  if (rarity === 'legendary') return 'Legendary is the best there is';
  const have = availableGems(c, color, rarity);
  if (have < FUSE_COUNT) return `You need ${FUSE_COUNT} gems of the same kind`;
  return null;
}

/** Fuse two gems into one of the next rarity. */
export function fuse(c: Collection, color: string, rarity: Rarity): Collection | null {
  if (fuseBlock(c, color, rarity) || rarity === 'legendary') return null;
  const f = FUSE[rarity];
  const key = `${color}:${rarity}`;
  return addGem({ ...c, spent: { ...c.spent, [key]: (c.spent[key] ?? 0) + FUSE_COUNT } }, { color, rarity: f.to });
}
