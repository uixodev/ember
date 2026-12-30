import { useEffect, useMemo, useState } from 'react';
import { Gem } from './Gem';
import { RARITIES, type Collection, type Rarity } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, brewCost, POTIONS, POTION_KINDS, autoPicks, brewResult, gemAvailable, rarityIndex, recipeSwatchIds, type PotionKind } from './potions';
import { PALETTES, type PaletteId } from './palettes';

/** A potion flask: the liquid is the potion's own colour, or the gem's colour for a chameleon. The glow shows how strong it is. */
export function PotionBottle({ kind, color, power, size = 44 }: { kind: PotionKind; color: PaletteId; power: number; size?: number }) {
  const liquid = kind === 'chameleon' ? PALETTES[color].swatch : POTIONS[kind].liquid;
  const tone = RARITIES[Math.max(0, Math.min(4, power))].tone;
  return (
    <svg className="pt-bottle" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ filter: power > 0 ? `drop-shadow(0 0 ${2 + power * 1.5}px ${tone})` : undefined }}>
      <defs><clipPath id={`pt-c-${kind}-${size}`}><path d="M19 8h10v9l9 17a6 6 0 0 1-5.300 8.800H15.300A6 6 0 0 1 10 34l9-17Z" /></clipPath></defs>
      <g clipPath={`url(#pt-c-${kind}-${size})`}>
        <rect x="6" y="8" width="36" height="36" fill="rgba(255,255,255,.14)" />
        <rect x="6" y="26" width="36" height="20" fill={liquid} />
        <circle cx="19" cy="32" r="2.200" fill="rgba(255,255,255,.7)" /><circle cx="27" cy="36" r="1.500" fill="rgba(255,255,255,.7)" /><circle cx="30" cy="30" r="1.100" fill="rgba(255,255,255,.7)" />
      </g>
      <path d="M19 8h10v9l9 17a6 6 0 0 1-5.300 8.800H15.300A6 6 0 0 1 10 34l9-17Z" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinejoin="round" />
      <rect x="18" y="4" width="12" height="5" rx="2" fill="#fff" />
    </svg>
  );
}

/** The cauldron: put three gems in, choose a potion, brew it. The best gem sets how strong it is. */
export function PotionsScreen({ collection, onBrew, onClose }: {
  collection: Collection;
  onBrew: (kind: PotionKind, picks: string[], overcharge: boolean) => void;
  onClose: () => void;
}) {
  const [picks, setPicks] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stacks = useMemo(() => Object.keys(collection.gems)
    .filter((k) => gemAvailable(collection, k) > 0)
    .sort((a, b) => rarityIndex(b.split(':')[1] as Rarity) - rarityIndex(a.split(':')[1] as Rarity) || a.localeCompare(b)), [collection]);
  const left = (k: string) => gemAvailable(collection, k) - picks.filter((p) => p === k).length;
  const full = collection.potions.length >= MAX_POTIONS;
  const total = stacks.reduce((n, k) => n + gemAvailable(collection, k), 0);

  return (
    <div className="cl-screen" role="dialog" aria-label="Potions">
      <header className="cl-head">
        <div>
          <h2>Potions</h2>
          <p>{collection.potions.length} of {MAX_POTIONS} in your rack · {total} gems · <b className="cl-flux">{collection.flux} flux</b></p>
        </div>
        <button type="button" className="c3-x cl-x" aria-label="Close the potions" onClick={onClose}>×</button>
      </header>
      <div className="cl-body">
        <p className="cl-note">Put {BREW_GEMS} gems in the cauldron, then pick a potion. The best gem sets how strong it is, and brewing burns flux, which feeding wood makes. Fuse gems in the Gems screen for stronger ones. Drag a finished potion from the rack onto a fire.</p>

        <div className="pt-slots" aria-label="Cauldron">
          {Array.from({ length: BREW_GEMS }, (_, i) => {
            const k = picks[i];
            const [col, rar] = k ? k.split(':') : ['', ''];
            return (
              <button key={i} type="button" className={`pt-slot${k ? ' full' : ''}`} aria-label={k ? `Take the ${rar} ${PALETTES[col as PaletteId]?.name} gem out` : 'Empty slot'} disabled={!k} onClick={() => setPicks((p) => p.filter((_, j) => j !== i))}>
                {k ? <Gem color={col} rarity={rar as Rarity} size={46} /> : <span className="pt-plus">+</span>}
              </button>
            );
          })}
        </div>

        <h3 className="pt-h">Your gems</h3>
        {stacks.length === 0 ? <p className="cl-note">No gems yet. Feed a fire with wood and they drop on the ground: tap them to pick them up.</p> : (
          <div className="pt-stacks">
            {stacks.map((k) => {
              const [col, rar] = k.split(':');
              const n = left(k);
              return (
                <button key={k} type="button" className="pt-stack" disabled={n <= 0 || picks.length >= BREW_GEMS} aria-label={`${RARITIES.find((r) => r.id === rar)?.name} ${PALETTES[col as PaletteId]?.name} gem, ${n} left. Put in the cauldron.`} onClick={() => setPicks((p) => [...p, k])}>
                  <Gem color={col} rarity={rar as Rarity} size={36} dim={n <= 0} />
                  <b>{n}</b>
                </button>
              );
            })}
          </div>
        )}

        <label className="pt-over">
          <input type="checkbox" checked={over} onChange={(e) => setOver(e.target.checked)} />
          <span><b>Overcharge</b> +1 strength for {OVERCHARGE_FLUX} more flux</span>
        </label>
        <h3 className="pt-h">Recipes</h3>
        {full && <p className="cl-note">Your rack is full. Use a potion first.</p>}
        <div className="pt-recipes">
          {POTION_KINDS.map((kind) => {
            const info = POTIONS[kind];
            const result = brewResult(kind, picks);
            const power = result ? Math.min(4, result.power + (over ? 1 : 0)) : 0;
            const cost = brewCost(kind, result?.power ?? 0, over && !!result && power > result.power);
            const auto = autoPicks(collection, kind);
            return (
              <div key={kind} className={`pt-recipe${result ? ' ready' : ''}`}>
                <PotionBottle kind={kind} color={result?.color ?? 'classic'} power={power} />
                <div className="pt-recipe-text">
                  <b>{info.name}</b>
                  <small>{info.blurb(power)}</small>
                  <span className="pt-need" aria-label={`Needs ${info.recipe}`}>
                    {recipeSwatchIds(info.rule).map((id) => <i key={id} style={{ background: PALETTES[id].swatch }} />)}
                    <em>{info.recipe}</em>
                  </span>
                </div>
                <div className="pt-recipe-btns">
                  <button type="button" className="pt-mini" disabled={!auto} onClick={() => setPicks(auto ?? [])}>{auto ? 'Use my gems' : 'Not enough'}</button>
                  <button type="button" className="pt-mini go" disabled={!result || full || collection.flux < cost} onClick={() => { onBrew(kind, picks, over); setPicks([]); }}>{result && collection.flux < cost ? `Needs ${cost} flux` : `Brew · ${cost} flux`}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
