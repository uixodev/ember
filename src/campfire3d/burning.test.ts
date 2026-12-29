import { describe, expect, it } from 'vitest';
import { MAX_BURNING, addBurning, burningFrom, byDeadline, dueText, finishBurning, sinceText } from './burning';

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
  it('says how long ago', () => {
    expect([sinceText(0, 30_000), sinceText(0, 25 * 60_000), sinceText(0, 3 * 3_600_000), sinceText(0, 3 * 86_400_000)]).toEqual(['just now', '25 min', '3 h', '3 days']);
  });
});

describe('deadlines', () => {
  it('keeps a valid deadline and drops a broken one', () => {
    const r = burningFrom([{ id: 'a', kind: 'log', note: 'x', at: 1, due: '2026-03-05' }, { id: 'b', kind: 'log', note: 'y', at: 1, due: 'tomorrow' }]);
    expect(r?.[0].due).toBe('2026-03-05');
    expect(r?.[1].due).toBeUndefined();
  });
  it('says it in words', () => {
    expect(dueText('2026-03-05', '2026-03-05')).toBe('Today');
    expect(dueText('2026-03-06', '2026-03-05')).toBe('Tomorrow');
    expect(dueText('2026-03-08', '2026-03-05')).toBe('In 3 days');
    expect(dueText('2026-03-04', '2026-03-05')).toBe('Overdue 1 day');
    expect(dueText('2026-03-01', '2026-03-05')).toBe('Overdue 4 days');
    expect(dueText('2026-03-31', '2026-03-05')).toMatch(/Mar 31/);
  });
  it('counts across month ends', () => { expect(dueText('2026-03-01', '2026-02-27')).toBe('In 2 days'); });
  it('sorts nearest first and puts undated last', () => {
    const t = (id: string, due?: string) => ({ task: { id, kind: 'log' as const, note: id, at: 1, due } });
    expect(byDeadline([t('n1'), t('late', '2026-05-01'), t('soon', '2026-04-01'), t('n2')]).map((x) => x.task.id)).toEqual(['soon', 'late', 'n1', 'n2']);
  });
});
