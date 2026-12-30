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
  const options = picks.length === BREW_GEMS ? POTION_KINDS.filter((k) => brewResult(k, picks)) : [];
  return (
    <section className={`cf${hot ? ' hot' : ''}`} data-cauldron aria-label="Crafting field">
      <div className="cf-slots">
        {Array.from({ length: BREW_GEMS }, (_, i) => {
          const k = picks[i];
          const [col, rar] = k ? k.split(':') : ['', ''];
          return (
            <button key={i} type="button" className={`cf-slot${k ? ' full' : ''}`} aria-label={k ? `Take the ${rar} ${PALETTES[col as PaletteId]?.name} gem out` : 'Empty slot'} disabled={!k} onClick={() => onTake(i)}>
              {k ? <Gem color={col} rarity={rar as Rarity} size={36} /> : <span className="pt-plus">+</span>}
            </button>
          );
        })}
      </div>
      <div className="cf-out">
        {picks.length < BREW_GEMS && <p>Drag {BREW_GEMS - picks.length} {BREW_GEMS - picks.length === 1 ? 'gem' : 'gems'} here to craft a potion.</p>}
        {picks.length === BREW_GEMS && !options.length && <p>These gems make no potion. See the Potions guide for recipes.</p>}
        {full && options.length > 0 && <p>Your bag is full. Use a potion first.</p>}
        {options.length > 0 && !full && (
          <div className="cf-opts">
            {options.map((kind) => {
              const r = brewResult(kind, picks)!;
              const power = Math.min(4, r.power + (over ? 1 : 0));
              const cost = brewCost(kind, r.power, over && power > r.power);
              const short = collection.flux < cost;
              return (
                <button key={kind} type="button" className="cf-opt" disabled={short} aria-label={`Take the ${POTIONS[kind].name} potion for ${cost} flux`} onClick={() => onBrew(kind, picks, over)}>
                  <PotionBottle kind={kind} color={r.color} power={power} size={44} />
                  <b>{POTIONS[kind].name}</b>
                  <span>{cost} <FluxIcon size={12} /></span>
                </button>
              );
            })}
          </div>
        )}
        <label className="cf-over"><input type="checkbox" checked={over} onChange={(e) => onOver(e.target.checked)} /><span>Overcharge: +1 strength for {OVERCHARGE_FLUX} more <FluxIcon size={12} /></span></label>
      </div>
    </section>
  );
}
