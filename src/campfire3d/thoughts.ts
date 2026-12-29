/**
 * Thoughts: short messages that sit beside a fire like speech bubbles. Add one, edit it, delete it.
 * Pure functions, so they can be tested.
 */
export interface Thought { id: string; text: string; at: number }

export const MAX_THOUGHTS = 20;
export const MAX_THOUGHT_TEXT = 200;
/** Bubbles drawn beside the fire you are looking at, and beside every other fire. */
export const BUBBLES_SELECTED = 3;
export const BUBBLES_OTHER = 1;

export function thoughtsFrom(raw: unknown): Thought[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Thought[] = [];
  for (const t of raw) {
    if (!t || typeof t !== 'object') continue;
    const r = t as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id || out.some((o) => o.id === r.id)) continue;
    const text = typeof r.text === 'string' ? r.text.trim().slice(0, MAX_THOUGHT_TEXT) : '';
    if (!text) continue;
    out.push({ id: r.id, text, at: typeof r.at === 'number' && r.at > 0 ? r.at : 0 });
  }
  return out.length ? out.slice(-MAX_THOUGHTS) : undefined;
}

export function addThought(list: Thought[] | undefined, id: string, text: string, at: number): Thought[] {
  const t = text.trim().slice(0, MAX_THOUGHT_TEXT);
  if (!t) return list ?? [];
  return [...(list ?? []), { id, text: t, at }].slice(-MAX_THOUGHTS);
}

/** Change the words of a thought. Emptying it removes it. */
export function editThought(list: Thought[] | undefined, id: string, text: string): Thought[] | undefined {
  const t = text.trim().slice(0, MAX_THOUGHT_TEXT);
  const next = (list ?? []).flatMap((x) => (x.id !== id ? [x] : t ? [{ ...x, text: t }] : []));
  return next.length ? next : undefined;
}

export function removeThought(list: Thought[] | undefined, id: string): Thought[] | undefined {
  const next = (list ?? []).filter((x) => x.id !== id);
  return next.length ? next : undefined;
}

/** The newest thoughts to show as bubbles, oldest of them first so the newest sits nearest the bottom. */
export function bubblesOf(list: Thought[] | undefined, selected: boolean): Thought[] {
  const n = selected ? BUBBLES_SELECTED : BUBBLES_OTHER;
  return (list ?? []).slice(-n);
}
