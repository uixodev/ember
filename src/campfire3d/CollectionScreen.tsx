import { useEffect, useRef, useState } from 'react';
import { CraftField } from './Cauldron';
import { FluxIcon } from './FluxIcon';
import { Gem } from './Gem';
import { FUSE, FUSE_COUNT, RARITIES, availableGems, bestRarity, distinctGemColors, gemCount, gemsOfColor, type Collection, type Rarity } from './collection';
import { BREW_GEMS, MAX_POTIONS, type PotionKind } from './potions';
import { PALETTE_IDS, PALETTES, type PaletteId } from './palettes';

/** The gems you have collected: one slot for each fire colour. Tap a slot to see how many of each kind. */
export function CollectionScreen({ collection, onGround = 0, onFuse, onBrew, onClose }: {
  collection: Collection;
  /** Gems lying on the ground that you have not picked up yet. */
  onGround?: number;
  onFuse: (color: string, rarity: Rarity) => void;
  onBrew: (kind: PotionKind, picks: string[]) => void;
  onClose: () => void;
}) {
  /** Gems waiting in the crafting field, as `colour:rarity`. */
  const [picks, setPicks] = useState<string[]>([]);
  const [color, setColor] = useState<PaletteId | null>(null);
  /** The gem picked up by a tap, waiting for a partner. */
  const [picked, setPicked] = useState<{ rarity: Rarity; i: number } | null>(null);
  const [drag, setDrag] = useState<{ rarity: Rarity; i: number; x: number; y: number } | null>(null);
  const justDragged = useRef(false);
  const dragRef = useRef<{ rarity: Rarity; i: number; sx: number; sy: number; moved: boolean } | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (color) detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [color]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const totalGems = Object.values(collection.gems).reduce((a, b) => a + b, 0);

  return (
    <div className="cl-screen" role="dialog" aria-label="Gems">
      <header className="cl-head">
        <div>
          <h2>Gems</h2>
          <p>{totalGems - Object.values(collection.spent).reduce((a, b) => a + b, 0)} gems · {distinctGemColors(collection)} of {PALETTE_IDS.length} colours · <b className="cl-flux"><FluxIcon size={15} /> {collection.flux}</b> · {collection.potions.length}/{MAX_POTIONS} potions</p>
        </div>
        <button type="button" className="c3-x cl-x" aria-label="Close the gems" onClick={onClose}>×</button>
      </header>

      <div className="cl-body">
        <p className="cl-note">
          Wood drops common gems in the colour of its fire, sometimes two or three. Open a colour and drag one gem onto another of the same kind: they fuse into one of the next rarity.
          {onGround > 0 ? ` ${onGround} ${onGround === 1 ? 'is' : 'are'} lying on the ground by your fires: tap ${onGround === 1 ? 'it' : 'them'} to pick up.` : ''}
        </p>
        <div className="cl-grid gems">
          {PALETTE_IDS.map((id) => {
            const best = bestRarity(collection, id);
            return (
              <button key={id} type="button" className={`cl-gem${best ? '' : ' empty'}${color === id ? ' on' : ''}`} aria-pressed={color === id} aria-label={`${PALETTES[id].name}: ${gemsOfColor(collection, id)} gems`} onClick={() => setColor((c) => (c === id ? null : id))}>
                <Gem color={id} rarity={best ?? 'common'} size={44} dim={!best} />
                <span>{best ? PALETTES[id].name : '?'}</span>
                {best && <small className={`cl-rar ${best}`}>{RARITIES.find((r) => r.id === best)?.name}</small>}
                {best && <i>{gemsOfColor(collection, id)}</i>}
              </button>
            );
          })}
        </div>
        {color && (
          <div className="cl-detail" ref={detailRef}>
            <b>{PALETTES[color].name}</b>
            {(() => {
              const rows = Object.entries(collection.origins?.[color] ?? {}).sort((a, b) => b[1] - a[1]);
              return rows.length ? <p className="cl-from"><span>Found at</span>{rows.map(([name, n]) => <em key={name}>{name} <i>×{n}</i></em>)}</p> : <p className="cl-from"><span>Found at</span><em>no record yet, new gems will show where they come from</em></p>;
            })()}
            {[...RARITIES].reverse().map((r) => {
              const n = availableGems(collection, color, r.id) - picks.filter((k) => k === `${color}:${r.id}`).length;
              const f = r.id === 'legendary' ? null : FUSE[r.id];
              if (!n && !gemCount(collection, color, r.id)) return null;
              return (
                <div key={r.id} className="cl-row">
                  <div className="cl-rowhead">
                    <span className={`cl-rar ${r.id}`}>{r.name}</span>
                    <i>{n}</i>
                    <small>{f ? `${FUSE_COUNT} → ${RARITIES.find((x) => x.id === f.to)?.name}` : 'the best'}</small>
                  </div>
                  <div className="cl-stack">
                    {n === 0 && <em>none left</em>}
                    {Array.from({ length: Math.min(n, 8) }, (_, i) => {
                      const live = drag?.rarity === r.id && !!f;
                      const isSrc = (drag?.rarity === r.id && drag.i === i) || (picked?.rarity === r.id && picked.i === i);
                      return (
                        <button key={i} type="button" data-slot={`${r.id}:${i}`} className={`cl-pc${isSrc ? ' lift' : ''}${live && !isSrc && f && n >= FUSE_COUNT ? ' target' : ''}`} aria-label={`${r.name} ${PALETTES[color].name} gem ${i + 1}`}
                          onPointerDown={(e) => { dragRef.current = { rarity: r.id, i, sx: e.clientX, sy: e.clientY, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
                          onPointerMove={(e) => {
                            const d = dragRef.current; if (!d) return;
                            if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8) d.moved = true;
                            if (d.moved) setDrag({ rarity: d.rarity, i: d.i, x: e.clientX, y: e.clientY });
                          }}
                          onPointerUp={(e) => {
                            const d = dragRef.current; dragRef.current = null;
                            if (!d || !d.moved) return;
                            setDrag(null); setPicked(null); justDragged.current = true; window.setTimeout(() => { justDragged.current = false; }, 0);
                            const under = document.elementFromPoint(e.clientX, e.clientY);
                            if (under?.closest('[data-cauldron]')) { if (picks.length < BREW_GEMS) setPicks((p) => [...p, `${color}:${d.rarity}`]); return; }
                            const over = under?.closest('[data-slot]') as HTMLElement | null;
                            const [rr, ii] = (over?.dataset.slot ?? '').split(':');
                            if (f && rr === d.rarity && Number(ii) !== d.i) onFuse(color, d.rarity);
                          }}
                          onPointerCancel={() => { dragRef.current = null; setDrag(null); }}
                          onClick={() => {
                            if (!f || justDragged.current) return;
                            if (picked && picked.rarity === r.id && picked.i !== i) { setPicked(null); onFuse(color, r.id); }
                            else setPicked((p) => (p && p.rarity === r.id && p.i === i ? null : { rarity: r.id, i }));
                          }}>
                          <Gem color={color} rarity={r.id} size={38} />
                        </button>
                      );
                    })}
                    {n > 8 && <span className="cl-more">+{n - 8}</span>}
                  </div>
                </div>
              );
            })}
            <p className="cl-tip">{picked || drag ? 'Drop it on another gem of the same kind to fuse, or into the crafting field below.' : 'Drag a gem onto another of the same kind to fuse them (or tap one, then the other). Drag a gem into the crafting field to craft a potion.'}</p>
          </div>
        )}
        {drag && color && <div className="cl-ghost" style={{ transform: `translate(${drag.x - 24}px, ${drag.y - 24}px)` }}><Gem color={color} rarity={drag.rarity} size={48} /></div>}
      </div>
      <CraftField collection={collection} picks={picks} hot={!!drag} onTake={(i) => setPicks((p) => p.filter((_, j) => j !== i))} onBrew={(kind, k) => { onBrew(kind, k); setPicks([]); }} />
    </div>
  );
}
