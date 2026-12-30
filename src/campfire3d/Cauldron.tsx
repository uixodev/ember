import { Gem } from './Gem';
import { FluxIcon } from './FluxIcon';
import { PotionBottle } from './PotionBottle';
import { type Collection, type Rarity } from './collection';
import { BREW_GEMS, MAX_POTIONS, POTIONS, brewCost, brewResult, type PotionKind } from './potions';
import { PALETTES, type PaletteId } from './palettes';

/**
 * The crafting field, pinned to the bottom of the Gems screen. Drag gems into it from anywhere on the screen; when the
 * three gems make a potion it shows up here, and a tap takes it out. The best gem sets how strong it is.
 */
export function CraftField({ collection, picks, hot, onTake, onBrew }: {
  collection: Collection;
  /** The gems in the field, as `colour:rarity`. */
  picks: string[];
  /** A gem is being dragged: light the field up. */
  hot: boolean;
  /** Take the gem in this slot back out. */
  onTake: (slot: number) => void;
  onBrew: (kind: PotionKind, picks: string[]) => void;
}) {
  const full = collection.potions.length >= MAX_POTIONS;
  const r = picks.length === BREW_GEMS ? brewResult(picks) : null;
  const kind = r?.kind ?? null;
  const power = r?.power ?? 0;
  const cost = kind ? brewCost(kind, power) : 0;
  const short = collection.flux < cost;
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
        <button type="button" className={`cf-slot cf-res${kind ? ' full' : ''}`} disabled={!kind || full || short} aria-label={kind ? `Take the ${POTIONS[kind].name} potion for ${cost} flux` : 'Potion'} onClick={() => kind && onBrew(kind, picks)}>
          {kind && r ? <><PotionBottle kind={kind} color={r.color} power={power} size={46} /><i>{cost} <FluxIcon size={11} /></i></> : <span className="pt-plus">?</span>}
        </button>
      </div>
    </section>
  );
}
