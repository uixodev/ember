import { useEffect, useMemo, useRef, useState } from 'react';
import { Segmented } from '../components/ui/Tabs';
import { dayKeyOf, monthGrid, shiftMonth } from './calendar';
import { addDays, notesOf, weekReview, type JournalEntry, type JournalNote, type WeekFire } from './journal';

const long = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
const short = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' });
const weekday = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'short' });
const clock = (at: number) => (at > 0 ? new Date(at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }) : '');
const hours = (m: number) => (m >= 90 ? `${Math.round(m / 60)} h` : `${m} min`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type Actions = { onAdd: (day: string, text: string) => void; onEdit: (day: string, id: string, text: string) => void; onRemove: (day: string, id: string) => void };

/** One block: a single thought. Tap it to change it. */
function Block({ note, day, onEdit, onRemove }: { note: JournalNote; day: string } & Pick<Actions, 'onEdit' | 'onRemove'>) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);
  if (editing) {
    return (
      <article className="jn-block editing">
        <textarea value={text} rows={4} maxLength={2000} autoFocus aria-label="Edit this block" onChange={(e) => setText(e.target.value)} />
        <div className="jn-actions">
          <button type="button" className="jn-btn danger" onClick={() => onRemove(day, note.id)}>Delete</button>
          <span />
          <button type="button" className="jn-btn" onClick={() => { setText(note.text); setEditing(false); }}>Cancel</button>
          <button type="button" className="jn-btn main" disabled={!text.trim()} onClick={() => { onEdit(day, note.id, text); setEditing(false); }}>Save</button>
        </div>
      </article>
    );
  }
  return (
    <article className="jn-block">
      <button type="button" className="jn-text" aria-label="Edit this block" onClick={() => { setText(note.text); setEditing(true); }}>{note.text}</button>
      {clock(note.at) && <time>{clock(note.at)}</time>}
    </article>
  );
}

/** A day: write a thought, add it as a block, write the next. */
function DayView({ day, notes, today, actions, onMove }: { day: string; notes: JournalNote[]; today: string; actions: Actions; onMove: (d: string) => void }) {
  const [draft, setDraft] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const submit = () => { if (!draft.trim()) return; actions.onAdd(day, draft); setDraft(''); box.current?.focus(); };
  const newestFirst = [...notes].reverse();
  return (
    <section className="jn-day" aria-label="Day">
      <header className="jn-nav">
        <button type="button" aria-label="Previous day" onClick={() => onMove(addDays(day, -1))}>‹</button>
        <b>{day === today ? `Today, ${short(day)}` : long(day)}</b>
        <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => onMove(addDays(day, 1))}>›</button>
      </header>
      <div className="jn-compose">
        <textarea ref={box} value={draft} rows={3} maxLength={2000} placeholder="One thought at a time…" aria-label="New thought"
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }} />
        <div className="jn-actions">
          <small>{draft.trim() ? 'Ctrl + Enter adds it' : notes.length ? plural(notes.length, 'block') + ' today' : ''}</small>
          <button type="button" className="jn-btn main" disabled={!draft.trim()} onClick={submit}>Add block</button>
        </div>
      </div>
      {newestFirst.length === 0 && <p className="jn-empty">Nothing here yet. Write the first thought above, add it, then write the next one.</p>}
      <div className="jn-list">
        {newestFirst.map((n) => <Block key={n.id} note={n} day={day} onEdit={actions.onEdit} onRemove={actions.onRemove} />)}
      </div>
    </section>
  );
}

