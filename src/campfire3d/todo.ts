/** A short to-do list for each fire: up to 3 tasks, ticked off again every day. */
export const TASKS_PER_DAY = 3;
export const MAX_TASK_LENGTH = 80;

export interface Todo {
  /** The three tasks. The same ones come back every day; edit them whenever. An empty string is a free slot. */
  tasks: string[];
  /** The day the ticks belong to (YYYY-MM-DD, local time). On another day they are all clear. */
  day: string;
  done: boolean[];
  /** Which ticks have already paid their reward today, so un-ticking and ticking again earns nothing more. */
  paid: boolean[];
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const none = (): boolean[] => Array(TASKS_PER_DAY).fill(false);
const blank = (day: string): Todo => ({ tasks: Array(TASKS_PER_DAY).fill(''), day, done: none(), paid: none() });

/** What the list looks like today: the same tasks, with yesterday's ticks cleared. */
export function todayOf(todo: Todo | undefined, now: Date): Todo {
  const day = dayKey(now);
  if (!todo) return blank(day);
  const same = todo.day === day;
  return { tasks: todo.tasks, day, done: same ? todo.done : none(), paid: same ? todo.paid : none() };
}

export function setTask(todo: Todo | undefined, i: number, text: string, now: Date): Todo {
  const t = todayOf(todo, now);
  const tasks = t.tasks.map((x, k) => (k === i ? text.slice(0, MAX_TASK_LENGTH) : x));
  // a task with no words cannot be ticked
  return { ...t, tasks, done: t.done.map((d, k) => (k === i && tasks[k].trim() === '' ? false : d)) };
}

export function toggleTask(todo: Todo | undefined, i: number, now: Date): Todo {
  const t = todayOf(todo, now);
  if (t.tasks[i].trim() === '') return t;
  return { ...t, done: t.done.map((d, k) => (k === i ? !d : d)), paid: t.paid.map((p, k) => (k === i && !t.done[i] ? true : p)) };
}

/** How many of today's tasks are set, and how many are ticked. */
export function progressOf(todo: Todo | undefined, now: Date): { set: number; done: number } {
  const t = todayOf(todo, now);
  return { set: t.tasks.filter((x) => x.trim() !== '').length, done: t.done.filter((d, k) => d && t.tasks[k].trim() !== '').length };
}

/** Read a saved list, whatever shape it has. */
export function todoFrom(raw: unknown): Todo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.tasks)) return undefined;
  const list: unknown[] = r.tasks;
  const tasks = Array.from({ length: TASKS_PER_DAY }, (_, i) => (typeof list[i] === 'string' ? (list[i] as string).slice(0, MAX_TASK_LENGTH) : ''));
  if (tasks.every((t) => t.trim() === '')) return undefined;
  const done = Array.from({ length: TASKS_PER_DAY }, (_, i) => Array.isArray(r.done) && r.done[i] === true);
  const paid = Array.from({ length: TASKS_PER_DAY }, (_, i) => Array.isArray(r.paid) ? r.paid[i] === true : done[i]);
  return { tasks, day: typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : '', done, paid };
}

// ---- goals: each fire has its own goals, and each goal has its own 3 tasks for the day ----

export const MAX_GOALS = 12;
export const MAX_GOAL_TITLE = 60;

export interface Goal {
  id: string;
  title: string;
  /** Set when you have reached the goal. It moves to the bottom and stops counting. */
  reached?: boolean;
  todo?: Todo;
}

export function newGoal(title = '', id: string = `g${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`): Goal {
  return { id, title: title.slice(0, MAX_GOAL_TITLE) };
}

/** Read saved goals. An older save with one plain list becomes a single goal. */
export function goalsFrom(raw: unknown, legacyTodo?: unknown): Goal[] | undefined {
  const out: Goal[] = [];
  if (Array.isArray(raw)) {
    for (const g of raw) {
      if (!g || typeof g !== 'object') continue;
      const r = g as Record<string, unknown>;
      if (typeof r.id !== 'string' || !r.id || out.some((o) => o.id === r.id)) continue;
      out.push({ id: r.id, title: typeof r.title === 'string' ? r.title.slice(0, MAX_GOAL_TITLE) : '', reached: r.reached === true ? true : undefined, todo: todoFrom(r.todo) });
      if (out.length >= MAX_GOALS) break;
    }
  }
  const old = todoFrom(legacyTodo);
  if (out.length === 0 && old) out.push({ id: 'g-today', title: 'Daily tasks', todo: old });
  return out.length ? out : undefined;
}

/** Tasks set and ticked today, across the goals that are still open. */
export function goalProgress(goals: Goal[] | undefined, now: Date): { set: number; done: number } {
  let set = 0, done = 0;
  for (const g of goals ?? []) {
    if (g.reached) continue;
    const p = progressOf(g.todo, now);
    set += p.set;
    done += p.done;
  }
  return { set, done };
}

export function patchGoal(goals: Goal[] | undefined, id: string, change: Partial<Goal>): Goal[] {
  return (goals ?? []).map((g) => (g.id === id ? { ...g, ...change } : g));
}

/** What ticking task `i` today would pay: nothing if it was ticked before today, otherwise whether it also finishes the goal. */
export function tickReward(todo: Todo | undefined, i: number, now: Date): { pays: boolean; finishesGoal: boolean } {
  const t = todayOf(todo, now);
  if (t.tasks[i].trim() === '' || t.done[i] || t.paid[i]) return { pays: false, finishesGoal: false };
  const after = toggleTask(todo, i, now);
  const set = after.tasks.filter((x) => x.trim() !== '').length;
  return { pays: true, finishesGoal: set === TASKS_PER_DAY && after.done.every(Boolean) };
}
