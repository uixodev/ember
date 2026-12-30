import { useMemo, useState } from 'react';
import { Gem } from './Gem';
import { FluxIcon } from './FluxIcon';
import { PotionBottle } from './PotionBottle';
import { RARITIES, type Collection, type Rarity } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, brewCost, POTIONS, POTION_KINDS, brewResult, gemAvailable, rarityIndex, type PotionKind } from './potions';
import { PALETTES, type PaletteId } from './palettes';

/** The cauldron: put three gems in, choose a potion, brew it. The best gem sets how strong it is. */
export function Cauldron({ collection, onBrew }: {
  collection: Collection;
  onBrew: (kind: PotionKind, picks: string[], overcharge: boolean) => void;
}) {
  const [picks, setPicks] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const stacks = useMemo(() => Object.keys(collection.gems)
    .filter((k) => gemAvailable(collection, k) > 0)
    .sort((a, b) => rarityIndex(b.split(':')[1] as Rarity) - rarityIndex(a.split(':')[1] as Rarity) || a.localeCompare(b)), [collection]);
  const left = (k: string) => gemAvailable(collection, k) - picks.filter((p) => p === k).length;
  const full = collection.potions.length >= MAX_POTIONS;

  return (
    <div className="pt-bench">
        <p className="cl-note">Tap {BREW_GEMS} gems below to put them in the cauldron: the potions they make appear under it. The best gem sets how strong it is, and brewing burns flux.</p>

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
          <span><b>Overcharge</b> +1 strength for {OVERCHARGE_FLUX} more <FluxIcon size={14} /></span>
        </label>
        <h3 className="pt-h">You can brew</h3>
        {full && <p className="cl-note">Your bag is full. Use a potion first.</p>}
        {(() => {
          const options = POTION_KINDS.filter((kind) => brewResult(kind, picks));
          if (picks.length < BREW_GEMS) return <p className="cl-note">Put {BREW_GEMS} gems in the cauldron to see which potions they make. The recipes are in the Potions guide.</p>;
          if (!options.length) return <p className="cl-note">These gems do not make any potion. Try other ones: the recipes are in the Potions guide.</p>;
          return (
            <div className="pt-recipes">
              {options.map((kind) => {
                const info = POTIONS[kind];
                const result = brewResult(kind, picks)!;
                const power = Math.min(4, result.power + (over ? 1 : 0));
                const cost = brewCost(kind, result.power, over && power > result.power);
                return (
                  <div key={kind} className="pt-recipe ready">
                    <PotionBottle kind={kind} color={result.color} power={power} />
                    <div className="pt-recipe-text">
                      <b>{info.name}</b>
                      <small>{info.blurb(power)}</small>
                    </div>
                    <div className="pt-recipe-btns">
                      <button type="button" className="pt-mini go" disabled={full || collection.flux < cost} onClick={() => { onBrew(kind, picks, over); setPicks([]); }}>{collection.flux < cost ? <>Needs {cost} <FluxIcon size={14} /></> : <>Brew · {cost} <FluxIcon size={14} /></>}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
    </div>
  );
}
