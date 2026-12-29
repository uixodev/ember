import { useState } from 'react';
import { goalProgress, todayOf, type Goal } from './todo';

/** Today's tasks for the chosen fire, floating over the campfires. Tap a box to tick it and earn the reward. */
export function TodayCard({ goals, now, onTick, onOpenGoals }: { goals: Goal[]; now: Date; onTick: (goalId: string, index: number) => void; onOpenGoals: () => void }) {
  const [open, setOpen] = useState(() => { try { const v = window.localStorage.getItem('ember:todaycard'); return v ? v === 'open' : window.matchMedia('(min-width: 900px)').matches; } catch { return false; } });
  const flip = () => setOpen((o) => { const n = !o; try { window.localStorage.setItem('ember:todaycard', n ? 'open' : 'closed'); } catch { /* it just will not be remembered */ } return n; });
  const live = goals.filter((g) => !g.reached && todayOf(g.todo, now).tasks.some((t) => t.trim() !== ''));
  if (live.length === 0) {
    // nothing set yet: show the way in
    return <button type="button" className="tc tc-add" onClick={onOpenGoals}><span className="tc-tick" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" /></svg></span><b>Add today's tasks</b></button>;
  }
  const pr = goalProgress(live, now);
  const all = pr.set > 0 && pr.done === pr.set;
  return (
    <aside className={`tc${open ? ' open' : ''}${all ? ' all' : ''}`} aria-label="Today's tasks">
      <button type="button" className="tc-head" aria-expanded={open} onClick={flip}>
        <span className="tc-tick" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg></span>
        <b>{all ? 'All done today' : 'Today'}</b>
        <span className="tc-n">{pr.done}/{pr.set}</span>
      </button>
      {open && (
        <div className="tc-body">
          {live.map((g) => {
            const list = todayOf(g.todo, now);
            return (
              <div key={g.id} className="tc-goal">
                <button type="button" className="tc-title" onClick={onOpenGoals} aria-label={`Edit goal ${g.title || ''}`}>{g.title || 'Goal'}</button>
                {list.tasks.map((text, i) => text.trim() === '' ? null : (
                  <button key={i} type="button" role="checkbox" aria-checked={list.done[i]} className={`tc-task${list.done[i] ? ' done' : ''}`} onClick={() => onTick(g.id, i)}>
                    <span className="tc-box" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg></span>
                    <span className="tc-text">{text}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
