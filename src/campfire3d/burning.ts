/**
 * Tasks in progress. When you feed a fire and say you are still working on it, the wood stays in the fire and keeps
 * burning until you tick it done. Pure functions, so they can be tested.
 */
import { STICK_KINDS, type StickKind } from './sticks';
import { WOOD_XP } from './mastery';

export interface Burning { id: string; kind: StickKind; note: string; at: number }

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
    out.push({ id: r.id, kind: r.kind as StickKind, note: typeof r.note === 'string' ? r.note.slice(0, 160) : '', at: typeof r.at === 'number' && r.at > 0 ? r.at : 0 });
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

/** What finishing a task pays: the wood's XP again, flat. The heat was already added when you fed the fire. */
export const completionXp = (kind: StickKind): number => WOOD_XP[kind];

export function sinceText(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 2) return 'just now';
  if (m < 90) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}
