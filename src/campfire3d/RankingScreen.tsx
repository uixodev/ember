import { useEffect, useMemo, useState } from 'react';
import { Segmented } from '../components/ui/Tabs';
import { Shield } from './Shield';
import { rankBy, sparkStats, totals, type FireRow, type Metric, type Period } from './ranking';
import type { Tier } from './mastery';

const MEDAL = ['#F2B21E', '#C8D2E0', '#D9975B'];

/** How your fires compare: by level, by how hot they burn, and by how much you feed them. */
export function RankingScreen({ rows, events, now, onPick, onClose }: {
  rows: FireRow[];
  events: { areaId: string; at: number; minutes: number }[];
  now: number;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [metric, setMetric] = useState<Metric>('level');
  const [period, setPeriod] = useState<Period>('all');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stats = useMemo(() => sparkStats(events, period, now), [events, period, now]);
  const allStats = useMemo(() => sparkStats(events, 'all', now), [events, now]);
  const sum = totals(rows, allStats);
  const ranked = useMemo(() => {
    if (metric === 'level') return rankBy(rows, (r) => r.xp);
    if (metric === 'burning') return rankBy(rows, (r) => r.heat, (r) => r.xp);
    return rankBy(rows, (r) => stats.get(r.id)?.count ?? 0, (r) => r.xp);
  }, [rows, stats, metric]);

  const valueText = (r: FireRow, value: number): string => {
    if (metric === 'level') return `${value.toLocaleString('en')} XP`;
    if (metric === 'burning') return r.ruined ? 'Ruined' : r.frozen ? `Frozen · ${Math.round(value)}%` : `${Math.round(value)}%`;
    const s = stats.get(r.id);
    return `${value} ${value === 1 ? 'spark' : 'sparks'}${s && s.minutes ? ` · ${s.minutes >= 90 ? `${Math.round(s.minutes / 60)} h` : `${s.minutes} min`}` : ''}`;
  };

  return (
    <div className="cl-screen rk-screen" role="dialog" aria-label="Ranking">
      <header className="cl-head">
        <div>
          <h2>Ranking</h2>
          <p>{sum.fires} {sum.fires === 1 ? 'fire' : 'fires'} · {sum.xp.toLocaleString('en')} XP · {sum.sparks} sparks</p>
        </div>
        <button type="button" className="c3-x cl-x" aria-label="Close the ranking" onClick={onClose}>×</button>
      </header>

      {rows.length === 0 ? (
        <div className="cl-body"><p className="cl-note">No fires yet. Add one and feed it to see how they compare.</p></div>
      ) : (
        <>
          <div className="cl-tabs"><Segmented value={metric} onChange={setMetric} options={[{ value: 'level', label: 'Level' }, { value: 'burning', label: 'Burning' }, { value: 'sparks', label: 'Sparks' }]} /></div>
          <div className="cl-body">
            <section className="rk-top" aria-label="Highlights">
              {sum.hottest && <button type="button" className="rk-card" onClick={() => onPick(sum.hottest!.id)}><span>Burning most</span><b>{sum.hottest.name || 'Unnamed'}</b><i>{Math.round(sum.hottest.heat)}%</i></button>}
              {ranked[0] && metric !== 'burning' && <button type="button" className="rk-card" onClick={() => onPick(ranked[0].row.id)}><span>{metric === 'level' ? 'Highest level' : 'Fed the most'}</span><b>{ranked[0].row.name || 'Unnamed'}</b><i>{metric === 'level' ? `Level ${ranked[0].row.level}` : valueText(ranked[0].row, ranked[0].value)}</i></button>}
              {sum.coldest && sum.coldest.id !== sum.hottest?.id && <button type="button" className="rk-card" onClick={() => onPick(sum.coldest!.id)}><span>Needs wood</span><b>{sum.coldest.name || 'Unnamed'}</b><i>{Math.round(sum.coldest.heat)}%</i></button>}
            </section>

            {metric === 'sparks' && (
              <div className="rk-period" role="radiogroup" aria-label="Period">
                {([['all', 'All time'], ['30d', '30 days'], ['7d', '7 days']] as const).map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={period === id} className={`rk-chip${period === id ? ' on' : ''}`} onClick={() => setPeriod(id)}>{label}</button>
                ))}
              </div>
            )}

            <ol className="rk-list">
              {ranked.map(({ row, value, rank, share }) => (
                <li key={row.id}>
                  <button type="button" className="rk-row" onClick={() => onPick(row.id)} aria-label={`${rank}. ${row.name || 'Unnamed'}, ${valueText(row, value)}. Open this fire`}>
                    <span className={`rk-rank${rank <= 3 ? ' medal' : ''}`} style={rank <= 3 ? { background: MEDAL[rank - 1] } : undefined}>{rank}</span>
                    <span className="rk-dot" style={{ background: row.swatch }} aria-hidden="true" />
                    <span className="rk-main">
                      <span className="rk-name">{row.name || 'Unnamed'}</span>
                      <span className="rk-bar" aria-hidden="true"><i style={{ width: `${Math.max(share > 0 ? 3 : 0, share * 100)}%`, background: row.swatch }} /></span>
                    </span>
                    <span className="rk-shield"><Shield level={row.level} tier={row.tier as Tier} size={24} /></span>
                    <span className="rk-val">{valueText(row, value)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </div>
  );
}
