import { useMemo, useState, type ReactNode } from 'react';
import { formatSpan, formatWhen } from '../../engine/format';
import type { ActiveHours } from '../../engine/heat';
import { planFeed, type Effort } from '../../engine/hold';
import type { Area } from '../../model/types';
import type { FeedEntry } from '../../store/store';
import { Button } from './Button';
import { EffortField, MinutesField, NextField, nextAtOf, type NextChoice } from './FeedFields';
import { Sheet } from './Sheet';

export type FeedKind = 'spark' | 'big';

/**
 * "Feed it": write what you did, how long it took and how hard it was. The more time and effort,
 * the longer the fire holds. You can also pick when you plan to come back.
 * The area's spark list works as templates for the note.
 */
export function FeedSheet({ area, hours, kind = 'spark', prefill = '', prefillMinutes, prefillEffort, footNote, footNoteProgress, simple = false, track = false, onConfirm, onClose }: {
  area: Area;
  /** Your active hours, used for the "next feeding" preview. */
  hours: ActiveHours;
  kind?: FeedKind;
  prefill?: string;
  prefillMinutes?: number;
  prefillEffort?: Effort;
  /** Replaces the "fire holds for" line, for screens that model heat differently. */
  footNote?: ReactNode;
  /** The foot line while the task is in progress (nothing is added yet). */
  footNoteProgress?: ReactNode;
  /** Only ask what you did: no minutes, effort or next time, and no keyboard popping up on its own. */
  simple?: boolean;
  /** Ask whether the task is still in progress (the wood stays burning in the fire) or already done. */
  track?: boolean;
  onConfirm: (entry: FeedEntry & { note: string; inProgress?: boolean; due?: string }, saveAsTemplate: boolean) => void;
  onClose: () => void;
}) {
  const big = kind === 'big';
  const [note, setNote] = useState(prefill);
  const [minutes, setMinutes] = useState(String(prefillMinutes ?? (big ? 60 : 5)));
  const [effort, setEffort] = useState<Effort>(prefillEffort ?? 3);
  const [next, setNext] = useState<NextChoice>({ kind: 'auto' });
  const [save, setSave] = useState(false);
  const [inProgress, setInProgress] = useState(false);
  const [due, setDue] = useState('');
  const now = useMemo(() => Date.now(), []);

  const trimmed = note.trim();
  const mins = Math.round(Number(minutes));
  const minsOk = Number.isFinite(mins) && mins >= 1 && mins <= 1440;
  const isNew = !big && trimmed.length > 0 && !area.sparks.includes(trimmed);

  const nextAt = nextAtOf(next);
  const plan = planFeed(area, { minutes: minsOk ? mins : 1, effort, nextAt }, now, hours);
  const autoPlan = planFeed(area, { minutes: minsOk ? mins : 1, effort }, now, hours);
  const canSubmit = minsOk && (big || simple || trimmed.length > 0) && !(next.kind === 'pick') && !(track && inProgress && trimmed.length === 0);

  return (
    <Sheet label={big ? `Log a big session for ${area.name}` : `Feed ${area.name}`} onClose={onClose}>
      <h2>{big ? 'Log a big session' : `Feed ${area.name}`}</h2>
      <p>{big ? 'Takes the fire straight to Hot.' : 'What did you do? One line is enough.'}</p>
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) onConfirm({ note: trimmed, minutes: mins, effort, nextAt, ...(track ? { inProgress, ...(inProgress && due ? { due } : {}) } : {}) }, save && isNew);
        }}
      >
        <div className="sheet-body">
        <textarea
          className="sheet-field feed-note" value={note} maxLength={160} autoFocus={!simple}
          placeholder={track ? (inProgress ? 'What are you working on?' : 'What did you do? (optional)') : big || simple ? 'Built the todo list (optional)' : 'Wrote a function that sorts the list'} aria-label="What did you do?"
          onChange={(e) => setNote(e.target.value)}
        />
        {!big && area.sparks.length > 0 && (
          <div>
            <p className="feed-templates-title">Your templates, tap to use</p>
            <div className="chips light left" role="group" aria-label="Spark templates">
              {area.sparks.map((s, i) => (
                <button key={i} type="button" className={`chip${trimmed === s ? ' on' : ''}`} title={s} onClick={() => setNote(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {!simple && (
          <>
            <MinutesField value={minutes} onChange={setMinutes} />
            <EffortField value={effort} onChange={setEffort} />
            <NextField
              value={next} onChange={setNext} now={now} startMinutes={hours.start}
              autoText={`about ${formatWhen(autoPlan.nextAt, now)}`}
            />
          </>
        )}
        {track && (
          <div className="feed-status" role="radiogroup" aria-label="Task status">
            <button type="button" role="radio" aria-checked={!inProgress} className={`feed-st${!inProgress ? ' on' : ''}`} onClick={() => setInProgress(false)}>
              <span className="feed-st-box" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg></span><span><b>Done already</b><small>The wood burns up right away.</small></span>
            </button>
            <button type="button" role="radio" aria-checked={inProgress} className={`feed-st${inProgress ? ' on' : ''}`} onClick={() => setInProgress(true)}>
              <span className="feed-st-box" aria-hidden="true" /><span><b>In progress</b><small>The wood stays burning in the fire. Tick it done later.</small></span>
            </button>
          </div>
        )}
        {track && inProgress && (
          <label className="feed-due">
            <span>Deadline <small>(optional)</small></span>
            <input type="date" value={due} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDue(e.target.value)} />
          </label>
        )}
        {isNew && (
          <label className="feed-check">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
            Save this as a template
          </label>
        )}
        </div>
        <div className="sheet-foot">
          <p className="feed-plan" aria-live="polite">
            {track && inProgress && footNoteProgress ? footNoteProgress : footNote && minsOk ? footNote : minsOk
              ? <>The fire holds for <b>{formatSpan(plan.holdMinutes)}</b>, so the next feeding is due <b>{formatWhen(plan.nextAt, now)}</b>.</>
              : 'Enter between 1 and 1440 minutes.'}
          </p>
          <Button variant="navy" block type="submit" disabled={!canSubmit}>{big ? 'Log big session' : track && inProgress ? 'Put it in the fire' : 'Log it'}</Button>
        </div>
      </form>
    </Sheet>
  );
}
