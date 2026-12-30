import { useEffect, type ReactNode } from 'react';
import { FluxIcon } from './FluxIcon';
import { Gem } from './Gem';
import { PotionBottle } from './PotionBottle';
import { FLUX_FOR, RARITIES } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, POTIONS, POTION_BY_VALUE, VALUE_EXAMPLES, brewCost, heatBoost } from './potions';

/** How gems, flux and potions work, and the book of every recipe. Nothing is made here: fusing and crafting are in the Gems screen. */
export function PotionGuide({ onOpenGems, onClose }: { onOpenGems: () => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const wood = (['kindling', 'branch', 'split', 'log', 'big'] as const).map((k) => `${k === 'split' ? 'split log' : k === 'big' ? 'big log' : k} ${FLUX_FOR[k]}`).join(' · ');
  const steps: { h: string; t: ReactNode; art: ReactNode }[] = [
    {
      h: 'Feed a fire', art: <><Gem color="lava" rarity="common" size={34} /><Gem color="lava" rarity="common" size={34} /><Gem color="lava" rarity="common" size={34} /></>,
      t: 'Wood drops common gems in the colour of its fire: one, and sometimes two or three. Bigger wood and a hotter fire drop more. Tap a gem on the ground to pick it up.',
    },
    {
      h: 'Collect flux', art: <><FluxIcon size={34} /><FluxIcon size={26} /><FluxIcon size={18} /></>,
      t: <>Every feeding also makes flux, the liquid light that potions burn. {wood}.</>,
    },
    {
      h: 'Fuse gems', art: <><Gem color="sky" rarity="common" size={34} /><span className="pg-op">+</span><Gem color="sky" rarity="common" size={34} /><span className="pg-op">→</span><Gem color="sky" rarity="uncommon" size={38} /></>,
      t: 'In Gems, open a colour and drag one gem onto another of the same kind. Two become one of the next rarity, for free. Sixteen commons make a Legendary.',
    },
    {
      h: 'Craft', art: <><Gem color="lava" rarity="rare" size={30} /><Gem color="pink" rarity="common" size={30} /><Gem color="sky" rarity="common" size={30} /><span className="pg-op">→</span><PotionBottle kind="lucky" color="lava" power={2} size={42} /></>,
      t: `In Gems, drag ${BREW_GEMS} gems into the crafting field at the bottom. The three gems' rarities add up to one particular potion (see Recipes below): it appears next to the field, and a tap takes it. Colours do not matter for the recipe. Overcharge adds a step of strength for ${OVERCHARGE_FLUX} more flux.`,
    },
    {
      h: 'Use it', art: <><PotionBottle kind="heat" color="lava" power={1} size={42} /><span className="pg-op">→</span><span className="pg-fire" aria-hidden="true">🔥</span></>,
      t: `Potions wait in the bag button on the right, which holds ${MAX_POTIONS}. Open it and drag a flask onto a fire.`,
    },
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
            <li key={s.h}>
              <div className="pg-art">{s.art}</div>
              <div className="pg-text"><b><span className="pg-n">{i + 1}</span>{s.h}</b><p>{s.t}</p></div>
            </li>
          ))}
        </ol>

        <h3 className="pt-h">Strength</h3>
        <p className="cl-note">The rarest gem in the field sets how strong a potion is. Example, Warmth: </p>
        <div className="pg-ladder">
          {RARITIES.map((r, i) => (
            <div key={r.id}><Gem color="lava" rarity={r.id} size={32} /><span>{r.name}</span><b>+{heatBoost(i)}%</b></div>
          ))}
        </div>

        <p className="cl-note">Colour bonus: a potion made with a gem of the same colour as the fire you use it on is one step stronger.</p>
        <button type="button" className="pg-go" onClick={onOpenGems}>Open Gems</button>

        <h3 className="pt-h">Recipes</h3>
        <p className="cl-note">A potion is made from what the three gems are worth, not from their colours: Common 1, Uncommon 2, Rare 3, Epic 4, Legendary 5. Add them up, in any order. Each total makes one potion. These are examples of how to reach it.</p>
        {Object.entries(POTION_BY_VALUE).filter(([v]) => v !== '15').map(([v, kind]) => {
          const info = POTIONS[kind];
          const total = Number(v);
          return (
            <div key={v} className="pt-recipe">
              <PotionBottle kind={kind} color="classic" power={0} size={52} />
              <div className="pt-recipe-text">
                <b>{info.name}</b>
                <small>{info.blurb(0)}</small>
                <span className="pg-combo" aria-label={`Worth ${total}`}>
                  {VALUE_EXAMPLES[total].map((r, i) => <Gem key={i} color="sky" rarity={RARITIES[r].id} size={26} />)}
                  <em className="pg-sum">= {kind === 'golden' ? '14 or 15' : total}</em>
                </span>
                <span className="pg-cost"><FluxIcon size={14} /> {brewCost(kind, 0)} to {brewCost(kind, 4)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
