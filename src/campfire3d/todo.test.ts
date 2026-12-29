import { describe, expect, it } from 'vitest';
import { dayKey, progressOf, setTask, toggleTask, todayOf, todoFrom } from './todo';

const mon = new Date(2026, 5, 1, 9, 0), tue = new Date(2026, 5, 2, 9, 0);

describe('daily to-do list', () => {
  it('starts empty with three free slots', () => {
    expect(todayOf(undefined, mon)).toEqual({ tasks: ['', '', ''], day: '2026-06-01', done: [false, false, false] });
    expect(progressOf(undefined, mon)).toEqual({ set: 0, done: 0 });
  });
  it('keeps the tasks and ticks them off', () => {
    let t = setTask(undefined, 0, 'Scales', mon);
    t = setTask(t, 1, 'One song', mon);
    t = toggleTask(t, 0, mon);
    expect(progressOf(t, mon)).toEqual({ set: 2, done: 1 });
  });
  it('cannot tick an empty slot', () => {
    expect(progressOf(toggleTask(undefined, 2, mon), mon).done).toBe(0);
  });
  it('clears the ticks on a new day but keeps the tasks', () => {
    const t = toggleTask(setTask(undefined, 0, 'Scales', mon), 0, mon);
    expect(todayOf(t, tue)).toEqual({ tasks: ['Scales', '', ''], day: '2026-06-02', done: [false, false, false] });
    expect(progressOf(t, tue).done).toBe(0);
    expect(progressOf(toggleTask(t, 0, tue), tue).done).toBe(1);
  });
  it('unticks a task when its words are removed', () => {
    let t = toggleTask(setTask(undefined, 0, 'Scales', mon), 0, mon);
    t = setTask(t, 0, '', mon);
    expect(progressOf(t, mon)).toEqual({ set: 0, done: 0 });
  });
  it('limits the length of a task', () => { expect(setTask(undefined, 0, 'x'.repeat(200), mon).tasks[0]).toHaveLength(80); });
  it('formats the day with zeros', () => { expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05'); });
  it('reads saved data safely', () => {
    expect(todoFrom(null)).toBeUndefined();
    expect(todoFrom({ tasks: 'no' })).toBeUndefined();
    expect(todoFrom({ tasks: ['', '', ''] })).toBeUndefined();
    expect(todoFrom({ tasks: ['a', 5, 'c', 'd'], day: 'x', done: [true, true] })).toEqual({ tasks: ['a', '', 'c'], day: '', done: [true, true, false] });
  });
});
