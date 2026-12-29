import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LOOKS, MAX_THOUGHT_TEXT, type Look } from './thoughts';

/** Write a thought, or change or delete one. */
export function ThoughtEditor({ fireName, initial, pinned: pinned0 = false, look: look0 = 'glass', moved = false, onSave, onDelete, onResetPlace, onClose }: {
  fireName: string;
  /** Missing when it is a new thought. */
  initial?: string;
  pinned?: boolean;
  look?: Look;
  /** The bubble has been dragged away from its usual spot. */
  moved?: boolean;
  onSave: (text: string, style: { pinned: boolean; look: Look }) => void;
  onDelete?: () => void;
  onResetPlace?: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial ?? '');
  const [asking, setAsking] = useState(false);
  const [pinned, setPinned] = useState(pinned0);
  const [look, setLook] = useState<Look>(look0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const ok = text.trim().length > 0;
  return createPortal(
    <div className="te-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="te-card" role="dialog" aria-label={initial === undefined ? 'New thought' : 'Edit the thought'} onSubmit={(e) => { e.preventDefault(); if (ok) onSave(text, { pinned, look }); }}>
        <header><b>{initial === undefined ? 'New thought' : 'Edit the thought'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></header>
        <p className="te-sub">It appears beside {fireName || 'this fire'}</p>
        <label className="te-field"><span>What is on your mind</span>
          <textarea value={text} maxLength={MAX_THOUGHT_TEXT} rows={4} autoFocus placeholder="Today I finally understood flexbox…" onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="te-count" aria-hidden="true">{text.length} / {MAX_THOUGHT_TEXT}</p>
        <button type="button" role="switch" aria-checked={pinned} className={`te-switch${pinned ? ' on' : ''}`} onClick={() => setPinned((v) => !v)}>
          <span className="te-knob" aria-hidden="true" />
          <span><b>Pin beside the fire</b><small>{pinned ? 'Always visible. Drag the bubble to move it.' : 'Only in the list, or as the newest peek.'}</small></span>
        </button>
        <div className="te-field"><span>Look</span>
          <div className="te-looks" role="radiogroup" aria-label="Bubble look">
            {LOOKS.map((l) => <button key={l} type="button" role="radio" aria-checked={look === l} aria-label={l} className={`te-look ${l}${look === l ? ' on' : ''}`} onClick={() => setLook(l)} />)}
          </div>
        </div>
        {moved && onResetPlace && <button type="button" className="te-ghost" onClick={onResetPlace}>Put the bubble back in its usual place</button>}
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
