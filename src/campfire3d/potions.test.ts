import { describe, expect, it } from 'vitest';
import { emptyCollection } from './collection';
import { POTION_BY_VALUE, POTION_KINDS, VALUE_EXAMPLES, brew, brewResult, potionFor, coolingElapsed, shownColor, usePotion, MAX_POTIONS, OVERCHARGE_FLUX, brewCost, type Potion } from './potions';

const col = (gems: Record<string, number>, flux = 99) => ({ ...emptyCollection(), gems, flux });
const H = 3_600_000;

describe('combinations', () => {
  const make = (...picks: string[]) => potionFor(picks);
  it('what three gems are worth is what makes the potion, whatever the colours', () => {
    expect(make('lava:common', 'lava:common', 'lava:common')).toBe('fireworks');
    expect(make('lava:common', 'sky:common', 'pink:common')).toBe('fireworks');
    expect(make('lava:common', 'lava:common', 'sky:uncommon')).toBe('heat');
    expect(make('lava:uncommon', 'sky:uncommon', 'pink:uncommon')).toBe('chatter');
    expect(make('lava:rare', 'sky:rare', 'pink:rare')).toBe('everwarm');
    expect(make('lava:epic', 'sky:epic', 'pink:epic')).toBe('time');
    expect(make('lava:legendary', 'sky:epic', 'pink:epic')).toBe('ashes');
    expect(make('lava:legendary', 'sky:legendary', 'pink:epic')).toBe('golden');
    expect(make('lava:legendary', 'sky:legendary', 'pink:legendary')).toBe('golden');
  });
  it('the order does not matter and every set of three makes a potion', () => {
    const rs = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    for (const a of rs) for (const b of rs) for (const c of rs) {
      const x = potionFor([`lava:${a}`, `sky:${b}`, `mint:${c}`]);
      expect(x).not.toBeNull();
      expect(potionFor([`mint:${c}`, `lava:${a}`, `sky:${b}`])).toBe(x);
    }
  });
  it('every potion can be made, and the guide examples really make it', () => {
    expect(new Set(Object.values(POTION_BY_VALUE))).toEqual(new Set(POTION_KINDS));
    const rs = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    for (const [v, kind] of Object.entries(POTION_BY_VALUE)) {
      if (!VALUE_EXAMPLES[Number(v)]) continue;
      expect(potionFor(VALUE_EXAMPLES[Number(v)].map((r) => `lava:${rs[r]}`))).toBe(kind);
    }
  });
  it('takes the power and colour of the best gem', () => {
    expect(brewResult(['lava:common', 'mint:epic', 'sky:rare'])).toEqual({ kind: 'chameleon', power: 3, color: 'mint' });
    expect(brewResult(['lava:common', 'sky:common'])).toBeNull();
  });
  it('a potion of the fire\'s own colour is one step stronger', () => {
    const p: Potion = { id: 'a', kind: 'moonlight', color: 'lava', power: 1 };
    expect(usePotion(p, {}, 0, 300, 0, 'sky').effects.glow).toBe(18 * H);
    const on = usePotion(p, {}, 0, 300, 0, 'lava');
    expect(on.effects.glow).toBe(24 * H);
    expect(on.match).toBe(true);
    expect(usePotion({ ...p, power: 4 }, {}, 0, 300, 0, 'lava').match).toBeUndefined();
  });
  it('golden flame dyes gold, moonlight glows, lucky is a flag', () => {
    expect(usePotion({ id: 'a', kind: 'golden', color: 'sky', power: 3 }, {}, 0, 300, 0).effects.tint).toEqual({ color: 'gold', until: 60 * H });
    expect(usePotion({ id: 'a', kind: 'moonlight', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.glow).toBe(12 * H);
    expect(usePotion({ id: 'a', kind: 'lucky', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.lucky).toBe(true);
    expect(usePotion({ id: 'a', kind: 'chatter', color: 'sky', power: 2 }, {}, 0, 300, 0).chat).toBe(6);
  });
});

describe('brewing', () => {
  const heat = ['lava:common', 'lava:common', 'sky:uncommon'];
  it('spends the gems and fills the rack', () => {
    const c = col({ 'lava:common': 2, 'sky:uncommon': 1 });
    const r = brew(c, 'heat', heat, 'p1')!;
    expect(r.collection.spent['lava:common']).toBe(2);
    expect(r.collection.potions).toHaveLength(1);
    expect(r.collection.gems['lava:common']).toBe(2);
    expect(brew(r.collection, 'heat', heat, 'p2')).toBeNull();
  });
  it('refuses when a gem is missing, the gems do not fit, or the rack is full', () => {
    expect(brew(col({ 'lava:common': 1, 'sky:uncommon': 1 }), 'heat', heat, 'x')).toBeNull();
    expect(brew(col({ 'sky:common': 3 }), 'heat', ['sky:common', 'sky:common', 'sky:common'], 'x')).toBeNull();
    const potions = Array.from({ length: MAX_POTIONS }, (_, i) => ({ id: `${i}`, kind: 'heat', color: 'sky', power: 0 })) as Potion[];
    expect(brew({ ...col({ 'lava:common': 2, 'sky:uncommon': 1 }), potions }, 'heat', heat, 'x')).toBeNull();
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
  const picks = ['lava:common', 'lava:common', 'sky:uncommon'];
  const gems = { 'lava:common': 2, 'sky:uncommon': 1 };
  it('brewing burns flux, more for stronger potions', () => {
    expect(brewCost('heat', 0)).toBeLessThan(brewCost('heat', 3));
    expect(brewCost('golden', 0)).toBeGreaterThan(brewCost('heat', 0));
    const r = brew(col(gems, 10), 'heat', picks, 'p')!;
    expect(r.collection.flux).toBe(10 - brewCost('heat', 1));
  });
  it('will not brew without enough flux', () => {
    expect(brew(col(gems, brewCost('heat', 1) - 1), 'heat', picks, 'p')).toBeNull();
  });
  it('overcharging makes it one step stronger for extra flux, up to the top', () => {
    const c = col(gems, 20);
    const plain = brew(c, 'heat', picks, 'a')!, over = brew(c, 'heat', picks, 'b', true)!;
    expect(over.potion.power).toBe(plain.potion.power + 1);
    expect(plain.collection.flux - over.collection.flux).toBe(OVERCHARGE_FLUX);
    const top = ['lava:legendary', 'sky:legendary', 'pink:epic'];
    const max = brew(col({ 'lava:legendary': 1, 'sky:legendary': 1, 'pink:epic': 1 }, 99), 'golden', top, 'm', true)!;
    expect(max.potion.power).toBe(4);
    expect(max.collection.flux).toBe(99 - brewCost('golden', 4));
  });
});
