import { describe, expect, it } from 'vitest';
import { rankBy, sparkStats, totals, type FireRow } from './ranking';

const row = (id: string, over: Partial<FireRow> = {}): FireRow => ({ id, name: id, swatch: '#fff', level: 1, tier: 1, xp: 0, heat: 0, frozen: false, ruined: false, ...over });
const DAY = 86_400_000;

describe('ranking', () => {
  it('puts the biggest first and measures against the leader', () => {
    const r = rankBy([row('a', { xp: 50 }), row('b', { xp: 200 }), row('c', { xp: 100 })], (x) => x.xp);
    expect(r.map((x) => x.row.id)).toEqual(['b', 'c', 'a']);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3]);
    expect(r.map((x) => x.share)).toEqual([1, 0.5, 0.25]);
  });
  it('gives ties the same rank and breaks the order with the tie-breaker', () => {
    const r = rankBy([row('a', { heat: 50, xp: 1 }), row('b', { heat: 50, xp: 9 }), row('c', { heat: 10 })], (x) => x.heat, (x) => x.xp);
    expect(r.map((x) => x.row.id)).toEqual(['b', 'a', 'c']);
    expect(r.map((x) => x.rank)).toEqual([1, 1, 3]);
  });
  it('copes with nothing and with all zeros', () => {
    expect(rankBy([], () => 0)).toEqual([]);
    expect(rankBy([row('a'), row('b')], (x) => x.xp).map((x) => x.share)).toEqual([0, 0]);
  });
});

describe('spark stats', () => {
  const now = 100 * DAY;
  const ev = [{ areaId: 'a', at: now - DAY, minutes: 30 }, { areaId: 'a', at: now - 20 * DAY, minutes: 10 }, { areaId: 'b', at: now - 40 * DAY, minutes: 5 }];
  it('counts by period', () => {
    expect(sparkStats(ev, 'all', now).get('a')).toEqual({ count: 2, minutes: 40, last: now - DAY });
    expect(sparkStats(ev, '30d', now).get('a')?.count).toBe(2);
    expect(sparkStats(ev, '30d', now).has('b')).toBe(false);
    expect(sparkStats(ev, '7d', now).get('a')).toEqual({ count: 1, minutes: 30, last: now - DAY });
  });
  it('adds up the totals and finds the hottest and coldest fire', () => {
    const t = totals([row('a', { heat: 80, xp: 100 }), row('b', { heat: 10, xp: 50 }), row('c', { heat: 0, xp: 5, ruined: true })], sparkStats(ev, 'all', now));
    expect([t.fires, t.xp, t.sparks, t.minutes]).toEqual([3, 155, 3, 45]);
    expect(t.hottest?.id).toBe('a');
    expect(t.coldest?.id).toBe('b'); // a wrecked fire is not "the coldest", it is already gone
  });
});
