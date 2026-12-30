import { useEffect, type ReactNode } from 'react';
import { FluxIcon } from './FluxIcon';
import { Gem } from './Gem';
import { PotionBottle } from './PotionBottle';
import { FLUX_FOR, RARITIES } from './collection';
import { BREW_GEMS, MAX_POTIONS, OVERCHARGE_FLUX, POTIONS, brewCost, heatBoost, type PotionKind } from './potions';

type Slot = 'flame' | 'blossom' | 'tide' | 'forest' | 'moon' | 'any' | 'same' | 'bright';
const TONE: Record<Slot, string> = { flame: '#FF8A3D', blossom: '#F58AC8', tide: '#4F8EF7', forest: '#4FD08A', moon: '#CFD6E8', any: 'transparent', same: '#FFFFFF', bright: '#FFD84D' };
const MARK: Partial<Record<Slot, string>> = { any: '?', same: '=', bright: '★' };
/** Every combination, as the three gems that make it. */
const BOOK: { title: string; note: string; items: { kind: PotionKind; slots: [Slot, Slot, Slot] }[] }[] = [
  { title: 'Flame gems', note: 'reds, oranges, yellows', items: [{ kind: 'heat', slots: ['flame', 'flame', 'any'] }, { kind: 'ashes', slots: ['flame', 'flame', 'flame'] }] },
  { title: 'Tide gems', note: 'blues and teals', items: [{ kind: 'everwarm', slots: ['tide', 'tide', 'any'] }, { kind: 'time', slots: ['tide', 'tide', 'tide'] }] },
  { title: 'Blossom gems', note: 'pinks and purples', items: [{ kind: 'treat', slots: ['blossom', 'blossom', 'any'] }, { kind: 'chatter', slots: ['blossom', 'blossom', 'blossom'] }] },
  { title: 'Forest gems', note: 'greens', items: [{ kind: 'gift', slots: ['forest', 'forest', 'any'] }] },
  { title: 'Moon gems', note: 'white, silver, black', items: [{ kind: 'moonlight', slots: ['moon', 'moon', 'any'] }] },
  { title: 'Mixed', note: 'different families together', items: [{ kind: 'chameleon', slots: ['any', 'any', 'moon'] }, { kind: 'lucky', slots: ['flame', 'tide', 'forest'] }] },
  { title: 'Special', note: 'these come first', items: [{ kind: 'fireworks', slots: ['same', 'same', 'same'] }, { kind: 'golden', slots: ['bright', 'bright', 'bright'] }] },
];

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
      t: `In Gems, drag ${BREW_GEMS} gems into the crafting field at the bottom. Each combination makes one particular potion (see the list below): it appears next to the field, and a tap takes it. Overcharge adds a step of strength for ${OVERCHARGE_FLUX} more flux.`,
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
        <p className="cl-note">The rarest gem in the field sets how strong a potion is. Example, Warmth:</p>
        <div className="pg-ladder">
          {RARITIES.map((r, i) => (
            <div key={r.id}><Gem color="lava" rarity={r.id} size={32} /><span>{r.name}</span><b>+{heatBoost(i)}%</b></div>
          ))}
        </div>

        <button type="button" className="pg-go" onClick={onOpenGems}>Open Gems</button>

        <h3 className="pt-h">Combinations</h3>
        <p className="cl-note">Every three gems make exactly one potion, in any order. A ? is any gem. Two of a family and one other gem make the basic potion; three of a family make the strong one.</p>
        {BOOK.map((g) => (
          <div key={g.title} className="pg-group">
            <h4>{g.title} <small>{g.note}</small></h4>
            {g.items.map(({ kind, slots }) => {
              const info = POTIONS[kind];
              return (
                <div key={kind} className="pt-recipe">
                  <PotionBottle kind={kind} color="classic" power={0} size={52} />
                  <div className="pt-recipe-text">
                    <b>{info.name}</b>
                    <small>{info.blurb(0)}</small>
                    <span className="pg-combo" aria-label={info.recipe}>
                      {slots.map((sl, i) => <i key={i} className={`pg-slot ${sl}`} style={{ background: TONE[sl] }}>{MARK[sl]}</i>)}
                    </span>
                    <span className="pg-need">{info.recipe}</span>
                    <span className="pg-cost"><FluxIcon size={14} /> {brewCost(kind, 0)} to {brewCost(kind, 4)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
