import { describe, expect, it } from 'vitest';
import { addThought, bubblesOf, editThought, removeThought, thoughtsFrom } from './thoughts';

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
  it('shows more bubbles beside the fire you look at', () => {
    let l = undefined as ReturnType<typeof addThought> | undefined;
    for (let i = 0; i < 5; i++) l = addThought(l, `t${i}`, `m${i}`, i + 1);
    expect(bubblesOf(l, true).map((t) => t.id)).toEqual(['t2', 't3', 't4']);
    expect(bubblesOf(l, false).map((t) => t.id)).toEqual(['t4']);
    expect(bubblesOf(undefined, true)).toEqual([]);
  });
});
