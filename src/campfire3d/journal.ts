/**
 * The journal: each day holds blocks, one block per thought, newest on top. Days are YYYY-MM-DD in local time. Pure
 * functions, so they can be tested. Older entries (two text fields per day) are read as one or two blocks.
 */
import { dayKeyOf } from './calendar';
import { isDay } from './burning';

export interface JournalNote { id: string; text: string; at: number }
export interface JournalEntry { id: string; day: string; notes: JournalNote[]; at: number }
export const MAX_TEXT = 2000;
export const MAX_NOTES = 60;

const clean = (t: unknown): string => (typeof t === 'string' ? t.slice(0, MAX_TEXT) : '');

export function journalFrom(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const byDay = new Map<string, JournalNote[]>();
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    if (!isDay(r.day)) continue;
    const at = typeof r.at === 'number' && r.at > 0 ? r.at : 0;
    const found: JournalNote[] = [];
    if (Array.isArray(r.notes)) {
      for (const n of r.notes) {
        if (!n || typeof n !== 'object') continue;
        const o = n as Record<string, unknown>;
        const text = clean(o.text);
        if (text.trim()) found.push({ id: typeof o.id === 'string' && o.id ? o.id : `n${r.day}-${found.length}`, text, at: typeof o.at === 'number' && o.at > 0 ? o.at : at });
      }
    } else {
      // an older entry: what went well, and what got in the way
      const well = clean(r.well), hard = clean(r.hard);
      if (well.trim()) found.push({ id: `${typeof r.id === 'string' && r.id ? r.id : `j${r.day}`}-w`, text: well, at });
      if (hard.trim()) found.push({ id: `${typeof r.id === 'string' && r.id ? r.id : `j${r.day}`}-h`, text: hard, at: at + 1 });
    }
    if (found.length) byDay.set(r.day, [...(byDay.get(r.day) ?? []), ...found].slice(0, MAX_NOTES));
  }
  return [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([day, notes]) => ({ id: `j${day}`, day, notes, at: Math.max(...notes.map((n) => n.at)) }));
}

export const entryFor = (list: JournalEntry[], day: string): JournalEntry | undefined => list.find((e) => e.day === day);
export const notesOf = (list: JournalEntry[], day: string): JournalNote[] => entryFor(list, day)?.notes ?? [];

const put = (list: JournalEntry[], day: string, notes: JournalNote[], now: number): JournalEntry[] => {
  const rest = list.filter((e) => e.day !== day);
  if (!notes.length) return rest;
  return [...rest, { id: `j${day}`, day, notes, at: now }].sort((a, b) => (a.day < b.day ? -1 : 1));
};

/** Add a block to a day. Empty text adds nothing. */
export function addNote(list: JournalEntry[], day: string, text: string, now: number, id: string): JournalEntry[] {
  const t = text.trim().slice(0, MAX_TEXT);
  if (!t) return list;
  return put(list, day, [...notesOf(list, day), { id, text: t, at: now }].slice(-MAX_NOTES), now);
}

/** Change the text of a block. Emptying it removes it. */
export function editNote(list: JournalEntry[], day: string, id: string, text: string, now: number): JournalEntry[] {
  const t = text.trim().slice(0, MAX_TEXT);
  const notes = notesOf(list, day);
  if (!notes.some((n) => n.id === id)) return list;
  return put(list, day, t ? notes.map((n) => (n.id === id ? { ...n, text: t } : n)) : notes.filter((n) => n.id !== id), now);
}

export function removeNote(list: JournalEntry[], day: string, id: string, now: number): JournalEntry[] {
  return put(list, day, notesOf(list, day).filter((n) => n.id !== id), now);
}

const addDays = (day: string, n: number): string => { const [y, m, d] = day.split('-').map(Number); return dayKeyOf(new Date(y, m - 1, d + n, 12).getTime()); };
export { addDays };

/** The seven days (Monday to Sunday) of the week that holds `day`. */
export function weekOf(day: string): string[] {
  const [y, m, d] = day.split('-').map(Number);
  const offset = (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
  const monday = addDays(day, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export interface WeekFire { id: string; name: string; swatch: string }
export interface FireWeek { fire: WeekFire; sparks: number; minutes: number; done: number }
export interface WeekDay { day: string; notes: JournalNote[]; sparks: number; minutes: number }
export interface WeekReview { days: WeekDay[]; rows: FireWeek[]; sparks: number; minutes: number; done: number; notes: number }

/** What happened in a week: day by day (sparks and written blocks) and fire by fire (sparks, time, finished tasks). */
export function weekReview(
  day: string, fires: WeekFire[], events: { areaId: string; at: number; minutes: number }[],
  ash: { fireId: string; doneAt: number }[], journal: JournalEntry[],
): WeekReview {
  const keys = weekOf(day);
  const inWeek = new Set(keys);
  const rows: FireWeek[] = fires.map((fire) => {
    const ev = events.filter((e) => e.areaId === fire.id && inWeek.has(dayKeyOf(e.at)));
    return { fire, sparks: ev.length, minutes: ev.reduce((s, e) => s + (e.minutes || 0), 0), done: ash.filter((a) => a.fireId === fire.id && inWeek.has(dayKeyOf(a.doneAt))).length };
  });
  const days: WeekDay[] = keys.map((k) => {
    const ev = events.filter((e) => dayKeyOf(e.at) === k);
    return { day: k, notes: notesOf(journal, k), sparks: ev.length, minutes: ev.reduce((s, e) => s + (e.minutes || 0), 0) };
  });
  return { days, rows, sparks: rows.reduce((s, r) => s + r.sparks, 0), minutes: rows.reduce((s, r) => s + r.minutes, 0), done: rows.reduce((s, r) => s + r.done, 0), notes: days.reduce((s, d) => s + d.notes.length, 0) };
}
