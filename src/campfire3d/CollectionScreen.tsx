import { useEffect, useRef, useState } from 'react';
import { Gem } from './Gem';
import { DUST, FUSE, RARITIES, availableGems, bestRarity, distinctGemColors, fuseBlock, gemCount, gemsOfColor, type Collection, type Rarity } from './collection';
import { PALETTE_IDS, PALETTES, type PaletteId } from './palettes';

/** The gems you have collected: one slot for each fire colour. Tap a slot to see how many of each kind. */
export function CollectionScreen({ collection, onGround = 0, onFuse, onGrind, onClose }: {
  collection: Collection;
  /** Gems lying on the ground that you have not picked up yet. */
  onGround?: number;
  onFuse: (color: string, rarity: Rarity) => void;
  onGrind: (color: string, rarity: Rarity) => void;
  onClose: () => void;
}) {
  const [color, setColor] = useState<PaletteId | null>(null);
  const [rar, setRar] = useState<Rarity>('common');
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
          <p>{totalGems - Object.values(collection.spent).reduce((a, b) => a + b, 0)} gems · {distinctGemColors(collection)} of {PALETTE_IDS.length} colours · <b className="cl-ash">{collection.ash} ash</b></p>
        </div>
        <button type="button" className="c3-x cl-x" aria-label="Close the gems" onClick={onClose}>×</button>
      </header>

      <div className="cl-body">
        <p className="cl-note">
          Wood drops common gems in the colour of its fire, sometimes two or three. Tap a colour to open the crucible: burn the ash that feeding leaves to fuse gems into a better one.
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
        {color && (() => {
          const f = rar === 'legendary' ? null : FUSE[rar];
          const block = fuseBlock(collection, color, rar);
          const have = availableGems(collection, color, rar);
          const name = (r: Rarity) => RARITIES.find((x) => x.id === r)?.name ?? r;
          return (
            <div className="cl-detail" ref={detailRef}>
              <b>{PALETTES[color].name}<small className="cl-dust"> · {collection.dust[color] ?? 0} dust</small></b>
              <div className="cl-rarities">
                {RARITIES.map((r) => (
                  <button key={r.id} type="button" aria-pressed={rar === r.id} className={`${availableGems(collection, color, r.id) ? '' : 'none'}${rar === r.id ? ' on' : ''}`} onClick={() => setRar(r.id)}>
                    <Gem color={color} rarity={r.id} size={34} dim={!gemCount(collection, color, r.id)} />
                    <span>{r.name}</span>
                    <i>{availableGems(collection, color, r.id)}</i>
                  </button>
                ))}
              </div>
              <div className="cl-crucible">
                <p>{f ? `${f.count} ${name(rar)} + ${f.ash} ash makes 1 ${name(f.to)}.` : 'Legendary is the best a gem can be.'}</p>
                <div className="cl-acts">
                  {f && <button type="button" className="cl-fuse" disabled={!!block} onClick={() => onFuse(color, rar)}>{block ? 'Fuse' : `Fuse into ${name(f.to)}`}</button>}
                  <button type="button" className="cl-grind" disabled={have < 1} onClick={() => onGrind(color, rar)}>Grind to {DUST[rar]} dust</button>
                </div>
                {block && f && have > 0 && <small className="cl-why">{block}</small>}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
