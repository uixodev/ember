import { useState } from 'react';
import { MAX_GOALS, MAX_GOAL_TITLE, MAX_TASK_LENGTH, newGoal, patchGoal, progressOf, setTask, todayOf, type Goal } from './todo';

/** The goals of one fire. Each goal opens to its own three tasks for the day. */
export function GoalsPanel({ fireName, goals, now, onChange, onClose, onTick }: {
  fireName: string;
  goals: Goal[];
  now: Date;
  onChange: (goals: Goal[]) => void;
  onClose: () => void;
  /** Tick or un-tick a task. The parent pays the reward. */
  onTick: (goalId: string, index: number) => void;
}) {
  const open0 = goals.find((g) => !g.reached)?.id ?? null;
  const [open, setOpen] = useState<string | null>(open0);
  const [confirm, setConfirm] = useState<string | null>(null);
  const sorted = [...goals.filter((g) => !g.reached), ...goals.filter((g) => g.reached)];

  const add = () => {
    const g = newGoal('');
    onChange([...goals, g]);
    setOpen(g.id);
    window.setTimeout(() => document.getElementById(`gl-title-${g.id}`)?.focus(), 60);
  };

  return (
    <section className="c3-panel" aria-label={`Goals for ${fireName}`}>
      <div className="c3-panel-head"><b>Goals · {fireName || 'this fire'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></div>
      {goals.length === 0 && <span className="camp-size-note">What are you working towards here? Add a goal, then give it up to 3 small tasks for each day.</span>}
      <ul className="gl-list">
        {sorted.map((g) => {
          const isOpen = open === g.id;
          const list = todayOf(g.todo, now);
          const pr = progressOf(g.todo, now);
          return (
            <li key={g.id} className={`gl-goal${g.reached ? ' reached' : ''}${isOpen ? ' open' : ''}`}>
              <div className="gl-head">
                <button type="button" className="gl-reach" role="checkbox" aria-checked={!!g.reached} aria-label={g.reached ? `${g.title || 'Goal'}: reached. Tap to reopen it` : `Mark ${g.title || 'this goal'} as reached`} onClick={() => onChange(patchGoal(goals, g.id, { reached: g.reached ? undefined : true }))}>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
                </button>
                <input id={`gl-title-${g.id}`} className="gl-title" value={g.title} maxLength={MAX_GOAL_TITLE} placeholder="Name your goal" aria-label="Goal" onFocus={() => setOpen(g.id)} onChange={(e) => onChange(patchGoal(goals, g.id, { title: e.target.value }))} />
                {!g.reached && <span className="gl-count" aria-label={`${pr.done} of ${pr.set || 3} tasks done today`}>{pr.done}/{pr.set || 3}</span>}
                <button type="button" className="gl-fold" aria-expanded={isOpen} aria-label={isOpen ? 'Hide tasks' : 'Show tasks'} onClick={() => setOpen(isOpen ? null : g.id)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: isOpen ? 'rotate(180deg)' : undefined }}><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
                </button>
              </div>
              {isOpen && (
                <div className="gl-body">
                  <ul className="td-list">
                    {list.tasks.map((text, i) => (
                      <li key={i} className={`td-row${list.done[i] ? ' done' : ''}`}>
                        <button type="button" role="checkbox" aria-checked={list.done[i]} aria-label={text.trim() ? `Done: ${text}` : `Task ${i + 1}: write it first`} disabled={text.trim() === '' || !!g.reached} className="td-box"
                          onClick={() => onTick(g.id, i)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
                        </button>
                        <input className="td-input" value={text} maxLength={MAX_TASK_LENGTH} placeholder={`Task ${i + 1} for today`} aria-label={`Task ${i + 1}`} onChange={(e) => onChange(patchGoal(goals, g.id, { todo: setTask(g.todo, i, e.target.value, now) }))} />
                      </li>
                    ))}
                  </ul>
                  <div className="gl-foot">
                    <span className="camp-size-note">{pr.set === 0 ? 'Up to 3 tasks. They come back unticked every day.' : 'Ticks clear at midnight; the tasks stay.'}</span>
                    {confirm === g.id
                      ? <span className="gl-sure"><button type="button" className="c3-pill danger" onClick={() => { onChange(goals.filter((x) => x.id !== g.id)); setConfirm(null); setOpen(null); }}>Delete it</button><button type="button" className="c3-pill" onClick={() => setConfirm(null)}>Keep</button></span>
                      : <button type="button" className="c3-linkbtn" onClick={() => setConfirm(g.id)}>Delete goal</button>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="c3-act primary gl-add" disabled={goals.length >= MAX_GOALS} onClick={add}>{goals.length >= MAX_GOALS ? `${MAX_GOALS} goals is the limit` : 'Add a goal'}</button>
    </section>
  );
}
