import { describe, expect, it } from 'vitest';
import { GEM_SHAPE, gemOutline } from './gemShapes';
import { PALETTE_IDS } from './palettes';

describe('gem cuts', () => {
  it('gives every colour its own shape', () => {
    expect(Object.keys(GEM_SHAPE).sort()).toEqual([...PALETTE_IDS].sort());
    const ids = PALETTE_IDS.map((c) => GEM_SHAPE[c]);
    expect(new Set(ids).size).toBe(PALETTE_IDS.length);
  });
  it('outlines are real, closed shapes inside the box', () => {
    for (const c of PALETTE_IDS) {
      const o = gemOutline(c);
      expect(o.length).toBeGreaterThanOrEqual(3);
      for (const [x, y] of o) { expect(Math.abs(x)).toBeLessThanOrEqual(1.0001); expect(Math.abs(y)).toBeLessThanOrEqual(1.0001); expect(Number.isFinite(x + y)).toBe(true); }
      // area is not zero (the shoelace formula)
      let a = 0; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; a += p[0] * q[1] - q[0] * p[1]; }
      expect(Math.abs(a) / 2).toBeGreaterThan(0.15);
    }
  });
});
