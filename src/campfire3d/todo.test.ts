import { describe, expect, it } from 'vitest';
import { tickReward, dayKey, goalProgress, goalsFrom, newGoal, patchGoal, progressOf, setTask, toggleTask, todayOf, todoFrom } from './todo';

const mon = new Date(2026, 5, 1, 9, 0), tue = new Date(2026, 5, 2, 9, 0);

describe('daily to-do list', () => {
  it('starts empty with three free slots', () => {
    expect(todayOf(undefined, mon)).toEqual({ tasks: ['', '', ''], day: '2026-06-01', done: [false, false, false], paid: [false, false, false] });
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
    expect(todayOf(t, tue)).toEqual({ tasks: ['Scales', '', ''], day: '2026-06-02', done: [false, false, false], paid: [false, false, false] });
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
    expect(todoFrom({ tasks: ['a', 5, 'c', 'd'], day: 'x', done: [true, true] })).toEqual({ tasks: ['a', '', 'c'], day: '', done: [true, true, false], paid: [true, true, false] });
  });
});

describe('goals', () => {
  it('counts the tasks of open goals only', () => {
    const a = { ...newGoal('Learn piano', 'a'), todo: toggleTask(setTask(setTask(undefined, 0, 'Scales', mon), 1, 'Song', mon), 0, mon) };
    const b = { ...newGoal('Run 5k', 'b'), todo: setTask(undefined, 0, 'Jog', mon) };
    expect(goalProgress([a, b], mon)).toEqual({ set: 3, done: 1 });
    expect(goalProgress(patchGoal([a, b], 'a', { reached: true }), mon)).toEqual({ set: 1, done: 0 });
    expect(goalProgress(undefined, mon)).toEqual({ set: 0, done: 0 });
  });
  it('keeps every goal on its own list', () => {
    const goals = [newGoal('One', 'a'), newGoal('Two', 'b')];
    const next = patchGoal(goals, 'b', { todo: setTask(undefined, 2, 'Third', mon) });
    expect(progressOf(next[0].todo, mon).set).toBe(0);
    expect(progressOf(next[1].todo, mon).set).toBe(1);
  });
  it('reads saved goals safely', () => {
    expect(goalsFrom(undefined)).toBeUndefined();
    expect(goalsFrom([{ id: '' }, 5, { id: 'a', title: 'x'.repeat(200) }, { id: 'a', title: 'dup' }])).toHaveLength(1);
    expect(goalsFrom([{ id: 'a', title: 'x'.repeat(200) }])![0].title).toHaveLength(60);
    expect(goalsFrom(Array.from({ length: 30 }, (_, i) => ({ id: 'g' + i, title: 't' })))).toHaveLength(12);
  });
  it('turns the earlier single list into one goal', () => {
    const g = goalsFrom(undefined, { tasks: ['Scales', '', ''], day: '2026-06-01', done: [true, false, false] });
    expect(g).toHaveLength(1);
    expect(g![0].todo?.tasks[0]).toBe('Scales');
  });
});

describe('rewards', () => {
  it('pays once per task per day', () => {
    let t = setTask(undefined, 0, 'Scales', mon);
    expect(tickReward(t, 0, mon)).toEqual({ pays: true, finishesGoal: false });
    t = toggleTask(t, 0, mon);
    expect(tickReward(t, 0, mon).pays).toBe(false);
    t = toggleTask(t, 0, mon); // un-tick
    t = toggleTask(t, 0, mon); // tick again: already paid today
    expect(todayOf(t, mon).paid[0]).toBe(true);
    expect(tickReward(toggleTask(t, 0, mon), 0, mon).pays).toBe(false);
    expect(tickReward(t, 0, tue).pays).toBe(true); // a new day pays again
  });
  it('pays a bonus when the third task finishes the goal', () => {
    let t = setTask(setTask(setTask(undefined, 0, 'a', mon), 1, 'b', mon), 2, 'c', mon);
    t = toggleTask(toggleTask(t, 0, mon), 1, mon);
    expect(tickReward(t, 2, mon)).toEqual({ pays: true, finishesGoal: true });
  });
  it('does not pay for an empty slot or when fewer than three are set', () => {
    expect(tickReward(undefined, 0, mon).pays).toBe(false);
    const t = setTask(setTask(undefined, 0, 'a', mon), 1, 'b', mon);
    expect(tickReward(toggleTask(t, 0, mon), 1, mon).finishesGoal).toBe(false);
  });
});
