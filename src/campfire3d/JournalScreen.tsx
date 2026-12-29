import { useEffect, useMemo, useRef, useState } from 'react';
import { Segmented } from '../components/ui/Tabs';
import { dayKeyOf, monthGrid, shiftMonth } from './calendar';
import { addDays, entryFor, weekReview, type JournalEntry, type WeekFire } from './journal';

type Patch = { well: string; hard: string; fires: string[] };
const long = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
const short = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' });
const hours = (m: number) => (m >= 90 ? `${Math.round(m / 60)} h` : `${m} min`);

/** One day in the journal: what went well, what got in the way, and which fires it was about. It saves as you type. */
function DayEditor({ day, entry, fires, today, onSave, onMove }: { day: string; entry?: JournalEntry; fires: WeekFire[]; today: string; onSave: (p: Patch) => void; onMove: (d: string) => void }) {
  const [well, setWell] = useState(entry?.well ?? '');
  const [hard, setHard] = useState(entry?.hard ?? '');
  const [tags, setTags] = useState<string[]>(entry?.fires ?? []);
  const [state, setState] = useState<'saved' | 'typing'>('saved');
  const dirty = useRef<Patch | null>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const flush = () => { if (dirty.current) { save.current(dirty.current); dirty.current = null; setState('saved'); } };
  const change = (p: Patch) => { dirty.current = p; setState('typing'); };
  useEffect(() => {
    if (!dirty.current) return;
    const t = window.setTimeout(flush, 700);
    return () => window.clearTimeout(t);
  });
  // a pending change is written when the screen closes or the day changes
  useEffect(() => () => { if (dirty.current) save.current(dirty.current); }, []);

  const toggle = (id: string) => { const next = tags.includes(id) ? tags.filter((t) => t !== id) : [...tags, id]; setTags(next); change({ well, hard, fires: next }); };
  return (
    <section className="jr-day" aria-label="Day">
      <header className="jr-nav">
        <button type="button" aria-label="Previous day" onClick={() => { flush(); onMove(addDays(day, -1)); }}>‹</button>
        <b>{day === today ? `Today, ${short(day)}` : long(day)}</b>
        <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => { flush(); onMove(addDays(day, 1)); }}>›</button>
      </header>
      <label className="jr-field"><span>What went well</span>
        <textarea value={well} rows={4} maxLength={1000} placeholder="Finished the intro, kept the kitchen clean…" onChange={(e) => { setWell(e.target.value); change({ well: e.target.value, hard, fires: tags }); }} />
      </label>
      <label className="jr-field"><span>What got in the way</span>
        <textarea value={hard} rows={4} maxLength={1000} placeholder="Too tired, phone, meetings…" onChange={(e) => { setHard(e.target.value); change({ well, hard: e.target.value, fires: tags }); }} />
      </label>
      {fires.length > 0 && (
        <div className="jr-field"><span>About these fires</span>
          <div className="jr-tags" role="group" aria-label="Fires this day was about">
            {fires.map((f) => <button key={f.id} type="button" className={`tk-chip${tags.includes(f.id) ? ' on' : ''}`} aria-pressed={tags.includes(f.id)} onClick={() => toggle(f.id)}><i style={{ background: f.swatch }} />{f.name || 'Unnamed'}</button>)}
          </div>
        </div>
      )}
      <p className="jr-state" aria-live="polite">{state === 'saved' ? (well.trim() || hard.trim() ? 'Saved' : 'Write a line to keep this day') : 'Saving…'}</p>
    </section>
  );
}

