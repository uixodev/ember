import { sinceText, type Burning } from './burning';
import { STICKS } from './sticks';
import { WOOD_XP } from './mastery';

/** The tasks burning in one fire. Tick one when you have finished it. */
export function BurningPanel({ fireName, tasks, now, onDone, onClose }: { fireName: string; tasks: Burning[]; now: number; onDone: (id: string) => void; onClose: () => void }) {
  return (
    <section className="c3-panel" aria-label={`Tasks burning in ${fireName}`}>
      <div className="c3-panel-head"><b>Burning in {fireName || 'this fire'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></div>
      {tasks.length === 0 ? (
        <span className="camp-size-note">Nothing is burning here. When you feed this fire, choose “In progress”: the wood stays in the fire until you tick the task done.</span>
      ) : (
        <ul className="bn-list">
          {[...tasks].reverse().map((t) => (
            <li key={t.id} className="bn-row">
              <button type="button" role="checkbox" aria-checked="false" className="bn-box" aria-label={`Mark done: ${t.note || STICKS[t.kind].name}`} onClick={() => onDone(t.id)}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
              </button>
              <span className="bn-text"><b>{t.note || 'No description'}</b><small>{STICKS[t.kind].name} · burning for {sinceText(t.at, now)} · done pays +{WOOD_XP[t.kind]} XP</small></span>
            </li>
          ))}
        </ul>
      )}
      {tasks.length > 0 && <span className="camp-size-note">Tick the box when it is done: the log burns up and you get the reward.</span>}
    </section>
  );
}
