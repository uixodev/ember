import { describe, expect, it } from 'vitest';
import { emptyCollection } from './collection';
import { autoPicks, brew, brewResult, fits, familyOf, coolingElapsed, shownColor, usePotion, MAX_POTIONS, OVERCHARGE_FLUX, brewCost, type Potion } from './potions';

const col = (gems: Record<string, number>, flux = 99) => ({ ...emptyCollection(), gems, flux });
const H = 3_600_000;

describe('recipes', () => {
  it('sorts gem colours into families', () => {
    expect(familyOf('lava')).toBe('flame');
    expect(familyOf('sky')).toBe('tide');
    expect(familyOf('mint')).toBe('forest');
    expect(familyOf('pink')).toBe('blossom');
    expect(familyOf('silver')).toBe('moon');
  });
  it('wants the right family', () => {
    expect(fits('heat', ['lava:common', 'gold:rare', 'sky:common'])).toBe(true);
    expect(fits('heat', ['lava:common', 'sky:rare', 'sky:common'])).toBe(false);
    expect(fits('chameleon', ['silver:common', 'sky:rare', 'lava:common'])).toBe(true);
    expect(fits('chameleon', ['lava:common', 'sky:rare', 'lava:common'])).toBe(false);
    expect(fits('gift', ['mint:common', 'green:common'])).toBe(false);
  });
  it('takes the power of the best gem; a chameleon takes the best non-moon colour', () => {
    expect(brewResult('heat', ['lava:common', 'gold:epic', 'sky:rare'])).toEqual({ power: 3, color: 'gold' });
    expect(brewResult('chameleon', ['silver:legendary', 'sky:rare', 'lava:common'])).toEqual({ power: 4, color: 'sky' });
    expect(brewResult('heat', ['sky:common', 'sky:common', 'sky:common'])).toBeNull();
  });
  it('picks the cheapest gems that fit, so rare ones are kept', () => {
    const c = col({ 'lava:common': 1, 'gold:epic': 1, 'crimson:rare': 1, 'sky:common': 2, 'mint:legendary': 1 });
    expect(autoPicks(c, 'heat')).toEqual(['lava:common', 'crimson:rare', 'sky:common']);
    expect(autoPicks(c, 'gift')).toBeNull();
    expect(autoPicks(c, 'chameleon')).toBeNull();
  });
});

describe('more recipes', () => {
  it('rainbow wants three families, same wants one colour, bright wants two epic or better', () => {
    expect(fits('lucky', ['lava:common', 'sky:common', 'mint:common'])).toBe(true);
    expect(fits('lucky', ['lava:common', 'gold:common', 'mint:common'])).toBe(false);
    expect(fits('fireworks', ['lava:common', 'lava:rare', 'lava:epic'])).toBe(true);
    expect(fits('fireworks', ['lava:common', 'gold:common', 'lava:common'])).toBe(false);
    expect(fits('golden', ['lava:epic', 'sky:legendary', 'sky:common'])).toBe(true);
    expect(fits('golden', ['lava:epic', 'sky:rare', 'sky:common'])).toBe(false);
    expect(fits('time', ['sky:common', 'blue:common', 'teal:common'])).toBe(true);
    expect(fits('time', ['sky:common', 'blue:common', 'lava:common'])).toBe(false);
  });
  it('picks gems for them too', () => {
    const c = col({ 'lava:common': 1, 'sky:rare': 1, 'mint:uncommon': 1, 'pink:common': 3, 'silver:epic': 1, 'gold:legendary': 1 });
    expect(autoPicks(c, 'lucky')).toHaveLength(3);
    expect(autoPicks(c, 'fireworks')).toEqual(['pink:common', 'pink:common', 'pink:common']);
    expect(autoPicks(c, 'golden')).toEqual(['silver:epic', 'gold:legendary', 'lava:common']);
    expect(autoPicks(col({ 'lava:common': 2 }), 'fireworks')).toBeNull();
  });
  it('golden flame dyes gold, moonlight glows, lucky is a flag', () => {
    expect(usePotion({ id: 'a', kind: 'golden', color: 'sky', power: 3 }, {}, 0, 300, 0).effects.tint).toEqual({ color: 'gold', until: 60 * H });
    expect(usePotion({ id: 'a', kind: 'moonlight', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.glow).toBe(12 * H);
    expect(usePotion({ id: 'a', kind: 'lucky', color: 'sky', power: 0 }, {}, 0, 300, 0).effects.lucky).toBe(true);
    expect(usePotion({ id: 'a', kind: 'chatter', color: 'sky', power: 2 }, {}, 0, 300, 0).chat).toBe(6);
  });
});

describe('brewing', () => {
  const heat = ['lava:common', 'lava:common', 'lava:common'];
  it('spends the gems and fills the rack', () => {
    const c = col({ 'lava:common': 3 });
    const r = brew(c, 'heat', heat, 'p1')!;
    expect(r.collection.spent['lava:common']).toBe(3);
    expect(r.collection.potions).toHaveLength(1);
    expect(r.collection.gems['lava:common']).toBe(3);
    expect(brew(r.collection, 'heat', heat, 'p2')).toBeNull();
  });
  it('refuses when a gem is missing, the gems do not fit, or the rack is full', () => {
    expect(brew(col({ 'lava:common': 2 }), 'heat', heat, 'x')).toBeNull();
    expect(brew(col({ 'sky:common': 3 }), 'heat', ['sky:common', 'sky:common', 'sky:common'], 'x')).toBeNull();
    const potions = Array.from({ length: MAX_POTIONS }, (_, i) => ({ id: `${i}`, kind: 'heat', color: 'sky', power: 0 })) as Potion[];
    expect(brew({ ...col({ 'lava:common': 3 }), potions }, 'heat', heat, 'x')).toBeNull();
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
  const lava3 = ['lava:common', 'lava:common', 'lava:common'];
  it('brewing burns flux, more for stronger potions', () => {
    expect(brewCost('heat', 0)).toBeLessThan(brewCost('heat', 3));
    expect(brewCost('golden', 0)).toBeGreaterThan(brewCost('heat', 0));
    const r = brew(col({ 'lava:common': 3 }, 10), 'heat', lava3, 'p')!;
    expect(r.collection.flux).toBe(10 - brewCost('heat', 0));
  });
  it('will not brew without enough flux', () => {
    expect(brew(col({ 'lava:common': 3 }, brewCost('heat', 0) - 1), 'heat', lava3, 'p')).toBeNull();
  });
  it('overcharging makes it one step stronger for extra flux', () => {
    const c = col({ 'lava:common': 3 }, 20);
    const plain = brew(c, 'heat', lava3, 'a')!, over = brew(c, 'heat', lava3, 'b', true)!;
    expect(over.potion.power).toBe(plain.potion.power + 1);
    expect(plain.collection.flux - over.collection.flux).toBe(OVERCHARGE_FLUX);
    const max = brew(col({ 'lava:legendary': 3 }, 99), 'heat', ['lava:legendary', 'lava:legendary', 'lava:legendary'], 'm', true)!;
    expect(max.potion.power).toBe(4);
    expect(max.collection.flux).toBe(99 - brewCost('heat', 4));
  });
});
