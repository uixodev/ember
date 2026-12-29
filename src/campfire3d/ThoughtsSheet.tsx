import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Thought } from './thoughts';

const when = (t: number, now: number): string => {
  const d = new Date(t), n = new Date(now);
  if (d.toDateString() === n.toDateString()) return `Today, ${d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}`;
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
};

/** Everything you have written beside one fire, newest first. Tap a thought to change or delete it. */
export function ThoughtsSheet({ fireName, thoughts, now, onAdd, onEdit, onClose }: {
  fireName: string;
  thoughts: Thought[];
  now: number;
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
              <li key={t.id}>
                <button type="button" className="th-item" onClick={() => onEdit(t.id)} aria-label={`Edit: ${t.text}`}>
                  <span>{t.text}</span>
                  <small>{when(t.at, now)} · tap to edit</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="te-actions"><button type="button" className="te-save" onClick={onAdd}>New thought</button></div>
      </section>
    </div>,
    document.body,
  );
}
