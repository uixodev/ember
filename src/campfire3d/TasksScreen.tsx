import { useEffect, useMemo, useState } from 'react';
import { Segmented } from '../components/ui/Tabs';
import { byDeadline, daysLeft, dueText, sinceText, type Burning } from './burning';
import { dayKeyOf, monthGrid, shiftMonth } from './calendar';
import { STICKS, type StickKind } from './sticks';
import { WoodPic } from './BurningPanel';
import { TaskEditor } from './TaskEditor';
import { AshList, type AshItem } from './AshList';

export interface TaskRow { fireId: string; fireName: string; swatch: string; frozen?: boolean; task: Burning }

/** Every task in progress, from every fire: as a list, or on a calendar by deadline. */
export function TasksScreen({ rows, ashRows, onRelight, icons, now, onDone, onChange, onOpen, onClose }: {
  rows: TaskRow[];
  ashRows: AshItem[];
  onRelight: (fireId: string, id: string) => void;
  icons: Partial<Record<StickKind, string>>;
  now: number;
  onDone: (fireId: string, id: string) => void;
  onChange: (fireId: string, id: string, patch: { note: string; due: string | undefined }) => void;
  onOpen: (fireId: string) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<'list' | 'calendar' | 'ash'>('list');
  const [fire, setFire] = useState<string | null>(null);
  const [month, setMonth] = useState(() => ({ year: new Date(now).getFullYear(), month: new Date(now).getMonth() }));
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ fireId: string; id: string } | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const today = dayKeyOf(now);
  const fires = [...new Map([...rows, ...ashRows].map((r) => [r.fireId, r])).values()];
  const mine = rows.filter((r) => fire === null || r.fireId === fire);
  const perDay = useMemo(() => { const m = new Map<string, TaskRow[]>(); for (const r of mine) if (r.task.due) { const l = m.get(r.task.due); if (l) l.push(r); else m.set(r.task.due, [r]); } return m; }, [mine]);

  // the list: overdue, today, soon, later, and the ones without a deadline
  const sorted = byDeadline(mine);
  const groups: { label: string; rows: TaskRow[] }[] = [];
  const push = (label: string, r: TaskRow) => { const g = groups.find((x) => x.label === label); if (g) g.rows.push(r); else groups.push({ label, rows: [r] }); };
  for (const r of sorted) {
    const d = r.task.due;
    if (!d) push('No deadline', r);
    else { const n = daysLeft(d, today); push(n < 0 ? 'Overdue' : n === 0 ? 'Today' : n <= 7 ? 'This week' : 'Later', r); }
  }
  const dayRows = picked ? byDeadline(perDay.get(picked) ?? []) : [];

  const row = (r: TaskRow) => {
    const d = r.task.due;
    const late = d ? daysLeft(d, today) < 0 : false;
    return (
      <li key={`${r.fireId}${r.task.id}`} className="tk-row">
        <button type="button" role="checkbox" aria-checked="false" className="bn-box" disabled={r.frozen} aria-label={`Mark done: ${r.task.note || STICKS[r.task.kind].name}`} onClick={() => onDone(r.fireId, r.task.id)}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
        </button>
        <button type="button" className="tk-main" onClick={() => setEditing({ fireId: r.fireId, id: r.task.id })} aria-label={`Edit: ${r.task.note || 'task'}`}>
          <b>{r.task.note || 'No description'}</b>
          <span className="tk-meta">
            <i className="tk-dot" style={{ background: r.swatch }} aria-hidden="true" />{r.fireName || 'Unnamed fire'}
            {d && <em className={late ? 'late' : ''}> · {dueText(d, today)}</em>}
            <small> · in the fire for {sinceText(r.task.at, now)}</small>
          </span>
        </button>
        <WoodPic kind={r.task.kind} icons={icons} />
      </li>
    );
  };

  return (
    <div className="cl-screen tk-screen" role="dialog" aria-label="Tasks">
      <header className="cl-head">
        <div>
          <h2>Tasks</h2>
          <p>{rows.length === 0 ? 'Nothing burning right now' : `${rows.length} in progress · ${fires.length} ${fires.length === 1 ? 'fire' : 'fires'}`}</p>
        </div>
        <button type="button" className="c3-x cl-x" aria-label="Close the tasks" onClick={onClose}>×</button>
      </header>
      {rows.length === 0 && ashRows.length === 0 ? (
        <div className="cl-body"><p className="cl-note">No tasks yet. Feed a fire and choose “In progress”: the wood stays in the fire and the task shows up here.</p></div>
      ) : (
        <>
          <div className="cl-tabs"><Segmented value={view} onChange={(v) => { setView(v); setPicked(null); }} options={[{ value: 'list', label: 'List' }, { value: 'calendar', label: 'Calendar' }, { value: 'ash', label: `Ash · ${ashRows.length}` }]} /></div>
          {fires.length > 1 && (
            <div className="tk-filter" role="radiogroup" aria-label="Show tasks of">
              <button type="button" role="radio" aria-checked={fire === null} className={`tk-chip${fire === null ? ' on' : ''}`} onClick={() => setFire(null)}>All</button>
              {fires.map((f) => (
                <button key={f.fireId} type="button" role="radio" aria-checked={fire === f.fireId} className={`tk-chip${fire === f.fireId ? ' on' : ''}`} onClick={() => setFire((cur) => (cur === f.fireId ? null : f.fireId))}>
                  <i style={{ background: f.swatch }} />{f.fireName || 'Unnamed'}
                </button>
              ))}
            </div>
          )}
          <div className="cl-body">
            {view === 'ash' ? (
              <AshList items={ashRows.filter((r) => fire === null || r.fireId === fire)} icons={icons} now={now} showFire onRelight={onRelight} />
            ) : view === 'list' ? (
              groups.map((g) => (
                <section key={g.label} className="tk-group" aria-label={g.label}>
                  <h3 className={g.label === 'Overdue' ? 'late' : ''}>{g.label}</h3>
                  <ul>{g.rows.map(row)}</ul>
                </section>
              ))
            ) : (
              <>
                <section className="tk-cal" aria-label="Calendar">
                  <header>
                    <button type="button" aria-label="Previous month" onClick={() => { setMonth((m) => shiftMonth(m.year, m.month, -1)); setPicked(null); }}>‹</button>
                    <b>{new Date(month.year, month.month, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</b>
                    <button type="button" aria-label="Next month" onClick={() => { setMonth((m) => shiftMonth(m.year, m.month, 1)); setPicked(null); }}>›</button>
                  </header>
                  <div className="tk-week" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
                  <div className="tk-grid">
                    {monthGrid(month.year, month.month).flat().map((c) => {
                      const list = perDay.get(c.key) ?? [];
                      const colors = [...new Set(list.map((r) => r.swatch))].slice(0, 3);
                      return (
                        <button key={c.key} type="button" className={`tk-day${c.inMonth ? '' : ' out'}${c.key === today ? ' today' : ''}${picked === c.key ? ' on' : ''}${list.length ? ' has' : ''}${list.length && c.key < today ? ' late' : ''}`}
                          aria-pressed={picked === c.key} aria-label={`${c.key}, ${list.length} ${list.length === 1 ? 'task' : 'tasks'}`} onClick={() => setPicked((p) => (p === c.key ? null : c.key))}>
                          <span>{c.day}</span>
                          <span className="tk-dots" aria-hidden="true">{colors.map((col) => <i key={col} style={{ background: col }} />)}</span>
                          {list.length > 1 && <em>{list.length}</em>}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <p className="cl-note">{picked ? `${new Date(`${picked}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}: ${dayRows.length} ${dayRows.length === 1 ? 'task' : 'tasks'}` : 'Tap a day to see what is due.'}</p>
                {picked && <ul className="tk-list">{dayRows.map(row)}</ul>}
                {mine.some((r) => !r.task.due) && <p className="cl-note">{mine.filter((r) => !r.task.due).length} without a deadline are only in the list.</p>}
              </>
            )}
          </div>
        </>
      )}
      {(() => {
        const e = editing && rows.find((r) => r.fireId === editing.fireId && r.task.id === editing.id);
        return e ? <TaskEditor task={e.task} fireName={e.fireName} now={now} onSave={(patch) => { onChange(e.fireId, e.task.id, patch); setEditing(null); }} onOpenFire={() => onOpen(e.fireId)} onClose={() => setEditing(null)} /> : null;
      })()}
    </div>
  );
}
