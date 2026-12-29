import { describe, expect, it } from 'vitest';
import { addDays, entryFor, journalFrom, saveEntry, weekOf, weekReview } from './journal';

const noon = (d: string) => new Date(`${d}T12:00`).getTime();

describe('journal', () => {
  it('saves one entry per day and removes an empty one', () => {
    let l = saveEntry([], '2026-03-05', { well: 'Finished the intro', hard: '', fires: ['a'] }, 1);
    l = saveEntry(l, '2026-03-05', { well: 'Finished the intro', hard: 'Phone', fires: ['a', 'a', 'b'] }, 2);
    expect(l).toHaveLength(1);
    expect(entryFor(l, '2026-03-05')?.fires).toEqual(['a', 'b']);
    expect(saveEntry(l, '2026-03-05', { well: '  ', hard: '', fires: [] }, 3)).toEqual([]);
  });
  it('keeps days in order', () => {
    let l = saveEntry([], '2026-03-06', { well: 'x', hard: '', fires: [] }, 1);
    l = saveEntry(l, '2026-03-04', { well: 'y', hard: '', fires: [] }, 1);
    expect(l.map((e) => e.day)).toEqual(['2026-03-04', '2026-03-06']);
  });
  it('reads rubbish safely', () => {
    expect(journalFrom('no')).toEqual([]);
    expect(journalFrom([{ day: 'x', well: 'a' }, { day: '2026-03-05', well: '', hard: '' }, { day: '2026-03-05', well: 'ok' }, { day: '2026-03-05', well: 'dup' }]).map((e) => e.well)).toEqual(['ok']);
  });
  it('finds the Monday to Sunday week, across a month end', () => {
    expect(weekOf('2026-03-05')[0]).toBe('2026-03-02');
    expect(weekOf('2026-03-08')[0]).toBe('2026-03-02');
    expect(weekOf('2026-03-01')).toEqual(['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01']);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('reviews a week fire by fire', () => {
    const fires = [{ id: 'a', name: 'JS', swatch: '#f90' }, { id: 'b', name: 'Cleaning', swatch: '#3c6' }];
    const events = [{ areaId: 'a', at: noon('2026-03-03'), minutes: 10 }, { areaId: 'a', at: noon('2026-03-09'), minutes: 99 }, { areaId: 'b', at: noon('2026-03-08'), minutes: 5 }];
    const ash = [{ fireId: 'a', doneAt: noon('2026-03-04') }, { fireId: 'b', doneAt: noon('2026-03-01') }];
    const j = saveEntry([], '2026-03-05', { well: 'good', hard: '', fires: ['b'] }, 1);
    const r = weekReview('2026-03-05', fires, events, ash, j);
    expect(r.rows[0]).toMatchObject({ sparks: 1, minutes: 10, done: 1 });
    expect(r.rows[1]).toMatchObject({ sparks: 1, minutes: 5, done: 0 });
    expect(r.rows[1].notes).toHaveLength(1);
    expect(r.sparks).toBe(2); expect(r.done).toBe(1); expect(r.written).toHaveLength(1);
  });
});
