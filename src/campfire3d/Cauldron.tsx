import { useState } from 'react';
import { Gem } from './Gem';
import { FluxIcon } from './FluxIcon';
import { PotionBottle } from './PotionBottle';
import { type Collection, type Rarity } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, POTIONS, POTION_KINDS, brewCost, brewResult, type PotionKind } from './potions';
import { PALETTES, type PaletteId } from './palettes';

/**
 * The crafting field, pinned to the bottom of the Gems screen. Drag gems into it from anywhere on the screen; when the
 * three gems make a potion it shows up here, and a tap takes it out. The best gem sets how strong it is.
 */
export function CraftField({ collection, picks, over, hot, onOver, onTake, onBrew }: {
  collection: Collection;
  /** The gems in the field, as `colour:rarity`. */
  picks: string[];
  over: boolean;
  /** A gem is being dragged: light the field up. */
  hot: boolean;
  onOver: (v: boolean) => void;
  /** Take the gem in this slot back out. */
  onTake: (slot: number) => void;
  onBrew: (kind: PotionKind, picks: string[], overcharge: boolean) => void;
}) {
  const full = collection.potions.length >= MAX_POTIONS;
  const [chosen, setChosen] = useState<PotionKind | null>(null);
  const options = picks.length === BREW_GEMS ? POTION_KINDS.filter((k) => brewResult(k, picks)) : [];
  const kind = options.includes(chosen as PotionKind) ? (chosen as PotionKind) : options[0] ?? null;
  const r = kind ? brewResult(kind, picks) : null;
  const power = r ? Math.min(4, r.power + (over ? 1 : 0)) : 0;
  const cost = kind && r ? brewCost(kind, r.power, over && power > r.power) : 0;
  const short = collection.flux < cost;
  const hint = picks.length < BREW_GEMS
    ? `Drag ${BREW_GEMS - picks.length} more ${BREW_GEMS - picks.length === 1 ? 'gem' : 'gems'} into the field`
    : !kind ? 'These gems make no potion. Try others, or see the recipes in Potions.'
    : full ? 'Your bag is full. Use a potion first.'
    : short ? `${POTIONS[kind].name} needs ${cost} flux, you have ${collection.flux}`
    : `Tap the potion to take the ${POTIONS[kind].name}`;
  return (
    <section className={`cf${hot ? ' hot' : ''}`} data-cauldron aria-label="Crafting field">
      <div className="cf-row">
        {Array.from({ length: BREW_GEMS }, (_, i) => {
          const k = picks[i];
          const [col, rar] = k ? k.split(':') : ['', ''];
          return (
            <button key={i} type="button" className={`cf-slot${k ? ' full' : ''}`} aria-label={k ? `Take the ${rar} ${PALETTES[col as PaletteId]?.name} gem out` : 'Empty slot'} disabled={!k} onClick={() => onTake(i)}>
              {k ? <Gem color={col} rarity={rar as Rarity} size={40} /> : <span className="pt-plus">+</span>}
            </button>
          );
        })}
        <span className="cf-arrow" aria-hidden="true">→</span>
        <button type="button" className={`cf-slot cf-res${kind ? ' full' : ''}`} disabled={!kind || full || short} aria-label={kind ? `Take the ${POTIONS[kind].name} potion for ${cost} flux` : 'Potion'} onClick={() => kind && onBrew(kind, picks, over)}>
          {kind && r ? <><PotionBottle kind={kind} color={r.color} power={power} size={46} /><i>{cost} <FluxIcon size={11} /></i></> : <span className="pt-plus">?</span>}
        </button>
      </div>
      {options.length > 1 && (
        <div className="cf-opts" role="radiogroup" aria-label="Which potion">
          {options.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={k === kind} className={`cf-chip${k === kind ? ' on' : ''}`} onClick={() => setChosen(k)}>{POTIONS[k].name}</button>
          ))}
        </div>
      )}
      <div className="cf-foot">
        <p>{hint}</p>
        <button type="button" className={`cf-over${over ? ' on' : ''}`} aria-pressed={over} onClick={() => onOver(!over)}>
          <FluxIcon size={14} /> Overcharge <small>+1 for {OVERCHARGE_FLUX}</small>
        </button>
      </div>
    </section>
  );
}
