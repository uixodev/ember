import { useRef, useState } from 'react';
import { daysLeft, dueText, sinceText, type Ashed, type Burning } from './burning';
import { AshList } from './AshList';
import { Segmented } from '../components/ui/Tabs';
import { TaskEditor } from './TaskEditor';
import { dayKeyOf } from './calendar';
import { STICKS, type StickKind } from './sticks';

/** The tasks burning in one fire. Tick one when you have finished it. */
/** The picture of a piece of wood, the same one as in the dock. */
export function WoodPic({ kind, icons }: { kind: StickKind; icons: Partial<Record<StickKind, string>> }) {
  return icons[kind] ? <img className="wood-pic" src={icons[kind]} alt="" draggable={false} /> : <i className="wood-pic wood-pic-fallback" />;
}

export function BurningPanel({ icons, fireName, tasks, now, onDone, onReorder, ash, fireId, swatch, onRelight, onChange, onClose }: { icons: Partial<Record<StickKind, string>>; fireName: string; fireId: string; swatch: string; ash: Ashed[]; onRelight: (id: string) => void; tasks: Burning[]; now: number; onDone: (id: string) => void; onReorder: (ids: string[]) => void; onChange: (id: string, patch: { note: string; due: string | undefined }) => void; onClose: () => void }) {
  const [order, setOrder] = useState<string[] | null>(null); // the order while a row is being dragged
  const [dragId, setDragId] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const today = dayKeyOf(now);
  const [editing, setEditing] = useState<string | null>(null);
  const [tab, setTab] = useState<'burning' | 'ash'>('burning');
  // fold the list away to see the fire behind it; the choice is remembered
  const [folded, setFolded] = useState(() => { try { return window.localStorage.getItem('ember:burn-folded') === '1'; } catch { return false; } });
  const fold = (v: boolean) => { setFolded(v); try { window.localStorage.setItem('ember:burn-folded', v ? '1' : '0'); } catch { /* not remembered */ } };
  const ids = order ?? tasks.map((t) => t.id);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const shownTasks = ids.map((id) => byId.get(id)).filter((t): t is Burning => !!t);

  // drag a row by its grip to the top or the bottom: the others make room as you pass them.
  // The listeners live on the window, because React moves the row's element while it is dragged.
  const latest = useRef<string[]>([]);
  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    const base = tasks.map((t) => t.id);
    latest.current = base;
    setDragId(id); setOrder(base);
    const move = (ev: PointerEvent) => {
      if (!list.current) return;
      const rows = [...list.current.querySelectorAll<HTMLElement>('[data-id]')].filter((r) => r.dataset.id !== id);
      let at = rows.findIndex((r) => { const bb = r.getBoundingClientRect(); return ev.clientY < bb.top + bb.height / 2; });
      if (at < 0) at = rows.length;
      const rest = rows.map((r) => r.dataset.id!);
      rest.splice(at, 0, id);
      if (rest.join() !== latest.current.join()) { latest.current = rest; setOrder(rest); }
    };
    const end = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      if (latest.current.join() !== base.join()) onReorder(latest.current);
      setDragId(null); setOrder(null);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  };

  return (
    <section className={`c3-panel${folded ? ' bn-folded' : ''}`} aria-label={`Tasks burning in ${fireName}`}>
      <div className="c3-panel-head">
        <button type="button" className="bn-fold" aria-expanded={!folded} aria-label={folded ? 'Show the tasks' : 'Hide the tasks'} onClick={() => fold(!folded)}>
          <b>Burning in {fireName || 'this fire'}{folded && tasks.length > 0 ? ` · ${tasks.length}` : ''}</b>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: folded ? 'rotate(180deg)' : undefined }}><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
        </button>
        <button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button>
      </div>
      {!folded && (ash.length > 0 || tab === 'ash') && (
        <div className="bn-tabs"><Segmented value={tab} onChange={setTab} options={[{ value: 'burning', label: `Burning · ${tasks.length}` }, { value: 'ash', label: `Ash · ${ash.length}` }]} /></div>
      )}
      {folded ? null : tab === 'ash' ? (
        <div className="bn-ash"><AshList items={ash.map((item) => ({ fireId, fireName, swatch, item }))} icons={icons} now={now} showFire={false} onRelight={(_f, id) => onRelight(id)} /></div>
      ) : tasks.length === 0 ? (
        <span className="camp-size-note">Nothing is burning here. When you feed this fire, choose “In progress”: the wood stays in the fire until you tick the task done.</span>
      ) : (
        <ul className="bn-list" ref={list}>
          {shownTasks.map((t) => (
            <li key={t.id} data-id={t.id} className={`bn-row${dragId === t.id ? ' drag' : ''}`}>
              <button type="button" role="checkbox" aria-checked="false" className="bn-box" aria-label={`Mark done: ${t.note || STICKS[t.kind].name}`} onClick={() => onDone(t.id)}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
              </button>
              <WoodPic kind={t.kind} icons={icons} />
              <span className="bn-text">
                <button type="button" className="bn-title" onClick={() => setEditing(t.id)} aria-label={`Edit: ${t.note || STICKS[t.kind].name}`}><b>{t.note || 'No description'}</b>
                  <small>{t.due && <strong className={daysLeft(t.due, today) < 0 ? 'bn-late' : undefined}>{dueText(t.due, today)} · </strong>}{STICKS[t.kind].name} · in the fire for {sinceText(t.at, now)} · done adds +{STICKS[t.kind].gain}%</small>
                  <span className="bn-edit-hint">Edit text and deadline</span>
                </button></span>
              <span className="bn-grip" role="button" aria-label={`Drag to move: ${t.note || STICKS[t.kind].name}`} onPointerDown={(e) => startDrag(e, t.id)}>
                <svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true">{[3, 10, 17].map((y) => [3, 11].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.600" fill="currentColor" />))}</svg>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!folded && tab === 'burning' && tasks.length > 0 && <span className="camp-size-note">Tick the box when it is done: the log burns up and the fire gets its heat and XP. Tap a task to edit it, drag the dots to reorder.</span>}
      {editing && byId.get(editing) && <TaskEditor task={byId.get(editing)!} fireName={fireName} now={now} onSave={(patch) => { onChange(editing, patch); setEditing(null); }} onClose={() => setEditing(null)} />}
    </section>
  );
}
