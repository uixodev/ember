import { describe, expect, it } from 'vitest';
import { MAX_BURNING, addBurning, burningFrom, completionXp, finishBurning, sinceText } from './burning';

const b = (id: string) => ({ id, kind: 'log' as const, note: id, at: 1 });

describe('burning tasks', () => {
  it('adds and finishes tasks', () => {
    const list = addBurning(addBurning(undefined, b('a')), b('b'));
    expect(list.map((x) => x.id)).toEqual(['a', 'b']);
    const { rest, done } = finishBurning(list, 'a');
    expect(done?.id).toBe('a');
    expect(rest?.map((x) => x.id)).toEqual(['b']);
    expect(finishBurning(rest, 'b').rest).toBeUndefined();
    expect(finishBurning(rest, 'nope').done).toBeNull();
  });
  it('lets the oldest go past the limit', () => {
    let list: ReturnType<typeof addBurning> | undefined;
    for (let i = 0; i < MAX_BURNING + 3; i++) list = addBurning(list, b('t' + i));
    expect(list).toHaveLength(MAX_BURNING);
    expect(list![0].id).toBe('t3');
  });
  it('reads saved data safely', () => {
    expect(burningFrom(undefined)).toBeUndefined();
    expect(burningFrom([])).toBeUndefined();
    expect(burningFrom([{ id: 'a', kind: 'nope' }, 7, { id: 'a', kind: 'log', note: 'x'.repeat(300), at: 5 }, { id: 'a', kind: 'big' }])).toEqual([{ id: 'a', kind: 'log', note: 'x'.repeat(160), at: 5 }]);
  });
  it('pays the wood\'s XP when a task is finished', () => { expect(completionXp('big')).toBe(50); expect(completionXp('kindling')).toBe(1); });
  it('says how long ago', () => {
    expect([sinceText(0, 30_000), sinceText(0, 25 * 60_000), sinceText(0, 3 * 3_600_000), sinceText(0, 3 * 86_400_000)]).toEqual(['just now', '25 min', '3 h', '3 days']);
  });
});
