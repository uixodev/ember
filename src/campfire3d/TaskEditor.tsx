import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isDay, type Burning } from './burning';
import { dayKeyOf } from './calendar';
import { STICKS } from './sticks';

const plus = (now: number, days: number) => dayKeyOf(now + days * 86_400_000);

/** One task: change what it says and when it is due, in one place. */
export function TaskEditor({ task, fireName, now, onSave, onOpenFire, onClose }: {
  task: Burning;
  fireName: string;
  now: number;
  onSave: (patch: { note: string; due: string | undefined }) => void;
  onOpenFire?: () => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(task.note);
  const [due, setDue] = useState(task.due ?? '');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const ok = note.trim().length > 0;
  const save = () => { if (ok) onSave({ note: note.trim(), due: isDay(due) ? due : undefined }); };
  const quick: { label: string; value: string }[] = [
    { label: 'Today', value: plus(now, 0) }, { label: 'Tomorrow', value: plus(now, 1) }, { label: 'In a week', value: plus(now, 7) }, { label: 'No deadline', value: '' },
  ];

  return createPortal(
    <div className="te-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="te-card" role="dialog" aria-label="Edit the task" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <header><b>Edit the task</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></header>
        <p className="te-sub">{STICKS[task.kind].name} in {fireName || 'this fire'}</p>
        <label className="te-field"><span>What is it</span>
          <textarea value={note} maxLength={160} rows={3} autoFocus onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="te-field"><span>Deadline</span>
          <div className="te-quick" role="group" aria-label="Quick deadline">
            {quick.map((q) => <button key={q.label} type="button" className={`te-chip${due === q.value ? ' on' : ''}`} aria-pressed={due === q.value} onClick={() => setDue(q.value)}>{q.label}</button>)}
          </div>
          <input type="date" aria-label="Pick a day" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <div className="te-actions">
          <button type="submit" className="te-save" disabled={!ok}>Save</button>
          {onOpenFire && <button type="button" className="te-ghost" onClick={onOpenFire}>Go to the fire</button>}
        </div>
      </form>
    </div>,
    document.body,
  );
}
