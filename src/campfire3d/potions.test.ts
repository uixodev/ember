import { describe, expect, it } from 'vitest';
import { emptyCollection } from './collection';
import { PALETTE_IDS } from './palettes';
import { brew, brewResult, potionFor, familyOf, coolingElapsed, shownColor, usePotion, MAX_POTIONS, OVERCHARGE_FLUX, brewCost, type Potion } from './potions';

const col = (gems: Record<string, number>, flux = 99) => ({ ...emptyCollection(), gems, flux });
const H = 3_600_000;

describe('combinations', () => {
  const make = (...picks: string[]) => potionFor(picks);
  it('sorts gem colours into families', () => {
    expect(familyOf('lava')).toBe('flame');
    expect(familyOf('sky')).toBe('tide');
    expect(familyOf('mint')).toBe('forest');
    expect(familyOf('silver')).toBe('moon');
    expect(PALETTE_IDS.every((c) => familyOf(c))).toBe(true);
  });
  it('three of a family make its strong potion', () => {
    expect(make('lava:common', 'gold:common', 'ember:rare')).toBe('ashes');
    expect(make('sky:common', 'blue:common', 'teal:common')).toBe('time');
    expect(make('pink:common', 'rose:common', 'purple:common')).toBe('chatter');
    expect(make('mint:common', 'green:common', 'lime:common')).toBe('gift');
    expect(make('silver:common', 'black:common', 'ice:common')).toBe('moonlight');
  });
  it('two of a family and one other make its basic potion', () => {
    expect(make('lava:common', 'gold:rare', 'sky:common')).toBe('heat');
    expect(make('sky:common', 'blue:common', 'lava:common')).toBe('everwarm');
    expect(make('pink:common', 'rose:common', 'mint:common')).toBe('treat');
    expect(make('mint:common', 'green:common', 'lava:common')).toBe('gift');
    expect(make('silver:common', 'black:common', 'lava:common')).toBe('moonlight');
  });
  it('a Moon gem as the odd one out makes a chameleon', () => {
    expect(make('lava:common', 'gold:common', 'silver:common')).toBe('chameleon');
    expect(make('sky:common', 'blue:common', 'silver:common')).toBe('chameleon');
  });
  it('three different families make Lucky, in any order', () => {
    expect(make('lava:common', 'sky:common', 'mint:common')).toBe('lucky');
    expect(make('silver:common', 'pink:common', 'lava:common')).toBe('lucky');
  });
  it('the same colour three times is Fireworks, three Epic or better is Golden flame, and they come first', () => {
    expect(make('lava:common', 'lava:rare', 'lava:epic')).toBe('fireworks');
    expect(make('lava:epic', 'sky:legendary', 'pink:epic')).toBe('golden');
    expect(make('lava:epic', 'lava:legendary', 'lava:epic')).toBe('fireworks');
    expect(make('lava:epic', 'sky:legendary', 'pink:rare')).toBe('lucky');
  });
  it('every set of three gems makes exactly one potion, whatever the order', () => {
    const colours = ['lava', 'gold', 'sky', 'blue', 'pink', 'rose', 'mint', 'green', 'silver', 'black'];
    for (const a of colours) for (const b of colours) for (const c of colours) {
      const x = potionFor([`${a}:common`, `${b}:common`, `${c}:common`]);
      expect(x).not.toBeNull();
      expect(potionFor([`${c}:common`, `${a}:common`, `${b}:common`])).toBe(x);
      expect(potionFor([`${b}:common`, `${c}:common`, `${a}:common`])).toBe(x);
    }
  });
  it('takes the power of the best gem; a chameleon takes the best non-moon colour', () => {
    expect(brewResult(['lava:common', 'mint:epic', 'sky:rare'])).toEqual({ kind: 'lucky', power: 3, color: 'mint' });
    expect(brewResult(['silver:legendary', 'lava:rare', 'gold:common'])).toEqual({ kind: 'chameleon', power: 4, color: 'lava' });
    expect(brewResult(['lava:common', 'sky:common'])).toBeNull();
  });
  it('golden flame dyes gold, moonlight glows, lucky is a flag', () => {
    expect(usePotion({ id: 'a', kind: 'golden', color: 'sky', power: 3 }, {}, 0, 300, 0).effects.tint).toEqual({ color: 'gold', until: 60 * H });
    expect(usePotion({ id: 'a', kind: 'moonlight', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.glow).toBe(12 * H);
    expect(usePotion({ id: 'a', kind: 'lucky', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.lucky).toBe(true);
    expect(usePotion({ id: 'a', kind: 'chatter', color: 'sky', power: 2 }, {}, 0, 300, 0).chat).toBe(6);
  });
});

describe('brewing', () => {
  const heat = ['lava:common', 'lava:common', 'sky:common'];
  it('spends the gems and fills the rack', () => {
    const c = col({ 'lava:common': 2, 'sky:common': 1 });
    const r = brew(c, 'heat', heat, 'p1')!;
    expect(r.collection.spent['lava:common']).toBe(2);
    expect(r.collection.potions).toHaveLength(1);
    expect(r.collection.gems['lava:common']).toBe(2);
    expect(brew(r.collection, 'heat', heat, 'p2')).toBeNull();
  });
  it('refuses when a gem is missing, the gems do not fit, or the rack is full', () => {
    expect(brew(col({ 'lava:common': 1, 'sky:common': 1 }), 'heat', heat, 'x')).toBeNull();
    expect(brew(col({ 'sky:common': 3 }), 'heat', ['sky:common', 'sky:common', 'sky:common'], 'x')).toBeNull();
    const potions = Array.from({ length: MAX_POTIONS }, (_, i) => ({ id: `${i}`, kind: 'heat', color: 'sky', power: 0 })) as Potion[];
    expect(brew({ ...col({ 'lava:common': 2, 'sky:common': 1 }), potions }, 'heat', heat, 'x')).toBeNull();
  });
});

describe('effects', () => {
  it('cools half as fast inside the slow window', () => {
    const slow = { from: 10 * H, until: 20 * H };
    expect(coolingElapsed(0, 10 * H, slow)).toBe(10 * H);
    expect(coolingElapsed(10 * H, 20 * H, slow)).toBe(5 * H);
    expect(coolingElapsed(0, 30 * H, slow)).toBe(25 * H);
    expect(coolingElapsed(0, 5 * H)).toBe(5 * H);
  });
  it('heat never passes the maximum, and gives no XP', () => {
    const p: Potion = { id: 'a', kind: 'heat', color: 'sky', power: 4 };
    const u = usePotion(p, {}, 290, 300, 0);
    expect(u.heat).toBe(300);
  });
  it('stacks everwarm and dyes only for a while', () => {
    const p: Potion = { id: 'a', kind: 'everwarm', color: 'sky', power: 0 };
    const a = usePotion(p, {}, 50, 300, 0).effects;
    const b = usePotion(p, a, 50, 300, 1 * H).effects;
    expect(b.slow!.until).toBe(24 * H);
    const t = usePotion({ id: 'b', kind: 'chameleon', color: 'lava', power: 0 }, {}, 50, 300, 0).effects.tint;
    expect(shownColor('sky', t, 1 * H)).toBe('lava');
    expect(shownColor('sky', t, 13 * H)).toBe('sky');
  });
  it('gift doubles, legendary triples', () => {
    expect(usePotion({ id: 'a', kind: 'gift', color: 'sky', power: 1 }, {}, 0, 300, 0).effects.gift).toBe(2);
    expect(usePotion({ id: 'a', kind: 'gift', color: 'sky', power: 4 }, {}, 0, 300, 0).effects.gift).toBe(3);
  });
});

describe('flux', () => {
  const lava3 = ['lava:common', 'lava:common', 'sky:common'];
  it('brewing burns flux, more for stronger potions', () => {
    expect(brewCost('heat', 0)).toBeLessThan(brewCost('heat', 3));
    expect(brewCost('golden', 0)).toBeGreaterThan(brewCost('heat', 0));
    const r = brew(col({ 'lava:common': 2, 'sky:common': 1 }, 10), 'heat', lava3, 'p')!;
    expect(r.collection.flux).toBe(10 - brewCost('heat', 0));
  });
  it('will not brew without enough flux', () => {
    expect(brew(col({ 'lava:common': 2, 'sky:common': 1 }, brewCost('heat', 0) - 1), 'heat', lava3, 'p')).toBeNull();
  });
  it('overcharging makes it one step stronger for extra flux', () => {
    const c = col({ 'lava:common': 2, 'sky:common': 1 }, 20);
    const plain = brew(c, 'heat', lava3, 'a')!, over = brew(c, 'heat', lava3, 'b', true)!;
    expect(over.potion.power).toBe(plain.potion.power + 1);
    expect(plain.collection.flux - over.collection.flux).toBe(OVERCHARGE_FLUX);
    const max = brew(col({ 'lava:legendary': 1, 'lava:rare': 1, 'sky:rare': 1 }, 99), 'heat', ['lava:legendary', 'lava:rare', 'sky:rare'], 'm', true)!;
    expect(max.potion.power).toBe(4);
    expect(max.collection.flux).toBe(99 - brewCost('heat', 4));
  });
});
