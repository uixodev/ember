import { describe, expect, it } from 'vitest';
import { addThought, bubblesOf, editThought, patchThought, removeThought, thoughtsFrom, type Thought } from './thoughts';

describe('thoughts', () => {
  it('adds, trims and caps', () => {
    let l = addThought(undefined, 'a', '  hello  ', 1);
    expect(l).toEqual([{ id: 'a', text: 'hello', at: 1 }]);
    expect(addThought(l, 'b', '   ', 2)).toBe(l);
    for (let i = 0; i < 30; i++) l = addThought(l, `x${i}`, `t${i}`, 10 + i);
    expect(l).toHaveLength(20);
    expect(l[l.length - 1].id).toBe('x29');
  });
  it('edits, and removes a thought emptied by editing', () => {
    const l = addThought(addThought(undefined, 'a', 'one', 1), 'b', 'two', 2);
    expect(editThought(l, 'a', ' uno ')?.[0].text).toBe('uno');
    expect(editThought(l, 'a', '')?.map((t) => t.id)).toEqual(['b']);
    expect(editThought(addThought(undefined, 'a', 'x', 1), 'a', '')).toBeUndefined();
  });
  it('removes', () => {
    const l = addThought(addThought(undefined, 'a', 'one', 1), 'b', 'two', 2);
    expect(removeThought(l, 'a')?.map((t) => t.id)).toEqual(['b']);
    expect(removeThought(removeThought(l, 'a'), 'b')).toBeUndefined();
  });
  it('reads rubbish safely', () => {
    expect(thoughtsFrom([{ id: 'a', text: 'ok', at: 5 }, { id: 'a', text: 'dup' }, { id: 'b', text: '  ' }, 4, { text: 'no id' }])).toEqual([{ id: 'a', text: 'ok', at: 5 }]);
    expect(thoughtsFrom('x')).toBeUndefined();
  });
  it('pins, restyles and moves a thought', () => {
    let l = addThought(undefined, 'a', 'one', 1);
    l = patchThought(l, 'a', { pinned: true, look: 'mint', dx: 40.4, dy: -20 })!;
    expect(l[0]).toEqual({ id: 'a', text: 'one', at: 1, pinned: true, look: 'mint', dx: 40, dy: -20 });
    l = patchThought(l, 'a', { dx: null, dy: null, look: 'glass', pinned: false })!;
    expect(l[0]).toEqual({ id: 'a', text: 'one', at: 1 });
    expect(patchThought(l, 'a', { text: ' ' })).toBeUndefined();
  });
  it('keeps pinned thoughts and offsets through a save and load, and ignores silly offsets', () => {
    const l = patchThought(addThought(undefined, 'a', 'one', 1), 'a', { pinned: true, dx: 10, dy: 5 });
    expect(thoughtsFrom(JSON.parse(JSON.stringify(l)))).toEqual(l);
    expect(thoughtsFrom([{ id: 'a', text: 'x', dx: 99999, dy: 1, look: 'neon' }])).toEqual([{ id: 'a', text: 'x', at: 0 }]);
  });
  it('always shows pinned thoughts; the newest unpinned one is a peek you can turn off', () => {
    let l: Thought[] | undefined = addThought(undefined, 'p', 'pinned', 1);
    l = patchThought(l, 'p', { pinned: true });
    l = addThought(l, 'n1', 'old', 2); l = addThought(l, 'n2', 'new', 3);
    expect(bubblesOf(l, true).map((b) => [b.thought.id, b.peek])).toEqual([['p', false], ['n2', true]]);
    expect(bubblesOf(l, false).map((b) => b.thought.id)).toEqual(['p']);
    l = patchThought(l, 'n2', { pinned: true });
    expect(bubblesOf(l, true).map((b) => b.thought.id)).toEqual(['p', 'n2']);
    expect(bubblesOf(undefined, true)).toEqual([]);
  });
});