/** The journal: blocks for each day, a calendar of the days you wrote, and a look back at a week. */
export function JournalScreen({ journal, fires, events, ash, now, onAdd, onEdit, onRemove, onClose }: {
  journal: JournalEntry[];
  fires: WeekFire[];
  events: { areaId: string; at: number; minutes: number }[];
  ash: { fireId: string; doneAt: number }[];
  now: number;
  onClose: () => void;
} & Actions) {
  const today = dayKeyOf(now);
  const [view, setView] = useState<'day' | 'calendar' | 'week'>('day');
  const [day, setDay] = useState(today);
  const [picked, setPicked] = useState(today);
  const [week, setWeek] = useState(today);
  const [month, setMonth] = useState(() => ({ year: new Date(now).getFullYear(), month: new Date(now).getMonth() }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const counts = useMemo(() => new Map(journal.map((j) => [j.day, j.notes.length])), [journal]);
  const total = useMemo(() => journal.reduce((s, j) => s + j.notes.length, 0), [journal]);
  const review = useMemo(() => weekReview(week, fires, events, ash, journal), [week, fires, events, ash, journal]);
  const open = (d: string) => { setDay(d); setView('day'); };
  const actions: Actions = { onAdd, onEdit, onRemove };
  const pickedNotes = notesOf(journal, picked);

  return (
    <div className="cl-screen tk-screen jn-screen" role="dialog" aria-label="Journal">
      <header className="cl-head">
        <div><h2>Journal</h2><p>{total === 0 ? 'One thought at a time' : `${plural(total, 'thought')} · ${plural(journal.length, 'day')}`}</p></div>
        <button type="button" className="c3-x cl-x" aria-label="Close the journal" onClick={onClose}>×</button>
      </header>
      <div className="cl-tabs"><Segmented value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'calendar', label: 'Calendar' }, { value: 'week', label: 'Week' }]} /></div>
      <div className="cl-body">
        {view === 'day' && <DayView key={day} day={day} notes={notesOf(journal, day)} today={today} actions={actions} onMove={setDay} />}

        {view === 'calendar' && (
          <section className="jn-cal" aria-label="Calendar">
            <header className="jn-nav">
              <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m.year, m.month, -1))}>‹</button>
              <b>{new Date(month.year, month.month, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</b>
              <button type="button" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m.year, m.month, 1))}>›</button>
            </header>
            <div className="jn-dow" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
            <div className="jn-grid">
              {monthGrid(month.year, month.month).flat().map((c) => {
                const n = counts.get(c.key) ?? 0;
                return (
                  <button key={c.key} type="button" disabled={c.key > today}
                    className={`jn-cell${c.inMonth ? '' : ' out'}${c.key === today ? ' today' : ''}${c.key === picked ? ' picked' : ''}${n ? ` has l${Math.min(3, n)}` : ''}`}
                    aria-label={`${long(c.key)}${n ? `, ${plural(n, 'thought')}` : ''}`} aria-pressed={c.key === picked} onClick={() => setPicked(c.key)}>
                    <span>{c.day}</span>
                    {n > 0 && <i aria-hidden="true">{n}</i>}
                  </button>
                );
              })}
            </div>
            <div className="jn-peek">
              <div className="jn-peek-head">
                <b>{picked === today ? 'Today' : long(picked)}</b>
                <button type="button" className="jn-btn main" onClick={() => open(picked)}>{pickedNotes.length ? 'Open day' : 'Write'}</button>
              </div>
              {pickedNotes.length === 0 && <p className="jn-empty">No thoughts on this day.</p>}
              {[...pickedNotes].reverse().slice(0, 4).map((n) => <p key={n.id} className="jn-mini">{n.text}</p>)}
              {pickedNotes.length > 4 && <p className="jn-more">+{pickedNotes.length - 4} more</p>}
            </div>
          </section>
        )}

        {view === 'week' && (
          <section className="jn-week" aria-label="Week">
            <header className="jn-nav">
              <button type="button" aria-label="Previous week" onClick={() => setWeek((w) => addDays(w, -7))}>‹</button>
              <b>{short(review.days[0].day)} – {short(review.days[6].day)}</b>
              <button type="button" aria-label="Next week" disabled={review.days[6].day >= today} onClick={() => setWeek((w) => addDays(w, 7))}>›</button>
            </header>
            <div className="jn-stats">
              <div><b>{review.sparks}</b><span>sparks</span></div>
              <div><b>{review.minutes ? hours(review.minutes) : '0'}</b><span>time</span></div>
              <div><b>{review.done}</b><span>tasks done</span></div>
              <div><b>{review.notes}</b><span>thoughts</span></div>
            </div>
            <div className="jn-days">
              {review.days.map((d) => (
                <button key={d.day} type="button" disabled={d.day > today} className={`jn-wday${d.day === today ? ' today' : ''}${d.notes.length ? ' has' : ''}`} onClick={() => open(d.day)}>
                  <span className="jn-wname"><b>{weekday(d.day)}</b><small>{short(d.day)}</small></span>
                  <span className="jn-wbody">
                    {d.notes.length === 0 && <em>{d.day > today ? '' : 'No thoughts'}</em>}
                    {[...d.notes].reverse().slice(0, 2).map((n) => <span key={n.id} className="jn-wnote">{n.text}</span>)}
                    {d.notes.length > 2 && <span className="jn-more">+{d.notes.length - 2} more</span>}
                  </span>
                  {d.sparks > 0 && <span className="jn-wsparks">{d.sparks}<small>{d.sparks === 1 ? 'spark' : 'sparks'}</small></span>}
                </button>
              ))}
            </div>
            {review.rows.some((r) => r.sparks > 0 || r.done > 0) && (
              <div className="jn-fires">
                <h3>By fire</h3>
                {review.rows.filter((r) => r.sparks > 0 || r.done > 0).map((r) => (
                  <div key={r.fire.id} className="jn-frow">
                    <i style={{ background: r.fire.swatch }} />
                    <span>{r.fire.name || 'Unnamed fire'}</span>
                    <small>{plural(r.sparks, 'spark')}{r.minutes ? ` · ${hours(r.minutes)}` : ''}{r.done ? ` · ${r.done} done` : ''}</small>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
