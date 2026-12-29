import { useRef, useState } from 'react';
import { sinceText, type Burning } from './burning';
import { STICKS, type StickKind } from './sticks';

/** The tasks burning in one fire. Tick one when you have finished it. */
/** The picture of a piece of wood, the same one as in the dock. */
export function WoodPic({ kind, icons }: { kind: StickKind; icons: Partial<Record<StickKind, string>> }) {
  return icons[kind] ? <img className="wood-pic" src={icons[kind]} alt="" draggable={false} /> : <i className="wood-pic wood-pic-fallback" />;
}

export function BurningPanel({ icons, fireName, tasks, now, onDone, onReorder, onClose }: { icons: Partial<Record<StickKind, string>>; fireName: string; tasks: Burning[]; now: number; onDone: (id: string) => void; onReorder: (ids: string[]) => void; onClose: () => void }) {
  const [order, setOrder] = useState<string[] | null>(null); // the order while a row is being dragged
  const [dragId, setDragId] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const ids = order ?? tasks.map((t) => t.id);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const shownTasks = ids.map((id) => byId.get(id)).filter((t): t is Burning => !!t);

  // drag a row by its grip to the top or the bottom: the others make room as you pass them
  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragId(id); setOrder(tasks.map((t) => t.id));
  };
  const moveDrag = (e: React.PointerEvent) => {
    if (!dragId || !list.current) return;
    const rows = [...list.current.querySelectorAll<HTMLElement>('[data-id]')].filter((r) => r.dataset.id !== dragId);
    let at = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    if (at < 0) at = rows.length;
    const rest = rows.map((r) => r.dataset.id!);
    rest.splice(at, 0, dragId);
    setOrder((cur) => (cur && cur.join() === rest.join() ? cur : rest));
  };
  const endDrag = () => {
    if (order && order.join() !== tasks.map((t) => t.id).join()) onReorder(order);
    setDragId(null); setOrder(null);
  };

  return (
    <section className="c3-panel" aria-label={`Tasks burning in ${fireName}`}>
      <div className="c3-panel-head"><b>Burning in {fireName || 'this fire'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></div>
      {tasks.length === 0 ? (
        <span className="camp-size-note">Nothing is burning here. When you feed this fire, choose “In progress”: the wood stays in the fire until you tick the task done.</span>
      ) : (
        <ul className="bn-list" ref={list}>
          {shownTasks.map((t) => (
            <li key={t.id} data-id={t.id} className={`bn-row${dragId === t.id ? ' drag' : ''}`}>
              <button type="button" role="checkbox" aria-checked="false" className="bn-box" aria-label={`Mark done: ${t.note || STICKS[t.kind].name}`} onClick={() => onDone(t.id)}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
              </button>
              <WoodPic kind={t.kind} icons={icons} />
              <span className="bn-text"><b>{t.note || 'No description'}</b><small>{STICKS[t.kind].name} · in the fire for {sinceText(t.at, now)} · done adds +{STICKS[t.kind].gain}%</small></span>
              <span className="bn-grip" role="button" aria-label={`Drag to move: ${t.note || STICKS[t.kind].name}`} onPointerDown={(e) => startDrag(e, t.id)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
                <svg width="14" height="20" viewBox="0 0 14 20" aria-hidden="true">{[3, 10, 17].map((y) => [3, 11].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.600" fill="currentColor" />))}</svg>
              </span>
            </li>
          ))}
        </ul>
      )}
      {tasks.length > 0 && <span className="camp-size-note">Tick the box when it is done: the log burns up and the fire gets its heat and XP. Drag the dots to reorder.</span>}
    </section>
  );
}
