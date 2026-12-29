import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Thought } from './thoughts';

const when = (t: number, now: number): string => {
  const d = new Date(t), n = new Date(now);
  if (d.toDateString() === n.toDateString()) return `Today, ${d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}`;
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
};

/** Everything you have written beside one fire, newest first. Tap a thought to change or delete it. */
export function ThoughtsSheet({ fireName, thoughts, now, peek, onPeek, onPin, onAdd, onEdit, onClose }: {
  fireName: string;
  thoughts: Thought[];
  now: number;
  /** Show the newest thought that is not pinned as a small bubble. */
  peek: boolean;
  onPeek: (on: boolean) => void;
  onPin: (id: string, pinned: boolean) => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const list = [...thoughts].reverse();
  return createPortal(
    <div className="te-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="te-card th-card" role="dialog" aria-label="Thoughts">
        <header><b>Thoughts · {fireName || 'this fire'}</b><button type="button" className="c3-x" aria-label="Close" onClick={onClose}>×</button></header>
        {list.length === 0 ? <p className="te-sub">Nothing here yet.</p> : (
          <ul className="th-list">
            {list.map((t) => (
              <li key={t.id} className="th-row">
                <button type="button" className="th-item" onClick={() => onEdit(t.id)} aria-label={`Edit: ${t.text}`}>
                  <span>{t.text}</span>
                  <small>{when(t.at, now)} · {t.pinned ? 'pinned · ' : ''}tap to edit</small>
                </button>
                <button type="button" className={`th-pin${t.pinned ? ' on' : ''}`} aria-pressed={!!t.pinned} aria-label={t.pinned ? 'Unpin' : 'Pin beside the fire'} onClick={() => onPin(t.id, !t.pinned)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2h-5v7l-1 1-1-1v-7H5v-2l3-3-1-6Z" fill={t.pinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" role="switch" aria-checked={peek} className={`te-switch${peek ? ' on' : ''}`} onClick={() => onPeek(!peek)}>
          <span className="te-knob" aria-hidden="true" />
          <span><b>Show the newest thought</b><small>{peek ? 'As a small bubble beside each fire. Pinned ones always show.' : 'Hidden. Only pinned thoughts show beside the fires.'}</small></span>
        </button>
        <div className="te-actions"><button type="button" className="te-save" onClick={onAdd}>New thought</button></div>
      </section>
    </div>,
    document.body,
  );
}
