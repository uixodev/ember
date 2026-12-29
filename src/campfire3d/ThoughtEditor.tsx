import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_THOUGHT_TEXT } from './thoughts';

/** Write a thought, or change or delete one. */
export function ThoughtEditor({ fireName, initial, onSave, onDelete, onClose }: {
  fireName: string;
  /** Missing when it is a new thought. */
  initial?: string;
  onSave: (text: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial ?? '');
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const ok = text.trim().length > 0;
  return createPortal(
    <div className="te-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="te-card" role="dialog" aria-label={initial === undefined ? 'New thought' : 'Edit the thought'} onSubmit={(e) => { e.preventDefault(); if (ok) onSave(text); }}>
        <header><b>{initial === undefined ? 'New thought' : 'Edit the thought'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></header>
        <p className="te-sub">It appears beside {fireName || 'this fire'}</p>
        <label className="te-field"><span>What is on your mind</span>
          <textarea value={text} maxLength={MAX_THOUGHT_TEXT} rows={4} autoFocus placeholder="Today I finally understood flexbox…" onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="te-count" aria-hidden="true">{text.length} / {MAX_THOUGHT_TEXT}</p>
        <div className="te-actions">
          <button type="submit" className="te-save" disabled={!ok}>Save</button>
          {onDelete && (asking
            ? <button type="button" className="te-danger" onClick={onDelete}>Yes, delete it</button>
            : <button type="button" className="te-ghost" onClick={() => setAsking(true)}>Delete</button>)}
        </div>
      </form>
    </div>,
    document.body,
  );
}
