/** A short to-do list for each fire: up to 3 tasks, ticked off again every day. */
export const TASKS_PER_DAY = 3;
export const MAX_TASK_LENGTH = 80;

export interface Todo {
  /** The three tasks. The same ones come back every day; edit them whenever. An empty string is a free slot. */
  tasks: string[];
  /** The day the ticks belong to (YYYY-MM-DD, local time). On another day they are all clear. */
  day: string;
  done: boolean[];
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const blank = (day: string): Todo => ({ tasks: Array(TASKS_PER_DAY).fill(''), day, done: Array(TASKS_PER_DAY).fill(false) });

/** What the list looks like today: the same tasks, with yesterday's ticks cleared. */
export function todayOf(todo: Todo | undefined, now: Date): Todo {
  const day = dayKey(now);
  if (!todo) return blank(day);
  return { tasks: todo.tasks, day, done: todo.day === day ? todo.done : Array(TASKS_PER_DAY).fill(false) };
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
  return { ...t, done: t.done.map((d, k) => (k === i ? !d : d)) };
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
  return { tasks, day: typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : '', done };
}
