/**
 * Tasks in progress. When you feed a fire and say you are still working on it, the wood stays in the fire and keeps
 * burning until you tick it done. Pure functions, so they can be tested.
 */
import { STICK_KINDS, type StickKind } from './sticks';

/** `due` is a deadline day, YYYY-MM-DD in local time. */
export interface Burning { id: string; kind: StickKind; note: string; at: number; due?: string }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(`${v}T12:00`));

export const MAX_BURNING = 8;
/** Logs drawn in the fire at most. */
export const MAX_LOGS_SHOWN = 5;

export function burningFrom(raw: unknown): Burning[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Burning[] = [];
  for (const b of raw) {
    if (!b || typeof b !== 'object') continue;
    const r = b as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id || out.some((o) => o.id === r.id)) continue;
    if (!STICK_KINDS.includes(r.kind as StickKind)) continue;
    out.push({ id: r.id, kind: r.kind as StickKind, note: typeof r.note === 'string' ? r.note.slice(0, 160) : '', at: typeof r.at === 'number' && r.at > 0 ? r.at : 0, ...(isDay(r.due) ? { due: r.due } : {}) });
    if (out.length >= MAX_BURNING) break;
  }
  return out.length ? out : undefined;
}

/** Add a task. Past the limit the oldest one is let go. */
export function addBurning(list: Burning[] | undefined, b: Burning): Burning[] {
  return [...(list ?? []), b].slice(-MAX_BURNING);
}

/** Tick a task done: it leaves the fire. */
export function finishBurning(list: Burning[] | undefined, id: string): { rest: Burning[] | undefined; done: Burning | null } {
  const done = list?.find((b) => b.id === id) ?? null;
  const rest = (list ?? []).filter((b) => b.id !== id);
  return { rest: rest.length ? rest : undefined, done };
}

export function sinceText(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 2) return 'just now';
  if (m < 90) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}

const dayNumber = (key: string): number => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86_400_000); };

/** Days from `today` to the deadline: negative when it has passed. */
export function daysLeft(due: string, today: string): number { return dayNumber(due) - dayNumber(today); }

/** A short phrase for a deadline: "Overdue 2 days", "Today", "Tomorrow", "In 3 days" or the date. */
export function dueText(due: string, today: string): string {
  const n = daysLeft(due, today);
  if (n < -1) return `Overdue ${-n} days`;
  if (n === -1) return 'Overdue 1 day';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n <= 6) return `In ${n} days`;
  return new Date(`${due}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

/** Tasks with the nearest deadline first, the ones without a deadline last (in the order they were added). */
export function byDeadline<T extends { task: Burning }>(items: T[]): T[] {
  return items.map((it, i) => ({ it, i })).sort((a, b) => {
    const x = a.it.task.due, y = b.it.task.due;
    if (x && y) return x < y ? -1 : x > y ? 1 : a.i - b.i;
    if (x) return -1;
    if (y) return 1;
    return a.i - b.i;
  }).map((o) => o.it);
}

/** A task that has burned down: kept as the fire's history. `at` is when it was lit, `doneAt` when it was ticked done. */
export interface Ashed { id: string; kind: StickKind; note: string; at: number; doneAt: number }
export const MAX_ASH = 200;

export function ashFrom(raw: unknown): Ashed[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Ashed[] = [];
  for (const b of raw) {
    if (!b || typeof b !== 'object') continue;
    const r = b as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id || out.some((o) => o.id === r.id)) continue;
    if (!STICK_KINDS.includes(r.kind as StickKind)) continue;
    const at = typeof r.at === 'number' && r.at > 0 ? r.at : 0;
    out.push({ id: r.id, kind: r.kind as StickKind, note: typeof r.note === 'string' ? r.note.slice(0, 160) : '', at, doneAt: typeof r.doneAt === 'number' && r.doneAt > 0 ? r.doneAt : at });
  }
  return out.length ? out.slice(-MAX_ASH) : undefined;
}

/** A finished task goes to the ash. Past the limit the oldest ash is swept away. */
export function addAsh(list: Ashed[] | undefined, b: Burning, doneAt: number): Ashed[] {
  return [...(list ?? []), { id: b.id, kind: b.kind, note: b.note, at: b.at, doneAt }].slice(-MAX_ASH);
}

/** Take a task out of the ash to light it again. */
export function relightAsh(list: Ashed[] | undefined, id: string): { rest: Ashed[] | undefined; task: Ashed | null } {
  const task = list?.find((a) => a.id === id) ?? null;
  const rest = (list ?? []).filter((a) => a.id !== id);
  return { rest: rest.length ? rest : undefined, task };
}

/** Push every deadline in a fire back by some days. Returns how many moved; tasks without a deadline stay as they are. */
export function postpone(list: Burning[] | undefined, days: number, shift: (day: string, n: number) => string): { list: Burning[] | undefined; moved: number } {
  let moved = 0;
  const out = (list ?? []).map((b) => { if (!b.due) return b; moved++; return { ...b, due: shift(b.due, days) }; });
  return { list: list ? out : undefined, moved };
}

/** Ash, newest first. */
export const newestFirst = <T extends { doneAt: number }>(list: T[]): T[] => [...list].sort((a, b) => b.doneAt - a.doneAt);