/** The journal: write a day, see the days you wrote on a calendar, and look back at a week fire by fire. */
export function JournalScreen({ journal, fires, events, ash, now, onSave, onClose }: {
  journal: JournalEntry[];
  fires: WeekFire[];
  events: { areaId: string; at: number; minutes: number }[];
  ash: { fireId: string; doneAt: number }[];
  now: number;
  onSave: (day: string, patch: Patch) => void;
  onClose: () => void;
}) {
  const today = dayKeyOf(now);
  const [view, setView] = useState<'day' | 'calendar' | 'week'>('day');
  const [day, setDay] = useState(today);
  const [week, setWeek] = useState(today);
  const [month, setMonth] = useState(() => ({ year: new Date(now).getFullYear(), month: new Date(now).getMonth() }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const written = useMemo(() => new Set(journal.map((j) => j.day)), [journal]);
  const review = useMemo(() => weekReview(week, fires, events, ash, journal), [week, fires, events, ash, journal]);
  const nameOf = (id: string) => fires.find((f) => f.id === id);

  return (
    <div className="cl-screen tk-screen" role="dialog" aria-label="Journal">
      <header className="cl-head">
        <div><h2>Journal</h2><p>{journal.length === 0 ? 'A few lines a day' : `${journal.length} ${journal.length === 1 ? 'day' : 'days'} written`}</p></div>
        <button type="button" className="c3-x cl-x" aria-label="Close the journal" onClick={onClose}>×</button>
      </header>
      <div className="cl-tabs"><Segmented value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'calendar', label: 'Calendar' }, { value: 'week', label: 'Week' }]} /></div>
      <div className="cl-body">
        {view === 'day' && <DayEditor key={day} day={day} entry={entryFor(journal, day)} fires={fires} today={today} onSave={(p) => onSave(day, p)} onMove={setDay} />}

        {view === 'calendar' && (
          <section className="tk-cal" aria-label="Calendar">
            <header>
              <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m.year, m.month, -1))}>‹</button>
              <b>{new Date(month.year, month.month, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</b>
              <button type="button" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m.year, m.month, 1))}>›</button>
            </header>
            <div className="tk-week" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
            <div className="tk-grid">
              {monthGrid(month.year, month.month).flat().map((c) => (
                <button key={c.key} type="button" disabled={c.key > today} className={`tk-day${c.inMonth ? '' : ' out'}${c.key === today ? ' today' : ''}${written.has(c.key) ? ' has' : ''}`}
                  aria-label={`${c.key}${written.has(c.key) ? ', written' : ''}`} onClick={() => { setDay(c.key); setView('day'); }}>
                  <span>{c.day}</span>
                  <span className="tk-dots" aria-hidden="true">{written.has(c.key) && <i style={{ background: '#fff' }} />}</span>
                </button>
              ))}
            </div>
            <p className="cl-note">A dot marks a day you wrote. Tap a day to read or write it.</p>
          </section>
        )}

        {view === 'week' && (
          <section className="jr-week" aria-label="Week">
            <header className="jr-nav">
              <button type="button" aria-label="Previous week" onClick={() => setWeek((w) => addDays(w, -7))}>‹</button>
              <b>{short(review.days[0])} – {short(review.days[6])}</b>
              <button type="button" aria-label="Next week" disabled={review.days[6] >= today} onClick={() => setWeek((w) => addDays(w, 7))}>›</button>
            </header>
            <p className="jr-total">{review.sparks} {review.sparks === 1 ? 'spark' : 'sparks'}{review.minutes ? ` · ${hours(review.minutes)}` : ''} · {review.done} {review.done === 1 ? 'task' : 'tasks'} done · {review.written.length} {review.written.length === 1 ? 'day' : 'days'} written</p>
            <div className="jr-daysrow" aria-hidden="true">{review.days.map((d) => <span key={d} className={written.has(d) ? 'on' : ''}>{new Date(`${d}T12:00`).toLocaleDateString('en', { weekday: 'narrow' })}</span>)}</div>
            {review.rows.length === 0 && <p className="cl-note">No fires yet.</p>}
            {review.rows.filter((r) => r.sparks > 0 || r.done > 0 || r.notes.length > 0).map((r) => (
              <article key={r.fire.id} className="jr-fire">
                <h3><i style={{ background: r.fire.swatch }} />{r.fire.name || 'Unnamed fire'}</h3>
                <p>{r.sparks} {r.sparks === 1 ? 'spark' : 'sparks'}{r.minutes ? ` · ${hours(r.minutes)}` : ''} · {r.done} {r.done === 1 ? 'task' : 'tasks'} done</p>
                {r.notes.map((n) => (
                  <button key={n.day} type="button" className="jr-note" onClick={() => { setDay(n.day); setView('day'); }}>
                    <small>{long(n.day)}</small>
                    {n.well && <span><b>Well:</b> {n.well}</span>}
                    {n.hard && <span><b>In the way:</b> {n.hard}</span>}
                  </button>
                ))}
              </article>
            ))}
            {review.rows.some((r) => r.sparks === 0 && r.done === 0 && r.notes.length === 0) && (
              <p className="jr-quiet cl-note">Quiet this week: {review.rows.filter((r) => r.sparks === 0 && r.done === 0 && r.notes.length === 0).map((r) => r.fire.name || 'Unnamed').join(', ')}.</p>
            )}
            {review.written.some((j) => j.fires.filter((f) => nameOf(f)).length === 0) && (
              <article className="jr-fire">
                <h3>Not tied to a fire</h3>
                {review.written.filter((j) => j.fires.filter((f) => nameOf(f)).length === 0).map((n) => (
                  <button key={n.day} type="button" className="jr-note" onClick={() => { setDay(n.day); setView('day'); }}>
                    <small>{long(n.day)}</small>
                    {n.well && <span><b>Well:</b> {n.well}</span>}
                    {n.hard && <span><b>In the way:</b> {n.hard}</span>}
                  </button>
                ))}
              </article>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
