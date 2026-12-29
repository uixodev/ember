/**
 * The journal: one entry for a day (what went well, what got in the way), optionally tagged with the fires it was
 * about. Days are YYYY-MM-DD in local time. Pure functions, so they can be tested.
 */
import { dayKeyOf } from './calendar';
import { isDay } from './burning';

export interface JournalEntry { id: string; day: string; well: string; hard: string; fires: string[]; at: number }
export const MAX_TEXT = 1000;

export function journalFrom(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const out = new Map<string, JournalEntry>();
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    if (!isDay(r.day) || out.has(r.day)) continue;
    const well = typeof r.well === 'string' ? r.well.slice(0, MAX_TEXT) : '';
    const hard = typeof r.hard === 'string' ? r.hard.slice(0, MAX_TEXT) : '';
    if (!well.trim() && !hard.trim()) continue;
    out.set(r.day, {
      id: typeof r.id === 'string' && r.id ? r.id : `j${r.day}`, day: r.day, well, hard,
      fires: Array.isArray(r.fires) ? [...new Set(r.fires.filter((f): f is string => typeof f === 'string'))].slice(0, 30) : [],
      at: typeof r.at === 'number' && r.at > 0 ? r.at : 0,
    });
  }
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

export const entryFor = (list: JournalEntry[], day: string): JournalEntry | undefined => list.find((e) => e.day === day);

/** Write the entry of a day. An entry with no text at all is removed. */
export function saveEntry(list: JournalEntry[], day: string, patch: { well: string; hard: string; fires: string[] }, now: number): JournalEntry[] {
  const rest = list.filter((e) => e.day !== day);
  if (!patch.well.trim() && !patch.hard.trim()) return rest;
  const old = entryFor(list, day);
  const e: JournalEntry = { id: old?.id ?? `j${day}`, day, well: patch.well.slice(0, MAX_TEXT), hard: patch.hard.slice(0, MAX_TEXT), fires: [...new Set(patch.fires)], at: now };
  return [...rest, e].sort((a, b) => (a.day < b.day ? -1 : 1));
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
export interface FireWeek { fire: WeekFire; sparks: number; minutes: number; done: number; notes: JournalEntry[] }
export interface WeekReview { days: string[]; rows: FireWeek[]; sparks: number; minutes: number; done: number; written: JournalEntry[] }

/** What happened in a week, fire by fire: sparks, time, finished tasks and the journal days tagged with it. */
export function weekReview(
  day: string, fires: WeekFire[], events: { areaId: string; at: number; minutes: number }[],
  ash: { fireId: string; doneAt: number }[], journal: JournalEntry[],
): WeekReview {
  const days = weekOf(day);
  const inWeek = new Set(days);
  const rows: FireWeek[] = fires.map((fire) => {
    const ev = events.filter((e) => e.areaId === fire.id && inWeek.has(dayKeyOf(e.at)));
    return {
      fire, sparks: ev.length, minutes: ev.reduce((s, e) => s + (e.minutes || 0), 0),
      done: ash.filter((a) => a.fireId === fire.id && inWeek.has(dayKeyOf(a.doneAt))).length,
      notes: journal.filter((j) => inWeek.has(j.day) && j.fires.includes(fire.id)),
    };
  });
  const written = journal.filter((j) => inWeek.has(j.day));
  return { days, rows, sparks: rows.reduce((s, r) => s + r.sparks, 0), minutes: rows.reduce((s, r) => s + r.minutes, 0), done: rows.reduce((s, r) => s + r.done, 0), written };
}
