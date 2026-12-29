import { describe, expect, it } from 'vitest';
import { conditionsAt, seasonOf, skyAt, skyGradient, sunTimes } from './atmosphere';
import { Companion, moodFor } from './companion';

const at = (iso: string) => new Date(iso);

describe('sky', () => {
  it('is bright at noon and dark at 2am', () => {
    expect(skyAt(at('2026-06-21T12:00:00')).night).toBeLessThan(0.01);
    expect(skyAt(at('2026-06-21T02:00:00')).night).toBeGreaterThan(0.99);
    expect(skyAt(at('2026-12-21T23:30:00')).phase).toBe('night');
  });
  it('has long summer days and short winter days', () => {
    const s = sunTimes(at('2026-06-21T12:00:00')), w = sunTimes(at('2026-12-21T12:00:00'));
    expect(s.sunset - s.sunrise).toBeGreaterThan(15);
    expect(w.sunset - w.sunrise).toBeLessThan(9);
  });
  it('glows at sunset and not at noon', () => {
    const { sunset } = sunTimes(at('2026-03-20T12:00:00'));
    const d = new Date(2026, 2, 20, Math.floor(sunset), Math.round((sunset % 1) * 60));
    expect(skyAt(d).glow).toBeGreaterThan(0.9);
    expect(skyAt(at('2026-03-20T12:30:00')).glow).toBeLessThan(0.1);
  });
  it('moves smoothly from day to night', () => {
    let prev = skyAt(new Date(2026, 5, 21, 19, 0)).night;
    for (let m = 1; m <= 180; m++) { const n = skyAt(new Date(2026, 5, 21, 19, m)).night; expect(Math.abs(n - prev)).toBeLessThan(0.05); prev = n; }
  });
  it('builds a background for every sky', () => {
    for (const night of [0, 0.5, 1]) for (const glow of [0, 1]) expect(skyGradient({ night, glow }, 0.5)).toMatch(/^radial-gradient\(.*rgb\(\d+ \d+ \d+\)/);
  });
});

describe('seasons and weather', () => {
  it('finds the season by month', () => {
    expect(seasonOf(at('2026-01-15T12:00:00'))).toBe('winter');
    expect(seasonOf(at('2026-04-15T12:00:00'))).toBe('spring');
    expect(seasonOf(at('2026-07-15T12:00:00'))).toBe('summer');
    expect(seasonOf(at('2026-10-15T12:00:00'))).toBe('autumn');
  });
  it('is the same for the same moment and changes over days', () => {
    const d = at('2026-11-03T10:00:00');
    expect(conditionsAt(d)).toEqual(conditionsAt(d));
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) seen.add(conditionsAt(new Date(2026, 10, 1 + (i % 28), (i * 3) % 24)).weather);
    expect(seen.size).toBeGreaterThan(1);
  });
  it('never snows in summer and never rains snow-free winters into leaves', () => {
    for (let i = 0; i < 200; i++) expect(conditionsAt(new Date(2026, 6, 1 + (i % 28), (i * 3) % 24)).weather).not.toBe('snow');
    expect(conditionsAt(at('2026-10-10T10:00:00'), 'clear').leaves).toBe(true);
    expect(conditionsAt(at('2026-10-10T10:00:00'), 'snow').leaves).toBe(false);
    expect(conditionsAt(at('2026-07-10T10:00:00'), 'clear').leaves).toBe(false);
  });
  it('obeys a chosen weather', () => {
    expect(conditionsAt(at('2026-07-10T10:00:00'), 'snow').weather).toBe('snow');
    expect(conditionsAt(at('2026-07-10T10:00:00'), 'rain').intensity).toBeGreaterThanOrEqual(0.7);
  });
});

describe('companion', () => {
  const fires = [{ id: 'a', x: -4, z: 0, heat: 90 }, { id: 'b', x: 4, z: 0, heat: 5 }];
  it('reads mood from heat', () => { expect([moodFor(90), moodFor(50), moodFor(5)]).toEqual(['happy', 'calm', 'sad']); });
  it('walks to a fire and stops there', () => {
    const c = new Companion();
    c.update(0.1, fires, () => 0.9);
    c.cheer('b');
    for (let i = 0; i < 400 && c.target; i++) c.update(0.05, fires, () => 0.9);
    expect(c.target).toBeNull();
    expect(Math.hypot(c.x - 4, c.z)).toBeLessThan(2.1);
  });
  it('runs to a fire that was just fed and is happy about it', () => {
    const c = new Companion();
    c.update(0.1, fires);
    c.cheer('a');
    expect(c.joy).toBe(1);
    c.update(0.05, fires);
    expect(c.target).toBe('a');
    expect(c.walking).toBe(true);
    expect(c.mood).toBe('happy');
  });
  it('is sad at a cold fire', () => {
    const c = new Companion();
    c.update(0.1, fires);
    c.cheer('b');
    c.update(0.05, fires);
    expect(c.mood).toBe('sad');
  });
  it('does nothing with no fires and skips wrecked ones', () => {
    const c = new Companion();
    expect(() => c.update(0.1, [])).not.toThrow();
    c.update(0.1, [{ id: 'x', x: 0, z: 0, heat: 0, ruined: true }]);
    expect(c.walking).toBe(false);
  });
  it('wanders on its own', () => {
    const c = new Companion();
    const start = { x: 0, z: 0 };
    for (let i = 0; i < 2400; i++) { c.update(0.05, fires); if (i === 0) { start.x = c.x; start.z = c.z; } }
    expect(Math.hypot(c.x - start.x, c.z - start.z)).toBeGreaterThan(1);
  });
});
