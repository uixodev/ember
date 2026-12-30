import { useEffect } from 'react';
import { PotionBottle } from './PotionBottle';
import { FluxIcon } from './FluxIcon';
import { FLUX_FOR } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, POTIONS, POTION_KINDS, brewCost, recipeSwatchIds } from './potions';
import { PALETTES } from './palettes';

/** How gems, flux and potions work, and the book of every recipe. Nothing is made here: fusing and brewing are in the Gems screen. */
export function PotionGuide({ onOpenGems, onClose }: { onOpenGems: () => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const steps: { h: string; t: string }[] = [
    { h: 'Feed a fire', t: 'Wood drops common gems in the colour of its fire, one and sometimes two or three. Bigger wood and a hotter fire drop more. Tap a gem on the ground to pick it up.' },
    { h: 'Collect flux', t: `Every feeding also makes flux: ${(['kindling', 'branch', 'split', 'log', 'big'] as const).map((k) => `${k === 'split' ? 'split log' : k === 'big' ? 'big log' : k} ${FLUX_FOR[k]}`).join(', ')}. Flux is what potions are brewed with.` },
    { h: 'Fuse gems', t: 'In Gems, open a colour and drag one gem onto another of the same kind. Two gems become one of the next rarity, for free: Common, Uncommon, Rare, Epic, Legendary. Sixteen commons make a Legendary.' },
    { h: 'Brew', t: `In Gems, scroll down to Brew potions. Put ${BREW_GEMS} gems in the cauldron and pick a recipe. The best gem sets how strong the potion is. Overcharge adds one more step of strength for ${OVERCHARGE_FLUX} extra flux.` },
    { h: 'Use it', t: `Brewed potions wait in the bag button on the right (it holds ${MAX_POTIONS}). Open it and drag a flask onto a fire.` },
  ];
  return (
    <div className="cl-screen" role="dialog" aria-label="Potions guide">
      <header className="cl-head">
        <div><h2>Potions</h2><p>How it all works</p></div>
        <button type="button" className="c3-x cl-x" aria-label="Close the guide" onClick={onClose}>×</button>
      </header>
      <div className="cl-body">
        <ol className="pg-steps">
          {steps.map((s, i) => (
            <li key={s.h}><span className="pg-n">{i + 1}</span><div><b>{s.h}</b><p>{s.t}</p></div></li>
          ))}
        </ol>
        <button type="button" className="pg-go" onClick={onOpenGems}>Open Gems</button>

        <h3 className="pt-h">Recipe book</h3>
        <div className="pt-recipes">
          {POTION_KINDS.map((kind) => {
            const info = POTIONS[kind];
            return (
              <div key={kind} className="pt-recipe">
                <PotionBottle kind={kind} color="classic" power={0} size={52} />
                <div className="pt-recipe-text">
                  <b>{info.name}</b>
                  <small>{info.blurb(0)}</small>
                  <span className="pt-need">
                    {recipeSwatchIds(info.rule).map((id) => <i key={id} style={{ background: PALETTES[id].swatch }} />)}
                    <em>{info.recipe}</em>
                  </span>
                  <span className="pg-cost"><FluxIcon size={14} /> {brewCost(kind, 0)} to {brewCost(kind, 4)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
