import { describe, expect, it } from 'vitest';
import { MAX_BURNING, addAsh, addBurning, ashFrom, burningFrom, newestFirst, relightAsh, byDeadline, dueText, finishBurning, sinceText, postpone } from './burning';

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

describe('ash', () => {
  const task = { id: 'a', kind: 'log' as const, note: 'Write', at: 100 };
  it('keeps finished tasks, newest last, and caps them', () => {
    let list = addAsh(undefined, task, 200);
    expect(list).toEqual([{ id: 'a', kind: 'log', note: 'Write', at: 100, doneAt: 200 }]);
    for (let i = 0; i < 250; i++) list = addAsh(list, { ...task, id: `x${i}` }, 300 + i);
    expect(list.length).toBe(200);
    expect(list[list.length - 1].id).toBe('x249');
  });
  it('reads it back and drops rubbish', () => {
    expect(ashFrom([{ id: 'a', kind: 'log', note: 'n', at: 5, doneAt: 9 }, { id: 'a', kind: 'log' }, { id: 'b', kind: 'nope' }, 7])).toEqual([{ id: 'a', kind: 'log', note: 'n', at: 5, doneAt: 9 }]);
    expect(ashFrom('x')).toBeUndefined();
  });
  it('lights a task again', () => {
    const list = addAsh(undefined, task, 200);
    const { rest, task: t } = relightAsh(list, 'a');
    expect(t?.note).toBe('Write'); expect(rest).toBeUndefined();
    expect(relightAsh(list, 'zzz').task).toBeNull();
  });
  it('sorts newest first', () => { expect(newestFirst([{ doneAt: 1 }, { doneAt: 3 }, { doneAt: 2 }]).map((x) => x.doneAt)).toEqual([3, 2, 1]); });
});

describe('postpone', () => {
  it('moves every deadline and leaves tasks without one', () => {
    const list = [{ ...b('a'), due: '2026-12-31' }, b('c'), { ...b('d'), due: '2027-01-05' }];
    const r = postpone(list, 2, (day, n) => `${day}+${n}`);
    expect(r.moved).toBe(2);
    expect(r.list![0].due).toBe('2026-12-31+2');
    expect(r.list![1].due).toBeUndefined();
    expect(postpone(undefined, 1, (d) => d)).toEqual({ list: undefined, moved: 0 });
  });
});
