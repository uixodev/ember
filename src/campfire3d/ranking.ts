/** Ranking the fires against each other. Pure, so it can be tested. */
export interface FireRow {
  id: string;
  name: string;
  swatch: string;
  level: number;
  tier: number;
  xp: number;
  /** Heat right now, in percent (can pass 100). */
  heat: number;
  frozen: boolean;
  ruined: boolean;
}

export interface SparkStat { count: number; minutes: number; last: number | null }

export type Metric = 'level' | 'burning' | 'sparks';
export type Period = 'all' | '30d' | '7d';

export interface Ranked<T> { row: T; value: number; rank: number; share: number }

/** Sort by `value`, biggest first. Ties share a rank, and `share` is 0 to 1 against the leader (for the bars). */
export function rankBy<T>(rows: T[], valueOf: (r: T) => number, tieBreak: (r: T) => number = () => 0): Ranked<T>[] {
  const sorted = rows.map((row) => ({ row, value: valueOf(row), tie: tieBreak(row) })).sort((a, b) => b.value - a.value || b.tie - a.tie);
  const top = sorted[0]?.value ?? 0;
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((s, i) => {
    if (prev === null || s.value !== prev) rank = i + 1;
    prev = s.value;
    return { row: s.row, value: s.value, rank, share: top > 0 ? Math.max(0, s.value / top) : 0 };
  });
}

/** Count sparks per area inside a period. */
export function sparkStats(events: { areaId: string; at: number; minutes: number }[], period: Period, now: number): Map<string, SparkStat> {
  const from = period === 'all' ? 0 : now - (period === '7d' ? 7 : 30) * 86_400_000;
  const out = new Map<string, SparkStat>();
  for (const e of events) {
    if (e.at < from) continue;
    const s = out.get(e.areaId) ?? { count: 0, minutes: 0, last: null };
    s.count++;
    s.minutes += e.minutes;
    s.last = s.last === null ? e.at : Math.max(s.last, e.at);
    out.set(e.areaId, s);
  }
  return out;
}

export interface Totals { fires: number; xp: number; sparks: number; minutes: number; hottest: FireRow | null; coldest: FireRow | null }

export function totals(rows: FireRow[], stats: Map<string, SparkStat>): Totals {
  let sparks = 0, minutes = 0;
  for (const s of stats.values()) { sparks += s.count; minutes += s.minutes; }
  const live = rows.filter((r) => !r.ruined);
  return {
    fires: rows.length, xp: rows.reduce((n, r) => n + r.xp, 0), sparks, minutes,
    hottest: rows.length ? rows.reduce((a, b) => (b.heat > a.heat ? b : a)) : null,
    coldest: live.length ? live.reduce((a, b) => (b.heat < a.heat ? b : a)) : null,
  };
}
