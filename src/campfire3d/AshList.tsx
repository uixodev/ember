import { newestFirst, type Ashed } from './burning';
import { WoodPic } from './BurningPanel';
import { dayKeyOf } from './calendar';
import { STICKS, type StickKind } from './sticks';

export interface AshItem { fireId: string; fireName: string; swatch: string; item: Ashed }

const took = (a: Ashed): string => {
  const m = Math.max(0, Math.round((a.doneAt - a.at) / 60_000));
  if (m < 2) return 'in a minute';
  if (m < 90) return `in ${m} min`;
  if (m < 48 * 60) return `in ${Math.round(m / 60)} h`;
  return `in ${Math.round(m / 1440)} days`;
};

function dayName(t: number, now: number): string {
  const k = dayKeyOf(t);
  if (k === dayKeyOf(now)) return 'Today';
  if (k === dayKeyOf(now - 86_400_000)) return 'Yesterday';
  return new Date(t).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
}

/** What has burned down, newest first, grouped by the day it was finished. */
export function AshList({ items, icons, now, showFire, onRelight }: {
  items: AshItem[];
  icons: Partial<Record<StickKind, string>>;
  now: number;
  showFire: boolean;
  onRelight: (fireId: string, id: string) => void;
}) {
  const sorted = newestFirst(items.map((i) => ({ ...i, doneAt: i.item.doneAt })));
  const groups: { label: string; rows: typeof sorted }[] = [];
  for (const r of sorted) {
    const label = dayName(r.doneAt, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.rows.push(r); else groups.push({ label, rows: [r] });
  }
  if (groups.length === 0) return <p className="cl-note">No ash yet. When you tick a task done, it burns down and stays here as history.</p>;
  return (
    <>
      {groups.map((g) => (
        <section key={g.label} className="tk-group" aria-label={g.label}>
          <h3>{g.label}</h3>
          <ul>
            {g.rows.map((r) => (
              <li key={`${r.fireId}${r.item.id}`} className="tk-row ash-row">
                <WoodPic kind={r.item.kind} icons={icons} />
                <span className="tk-main">
                  <b>{r.item.note || STICKS[r.item.kind].name}</b>
                  <span className="tk-meta">
                    {showFire && <><i className="tk-dot" style={{ background: r.swatch }} aria-hidden="true" />{r.fireName || 'Unnamed fire'} · </>}
                    {new Date(r.doneAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })} · burned {took(r.item)}
                  </span>
                </span>
                <button type="button" className="ash-again" aria-label={`Light again: ${r.item.note || 'task'}`} onClick={() => onRelight(r.fireId, r.item.id)}>Light again</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
