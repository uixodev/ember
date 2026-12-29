/**
 * Thoughts: short messages that sit beside a fire like speech bubbles. Add one, edit it, delete it.
 * Pure functions, so they can be tested.
 */
export const LOOKS = ['glass', 'lavender', 'mint', 'sky', 'rose'] as const;
export type Look = (typeof LOOKS)[number];
/** `pinned` thoughts stay beside the fire no matter what. `dx`/`dy` are where you dragged the bubble, in pixels from its usual spot. */
export interface Thought { id: string; text: string; at: number; pinned?: boolean; look?: Look; dx?: number; dy?: number }

export const MAX_PINNED_SHOWN = 5;
const OFFSET_LIMIT = 600;
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= OFFSET_LIMIT ? Math.round(v) : undefined);

export const MAX_THOUGHTS = 20;
export const MAX_THOUGHT_TEXT = 200;

export function thoughtsFrom(raw: unknown): Thought[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Thought[] = [];
  for (const t of raw) {
    if (!t || typeof t !== 'object') continue;
    const r = t as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id || out.some((o) => o.id === r.id)) continue;
    const text = typeof r.text === 'string' ? r.text.trim().slice(0, MAX_THOUGHT_TEXT) : '';
    if (!text) continue;
    const dx = num(r.dx), dy = num(r.dy);
    out.push({
      id: r.id, text, at: typeof r.at === 'number' && r.at > 0 ? r.at : 0,
      ...(r.pinned === true ? { pinned: true } : {}),
      ...(LOOKS.includes(r.look as Look) && r.look !== 'glass' ? { look: r.look as Look } : {}),
      ...(dx !== undefined && dy !== undefined && (dx || dy) ? { dx, dy } : {}),
    });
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

export interface ThoughtPatch { text?: string; pinned?: boolean; look?: Look; dx?: number | null; dy?: number | null }

/** Change a thought: its words, whether it is pinned, how it looks, or where you put it. `null` for dx and dy puts it back. */
export function patchThought(list: Thought[] | undefined, id: string, patch: ThoughtPatch): Thought[] | undefined {
  const next = (list ?? []).flatMap((x) => {
    if (x.id !== id) return [x];
    const text = patch.text === undefined ? x.text : patch.text.trim().slice(0, MAX_THOUGHT_TEXT);
    if (!text) return [];
    const t: Thought = { id: x.id, text, at: x.at };
    const pinned = patch.pinned ?? x.pinned;
    if (pinned) t.pinned = true;
    const look = patch.look ?? x.look;
    if (look && look !== 'glass') t.look = look;
    const dx = patch.dx === undefined ? x.dx : patch.dx ?? undefined;
    const dy = patch.dy === undefined ? x.dy : patch.dy ?? undefined;
    if (dx !== undefined && dy !== undefined && (dx || dy)) { t.dx = Math.max(-OFFSET_LIMIT, Math.min(OFFSET_LIMIT, Math.round(dx))); t.dy = Math.max(-OFFSET_LIMIT, Math.min(OFFSET_LIMIT, Math.round(dy))); }
    return [t];
  });
  return next.length ? next : undefined;
}

/**
 * The bubbles to draw beside a fire: every pinned thought (they stay no matter what), and, if you want it,
 * the newest thought that is not pinned, as a small peek. Pinned ones keep the order they were written in.
 */
export function bubblesOf(list: Thought[] | undefined, peek: boolean): { thought: Thought; peek: boolean }[] {
  const all = list ?? [];
  const pinned = all.filter((t) => t.pinned).slice(-MAX_PINNED_SHOWN).map((thought) => ({ thought, peek: false }));
  const newest = all.length ? all[all.length - 1] : undefined;
  if (peek && newest && !newest.pinned) pinned.push({ thought: newest, peek: true });
  return pinned;
}
