import { describe, expect, it } from 'vitest';
import { addDays, addNote, editNote, entryFor, journalFrom, notesOf, removeNote, weekOf, weekReview } from './journal';

const noon = (d: string) => new Date(`${d}T12:00`).getTime();

describe('journal blocks', () => {
  it('adds blocks to a day, oldest first, and ignores empty text', () => {
    let l = addNote([], '2026-03-05', '  First thought ', 1, 'a');
    l = addNote(l, '2026-03-05', 'Second', 2, 'b');
    expect(addNote(l, '2026-03-05', '   ', 3, 'c')).toBe(l);
    expect(notesOf(l, '2026-03-05').map((n) => n.text)).toEqual(['First thought', 'Second']);
    expect(l).toHaveLength(1);
  });
  it('edits a block and removes it when emptied; a day without blocks disappears', () => {
    let l = addNote([], '2026-03-05', 'one', 1, 'a');
    l = addNote(l, '2026-03-05', 'two', 2, 'b');
    l = editNote(l, '2026-03-05', 'a', 'uno', 3);
    expect(notesOf(l, '2026-03-05').map((n) => n.text)).toEqual(['uno', 'two']);
    l = editNote(l, '2026-03-05', 'a', ' ', 4);
    expect(notesOf(l, '2026-03-05').map((n) => n.id)).toEqual(['b']);
    expect(removeNote(l, '2026-03-05', 'b', 5)).toEqual([]);
    expect(editNote(l, '2026-03-05', 'zzz', 'x', 6)).toBe(l);
  });
  it('keeps days in order', () => {
    let l = addNote([], '2026-03-06', 'x', 1, 'a');
    l = addNote(l, '2026-03-04', 'y', 1, 'b');
    expect(l.map((e) => e.day)).toEqual(['2026-03-04', '2026-03-06']);
  });
  it('reads rubbish safely, and older two-field entries as blocks', () => {
    expect(journalFrom('no')).toEqual([]);
    const l = journalFrom([{ day: 'x', well: 'a' }, { day: '2026-03-05', well: '', hard: '' }, { id: 'j1', day: '2026-03-07', well: 'good', hard: 'tired', fires: ['a'], at: 5 }, { day: '2026-03-08', notes: [{ id: 'n', text: 'new', at: 9 }, { text: ' ' }, 4] }]);
    expect(l.map((e) => e.day)).toEqual(['2026-03-07', '2026-03-08']);
    expect(notesOf(l, '2026-03-07').map((n) => n.text)).toEqual(['good', 'tired']);
    expect(entryFor(l, '2026-03-08')?.notes).toEqual([{ id: 'n', text: 'new', at: 9 }]);
    expect(journalFrom(l)).toEqual(l);
  });
  it('finds the Monday to Sunday week, across a month end', () => {
    expect(weekOf('2026-03-05')[0]).toBe('2026-03-02');
    expect(weekOf('2026-03-08')[0]).toBe('2026-03-02');
    expect(weekOf('2026-03-01')).toEqual(['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01']);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('reviews a week by day and by fire', () => {
    const fires = [{ id: 'a', name: 'JS', swatch: '#f90' }, { id: 'b', name: 'Cleaning', swatch: '#3c6' }];
    const events = [{ areaId: 'a', at: noon('2026-03-03'), minutes: 10 }, { areaId: 'a', at: noon('2026-03-09'), minutes: 99 }, { areaId: 'b', at: noon('2026-03-08'), minutes: 5 }];
    const ash = [{ fireId: 'a', doneAt: noon('2026-03-04') }, { fireId: 'b', doneAt: noon('2026-03-01') }];
    let j = addNote([], '2026-03-05', 'good', 1, 'x');
    j = addNote(j, '2026-03-05', 'better', 2, 'y');
    const r = weekReview('2026-03-05', fires, events, ash, j);
    expect(r.rows[0]).toMatchObject({ sparks: 1, minutes: 10, done: 1 });
    expect(r.rows[1]).toMatchObject({ sparks: 1, minutes: 5, done: 0 });
    expect(r.sparks).toBe(2); expect(r.done).toBe(1); expect(r.notes).toBe(2);
    expect(r.days[1]).toMatchObject({ day: '2026-03-03', sparks: 1, minutes: 10 });
    expect(r.days[3].notes).toHaveLength(2);
  });
});
