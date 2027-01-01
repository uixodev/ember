import { describe, expect, it } from 'vitest';
import { addGem, bestRarity, collectionFromFires, dayKey, emptyCollection, gemCount, recordFeed, rollGems, fuse, fuseBlock, availableGems, FLUX_FOR } from './collection';

const feed = (c: ReturnType<typeof emptyCollection>, at: number, kind: 'kindling' | 'big' = 'kindling') => recordFeed(c, { kind, xp: 5, levelsGained: 0, at });
const D = 86_400_000;
const noon = new Date(2026, 5, 10, 12).getTime();

describe('gems', () => {
  it('sometimes drops nothing from small wood', () => {
    expect(rollGems('kindling', 1, 'classic', () => 0.99)).toEqual([]);
  });
  it('always drops from big wood, and only common gems', () => {
    const drops = rollGems('big', 1, 'classic', () => 0.1);
    expect(drops.length).toBeGreaterThanOrEqual(1);
    expect(drops.every((d) => d.rarity === 'common' && d.color === 'classic')).toBe(true);
  });
  it('can drop two or three, more from bigger wood and hotter fires', () => {
    expect(rollGems('big', 3, 'x', () => 0).length).toBe(3);
    expect(rollGems('kindling', 1, 'x', () => 0).length).toBe(1);
    const avg = (kind: 'kindling' | 'big', heat: 1 | 3) => { let n = 0; for (let i = 0; i < 1000; i++) { let j = 0; const rng = () => ((i * 7 + j++ * 3) * 0.618034) % 1; n += rollGems(kind, heat, 'x', rng).length; } return n; };
    expect(avg('big', 1)).toBeGreaterThan(avg('kindling', 1));
    expect(avg('big', 3)).toBeGreaterThan(avg('big', 1));
  });
  it('counts gems per colour and rarity', () => {
    let c = emptyCollection();
    c = addGem(addGem(c, { color: 'teal', rarity: 'rare' }), { color: 'teal', rarity: 'rare' });
    c = addGem(c, { color: 'teal', rarity: 'common' });
    expect(gemCount(c, 'teal', 'rare')).toBe(2);
    expect(bestRarity(c, 'teal')).toBe('rare');
    expect(bestRarity(c, 'lava')).toBeNull();
  });
});

describe('days and streaks', () => {
  it('counts a new day once and grows the streak on consecutive days', () => {
    let c = feed(emptyCollection(), noon);
    c = feed(c, noon + 1000);
    expect([c.daysFed, c.streak, c.feeds]).toEqual([1, 1, 2]);
    c = feed(c, noon + D);
    c = feed(c, noon + 2 * D);
    expect([c.daysFed, c.streak, c.bestStreak]).toEqual([3, 3, 3]);
  });
  it('restarts the streak after a missed day but keeps the best', () => {
    let c = feed(feed(feed(emptyCollection(), noon), noon + D), noon + 2 * D);
    c = feed(c, noon + 5 * D);
    expect([c.streak, c.bestStreak]).toEqual([1, 3]);
  });
  it('adds XP, wood and levels', () => {
    const c = recordFeed(emptyCollection(), { kind: 'big', xp: 150, levelsGained: 2, at: noon });
    expect([c.lifetimeXp, c.levelUps, c.wood.big]).toEqual([150, 2, 1]);
  });
  it('formats the day', () => { expect(dayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05'); });
  it('turns old fires into a starting collection', () => {
    const c = collectionFromFires([{ xp: 300, level: 4 }, { xp: 100, level: 2 }], 12);
    expect([c.lifetimeXp, c.levelUps, c.feeds]).toEqual([400, 4, 12]);
  });
});

describe('fusing', () => {
  const have = (n: number, flux: number) => ({ ...emptyCollection(), flux, gems: { 'lava:common': n } as Record<string, number> });
  it('feeding makes flux, more for bigger wood', () => {
    const c = recordFeed(emptyCollection(), { kind: 'big', xp: 5, levelsGained: 0, at: noon });
    expect(c.flux).toBe(FLUX_FOR.big);
    expect(FLUX_FOR.big).toBeGreaterThan(FLUX_FOR.kindling);
  });
  it('fuses two gems into one of the next rarity, for free', () => {
    const c = fuse(have(3, 0), 'lava', 'common')!;
    expect(availableGems(c, 'lava', 'common')).toBe(1);
    expect(availableGems(c, 'lava', 'uncommon')).toBe(1);
    expect(c.flux).toBe(0);
    expect(gemCount(c, 'lava', 'common')).toBe(3);
  });
  it('says what is missing', () => {
    expect(fuseBlock(have(1, 5), 'lava', 'common')).toMatch(/2 gems/);
    expect(fuseBlock(have(2, 0), 'lava', 'common')).toBeNull();
    expect(fuse(have(1, 5), 'lava', 'common')).toBeNull();
    expect(fuseBlock(have(2, 9), 'lava', 'legendary')).toBeTruthy();
  });
  it('climbs the whole ladder: 16 commons make a legendary', () => {
    let c: ReturnType<typeof emptyCollection> = { ...emptyCollection(), flux: 100, gems: { 'lava:common': 16 } };
    for (const r of ['common', 'uncommon', 'rare', 'epic'] as const) while (!fuseBlock(c, 'lava', r)) c = fuse(c, 'lava', r)!;
    expect(availableGems(c, 'lava', 'legendary')).toBe(1);
    expect(c.flux).toBe(100);
  });
});

describe('gem origins', () => {
  it('counts where a gem was found, per colour and fire', () => {
    let c = emptyCollection();
    c = addGem(c, { color: 'gold', rarity: 'common' }, 'Cleaning');
    c = addGem(c, { color: 'gold', rarity: 'common' }, 'Cleaning');
    c = addGem(c, { color: 'gold', rarity: 'common' }, 'Gaming');
    c = addGem(c, { color: 'gold', rarity: 'common' });
    expect(c.origins.gold).toEqual({ Cleaning: 2, Gaming: 1 });
    expect(c.gems['gold:common']).toBe(4);
  });
});
