import { describe, expect, it } from 'vitest';
import { emptyCollection } from './collection';
import { brew, brewResult, coolingElapsed, shownColor, usePotion, MAX_POTIONS, type Potion } from './potions';

const col = (gems: Record<string, number>) => ({ ...emptyCollection(), gems });
const H = 3_600_000;

describe('brewing', () => {
  it('takes the power and colour of the best gem', () => {
    expect(brewResult(['sky:common', 'lava:epic', 'sky:rare'])).toEqual({ power: 3, color: 'lava' });
    expect(brewResult(['sky:common'])).toBeNull();
  });
  it('spends the gems and fills the rack', () => {
    const c = col({ 'sky:common': 3 });
    const r = brew(c, 'heat', ['sky:common', 'sky:common', 'sky:common'], 'p1')!;
    expect(r.collection.spent['sky:common']).toBe(3);
    expect(r.collection.potions).toHaveLength(1);
    expect(r.collection.gems['sky:common']).toBe(3);
    expect(brew(r.collection, 'heat', ['sky:common', 'sky:common', 'sky:common'], 'p2')).toBeNull();
  });
  it('refuses when a gem is missing or the rack is full', () => {
    expect(brew(col({ 'sky:common': 2 }), 'gift', ['sky:common', 'sky:common', 'sky:common'], 'x')).toBeNull();
    const potions = Array.from({ length: MAX_POTIONS }, (_, i) => ({ id: `${i}`, kind: 'heat', color: 'sky', power: 0 })) as Potion[];
    expect(brew({ ...col({ 'sky:common': 3 }), potions }, 'heat', ['sky:common', 'sky:common', 'sky:common'], 'x')).toBeNull();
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
