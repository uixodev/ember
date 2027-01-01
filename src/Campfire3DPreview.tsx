import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FeedSheet } from './components/ui/FeedSheet';
import { play, playHeat, unlockAudio } from './sound';
import { resumeAmbience, setAmbience, setMix } from './ambience';
import { conditionsAt, skyAt, skyGradient, windAmount, type WeatherSetting } from './campfire3d/atmosphere';
import { HeatIcon } from './components/ui/HeatIcon';
import { Segmented } from './components/ui/Tabs';
import { SANDBOX, fromClassic, loadSaved, parseSaved, resetSandbox, save, toJson, type Fire } from './campfire3d/saved';
import { MAX_HEAT, NO_COOLING, RATES, SIZE_COOLS, SIZE_RATE, rateText } from './campfire3d/cooling';
import { LevelUp } from './campfire3d/LevelUp';
import { Shield } from './campfire3d/Shield';
import { TIERS, WOOD_XP, levelOfXp, progressInLevel, tierOfLevel, xpMultiplier, xpToReach, type Tier } from './campfire3d/mastery';
import { CollectionScreen } from './campfire3d/CollectionScreen';
import { RankingScreen } from './campfire3d/RankingScreen';
import { TasksScreen } from './campfire3d/TasksScreen';
import { JournalScreen } from './campfire3d/JournalScreen';
import { addDays, addNote, editNote, removeNote, type JournalEntry } from './campfire3d/journal';
import { addThought, bubblesOf, patchThought, removeThought, type Look } from './campfire3d/thoughts';
import { ThoughtEditor } from './campfire3d/ThoughtEditor';
import { ThoughtsSheet } from './campfire3d/ThoughtsSheet';
import { addAsh, addBurning, finishBurning, newestFirst, postpone, relightAsh } from './campfire3d/burning';
import { BurningPanel, WoodPic } from './campfire3d/BurningPanel';
import { setMusic } from './music';
import { PotionBottle } from './campfire3d/PotionBottle';
import { PotionGuide } from './campfire3d/PotionGuide';
import { POTIONS, brew, coolingElapsed, removePotion, shownColor, usePotion, type PotionKind } from './campfire3d/potions';
import { Gem } from './campfire3d/Gem';
import { RARITIES, addGem, emptyCollection, recordFeed, rollGems, fuse, FUSE, fuseBlock, type Rarity, type Collection, type GemDrop } from './campfire3d/collection';
import { DEFAULT_RUIN_HOURS, HOUR, RUIN_CHOICES, coldForMs, deadForMs, drainPerHour, msUntilNoXp, ruinProgress, xpAfterCold } from './campfire3d/neglect';
import { SparkLog, type LogEvent } from './campfire3d/SparkLog';
import { ConfirmSheet } from './components/ui/Sheets';
import { Sheet } from './components/ui/Sheet';
import { Button } from './components/ui/Button';
import { useCloud } from './cloud/useCloud';
import { LEVEL_NAMES, formatSpan, formatWhen } from './engine/format';
import { DEFAULT_ACTIVE_HOURS, type Level as HeatLevel } from './engine/heat';
import { CampfireWorld, FIRE_STYLES, MAX_FIRES, layoutFires, type GroundGem, type DragState, type FireStyle, type LabelPos, type Level, type Size } from './campfire3d/world';
import { CREATURE_IDS, CREATURE_NAMES, autoCreature, type CreatureId, type PetId } from './campfire3d/creatures';
import { COMBO_IDS, FIRE_COLOR_IDS, PALETTES, type PaletteId } from './campfire3d/palettes';
import { STICKS, type StickKind } from './campfire3d/sticks';
import type { FeedEntry } from './store/store';
import './campfire.css';
import './campfire3d.css';

/**
 * The campfire app: one fixed screen, no scrolling, saved on this device. Every area is its own campfire.
 * Drag wood from the dock onto a fire, say what you did, log it, and watch it burn.
 * Open with ?campfire3d.
 */

type Live = Fire & { frozen: boolean; draining: boolean; drain: number; smoke: number; pct: number; level: Level; progress: number; lvl: number; tier: Tier; realTier: Tier; ruin: number; coldMs: number };

const levelOf = (p: number): Level => (p <= 0 ? 0 : p < 30 ? 1 : p < 70 ? 2 : 3);
const DAY = 86_400_000;
/** The XP a fire has right now: it drains while the fire sits at 0%. */
const currentXp = (f: { percent: number; rate: number; since: number; xp: number; frozenAt?: number; slow?: { from: number; until: number } }, atReal: number): number => {
  const at = f.frozenAt ?? atReal;
  const pct = Math.max(0, f.percent - (f.rate * coolingElapsed(f.since, at, f.slow)) / DAY);
  return Math.round(xpAfterCold(f.xp, pct <= 0 ? coldForMs(f.percent, f.rate, f.since, at) : 0));
};
/** How fast a fire cools, in percent per day, from slow to fast. */
const coldAfter = (pct: number, rate: number) => (pct / rate) * DAY;

const mk = (id: string, name: string, percent: number, _rate: number, size: Size, color: PaletteId, style: FireStyle = 'camp', main = false, xp = 0): Fire => ({
  area: { id, name, place: main ? 'main' : 'side', coolingMinutes: main ? 150 : 1440, sparks: [`Spend 5 minutes on ${name || 'it'}`], level: levelOf(percent), levelSince: 0, createdAt: 0 },
  percent, xp, since: Date.now(), rate: SIZE_RATE[size], size, color, style, creature: 'auto', main,
});

const SAMPLE: Fire[] = [
  mk('js', 'JavaScript', 55, 150, 4, 'classic', 'camp', true),
  mk('clean', 'Cleaning', 85, 50, 2, 'green', 'inferno'),
  mk('read', 'Reading', 20, 75, 2, 'crimson', 'camp'),
  mk('draw', 'Drawing', 62, 35, 1, 'gold', 'candle'),
  mk('guitar', 'Guitar', 0, 50, 2, 'sapphire', 'crystal'),
  mk('piano', 'Piano', 92, 35, 3, 'aurora', 'swirl'),
  mk('run', 'Running', 33, 100, 2, 'lava', 'torch'),
  mk('es', 'Spanish', 45, 75, 3, 'sky', 'wisp'),
  mk('cook', 'Cooking', 75, 20, 1, 'amber', 'inferno'),
  mk('write', 'Writing', 0, 35, 2, 'ice', 'crystal'),
  mk('med', 'Meditate', 50, 100, 1, 'mint', 'wisp'),
  mk('garden', 'Garden', 28, 20, 1, 'lime', 'candle'),
];
// hand every area a different creature in turn, so the Hot fires don't all get the same one
[11, 5, 2, 16, 1, 43, 28, 10, 6, 61, 3, 9].forEach((level, i) => { SAMPLE[i].xp = xpToReach(level) + (i * 7) % 20; });
SAMPLE.forEach((f, i) => { f.creature = CREATURE_IDS[(i + 5) % CREATURE_IDS.length]; });

layoutFires(SAMPLE.length).forEach((p, i) => { SAMPLE[i].pos = p; });

const SIZE_NAMES: Record<Size, string> = { 1: 'Small', 2: 'Medium', 3: 'Large', 4: 'Huge' };
const HOURS = DEFAULT_ACTIVE_HOURS;
const VIEWS = [{ azimuth: 0, polar: 0.84 }, { azimuth: 0, polar: 0.3 }, { azimuth: Math.PI / 2, polar: 1.2 }];

interface Pending { fireId: string; kind: StickKind; stickId: number | null }
type Panel = null | 'customise' | 'menu' | 'cool' | 'burning';
type Tab = 'size' | 'colour' | 'style' | 'creature' | 'level';

// fixed stars, so the sky does not change between visits
const STARS = Array.from({ length: 70 }, (_, i) => { const r = (n: number) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; return { x: r(1) * 100, y: r(2) * 70, r: 1 + Math.round(r(3) * 1.6), d: r(4) * 4 }; });

/** Shrink a bubble to its text: wrapped lines leave an empty strip on the right of a fixed-width box, so measure the longest line. */
function fitBubble(el: HTMLElement): void {
  const span = el.querySelector('span');
  if (!span) return;
  el.style.width = '';
  const range = document.createRange();
  range.selectNodeContents(span);
  const rects = [...range.getClientRects()];
  if (!rects.length) return;
  const line = Math.max(...rects.map((r) => r.width));
  const pad = el.offsetWidth - span.clientWidth; // padding, and the count badge if there is one
  const want = Math.ceil(line + pad + 1);
  if (want < el.offsetWidth) el.style.width = `${want}px`;
}

export default function Campfire3DPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<CampfireWorld | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewIndex = useRef(0);
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState(true);
  const [creaturesAll, setCreaturesAll] = useState(false);
  const [held, setHeld] = useState<StickKind | null>(null);
  const [icons, setIcons] = useState<Partial<Record<StickKind, string>>>({});
  const [stored] = useState(loadSaved);
  const [fires, setFires] = useState<Fire[]>(() => (SANDBOX && stored.data.fires.length === 0 ? SAMPLE.map((f) => ({ ...f, since: Date.now() })) : stored.data.fires));
  const [saveFailed, setSaveFailed] = useState(stored.problem);
  const fileRef = useRef<HTMLInputElement>(null);
  const [moving, setMoving] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 10_000); return () => window.clearInterval(t); }, []);
  const [events, setEvents] = useState<LogEvent[]>(() => stored.data.events);
  const [collection, setCollection] = useState<Collection>(() => stored.data.collection);
  const [ground, setGround] = useState<GroundGem[]>(() => stored.data.ground);
  const [journal, setJournal] = useState<JournalEntry[]>(() => stored.data.journal);
  const [journalOpen, setJournalOpen] = useState(false);
  // the thoughts of a fire only show once you have tapped that fire; tapping the ground hides them again
  const [revealed, setRevealed] = useState<string | null>(null);
  const [thoughtsOf, setThoughtsOf] = useState<string | null>(null);
  const [thoughtEdit, setThoughtEdit] = useState<{ fireId: string; id: string | null } | null>(null);
  const gemTapRef = useRef<(id: string) => void>(() => undefined);
  const frozenRef = useRef<Set<string>>(new Set());
  const [collectOpen, setCollectOpen] = useState(false);
  const [potionsOpen, setPotionsOpen] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [flask, setFlask] = useState<{ id: string; x: number; y: number } | null>(null);
  const [rankOpen, setRankOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [pwDone, setPwDone] = useState(false);
  const savedVersion = useMemo(() => [fires, events, collection, ground, journal], [fires, events, collection, ground, journal]);
  const cloud = useCloud(!SANDBOX, () => ({ fires, events, collection, ground, journal }), (d) => { setJournal(d.journal); setFires(d.fires); setEvents(d.events); setCollection(d.collection); setGround(d.ground); setSel(d.fires[0]?.area.id ?? null); }, savedVersion);
  const [creatureIcons, setCreatureIcons] = useState<Partial<Record<CreatureId, string>>>({});
  const [styleIcons, setStyleIcons] = useState<Partial<Record<FireStyle, string>>>({});
  const [toast, setToast] = useState<{ key: number; text: string; gem?: GemDrop } | null>(null);
  useEffect(() => { setSaveFailed(!save({ fires, events, collection, ground, journal })); }, [fires, events, collection, ground, journal]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4200); return () => window.clearTimeout(t); }, [toast]);
  const [logOpen, setLogOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  // the little help bubble over the heat and XP bars
  const [tip, setTip] = useState<'heat' | 'xp' | null>(null);
  useEffect(() => { if (!tip) return; const t = window.setTimeout(() => setTip(null), 6000); return () => window.clearTimeout(t); }, [tip]);
  // Atmosphere: sky by the real time, weather, nature sounds and a companion that walks between the fires. Kept on this device.
  type Atmo = { sky: boolean; weather: WeatherSetting; sounds: boolean; music: boolean; musicVol: number; pet: PetId | 'none' };
  const [atmo, setAtmo] = useState<Atmo>(() => {
    const d: Atmo = { sky: true, weather: 'auto', sounds: true, music: true, musicVol: 0.5, pet: 'cinder' };
    try {
      const got = JSON.parse(window.localStorage.getItem('ember:atmo') ?? '{}') as Partial<Atmo> & { petV?: number };
      // the companion used to be a fire creature; the new little Cinder replaces it once
      if (!got.petV) { got.pet = 'cinder'; got.petV = 2; }
      return { ...d, ...got };
    } catch { return d; }
  });
  const patchAtmo = (p: Partial<Atmo>) => setAtmo((a) => { const n = { ...a, ...p }; try { window.localStorage.setItem('ember:atmo', JSON.stringify({ ...n, petV: 2 })); } catch { /* it just will not be remembered */ } return n; });
  // the clock moves once a minute, and again when you come back to the page
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setClock(new Date());
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const sky = useMemo(() => (atmo.sky ? skyAt(clock) : { night: 0, glow: 0, phase: 'day' as const, sunrise: 6, sunset: 20 }), [atmo.sky, clock]);
  const cond = useMemo(() => conditionsAt(clock, atmo.weather), [clock, atmo.weather]);
  // Battery saver: lower resolution and slower drawing. You can switch it yourself; otherwise it turns on when the battery is low.
  const [saverPref, setSaverPref] = useState<'on' | 'off' | null>(() => { try { const v = window.localStorage.getItem('ember:saver'); return v === 'on' || v === 'off' ? v : null; } catch { return null; } });
  const [batteryLow, setBatteryLow] = useState(false);
  // How long a fire may stay cold before a creature of gloom wrecks it (hours; 0 = never).
  const [ruinHours, setRuinHours] = useState<number>(() => { try { const v = window.localStorage.getItem('ember:neglect'); if (v === 'off') return 0; const n = Number(v); return RUIN_CHOICES.includes(n) ? n : DEFAULT_RUIN_HOURS; } catch { return DEFAULT_RUIN_HOURS; } });
  const chooseRuin = (h: number) => { setRuinHours(h); try { window.localStorage.setItem('ember:neglect', h ? String(h) : 'off'); } catch { /* not remembered */ } };
  const saver = saverPref ? saverPref === 'on' : batteryLow;
  const saverRef = useRef(saver);
  saverRef.current = saver;
  useEffect(() => {
    type Battery = EventTarget & { level: number; charging: boolean };
    let bat: Battery | null = null;
    const check = () => { if (bat) setBatteryLow(bat.level <= 0.2 && !bat.charging); };
    (navigator as unknown as { getBattery?: () => Promise<Battery> }).getBattery?.().then((b) => {
      bat = b; check();
      b.addEventListener('levelchange', check); b.addEventListener('chargingchange', check);
    }).catch(() => undefined);
    return () => { bat?.removeEventListener('levelchange', check); bat?.removeEventListener('chargingchange', check); };
  }, []);
  useEffect(() => { worldRef.current?.setQuality(saver ? 'saver' : 'full'); }, [saver]);
  const toggleSaver = () => {
    const next = saver ? 'off' : 'on';
    setSaverPref(next);
    try { window.localStorage.setItem('ember:saver', next); } catch { /* it just will not be remembered */ }
  };
  const [focusId, setFocusId] = useState<string | null>(null);
  const sparksToday = useMemo(() => { const d = new Date(now); return events.filter((e) => e.at >= new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()).length; }, [events, now]);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(stored.data.fires[0]?.area.id ?? (SANDBOX ? SAMPLE[0].area.id : null));
  const [drag, setDrag] = useState<DragState | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [tab, setTab] = useState<Tab>('size');
  useEffect(() => { setTip(null); }, [sel, panel]);

  // trying a design out on a fire: not saved, gone when you reload
  const [preview, setPreview] = useState<Record<string, Tier>>({});
  const [pop, setPop] = useState<{ id: string; key: number; up: boolean; text?: string; gainXp?: number; mult?: number; from?: number; to?: number; tierFrom?: Tier; tierTo?: Tier } | null>(null);
  const popEl = useRef<HTMLDivElement>(null);
  const popId = useRef<string | null>(null);
  popId.current = pop?.id ?? null;
  const shown = useMemo<Live[]>(() => fires.filter((f) => !f.archivedAt).map((f) => {
    const at = f.frozenAt ?? now;
    const pct = Math.max(0, f.percent - (f.rate * coolingElapsed(f.since, at, f.slow)) / DAY);
    const coldMs0 = pct <= 0 ? coldForMs(f.percent, f.rate, f.since, at) : 0;
    const xpNow = Math.round(xpAfterCold(f.xp, coldMs0));
    const lvl = levelOfXp(xpNow);
    const realTier = tierOfLevel(lvl).tier;
    const coldMs = coldMs0;
    const frozen = f.frozenAt !== undefined;
    const draining = pct <= 0 && xpNow > 0 && !frozen;
    return { ...f, color: shownColor(f.color, f.tint, now), frozen, xp: xpNow, draining, drain: draining ? drainPerHour(f.xp, coldMs) : 0, smoke: draining ? Math.min(1, 0.3 + (coldMs / HOUR) / 40) : 0, pct, level: levelOf(pct), progress: pct / 100, lvl, realTier, tier: preview[f.area.id] ?? realTier, coldMs, ruin: ruinProgress(deadForMs(f.xp, coldMs), ruinHours) };
  }), [fires, now, preview, ruinHours]);
  const chosen = shown.find((f) => f.area.id === sel);
  frozenRef.current = new Set(shown.filter((f) => f.frozen).map((f) => f.area.id));
  const pendingFire = pending ? shown.find((f) => f.area.id === pending.fireId) : undefined;
  // what each piece of wood is worth right now: more when the selected fire is Warm or Hot
  const dockMult = chosen ? xpMultiplier(chosen.level) : 1;
  const overFire = drag?.overFire ? shown.find((f) => f.area.id === drag.overFire) : undefined;

  // The page is one fixed screen: nothing to scroll.
  useEffect(() => {
    document.documentElement.classList.add('c3-lock');
    // pinching or ctrl+scrolling must zoom the scene only, never the page itself
    const stop = (e: Event) => e.preventDefault();
    const wheel = (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault(); };
    const opts = { passive: false } as const;
    document.addEventListener('wheel', wheel, opts);
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, opts);
    return () => {
      document.documentElement.classList.remove('c3-lock');
      document.removeEventListener('wheel', wheel);
      for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.removeEventListener(t, stop);
    };
  }, []);

  // the level shield floats over the fire it belongs to
  const burningCountRef = useRef<(id: string) => number>(() => 0);
  const chipEls = useRef(new Map<string, HTMLElement>());
  const bubbleEls = useRef(new Map<string, HTMLElement>());
  // the companion comments on what is going on, in a little speech bubble over its head
  const [say, setSay] = useState<{ text: string; key: number } | null>(null);
  const sayEl = useRef<HTMLDivElement | null>(null);
  const petRef = useRef<{ x: number; y: number; inView: boolean; mood: 'happy' | 'calm' | 'sad'; target: string | null; walking: boolean; joy: number } | null>(null);
  const lastSay = useRef(Date.now() - 15_000);
  const nameOfRef = useRef<(id: string | null) => string | null>(() => null);
  const speak = useCallback((text: string) => {
    lastSay.current = Date.now();
    setSay({ text, key: lastSay.current });
    window.setTimeout(() => setSay((c) => (c && c.key === lastSay.current ? null : c)), 5600);
  }, []);
  useEffect(() => {
    const pick = <T,>(l: T[]): T => l[Math.floor(Math.random() * l.length)];
    const id = window.setInterval(() => {
      const pet = petRef.current;
      if (!pet || !pet.inView || document.hidden) return;
      if (Date.now() - lastSay.current < 24_000 + Math.random() * 22_000) return;
      const name = nameOfRef.current(pet.target);
      const lines = pet.mood === 'sad'
        ? ['It is getting cold here…', 'Brr. Could we feed one?', 'Somebody is waiting for wood.', 'Shhh, the embers are sleepy.']
        : pet.mood === 'happy'
          ? ['So warm and cosy!', 'Look how it glows!', 'This is my favourite spot.', 'Cinder approves. Very bright!', 'Tiny sparks are dancing!']
          : ['Hm, what is burning today?', 'A calm evening.', 'Did you drink some water?', 'One small stick is enough.', 'Tick, tick, tick…'];
      if (name && pet.walking) lines.push(`Off to see ${name}!`, `How is ${name} doing?`);
      speak(pick(lines));
    }, 3000);
    return () => window.clearInterval(id);
  }, [speak]);

  // tapping the companion makes it say something
  const petTapRef = useRef<() => void>(() => undefined);
  petTapRef.current = () => {
    const pet = petRef.current;
    const name = nameOfRef.current(pet?.target ?? null);
    const lines = ['Hehe, that tickles!', 'Hi there! ✨', 'Boop!', 'I am Cinder, the sparkle keeper.', 'Did you bring wood?', 'Shiny, right?', 'Psst… feed the coldest one first.', 'Look, I can glow!'];
    if (name) lines.push(`I am heading to ${name}.`);
    if (pet?.mood === 'sad') lines.push('Could we warm things up a little?');
    if (pet?.mood === 'happy') lines.push('Everything is so warm today!');
    speak(lines[Math.floor(Math.random() * lines.length)]);
  };
  // shrink the speech bubble to its longest line, so there is no empty strip after a wrapped line
  useLayoutEffect(() => {
    const box = sayEl.current;
    const span = box?.querySelector('span');
    if (!box || !span) return;
    box.style.width = '';
    const range = document.createRange();
    range.selectNodeContents(span);
    const lines = [...range.getClientRects()];
    if (!lines.length) return;
    const pad = span.offsetWidth - span.clientWidth + 24;
    box.style.width = `${Math.ceil(Math.max(...lines.map((r) => r.width)) + pad + 2)}px`;
  }, [say]);
  const onFrame = useCallback((labels: LabelPos[], pet?: typeof petRef.current) => {
    petRef.current = pet ?? null;
    const sb = sayEl.current;
    if (sb) {
      if (pet && pet.inView) { sb.style.transform = `translate(${pet.x.toFixed(1)}px, ${pet.y.toFixed(1)}px) translate(-50%, -100%)`; sb.style.opacity = '1'; }
      else sb.style.opacity = '0';
    }
    // the task chips stay over their fires
    for (const l of labels) {
      const c = chipEls.current.get(l.id);
      if (!c) continue;
      if (l.inView && !l.covered && l.ax > -20 && l.ax < window.innerWidth + 20) { c.style.transform = `translate(${l.cx.toFixed(1)}px, ${l.cy.toFixed(1)}px) translate(-50%, -100%)`; c.style.opacity = ''; c.style.pointerEvents = ''; } else { c.style.opacity = '0'; c.style.pointerEvents = 'none'; }
    }
    // the thoughts float around their fire like thought bubbles. Each one takes the first spot on a ring around the fire
    // where it fits on the screen and does not cover another bubble of the same fire. A bubble you dragged keeps its own
    // offset from its spot.
    if (bubbleEls.current.size) {
      const at = new Map(labels.map((l) => [l.id, l]));
      const SPOTS = [-30, 210, 30, 150, -90, -62, 242, 0, 180, 62, 118]; // degrees on the ring: 0 is right, 90 is down
      const byFire = new Map<string, HTMLElement[]>();
      for (const el of bubbleEls.current.values()) { const k = el.dataset.fire ?? ''; const l = byFire.get(k); if (l) l.push(el); else byFire.set(k, [el]); }
      const W = window.innerWidth;
      for (const [fireId, els] of byFire) {
        const l = at.get(fireId);
        els.sort((x, y) => Number(x.dataset.slot) - Number(y.dataset.slot));
        if (!l || !l.inView || l.ax < -60 || l.ax > W + 60) { for (const el of els) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } continue; }
        const tall = Math.max(44, l.y - l.ay);
        const cx = l.ax, cy = l.ay + tall * 0.45;
        const rx = Math.max(46, tall * 0.55), ry = Math.max(38, tall * 0.5);
        const placed: { x: number; y: number; w: number; h: number }[] = [];
        for (const el of els) {
          const w = el.offsetWidth || 120, h = el.offsetHeight || 36;
          let best: { x: number; y: number; side: string } | null = null;
          for (const deg of SPOTS) {
            const a = (deg * Math.PI) / 180, c = Math.cos(a);
            const px = cx + c * rx, py = cy + Math.sin(a) * ry;
            const side = c > 0.2 ? 'r' : c < -0.2 ? 'l' : 't';
            const x = side === 'r' ? px : side === 'l' ? px - w : px - w / 2;
            const y = side === 't' ? py - h : py - h / 2;
            if (x < 4 || x + w > W - 4 || y < 56) continue;
            if (placed.some((q) => x < q.x + q.w + 6 && x + w + 6 > q.x && y < q.y + q.h + 6 && y + h + 6 > q.y)) continue;
            best = { x, y, side }; break;
          }
          if (!best) { const x = Math.max(4, Math.min(W - w - 4, cx - w / 2)); best = { x, y: cy - ry - h - placed.length * (h + 6), side: 't' }; }
          placed.push({ x: best.x, y: best.y, w, h });
          const ox = Number(el.dataset.dx ?? 0), oy = Number(el.dataset.dy ?? 0);
          // a bubble you dragged turns its tail towards the fire from wherever it ended up
          let side = best.side;
          if (ox || oy) {
            const mx = best.x + ox + w / 2 - cx, my = best.y + oy + h / 2 - cy;
            side = Math.abs(mx) < w * 0.3 && my < 0 ? 't' : mx > 0 ? 'r' : 'l';
          }
          el.dataset.side = side;
          el.style.transform = `translate(${(best.x + ox).toFixed(1)}px, ${(best.y + oy).toFixed(1)}px)`;
          el.style.opacity = ''; el.style.pointerEvents = '';
        }
      }
    }
    const el = popEl.current;
    if (!el || !popId.current) return;
    const l = labels.find((x) => x.id === popId.current);
    if (l && l.visible) { el.style.transform = `translate(${l.ax.toFixed(1)}px, ${l.ay.toFixed(1)}px) translate(-50%, -100%)`; el.style.opacity = ''; } else el.style.opacity = '0';
  }, []);
  useEffect(() => {
    if (!pop) return;
    const t = window.setTimeout(() => setPop(null), pop.up ? (pop.tierTo && pop.tierFrom && pop.tierTo > pop.tierFrom ? 5200 : 3800) : 2400);
    return () => window.clearTimeout(t);
  }, [pop]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const world = new CampfireWorld(canvas, {
        onFrame,
        onPetTap: () => petTapRef.current(),
        onSelectFire: (id) => { setRevealed(id); if (id) { setSel(id); setPop({ id, key: Date.now(), up: false }); if (burningCountRef.current(id) > 0) setPanel('burning'); } },
        onDrag: (s) => setDrag(s.dragging ? s : null),
        onDrop: (fireId, kind, stickId) => {
          if (frozenRef.current.has(fireId)) { worldRef.current?.returnStick(stickId); play('error'); setToast({ key: Date.now(), text: 'This fire is frozen. Unfreeze it to feed it.' }); return; }
          play('wood'); setHint(false); setPending({ fireId, kind, stickId });
        },
        onInteract: () => setHint(false),
        onFireHold: (id, x, y) => { setSel(id); setMenu({ id, x, y }); },
        onGemTap: (id) => gemTapRef.current(id),
        onFireMoved: (id, x, z) => setFires((all) => all.map((f) => (f.area.id === id ? { ...f, pos: { x, z } } : f))),
        reducedMotion: reduced,
      });
      worldRef.current = world;
      world.setQuality(saverRef.current ? 'saver' : 'full');
      (window as unknown as { __world: CampfireWorld }).__world = world;
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.dispatchEvent(new Event('ember-ready'))));
      const t = window.setTimeout(() => { setIcons(world.renderIcons()); }, 250);
      return () => { window.clearTimeout(t); world.dispose(); worldRef.current = null; };
    } catch {
      setFailed(true);
      window.dispatchEvent(new Event('ember-ready'));
    }
  }, [onFrame]);

  // keep the fires centred in the part of the screen the controls leave free
  useEffect(() => {
    const measure = () => {
      const bottom = bottomRef.current?.offsetHeight ?? 0;
      stageRef.current?.style.setProperty('--c3-bottom', `${bottom}px`);
      stageRef.current?.style.setProperty('--c3-right', `${Math.round(window.innerWidth - (bottomRef.current?.getBoundingClientRect().right ?? window.innerWidth))}px`);
      stageRef.current?.style.setProperty('--c3-left', `${Math.round(bottomRef.current?.getBoundingClientRect().left ?? 0)}px`);
      // on a wide screen a panel opens as a drawer on the right: the scene is then centred in what is left
      const drawer = window.matchMedia('(min-width: 900px)').matches ? stageRef.current?.querySelector('.c3-panel') : null;
      worldRef.current?.setInsets(topRef.current?.offsetHeight ?? 0, bottom, drawer ? drawer.getBoundingClientRect().width + 40 : 0);
    };
    measureRef.current = measure;
    measure();
    const ro = new ResizeObserver(measure);
    if (topRef.current) ro.observe(topRef.current);
    if (bottomRef.current) ro.observe(bottomRef.current);
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [failed]);
  const measureRef = useRef<() => void>(() => undefined);

  // every creature is open: "auto" gives each fire its own
  const resolveCreature = (c: Fire['creature'], id: string): CreatureId | 'none' => (c === 'none' ? 'none' : c !== 'auto' ? c : autoCreature(id));
  // which fires already use each colour and creature, so the pickers can show it
  const usedColors = useMemo(() => { const m = new Map<string, string[]>(); for (const f of shown) m.set(f.color, [...(m.get(f.color) ?? []), f.area.name || 'Unnamed']); return m; }, [shown]);
  const usedStyles = useMemo(() => { const m = new Map<string, string[]>(); for (const f of shown) m.set(f.style, [...(m.get(f.style) ?? []), f.area.name || 'Unnamed']); return m; }, [shown]);
  const usedCreatures = useMemo(() => { const m = new Map<string, string[]>(); for (const f of shown) { const c = resolveCreature(f.creature, f.area.id); if (c !== 'none') m.set(c, [...(m.get(c) ?? []), f.area.name || 'Unnamed']); } return m; }, [shown]);
  useEffect(() => {
    worldRef.current?.setFires(shown.map((f) => ({ id: f.area.id, level: f.level, progress: f.progress, size: f.size, color: f.color, style: f.style, creature: resolveCreature(f.creature, f.area.id), pos: f.pos, tier: f.tier, ruin: f.ruin, smoke: f.smoke, frozen: f.frozen, focus: f.focus, glow: !!(f.glow && f.glow > now), heat: f.pct, logs: f.burning?.map((b) => ({ id: b.id, kind: b.kind })) })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  useEffect(() => { if (focusId) { worldRef.current?.focusFire(focusId); setFocusId(null); } }, [focusId, shown]);
  useEffect(() => { worldRef.current?.setMoveMode(moving); }, [moving]);
  useEffect(() => { worldRef.current?.setGems(ground); }, [ground]);
  useEffect(() => { worldRef.current?.setSelected(sel); }, [sel]);
  useEffect(() => { worldRef.current?.setCreaturesAlways(creaturesAll); }, [creaturesAll]);
  useEffect(() => { worldRef.current?.setSky(sky.night, sky.glow); }, [sky.night, sky.glow, stored]);
  useEffect(() => { worldRef.current?.setWeather(cond); }, [cond, stored]);
  useEffect(() => { worldRef.current?.setCompanion(atmo.pet === 'none' ? null : atmo.pet); }, [atmo.pet, stored]);
  // nature sounds follow the scene: hot fires crackle louder, wind and rain follow the weather
  const natureHeat = useMemo(() => {
    const part = (pct: number) => Math.min(1, Math.max(0, pct) / 100);
    const chosenPct = shown.find((f) => f.area.id === sel)?.pct ?? 0;
    const others = shown.reduce((n, f) => n + (f.area.id === sel ? 0 : part(f.pct)), 0);
    return Math.min(1, 0.45 * part(chosenPct) + 0.2 * others);
  }, [shown, sel]);
  useEffect(() => {
    const wind = windAmount(cond);
    setMix({ heat: natureHeat, night: sky.night, wind, rain: cond.weather === 'rain' ? cond.intensity : 0, crickets: cond.season !== 'winter' && cond.weather === 'clear', birds: cond.season !== 'winter' || sky.night < 0.2 });
  }, [natureHeat, sky.night, cond]);
  useEffect(() => { setMusic(atmo.music, atmo.musicVol); return () => setMusic(false, 0); }, [atmo.music, atmo.musicVol]);
  useEffect(() => { setAmbience(atmo.sounds); return () => setAmbience(false); }, [atmo.sounds]);
  useEffect(() => {
    const again = () => resumeAmbience();
    window.addEventListener('pointerdown', again);
    return () => window.removeEventListener('pointerdown', again);
  }, []);

  const cancelPending = () => {
    if (pending?.stickId) worldRef.current?.returnStick(pending.stickId);
    setPending(null);
  };

  const groundRef = useRef<GroundGem[]>([]);
  groundRef.current = ground;
  const pickUpRef = useRef<(id: string, quiet?: boolean) => void>(() => undefined);
  const pickUp = (id: string, quiet = false) => {
    const g = groundRef.current.find((x) => x.id === id);
    if (!g) return;
    worldRef.current?.collectGem(id);
    setGround((all) => all.filter((x) => x.id !== id));
    setCollection((c) => addGem(c, { color: g.color, rarity: g.rarity }, g.from));
    if (quiet) return;
    play('fed');
    setToast({ key: Date.now(), text: `${RARITIES.find((x) => x.id === g.rarity)?.name} ${PALETTES[g.color].name} gem collected${g.from ? ` from ${g.from}` : ''}`, gem: { color: g.color, rarity: g.rarity } });
  };
  pickUpRef.current = pickUp;
  gemTapRef.current = (id) => pickUp(id);

  // a gem hops out of the fire and lands on the ground: tap it to pick it up
  const spawnGem = (fire: Live, drop: GemDrop) => {
    const scale = [0.78, 0.92, 1.08, 1.28][fire.size - 1];
    const a = Math.random() * Math.PI * 2, r = (1.9 + Math.random() * 0.9) * scale;
    const origin = fire.pos ?? { x: 0, z: 0 };
    const gem: GroundGem = { id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, color: drop.color as PaletteId, rarity: drop.rarity, from: fire.area.name || 'Unnamed', x: origin.x + Math.cos(a) * r, z: origin.z + Math.sin(a) * r, born: Date.now(), fromX: origin.x, fromZ: origin.z };
    if (groundRef.current.length >= 30) pickUpRef.current(groundRef.current[0].id, true);
    setGround((all) => [...all, gem]);
    play('levelUp');
    setToast({ key: Date.now(), text: `${RARITIES.find((x) => x.id === drop.rarity)?.name} ${PALETTES[fire.color].name} gem! Tap it to pick up`, gem: drop });
  };

  nameOfRef.current = (id) => (id ? shown.find((f) => f.area.id === id)?.area.name ?? null : null);
  burningCountRef.current = (id) => shown.find((f) => f.area.id === id)?.burning?.length ?? 0;

  // Feeding a fire: heat, XP, level-ups, a maybe gem and the log entry. A task in progress does this later, when you tick it done.
  const applyFeed = (fire: Live, kind: StickKind, note: string, minutes: number, stickId?: number) => {
    const to = levelOf(Math.min(MAX_HEAT, fire.pct + STICKS[kind].gain));
    play('woodBurn'); window.setTimeout(() => playHeat(to), 450);
    if (stickId) worldRef.current?.consumeStick(stickId); else worldRef.current?.flare(fire.area.id);
    worldRef.current?.cheerCompanion(fire.area.id);
    speak(['Yum! Thank you!', 'Oooh, that smells good!', 'Warm! Warm! Warm!', 'Great job!', 'More sparks!'][Math.floor(Math.random() * 5)]);
    const gain = STICKS[kind].gain;
    // XP: what the wood is worth, doubled when the fire is Warm and tripled when it is Hot. Nothing is wasted.
    const mult = xpMultiplier(fire.level);
    const earned = WOOD_XP[kind] * mult * (fire.gift ?? 1);
    const before = levelOfXp(fire.xp), after = levelOfXp(fire.xp + earned);
    const newDesign = tierOfLevel(after).tier > tierOfLevel(before).tier;
    window.setTimeout(() => {
      if (after > before) {
        play(newDesign ? 'big' : 'levelUp');
        const t = TIERS[tierOfLevel(after).tier - 1];
        worldRef.current?.celebrate(fire.area.id, [t.fill, '#FFFFFF', t.rim], newDesign);
      }
      setSel(fire.area.id);
      setPop({ id: fire.area.id, key: Date.now(), up: after > before, text: after > before ? (newDesign ? `New design: ${tierOfLevel(after).name}` : `Level ${after}`) : undefined, gainXp: earned, mult, from: before, to: after, tierFrom: tierOfLevel(before).tier, tierTo: tierOfLevel(after).tier });
    }, 1300);
    setFires((all) => all.map((f) => (f.area.id === fire.area.id ? { ...f, percent: Math.min(MAX_HEAT, fire.pct + gain), xp: currentXp(f, Date.now()) + earned, since: Date.now(), gift: undefined, lucky: undefined } : f)));
    if (fire.ruin > 0) window.setTimeout(() => { play('ignite'); setToast({ key: Date.now() + 2, text: fire.ruin >= 1 ? `${fire.area.name || 'The fire'} is rebuilt` : 'The gloom creature runs away' }); }, 700);
    // the collection: wood and XP counted, maybe a gem
    // a Lucky potion makes the first roll certain to pass, the rest stays random
    let sure = !!fire.lucky;
    const drops = rollGems(kind, fire.level, fire.color, fire.lucky ? () => (sure ? ((sure = false), 0) : Math.random()) : undefined);
    setCollection(recordFeed(collection, { kind, xp: earned, levelsGained: after - before, at: Date.now() }));
    // a gem hops out of the fire and lands on the ground: tap it to pick it up
    drops.forEach((drop, i) => window.setTimeout(() => spawnGem(fire, drop), 1500 + i * 450));
    setEvents((all) => [...all, { id: Date.now(), areaId: fire.area.id, areaName: fire.area.name, swatch: PALETTES[fire.color].swatch, at: Date.now(), note, minutes, gain, xp: earned }]);
  };

  // drag one gem onto another of the same kind: they fuse into one of the next rarity
  const doFuse = (color: string, rarity: Rarity) => {
    const why = fuseBlock(collection, color, rarity);
    const next = fuse(collection, color, rarity);
    if (!next || rarity === 'legendary') { play('error'); setToast({ key: Date.now(), text: why ?? 'Cannot fuse' }); return; }
    setCollection(next);
    const to = FUSE[rarity].to;
    play(to === 'legendary' || to === 'epic' ? 'big' : 'levelUp');
    setToast({ key: Date.now(), text: `${RARITIES.find((x) => x.id === to)?.name} ${PALETTES[color as PaletteId].name} gem made`, gem: { color, rarity: to } });
  };

  // potions: brewed from gems in the cauldron, dragged from the rack onto a fire
  const doBrew = (kind: PotionKind, picks: string[]) => {
    const r = brew(collection, kind, picks, `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`);
    if (!r) { play('error'); return; }
    setCollection(r.collection);
    play('ignite');
    setToast({ key: Date.now(), text: `${POTIONS[kind].name} potion brewed. Drag it from the rack onto a fire.` });
  };
  const potionOn = (potionId: string, fireId: string) => {
    const fire = shown.find((f) => f.area.id === fireId);
    const potion = collection.potions.find((p) => p.id === potionId);
    if (!fire || !potion) return;
    if (fire.frozen) { play('error'); setToast({ key: Date.now(), text: 'This fire is frozen. Unfreeze it first.' }); return; }
    const at = Date.now();
    const u = usePotion(potion, { slow: fire.slow, gift: fire.gift, tint: fire.tint }, fire.pct, MAX_HEAT, at, fire.color);
    let extra: Partial<Fire> = {};
    let text = u.text;
    const pw = u.match ? potion.power + 1 : potion.power;
    if (potion.kind === 'time') {
      const days = pw >= 3 ? 2 : 1;
      const r = postpone(fire.burning, days, addDays);
      if (!r.moved) { play('error'); setToast({ key: at, text: 'No deadlines are burning in this fire.' }); return; }
      extra = { burning: r.list };
      text = `${r.moved} deadline${r.moved === 1 ? '' : 's'} pushed back ${days} day${days === 1 ? '' : 's'}`;
    }
    if (potion.kind === 'ashes') {
      const n = pw >= 3 ? 2 : 1;
      const picked = newestFirst(fire.ash ?? []).slice(0, n);
      if (!picked.length) { play('error'); setToast({ key: at, text: 'There is no ash in this fire.' }); return; }
      let burning = fire.burning; let ash = fire.ash;
      for (const a of picked) { const { rest, task } = relightAsh(ash, a.id); ash = rest; if (task) burning = addBurning(burning, { id: task.id, kind: task.kind, note: task.note, at }); }
      extra = { burning, ash };
      text = `${picked.length} task${picked.length === 1 ? '' : 's'} back in the flames`;
    }
    setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, ...u.effects, ...extra, ...(u.heat !== undefined ? { percent: u.heat, xp: currentXp(f, at), since: at } : {}) } : f)));
    setCollection(removePotion(collection, potionId));
    play('ignite');
    worldRef.current?.flare(fireId);
    if (u.burst) { play('big'); worldRef.current?.celebrate(fireId, [PALETTES[fire.color].swatch, '#FFFFFF', '#FFD84D'], true); }
    if (u.chat) {
      const tales = ['Once a spark dreamed of becoming a star…', 'The logs whisper when nobody listens.', 'I once saw a gem hop out of the fire!', 'Every fire here has its own name.', 'Ember the ember lost a sock. Wait, no feet.', 'The moon keeps a spare flame, you know.', 'Shh, the coals are telling secrets.', 'Long ago all fires were one fire.'];
      for (let i = 0; i < u.chat; i++) window.setTimeout(() => speak(tales[Math.floor(Math.random() * tales.length)]), 400 + i * 5500);
    }
    if (u.cheer) { worldRef.current?.cheerCompanion(fireId); speak('Yum! Is that for me? Thank you!'); }
    setToast({ key: at, text: `${POTIONS[potion.kind].name}: ${text}${u.match ? ' · colour match, +1 strength' : ''}` });
  };
  const potionOnRef = useRef(potionOn);
  potionOnRef.current = potionOn;
  // a hint for a potion: on hover with a mouse, or when you tap it
  const [potionTip, setPotionTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const tipTimer = useRef<number | undefined>(undefined);
  const showTip = (id: string, el: Element, hold = 0) => {
    const r = el.getBoundingClientRect();
    window.clearTimeout(tipTimer.current);
    setPotionTip({ id, x: r.left + r.width / 2, y: r.top });
    if (hold) tipTimer.current = window.setTimeout(() => setPotionTip(null), hold);
  };
  const dragFlask = (id: string) => (e: React.PointerEvent) => {
    e.preventDefault();
    setPotionTip(null);
    const startX = e.clientX, startY = e.clientY, flaskEl = e.currentTarget;
    unlockAudio();
    setInvOpen(false);
    setFlask({ id, x: e.clientX, y: e.clientY });
    const move = (ev: PointerEvent) => setFlask({ id, x: ev.clientX, y: ev.clientY });
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      setFlask(null);
      if (ev.type === 'pointerup' && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 8) { showTip(id, flaskEl, 4500); return; }
      const fireId = ev.type === 'pointerup' ? worldRef.current?.fireAtPoint(ev.clientX, ev.clientY) : null;
      if (fireId) potionOnRef.current(id, fireId);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  // thoughts beside a fire
  const saveThought = (fireId: string, id: string | null, text: string, style: { pinned: boolean; look: Look }) => {
    if (id === null) {
      const nid = `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, thoughts: patchThought(addThought(f.thoughts, nid, text, Date.now()), nid, style) } : f)));
    } else setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, thoughts: patchThought(f.thoughts, id, { text, ...style }) } : f)));
    setThoughtEdit(null);
  };
  const patchThoughtOf = (fireId: string, id: string, patch: Parameters<typeof patchThought>[2]) =>
    setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, thoughts: patchThought(f.thoughts, id, patch) } : f)));
  const deleteThought = (fireId: string, id: string) => { setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, thoughts: removeThought(f.thoughts, id) } : f))); setThoughtEdit(null); };

  // drag a pinned bubble: it follows the finger, and where you let go is where it stays
  const dragBubble = (e: React.PointerEvent<HTMLButtonElement>, fireId: string, id: string, onTap: () => void) => {
    const el = e.currentTarget;
    const sx = e.clientX, sy = e.clientY, dx0 = Number(el.dataset.dx ?? 0), dy0 = Number(el.dataset.dy ?? 0);
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      moved = true; el.classList.add('dragging');
      el.dataset.dx = String(Math.round(dx0 + ev.clientX - sx)); el.dataset.dy = String(Math.round(dy0 + ev.clientY - sy));
    };
    const end = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      el.classList.remove('dragging');
      if (moved) patchThoughtOf(fireId, id, { dx: Number(el.dataset.dx), dy: Number(el.dataset.dy) }); else onTap();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  };

  // change what a task says and when it is due
  const updateTask = (fireId: string, taskId: string, patch: { note: string; due: string | undefined }) =>
    setFires((all) => all.map((f) => (f.area.id !== fireId ? f : { ...f, burning: f.burning?.map((b) => { if (b.id !== taskId) return b; const { due: _old, ...rest } = b; return { ...rest, note: patch.note, ...(patch.due ? { due: patch.due } : {}) }; }) })));

  // take a task out of the ash and put its wood back in the fire
  const relightTask = (fireId: string, id: string) => {
    const f = shown.find((x) => x.area.id === fireId);
    const { rest, task } = relightAsh(f?.ash, id);
    if (!f || !task) return;
    play('ignite');
    setFires((all) => all.map((x) => (x.area.id === fireId ? { ...x, ash: rest, burning: addBurning(x.burning, { id: task.id, kind: task.kind, note: task.note, at: Date.now() }) } : x)));
    setToast({ key: Date.now(), text: 'Back in the fire' });
  };

  // Tick a task done: now the wood really burns up, and the fire gets everything the feeding is worth.
  const finishTask = (fireId: string, taskId: string) => {
    const fire = shown.find((f) => f.area.id === fireId);
    const { rest, done } = finishBurning(fire?.burning, taskId);
    if (!fire || !done) return;
    if (fire.frozen) { play('error'); setToast({ key: Date.now(), text: 'This fire is frozen. Unfreeze it to finish the task.' }); return; }
    setFires((all) => all.map((f) => (f.area.id === fireId ? { ...f, burning: rest, ash: addAsh(f.ash, done, Date.now()) } : f)));
    applyFeed(fire, done.kind, done.note, STICKS[done.kind].minutes);
  };

  const confirm = (entry: FeedEntry & { note: string; inProgress?: boolean; due?: string }) => {
    if (!pending || !pendingFire) return;
    const fire = pendingFire;
    if (entry.inProgress) {
      // only planned so far: the wood goes in and waits. Heat, XP and gems come when you tick it done.
      play('wood');
      if (pending.stickId) worldRef.current?.consumeStick(pending.stickId); else worldRef.current?.flare(fire.area.id);
      const task = { id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, kind: pending.kind, note: entry.note, at: Date.now(), ...(entry.due ? { due: entry.due } : {}) };
      window.setTimeout(() => { setFires((all) => all.map((f) => (f.area.id === fire.area.id ? { ...f, burning: addBurning(f.burning, task) } : f))); play('ignite'); setToast({ key: Date.now(), text: 'In the fire. Tick it done when you finish.' }); }, 1500);
    } else applyFeed(fire, pending.kind, entry.note, entry.minutes ?? 5, pending.stickId ?? undefined);
    setPending(null);
  };



  const rename = (name: string) => { if (chosen) setFires((all) => all.map((f) => (f.area.id === chosen.area.id ? { ...f, area: { ...f.area, name, sparks: [`Spend 5 minutes on ${name || 'it'}`] } } : f))); };
  const setHeat = (pct: number) => {
    if (!chosen) return;
    const next = Math.max(0, Math.min(MAX_HEAT, Math.round(pct)));
    if (levelOf(next) < chosen.level) playHeat(levelOf(next));
    setFires((all) => all.map((f) => (f.area.id === chosen.area.id ? { ...f, percent: next, xp: currentXp(f, Date.now()), since: f.frozenAt ?? Date.now() } : f)));
  };
  // changing the speed keeps today's heat: it counts from the moment of the change
  const setRate = (rate: number, custom: boolean) => { if (chosen) setFires((all) => all.map((f) => (f.area.id === chosen.area.id ? { ...f, percent: chosen.pct, xp: currentXp(f, Date.now()), since: f.frozenAt ?? Date.now(), rate, customRate: custom || undefined } : f))); };
  const setSize = (size: Size) => { if (chosen) setFires((all) => all.map((f) => (f.area.id === chosen.area.id ? { ...f, size, ...(f.customRate ? {} : { percent: chosen.pct, xp: currentXp(f, Date.now()), since: f.frozenAt ?? Date.now(), rate: SIZE_RATE[size] }) } : f))); };
  // Freezing stops everything about a fire: its heat, its XP, the smoke and the neglect clock. Letting it go moves the
  // clock forward by exactly the time it was frozen, so it carries on from where it stopped.
  const setFrozen = (ids: string[] | 'all', on: boolean) => {
    const at = Date.now();
    setFires((all) => all.map((f) => {
      if (ids !== 'all' && !ids.includes(f.area.id)) return f;
      if (f.archivedAt) return f;
      if (on) return f.frozenAt === undefined ? { ...f, frozenAt: at } : f;
      return f.frozenAt === undefined ? f : { ...f, since: f.since + (at - f.frozenAt), frozenAt: undefined };
    }));
    play(on ? 'heat0' : 'ignite');
    setToast({ key: Date.now(), text: on ? (ids === 'all' ? 'All fires frozen. Nothing changes until you unfreeze them.' : 'Fire frozen. Nothing changes until you unfreeze it.') : (ids === 'all' ? 'All fires unfrozen' : 'Fire unfrozen. It carries on where it stopped.') });
  };
  // Archiving hides a fire from the map and freezes it with everything it had; restoring puts it back where it was.
  const archive = (id: string) => {
    const at = Date.now();
    setFires((all) => all.map((f) => (f.area.id === id ? { ...f, archivedAt: at, frozenAt: f.frozenAt ?? at, focus: undefined } : f)));
    setSel((cur) => (cur === id ? null : cur));
    setPanel(null); setMenu(null);
    play('heat0');
    setToast({ key: at, text: 'Archived. You can bring it back from Options.' });
  };
  const restore = (id: string) => {
    const at = Date.now();
    setFires((all) => all.map((f) => (f.area.id === id ? { ...f, archivedAt: undefined, frozenAt: undefined, since: f.frozenAt === undefined ? f.since : f.since + (at - f.frozenAt) } : f)));
    play('ignite');
    setToast({ key: at, text: 'Back on the map' });
  };
  const patch = (change: Partial<Fire>) => { if (chosen) setFires((all) => all.map((f) => (f.area.id === chosen.area.id ? { ...f, ...change } : f))); };
  const [confirmReset, setConfirmReset] = useState(false);
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([toJson({ fires, events, collection, ground, journal })], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `ember-campfires-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.text().then((text) => {
      const data = parseSaved(text) ?? fromClassic(text);
      if (!data) { window.alert('That file is not an Ember backup.'); return; }
      setFires(data.fires); setEvents(data.events); setCollection(data.collection); setGround(data.ground); setJournal(data.journal); setSel(data.fires[0]?.area.id ?? null); setPanel(null);
    }).catch(() => window.alert('Could not read that file.'));
  };
  const loadSample = () => {
    const t = Date.now();
    setFires(SAMPLE.slice(0, 5).map((f) => ({ ...f, since: t })));
    setSel(SAMPLE[0].area.id); setPanel(null);
  };
  const eraseAll = () => { setFires([]); setEvents([]); setCollection(emptyCollection()); setGround([]); setJournal([]); setSel(null); setPanel(null); setConfirmReset(false); play('delete'); };
  // Coming back after a while in the background the screen can be stale or the 3D view frozen: bring the heat up to
  // date, and after a few minutes away start fresh (everything is already saved) unless something is being filled in.
  const busy = useRef(false);
  busy.current = !!(pending || logOpen || confirmDel || confirmReset || menu);
  useEffect(() => {
    let hiddenAt = 0;
    const back = () => {
      if (document.visibilityState !== 'visible') { hiddenAt = hiddenAt || Date.now(); return; }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      setNow(Date.now());
      if (away > 3 * 60_000 && !busy.current) {
        try { window.sessionStorage.setItem('ember:resumed', '1'); } catch { /* the splash just shows once more */ }
        window.location.reload();
      } else worldRef.current?.wake();
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', back);
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('pageshow', back); };
  }, []);

  // Check for a newer version, then reload (the installed app has no reload button of its own).
  // Get the newest version for sure: forget the offline copy of the app (your fires are not touched, they live in
  // localStorage), fetch the page fresh past the browser's own cache, then reload.
  const refresh = () => {
    const done = () => window.location.reload();
    const t = window.setTimeout(done, 4000);
    const forget = async () => {
      const regs = await navigator.serviceWorker?.getRegistrations?.().catch(() => []) ?? [];
      await Promise.all(regs.map((r) => r.unregister()));
      const keys = await window.caches?.keys?.().catch(() => []) ?? [];
      await Promise.all(keys.map((k) => window.caches.delete(k)));
      await fetch(window.location.pathname, { cache: 'reload' }).catch(() => undefined);
    };
    void forget().catch(() => undefined).finally(() => { window.clearTimeout(t); done(); });
  };
  const removeFire = (id: string) => {
    setFires((all) => all.filter((f) => f.area.id !== id));
    setConfirmDel(null); setMenu(null); setPanel(null);
    setSel((cur) => (cur === id ? fires.find((f) => f.area.id !== id)?.area.id ?? null : cur));
    play('delete');
  };
  // A new fire appears in the middle of what you are looking at, in the nearest free spot. Before you set it up you
  // can drag it to where you want it.
  const [placingId, setPlacingId] = useState<string | null>(null);
  const addFire = () => {
    if (shown.length >= MAX_FIRES) return;
    const aim = worldRef.current?.groundPointAtView() ?? { x: 0, z: 0 };
    const free = (x: number, z: number) => fires.every((f) => Math.hypot(x - (f.pos?.x ?? 0), z - (f.pos?.z ?? 0)) >= 3.4);
    let pos = { x: aim.x, z: aim.z };
    search: for (let radius = 0; radius <= 30; radius += 0.8) {
      const steps = radius === 0 ? 1 : Math.max(8, Math.round(radius * 5));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2 + 0.6;
        const x = Math.max(-22, Math.min(22, aim.x + Math.cos(a) * radius)), z = Math.max(-22, Math.min(22, aim.z + Math.sin(a) * radius));
        if (free(x, z) && (worldRef.current?.isInView(x, z) ?? true)) { pos = { x, z }; break search; }
      }
    }
    if (!free(pos.x, pos.z)) { for (let radius = 0; radius <= 40 && !free(pos.x, pos.z); radius += 1) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; const x = Math.max(-22, Math.min(22, aim.x + Math.cos(a) * radius)), z = Math.max(-22, Math.min(22, aim.z + Math.sin(a) * radius)); if (free(x, z)) { pos = { x, z }; break; } } }
    const f = mk(`new-${Date.now()}`, '', 0, 50, 2, FIRE_COLOR_IDS.find((c) => !fires.some((x) => x.color === c && !x.archivedAt)) ?? FIRE_COLOR_IDS[fires.length % FIRE_COLOR_IDS.length]);
    f.pos = pos;
    f.creature = CREATURE_IDS.find((c) => !usedCreatures.has(c)) ?? CREATURE_IDS[fires.length % CREATURE_IDS.length];
    setFires((all) => [...all, f]);
    setSel(f.area.id); setTab('size'); setPanel(null); setHint(false); setToolsOpen(false);
    setPlacingId(f.area.id); setMoving(true);
  };
  useEffect(() => { const t = window.setTimeout(() => measureRef.current(), 30); return () => window.clearTimeout(t); }, [panel, placingId]);
  const finishPlacing = (keep: boolean) => {
    const id = placingId;
    setPlacingId(null); setMoving(false);
    if (!id) return;
    if (!keep) { setFires((all) => all.filter((f) => f.area.id !== id)); setSel(fires.find((f) => f.area.id !== id)?.area.id ?? null); return; }
    setPanel('customise'); setFocusId(id);
  };
  const nextView = () => { viewIndex.current = (viewIndex.current + 1) % VIEWS.length; worldRef.current?.flyTo(VIEWS[viewIndex.current]); };

  // wood from the dock: pick it up here, carry it into the scene
  const grab = (kind: StickKind) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setPanel(null);
    unlockAudio();
    worldRef.current?.beginTrayDrag(kind, e.clientX, e.clientY, e.pointerId);
    setHeld(kind);
    setHint(false);
  };
  const carry = (e: React.PointerEvent) => { worldRef.current?.moveTrayDrag(e.clientX, e.clientY); };
  const release = (drop: boolean) => () => { worldRef.current?.endTrayDrag(drop); setHeld(null); };
  const useWood = (kind: StickKind) => (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && chosen) { e.preventDefault(); setPending({ fireId: chosen.area.id, kind, stickId: null }); }
  };

  const stageH = stageRef.current?.clientHeight ?? 700;
  // pictures for the style and creature pickers, drawn in the fire's own colour
  const pickColor = chosen?.color;
  useEffect(() => {
    if (panel !== 'customise' || (tab !== 'style' && tab !== 'creature') || !pickColor) return;
    const t = window.setTimeout(() => {
      const w = worldRef.current;
      if (!w) return;
      if (tab === 'style') setStyleIcons(w.renderStyleIcons(pickColor)); else setCreatureIcons(w.renderCreatureIcons(pickColor));
    }, 60);
    return () => window.clearTimeout(t);
  }, [panel, tab, pickColor]);
  // Customising: the camera comes in close to the fire and only the panel stays at the bottom.
  const wasCustomising = useRef(false);
  // on a wide screen there is room for the bar at the bottom while a panel is open, and the fire can come in closer
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 900px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width: 900px)'); const on = () => setWide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  useEffect(() => {
    if (panel === 'customise' && sel) { worldRef.current?.focusFire(sel, wide ? 0.75 : 0.5, wide ? 17 : Infinity); wasCustomising.current = true; }
    else if (wasCustomising.current && panel !== 'customise') { wasCustomising.current = false; worldRef.current?.flyTo(VIEWS[viewIndex.current]); }
  }, [panel, sel]);
  const togglePanel = (p: Exclude<Panel, null>) => { setToolsOpen(false); setPanel((cur) => (cur === p ? null : p)); };

  return (
    <div className="c3-app" ref={stageRef} style={atmo.sky ? { background: skyGradient(sky, cond.weather === 'rain' || cond.weather === 'snow' ? cond.intensity : 0) } : undefined}>
      {atmo.sky && sky.night > 0.05 && (
        <div className="c3-night" aria-hidden="true" style={{ opacity: Math.min(1, sky.night * 1.15) * (cond.weather === 'rain' ? 0.35 : 1) }}>
          {STARS.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, animationDelay: `${s.d}s` }} />)}
          <b className="c3-moon" />
        </div>
      )}
      {failed ? (
        <div className="c3-fail"><b>3D isn't available on this device</b><span>Open the flat version instead: add ?campfire to the address.</span></div>
      ) : (
        <>
          <canvas ref={canvasRef} className="c3-canvas" aria-label="Your campfires" />
          {shown.length === 0 && (
            <div className="c3-empty">
              <b>Light your first fire</b>
              <span>Each area of your life gets its own campfire. Feed it wood when you work on it and it stays warm.</span>
              <button type="button" className="c3-act primary" onClick={addFire}>Add an area</button>
            </div>
          )}
          {drag && (
            <div className={`c3-chip${overFire ? ' ready' : ''}`} style={{ left: Math.max(70, Math.min(drag.x, (stageRef.current?.clientWidth ?? 390) - 70)), top: Math.min(drag.y, stageH - 150) }} aria-hidden="true">
              <b>{STICKS[drag.kind ?? 'branch'].name}</b>
              <span>{overFire ? `Let go to feed ${overFire.area.name}: +${WOOD_XP[drag.kind ?? 'branch'] * xpMultiplier(overFire.level)} XP` : `${STICKS[drag.kind ?? 'branch'].blurb}, +${STICKS[drag.kind ?? 'branch'].gain}%`}</span>
            </div>
          )}
        </>
      )}

      <div className="c3-top" ref={topRef}>
        <button type="button" className="c3-refresh" aria-label="Refresh the app" onClick={refresh}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <header className="c3-head">
          <nav className={`c3-tools${toolsOpen ? ' open' : ''}`} aria-label="Tools">
            <button type="button" className="c3-round c3-toggle" aria-label={toolsOpen ? 'Hide tools' : 'Show tools'} aria-expanded={toolsOpen} onClick={() => setToolsOpen((o) => !o)}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" /></svg>
            </button>
            <div className="c3-more"><div className="c3-more-in">
        <button type="button" className="c3-round" aria-label="Ranking" onClick={() => { setRankOpen(true); setToolsOpen(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-5" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" fill="none" /></svg>
        </button>
        <button type="button" className="c3-round" aria-label="Tasks" onClick={() => { setTasksOpen(true); setToolsOpen(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="2.200" /><path d="M4 10h16M8 3v4M16 3v4M8.500 15l2.500 2.500 4.500-4.500" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="c3-round" aria-label="Journal" onClick={() => { setJournalOpen(true); setToolsOpen(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2V4Z" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" /><path d="M6 18a2 2 0 0 1 2-2h11M10 8h6M10 12h4" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /></svg>
        </button>
        <button type="button" className="c3-round" aria-label="Gems" onClick={() => { setCollectOpen(true); setToolsOpen(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 9 12 21 4 9Z" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" /><path d="M4 9h16M9 9l3 12 3-12M9 9l3-6 3 6" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="c3-round" aria-label="Potions" onClick={() => { setPotionsOpen(true); setToolsOpen(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 3h5v5l5 9a3 3 0 0 1-2.600 4.500H7.100A3 3 0 0 1 4.500 17l5-9Z" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" /><path d="M7.500 15h9" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /></svg>
        </button>
        <button type="button" className={`c3-round${panel === 'menu' ? ' on' : ''}`} aria-label="More options" aria-expanded={panel === 'menu'} onClick={() => togglePanel('menu')}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" /><circle cx="16" cy="7" r="2.4" fill="currentColor" /><circle cx="8" cy="17" r="2.4" fill="currentColor" /></svg>
        </button>

        <button type="button" className="c3-round c3-sparks-row" onClick={() => { setPanel(null); setLogOpen(true); }} aria-label={`${sparksToday} ${sparksToday === 1 ? 'spark' : 'sparks'} today, open the list`}>
          <span className="c3-count">{sparksToday}</span>
        </button>
            </div></div>
          </nav>
        </header>
        <nav className="c3-side" aria-label="Scene">
        <button type="button" className="c3-round" aria-label="Change the view" onClick={nextView}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /><circle cx="12" cy="12" r="3" fill="currentColor" /></svg>
        </button>
        <button type="button" className="c3-round" aria-label="Add an area" disabled={shown.length >= MAX_FIRES} onClick={addFire}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" /></svg>
        </button>
        <button type="button" className={`c3-round${moving ? ' on' : ''}`} aria-label="Move fires" aria-pressed={moving} onClick={() => { setMoving((m) => !m); setPanel(null); setHint(false); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
        </button>
        </nav>
        {chosen && (
          <div className="c3-title" aria-live="polite">
            <h1>{chosen.area.name || 'New area'}</h1>
            <span className={`c3-state lv${chosen.level}`}><HeatIcon level={chosen.level} size={18} />{chosen.frozen ? 'Frozen' : chosen.ruin >= 1 ? 'Ruined' : `${LEVEL_NAMES[chosen.level as HeatLevel]} · ${Math.round(chosen.pct)}%`}</span>
          </div>
        )}
      </div>
      {moving && !drag && !panel && <div className="c3-hint" aria-hidden="true">Drag a fire to move it</div>}
      {say && !panel && <div ref={sayEl} className="c3-say" key={say.key} style={{ opacity: 0 }} role="status"><span>{say.text}</span></div>}
      {hint && fires.length > 0 && !moving && !drag && !panel && <div className="c3-hint" aria-hidden="true">Drag wood from the dock onto a fire</div>}

      {!placingId && !drag && shown.map((f) => { const n = f.burning?.length ?? 0; if (n === 0) return null; return (
        <button key={f.area.id} type="button" ref={(el) => { if (el) chipEls.current.set(f.area.id, el); else chipEls.current.delete(f.area.id); }} className="c3-taskchip" style={{ opacity: 0 }}
          aria-label={`${f.area.name || 'Fire'}: ${n} ${n === 1 ? 'task' : 'tasks'} burning. Open them`} onClick={() => { setSel(f.area.id); setPanel('burning'); }}>
          {f.burning!.slice(-6).map((t) => <WoodPic key={t.id} kind={t.kind} icons={icons} />)}
        </button>); })}
      {!placingId && !drag && shown.flatMap((f) => { const bl = f.area.id === revealed ? bubblesOf(f.thoughts) : []; return bl.map(({ thought: t, peek: isPeek }, slot) => {
        const total = f.thoughts?.length ?? 0;
        return (
          <button key={`${f.area.id}${t.id}`} type="button" ref={(el) => { const k = `${f.area.id}|${t.id}`; if (el) { bubbleEls.current.set(k, el); fitBubble(el); } else bubbleEls.current.delete(k); }}
            className={`c3-bubble ${t.look ?? 'glass'}${isPeek ? ' peek' : ' pinned'}`}
            data-fire={f.area.id} data-slot={slot} data-dx={t.dx ?? 0} data-dy={t.dy ?? 0} style={{ opacity: 0, ['--d' as string]: `${(slot * 0.7).toFixed(1)}s` }}
            aria-label={isPeek ? `${total} ${total === 1 ? 'thought' : 'thoughts'}. Newest: ${t.text}. Tap to read them` : `Pinned thought: ${t.text}. Tap to edit, drag to move`}
            onClick={isPeek ? () => { setSel(f.area.id); setThoughtsOf(f.area.id); } : undefined}
            onPointerDown={isPeek ? undefined : (e) => dragBubble(e, f.area.id, t.id, () => { setSel(f.area.id); setThoughtEdit({ fireId: f.area.id, id: t.id }); })}>
            <span>{t.text}</span>
            {isPeek && total > 1 && <em>{total}</em>}
            <i className="bb-dot a" aria-hidden="true" /><i className="bb-dot b" aria-hidden="true" />
          </button>
        );
      }); })}
      <div className="c3-bottom" ref={bottomRef}>
        {panel === 'customise' && chosen && (
          <section className="c3-panel" aria-label={`Customise ${chosen.area.name}`}>
            <div className="c3-panel-head">
              <input className="c3-name" value={chosen.area.name} maxLength={24} placeholder="Name this area" aria-label="Area name" onChange={(e) => rename(e.target.value)} />
              <button type="button" className="c3-x" aria-label="Close" onClick={() => setPanel(null)}>×</button>
            </div>
            <Segmented value={tab} onChange={setTab} options={[{ value: 'size', label: 'Size' }, { value: 'colour', label: 'Colour' }, { value: 'style', label: 'Style' }, { value: 'creature', label: 'Creature' }, { value: 'level', label: 'Level' }]} />
            <div className="c3-switches">
              {(['gold', 'silver', 'bronze'] as const).map((lv) => (
                <button key={lv} type="button" aria-pressed={chosen.focus === lv} className={`c3-pill c3-prio ${lv}${chosen.focus === lv ? ' on' : ''}`} onClick={() => patch({ focus: chosen.focus === lv ? undefined : lv })}>👑 {lv === 'gold' ? 'Gold' : lv === 'silver' ? 'Silver' : 'Bronze'}</button>
              ))}
            </div>
            <div className="c3-panel-body">
              {tab === 'level' && (() => {
                const xp = progressInLevel(chosen.xp);
                return (
                  <div className="c3-level">
                    <div className="c3-level-head">
                      <Shield level={chosen.lvl} tier={chosen.tier} size={56} />
                      <div><b>Level {chosen.lvl} · {chosen.xp} XP</b><span>{TIERS[chosen.tier - 1].name} design · {xp.toNext} XP to level {xp.level + 1}</span></div>
                    </div>
                    <div className="c3-meter xp" role="progressbar" aria-label="Experience to the next level" aria-valuemin={0} aria-valuemax={xp.span} aria-valuenow={xp.into}><i style={{ width: `${xp.fraction * 100}%` }} /></div>
                    <div className="chips left" role="radiogroup" aria-label="Preview a design">
                      {TIERS.map((t) => (
                        <button key={t.tier} type="button" role="radio" aria-checked={chosen.tier === t.tier} className={`chip c3-tierchip${chosen.tier === t.tier ? ' on' : ''}`}
                          onClick={() => setPreview((p) => { const n = { ...p }; if (t.tier === chosen.realTier) delete n[chosen.area.id]; else n[chosen.area.id] = t.tier; return n; })}>
                          <Shield level={t.from} tier={t.tier} size={20} />{t.name}
                        </button>
                      ))}
                    </div>
                    <span className="camp-size-note">{chosen.tier === chosen.realTier
                      ? `Wood gives XP: kindling 1, branch 5, split log 10, log 20, big log 50. ×2 when the fire is Warm, ×3 when it is Hot. Level ${xp.level + 1} needs ${xpToReach(xp.level + 1)} XP in all.`
                      : `Preview of ${TIERS[chosen.tier - 1].name} (from level ${TIERS[chosen.tier - 1].from}): ${TIERS[chosen.tier - 1].look}. Tap your own design to go back.`}</span>
                  </div>
                );
              })()}
              {tab === 'size' && (
                <>
                  <div className="camp-size-row" role="radiogroup" aria-label="Fire size">
                    {([1, 2, 3, 4] as Size[]).map((z) => (
                      <button key={z} type="button" role="radio" aria-checked={chosen.size === z} aria-label={`${SIZE_NAMES[z]}, cools ${SIZE_COOLS[z]}`} className={`camp-size-btn${chosen.size === z ? ' on' : ''}`} onClick={() => setSize(z)}>
                        <i style={{ height: 6 + z * 4, width: 12 + z * 6, borderRadius: '50%' }} /><span>{SIZE_NAMES[z]}</span><small>{SIZE_COOLS[z]}</small>
                      </button>
                    ))}
                  </div>
                  <div className="chips c3-rates" role="radiogroup" aria-label="Cooling speed">
                    <button type="button" role="radio" aria-checked={!chosen.customRate} className={`chip${!chosen.customRate ? ' on' : ''}`} onClick={() => setRate(SIZE_RATE[chosen.size], false)}>From size</button>
                    <button type="button" role="radio" aria-checked={!!chosen.customRate && chosen.rate <= NO_COOLING} className={`chip${chosen.customRate && chosen.rate <= NO_COOLING ? ' on' : ''}`} onClick={() => setRate(NO_COOLING, true)}>Never cools</button>
                    {RATES.map((r) => (
                      <button key={r} type="button" role="radio" aria-checked={!!chosen.customRate && chosen.rate === r} className={`chip${chosen.customRate && chosen.rate === r ? ' on' : ''}`} onClick={() => setRate(r, true)}>{rateText(r)}</button>
                    ))}
                  </div>
                  <span className="camp-size-note">{chosen.customRate && chosen.rate <= NO_COOLING ? 'This fire stays as it is. Missing it costs nothing; feeding it still gives XP.' : <>{chosen.customRate ? 'Your own speed' : 'The bigger the fire, the faster it cools'}: loses {rateText(chosen.rate)}. From full it is cold after {formatSpan(Math.round(coldAfter(100, chosen.rate) / 60000))}.</>}</span>
                </>
              )}
              {tab === 'colour' && (
                <>
                <div className="c3-swatches" role="radiogroup" aria-label="Fire colour">
                  {[...FIRE_COLOR_IDS, ...COMBO_IDS].map((id) => (
                    <button key={id} type="button" role="radio" aria-checked={chosen.color === id} aria-label={`${PALETTES[id].name}${usedColors.get(id) ? `, used by ${usedColors.get(id)!.join(', ')}` : ', not used yet'}`} title={`${PALETTES[id].name}${usedColors.get(id) ? ` · used by ${usedColors.get(id)!.join(', ')}` : ' · not used yet'}`}
                      className={`c3-swatch${chosen.color === id ? ' on' : ''}`} style={{ background: PALETTES[id].swatch2 ? `linear-gradient(135deg, ${PALETTES[id].swatch} 50%, ${PALETTES[id].swatch2} 50%)` : PALETTES[id].swatch }} onClick={() => patch({ color: id })}>
                      {usedColors.get(id) && <i className="c3-used">{usedColors.get(id)!.length}</i>}
                    </button>
                  ))}
                </div>
                <span className="camp-size-note">The number shows how many fires use a colour; no number means it is free. {[...FIRE_COLOR_IDS, ...COMBO_IDS].filter((id) => !usedColors.has(id)).length} of {FIRE_COLOR_IDS.length + COMBO_IDS.length} are still free. The last {COMBO_IDS.length} are two-colour fires: the flame goes from one colour to the other.{(usedColors.get(chosen.color)?.length ?? 0) > 1 ? ` ${PALETTES[chosen.color].name} is on ${usedColors.get(chosen.color)!.length} fires: ${usedColors.get(chosen.color)!.join(', ')}.` : ''}</span>
                </>
              )}
              {tab === 'style' && (
                <>
                <div className="c3-picks" role="radiogroup" aria-label="Fire style">
                  {FIRE_STYLES.map((x) => (
                    <button key={x.id} type="button" role="radio" aria-checked={chosen.style === x.id} aria-label={x.name} className={`c3-pick${chosen.style === x.id ? ' on' : ''}`} onClick={() => patch({ style: x.id })}>
                      <span className="c3-pick-img">{styleIcons[x.id] ? <img src={styleIcons[x.id]} alt="" draggable={false} /> : <i className="c3-pick-wait" />}</span>
                      <b>{x.name}</b>
                      {usedStyles.get(x.id) && <i className="c3-used" title={`Used by ${usedStyles.get(x.id)!.join(', ')}`}>{usedStyles.get(x.id)!.length}</i>}
                    </button>
                  ))}
                </div>
                <span className="camp-size-note">The number shows how many fires use a style; no number means it is free. {FIRE_STYLES.filter((x) => !usedStyles.has(x.id)).length} of {FIRE_STYLES.length} are still free.</span>
                </>
              )}
              {tab === 'creature' && (
                <>
                  <div className="c3-picks" role="radiogroup" aria-label="Creature on top">
                    {(['auto', 'none', ...CREATURE_IDS] as const).map((c) => (
                      <button key={c} type="button" role="radio" aria-checked={chosen.creature === c} aria-label={c === 'auto' ? 'Auto' : c === 'none' ? 'None' : CREATURE_NAMES[c]} className={`c3-pick${chosen.creature === c ? ' on' : ''}`} onClick={() => patch({ creature: c })}>
                        <span className="c3-pick-img">
                          {c === 'auto' ? <span className="c3-pick-word">Auto</span> : c === 'none' ? <span className="c3-pick-word">None</span>
                            : creatureIcons[c] ? <img src={creatureIcons[c]} alt="" draggable={false} /> : <i className="c3-pick-wait" />}
                        </span>
                        <b>{c === 'auto' ? 'Auto' : c === 'none' ? 'None' : CREATURE_NAMES[c]}</b>
                        {c !== 'auto' && c !== 'none' && usedCreatures.get(c) && <i className="c3-used" title={`Used by ${usedCreatures.get(c)!.join(', ')}`}>{usedCreatures.get(c)!.length}</i>}
                      </button>
                    ))}
                  </div>
                  <span className="camp-size-note">A creature of fire stands on a fire when it is Hot. The number shows how many fires already have that creature; no number means it is free. Auto picks one for you: it is counted too.{(() => { const cr = resolveCreature(chosen.creature, chosen.area.id); const u = cr === 'none' ? undefined : usedCreatures.get(cr); return u && u.length > 1 ? ` ${CREATURE_NAMES[cr as CreatureId]} is on ${u.length} fires: ${u.join(', ')}.` : ''; })()}</span>
                </>
              )}
            </div>
          </section>
        )}

        {panel === 'burning' && chosen && (
          <BurningPanel fireId={chosen.area.id} swatch={PALETTES[chosen.color].swatch} ash={chosen.ash ?? []} onRelight={(id) => relightTask(chosen.area.id, id)} onChange={(id, patch) => updateTask(chosen.area.id, id, patch)} icons={icons} fireName={chosen.area.name} tasks={chosen.burning ?? []} now={clock.getTime()} onClose={() => setPanel(null)} onDone={(id) => finishTask(chosen.area.id, id)} onReorder={(ids) => setFires((all) => all.map((f) => (f.area.id !== chosen.area.id ? f : { ...f, burning: ids.map((id) => f.burning?.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b) })))} />
        )}

        {panel === 'cool' && chosen && (
          <section className="c3-panel" aria-label={`Cool down ${chosen.area.name}`}>
            <div className="c3-panel-head"><b>Cool down {chosen.area.name || 'this fire'}</b><button type="button" className="c3-x" aria-label="Close" onClick={() => setPanel(null)}>×</button></div>
            <div className="chips left" role="group" aria-label="Quick cool down">
              {[10, 25, 50].map((d) => (
                <button key={d} type="button" className="chip" disabled={chosen.pct <= 0} onClick={() => setHeat(chosen.pct - d)}>Cool by {d}%</button>
              ))}
              <button type="button" className="chip" disabled={chosen.pct <= 0} onClick={() => setHeat(0)}>Put it out</button>
              <button type="button" className="chip ice" onClick={() => { setFrozen([chosen.area.id], true); setPanel(null); }}>Freeze this fire</button>
              <button type="button" className="chip" onClick={() => archive(chosen.area.id)}>Archive this fire</button>
            </div>
            <label className="c3-range"><span>Set the heat: <b>{Math.round(chosen.pct)}%</b></span>
              <input type="range" min={0} max={MAX_HEAT} value={Math.round(chosen.pct)} onChange={(e) => setHeat(+e.target.value)} />
            </label>
          </section>
        )}

        {panel === 'menu' && (
          <section className="c3-panel" aria-label="More options">
            <div className="c3-panel-head"><b>Options</b><button type="button" className="c3-x" aria-label="Close" onClick={() => setPanel(null)}>×</button></div>
            <div className="op-group">
              <h3 className="op-title">Scene</h3>
              <div className="op-row">
                <span className="op-label">Day and night<small>The sky follows your clock</small></span>
                <button type="button" role="switch" aria-checked={atmo.sky} aria-label="Day and night" className="op-switch" onClick={() => patchAtmo({ sky: !atmo.sky })}><i /></button>
              </div>
              <div className="op-row">
                <span className="op-label">Nature sounds</span>
                <button type="button" role="switch" aria-checked={atmo.sounds} aria-label="Nature sounds" className="op-switch" onClick={() => { unlockAudio(); patchAtmo({ sounds: !atmo.sounds }); }}><i /></button>
              </div>
              <div className="op-row">
                <span className="op-label">Music</span>
                <button type="button" role="switch" aria-checked={atmo.music} aria-label="Music" className="op-switch" onClick={() => { unlockAudio(); patchAtmo({ music: !atmo.music }); }}><i /></button>
              </div>
              <div className="op-row op-sub">
                <span className="op-label"><small>Volume</small></span>
                <input type="range" className="c3-range" min={0.05} max={1} step={0.05} value={atmo.musicVol} disabled={!atmo.music} aria-label="Music volume" onChange={(e) => patchAtmo({ musicVol: Number(e.target.value) })} />
              </div>
              <div className="op-row op-wrap" role="radiogroup" aria-label="Weather">
                <span className="op-label">Weather</span>
                <div className="op-chips">
                  {(['auto', 'clear', 'rain', 'snow', 'wind'] as const).map((w) => (
                    <button key={w} type="button" role="radio" aria-checked={atmo.weather === w} className={`op-chip${atmo.weather === w ? ' on' : ''}`} onClick={() => patchAtmo({ weather: w })}>{w === 'auto' ? 'Real' : w[0].toUpperCase() + w.slice(1)}</button>
                  ))}
                </div>
              </div>
              <div className="op-row">
                <span className="op-label">Creatures everywhere</span>
                <button type="button" role="switch" aria-checked={creaturesAll} aria-label="Creatures everywhere" className="op-switch" onClick={() => setCreaturesAll((n) => !n)}><i /></button>
              </div>
              <div className="op-row">
                <span className="op-label">Battery saver<small>Calmer and lighter on the phone</small></span>
                <button type="button" role="switch" aria-checked={saver} aria-label="Battery saver" className="op-switch" onClick={toggleSaver}><i /></button>
              </div>
              <p className="op-note">Now: {sky.phase === 'night' ? 'night' : sky.phase === 'dawn' ? 'sunrise' : sky.phase === 'dusk' ? 'sunset' : 'daytime'}, {cond.season}{cond.weather === 'clear' ? ', clear sky' : `, ${cond.weather}`}.</p>
            </div>

            <div className="op-group">
              <h3 className="op-title">Creatures</h3>
              <div className="op-row op-wrap" role="radiogroup" aria-label="Creatures of gloom">
                <span className="op-label">Gloom creatures wreck a cold fire after<small>Never means a cold fire is only sad</small></span>
                <div className="op-chips">
                  {[0, ...RUIN_CHOICES].map((h) => (
                    <button key={h} type="button" role="radio" aria-checked={ruinHours === h} className={`op-chip${ruinHours === h ? ' on' : ''}`} onClick={() => chooseRuin(h)}>{h === 0 ? 'Never' : h === 24 ? '1 day' : h === 168 ? '1 week' : `${h / 24} days`}</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="op-group">
              <h3 className="op-title">Fires</h3>
              <div className="op-row">
                <span className="op-label">All fires<small>Freezing holds heat and XP where they are</small></span>
                <button type="button" className="op-btn" disabled={fires.length === 0} onClick={() => setFrozen('all', !fires.every((f) => f.frozenAt !== undefined))}>{fires.length > 0 && fires.every((f) => f.frozenAt !== undefined) ? 'Unfreeze all' : 'Freeze all'}</button>
              </div>
              {fires.length === 0 && <div className="op-row"><span className="op-label">No fires yet</span><button type="button" className="op-btn" onClick={loadSample}>Load examples</button></div>}
              {fires.some((f) => f.archivedAt) && (
                <div className="op-arch">
                  <span className="op-sub">Archive</span>
                  {fires.filter((f) => f.archivedAt).map((f) => (
                    <div key={f.area.id} className="op-row">
                      <span className="op-label">{f.area.name || 'Unnamed fire'}</span>
                      <button type="button" className="op-btn" onClick={() => restore(f.area.id)}>Bring back</button>
                      <button type="button" className="op-btn danger" onClick={() => setConfirmDel(f.area.id)}>Delete</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="op-group">
              <h3 className="op-title">Your data</h3>
              <div className="op-row">
                <span className="op-label">Backup<small>Everything in one file</small></span>
                <button type="button" className="op-btn" onClick={exportData}>Export</button>
                <button type="button" className="op-btn" onClick={() => fileRef.current?.click()}>Import</button>
              </div>
              <div className="op-row">
                <span className="op-label">Start over<small>Deletes all fires and history</small></span>
                <button type="button" className="op-btn danger" disabled={fires.length === 0 && events.length === 0} onClick={() => setConfirmReset(true)}>Erase everything</button>
              </div>
            </div>
            <p className="op-version" title="If this does not match the newest deployment, the page is an old copy">Version {__BUILD_SHA__} · built {new Date(__BUILD_TIME__).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>

            {SANDBOX && chosen && (
              <div className="op-group">
                <h3 className="op-title">Testing</h3>
                <div className="op-row op-wrap">
                  {<button type="button" className="op-btn" onClick={() => { const id = chosen.area.id; setFires((all) => all.map((f) => (f.area.id === id ? { ...f, percent: 0, xp: Math.max(f.xp, 400), since: Date.now() - 20 * HOUR } : f))); setPanel(null); }}>Test: fire went out 20 h ago</button>}
                  {<button type="button" className="op-btn" onClick={() => { const id = chosen.area.id; setFires((all) => all.map((f) => (f.area.id === id ? { ...f, percent: 0, since: Date.now() - (msUntilNoXp(f.xp) + (ruinHours || DEFAULT_RUIN_HOURS) * HOUR * 0.8) } : f))); setPanel(null); }}>Test: neglect this fire</button>}
                </div>
              </div>
            )}
            {cloud.state.kind !== 'off' && (
              <div className="c3-cloud" aria-label="Account">
                <b>Account</b>
                {cloud.state.kind === 'signed-out' ? (
                  cloud.state.sent ? (
                    <span className="camp-size-note">Check {cloudEmail} and open the link. {cloudPassword ? 'After that, sign in here with your password.' : ''}</span>
                  ) : (
                    <form onSubmit={(e) => e.preventDefault()}>
                      <input type="email" inputMode="email" autoComplete="email" placeholder="your@email" aria-label="Email" value={cloudEmail} onChange={(e) => setCloudEmail(e.target.value)} />
                      <input type="password" autoComplete="current-password" placeholder="password (6+ characters)" aria-label="Password" value={cloudPassword} onChange={(e) => setCloudPassword(e.target.value)} />
                      <div className="c3-switches">
                        <button type="submit" className="c3-pill on" disabled={cloud.state.busy || !cloudEmail.includes('@') || cloudPassword.length < 6} onClick={() => void cloud.signInPassword(cloudEmail.trim(), cloudPassword, false)}>Sign in</button>
                        <button type="submit" className="c3-pill" disabled={cloud.state.busy || !cloudEmail.includes('@') || cloudPassword.length < 6} onClick={() => void cloud.signInPassword(cloudEmail.trim(), cloudPassword, true)}>Create account</button>
                      </div>
                      <button type="button" className="c3-linkbtn" disabled={cloud.state.busy || !cloudEmail.includes('@')} onClick={() => void cloud.signIn(cloudEmail.trim())}>Email me a sign-in link instead</button>
                    </form>
                  )
                ) : (
                  <>
                    <span className="camp-size-note">Signed in as {cloud.state.email}. {cloud.state.busy ? 'Syncing…' : cloud.state.lastSync ? 'Your fires follow you to your other devices.' : 'Not synced yet.'}</span>
                    <form className="c3-setpw" onSubmit={(e) => { e.preventDefault(); void cloud.setPassword(cloudPassword).then((ok) => { if (ok) { setCloudPassword(''); setPwDone(true); } }); }}>
                      <input type="password" autoComplete="new-password" placeholder="set or change your password" aria-label="New password" value={cloudPassword} onChange={(e) => { setCloudPassword(e.target.value); setPwDone(false); }} />
                      <button type="submit" className="c3-pill" disabled={cloud.state.busy || cloudPassword.length < 6}>{pwDone ? 'Saved' : 'Save password'}</button>
                    </form>
                    <div className="c3-switches">
                      <button type="button" className="c3-pill" disabled={cloud.state.busy} onClick={() => void cloud.syncNow()}>Sync now</button>
                      <button type="button" className="c3-pill" onClick={() => void cloud.signOut()}>Sign out</button>
                    </div>
                  </>
                )}
                {cloud.state.error && <span className="camp-size-note err">{cloud.state.error}</span>}
              </div>
            )}
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importData} />
            {SANDBOX && (
              <div className="c3-switches">
                <button type="button" className="c3-pill" onClick={() => { resetSandbox(); window.location.reload(); }}>Reset the test copy</button>
              </div>
            )}
            <span className="camp-size-note">Battery saver draws fewer, smaller frames. It turns on by itself when the battery drops to 20%.</span>
            <span className="camp-size-note">{SANDBOX ? 'Test copy: it started as a copy of your data. Nothing here changes your real fires.' : saveFailed ? 'This browser is not letting the app save. Export a backup so you do not lose anything.' : 'Everything is saved on this device. Export a backup now and then.'}</span>
          </section>
        )}

        {placingId && !drag && (
          <div className="c3-place" role="group" aria-label="Place the new fire">
            <span>Drag the new fire to where you want it</span>
            <div>
              <button type="button" className="c3-act" onClick={() => finishPlacing(false)}>Cancel</button>
              <button type="button" className="c3-act primary" onClick={() => finishPlacing(true)}>Place here</button>
            </div>
          </div>
        )}
        {chosen && !drag && !placingId && (panel !== 'customise' || wide) && (
          <div className="c3-focus compact">
            {(() => { const xp = progressInLevel(chosen.xp); const info = TIERS[chosen.tier - 1]; return (
              <div className="c3-stats">
                <button type="button" className="c3-line" aria-expanded={tip === 'heat'} aria-label={`Heat ${Math.round(chosen.pct)} percent. Tap for details`} onClick={() => setTip((t) => (t === 'heat' ? null : 'heat'))}>
                  <span className="c3-meter heat" role="progressbar" aria-valuemin={0} aria-valuemax={MAX_HEAT} aria-valuenow={Math.round(chosen.pct)}>{chosen.pct > 100 && <em className="c3-over" style={{ width: `${Math.min(100, ((chosen.pct - 100) / (MAX_HEAT - 100)) * 100)}%` }} />}<i style={{ width: `${Math.min(100, chosen.pct)}%`, background: chosen.frozen ? '#BFE6FF' : PALETTES[chosen.color].swatch }} /></span>
                </button>
                <button type="button" className="c3-line" aria-expanded={tip === 'xp'} aria-label={`Level ${chosen.lvl}, ${chosen.xp} XP. Tap for details`} onClick={() => setTip((t) => (t === 'xp' ? null : 'xp'))}>
                  <span className="c3-meter xp" role="progressbar" aria-valuemin={0} aria-valuemax={xp.span} aria-valuenow={xp.into}><i style={{ width: `${xp.fraction * 100}%` }} /></span>
                </button>
                {tip && (
                  <div className="c3-tip" role="status">
                    {tip === 'heat' ? (
                      <>
                        <b>Heat · {LEVEL_NAMES[chosen.level as HeatLevel]} · {Math.round(chosen.pct)}%</b>
                        <span>{chosen.frozen ? 'Frozen: the heat is held where it is. Tap Unfreeze to let it carry on.' : chosen.ruin >= 1 ? 'A creature of gloom wrecked this fire after it stayed cold. Feed it any wood to rebuild it. Your level and XP are safe.' : chosen.ruin > 0 ? 'Cold for a while: a creature of gloom is circling. Feed it before it gets in.' : chosen.pct <= 0 ? (chosen.draining ? 'The fire is out and black smoke rises: its XP is draining. Any wood lights it again. Gloom creatures only come once the XP is gone too.' : 'The fire is cold. Any wood lights it again.') : `Loses ${rateText(chosen.rate)}. Fully cooled ${formatWhen(now + coldAfter(chosen.pct, chosen.rate), now)}.`}</span>
                      </>
                    ) : (
                      <>
                        <b><Shield level={chosen.lvl} tier={chosen.tier} size={18} /> Level {chosen.lvl} · {info.name} · {chosen.xp} XP</b>
                        <span>{chosen.frozen ? 'Frozen: its XP and heat are on hold. Unfreeze it and it carries on.' : ''}{chosen.draining ? `The fire is out, so its XP is draining (about ${Math.max(1, Math.round(chosen.drain))} an hour, and faster the longer it stays out). Feed it to stop that. ` : ''}{xp.toNext} XP to level {xp.level + 1}. Wood gives 1, 5, 10, 20 or 50 XP, ×2 when Warm, ×3 when Hot.</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ); })()}
            {(chosen.gift || chosen.lucky || chosen.glow || (chosen.slow && chosen.slow.until > now) || (chosen.tint && chosen.tint.until > now)) && (
              <div className="c3-fx" aria-label="Potion effects">
                {chosen.gift ? <span title={`Next wood gives ${chosen.gift}× XP`}>🎁</span> : null}
                {chosen.lucky ? <span title="The next wood drops a gem">🍀</span> : null}
                {chosen.glow ? (() => { const h = Math.max(1, Math.round(((fires.find((x) => x.area.id === chosen.area.id)?.glow ?? 0) - now) / 3_600_000)); return <span title={`Glowing, ${h} h left`}>🌙</span>; })() : null}
                {chosen.slow && chosen.slow.until > now ? (() => { const h = Math.max(1, Math.round((chosen.slow.until - now) / 3_600_000)); return <span title={`Cools slowly, ${h} h left`}>⏳</span>; })() : null}
                {chosen.tint && chosen.tint.until > now ? (() => { const h = Math.max(1, Math.round((chosen.tint.until - now) / 3_600_000)); return <span title={`Dyed, ${h} h left`}>🎨</span>; })() : null}
              </div>
            )}
            <div className="c3-card-actions">
              {chosen.frozen
                ? <button type="button" className="c3-act ice" onClick={() => setFrozen([chosen.area.id], false)}>Unfreeze</button>
                : <button type="button" className={`c3-act${panel === 'cool' ? ' on' : ''}`} aria-expanded={panel === 'cool'} onClick={() => togglePanel('cool')}>Cool</button>}
              <button type="button" className="c3-act c3-act-icon" aria-label={`Thoughts${chosen.thoughts?.length ? `, ${chosen.thoughts.length}` : ''}`} onClick={() => { setRevealed(chosen.area.id); setThoughtsOf(chosen.area.id); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" /></svg>
                {(chosen.thoughts?.length ?? 0) > 0 && <b className="c3-act-n">{chosen.thoughts!.length}</b>}
              </button>
              <button type="button" className="c3-act" onClick={() => togglePanel('customise')}>Customise</button>
            </div>
          </div>
        )}

        {!placingId && collection.potions.length > 0 && (
          <div className="c3-inv">
            {invOpen && (
              <div className="c3-rack" aria-label="Your potions">
                <span className="c3-rack-label">Drag onto a fire</span>
                {collection.potions.map((p) => (
                  <button key={p.id} type="button" className="c3-flask" title={`${POTIONS[p.kind].name}: ${POTIONS[p.kind].blurb(p.power)} Drag onto a fire.`} aria-label={`${POTIONS[p.kind].name} potion. Drag onto a fire.`} onPointerDown={dragFlask(p.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') showTip(p.id, e.currentTarget); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPotionTip(null); }}>
                    <PotionBottle kind={p.kind} color={p.color} power={p.power} size={40} />
                  </button>
                ))}
              </div>
            )}
            <button type="button" className={`c3-inv-btn${invOpen ? ' on' : ''}`} aria-label={`Potion bag, ${collection.potions.length} potions`} aria-expanded={invOpen} onClick={() => setInvOpen((o) => !o)}>
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7V6a4 4 0 0 1 8 0v1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M6.500 7h11A2.500 2.500 0 0 1 20 9.500V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9.500A2.500 2.500 0 0 1 6.500 7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M9 13h6v4H9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
              <span className="c3-inv-n">{collection.potions.length}</span>
            </button>
          </div>
        )}

        {(panel !== 'customise' || wide) && !placingId && <section className="c3-dock" aria-label="Your wood">
          {(Object.keys(STICKS) as StickKind[]).map((k) => (
            <button key={k} type="button" title={STICKS[k].name} className={`c3-slot${held === k ? ' held' : ''}`}
              aria-label={`${STICKS[k].name}, adds ${STICKS[k].gain} percent. Drag onto a fire, or press Enter to feed the selected fire.`}
              onPointerDown={grab(k)} onPointerMove={carry} onPointerUp={release(true)} onPointerCancel={release(false)} onKeyDown={useWood(k)}>
              <span className="c3-slot-img">{icons[k] ? <img src={icons[k]} alt="" draggable={false} /> : <i className={`c3-slot-fallback ${k}`} />}</span>
              <b>{STICKS[k].name}</b>
              <span>+{STICKS[k].gain}%</span>
              <span className={`c3-slot-xp${dockMult > 1 ? ' boost' : ''}`} title={dockMult > 1 ? `${WOOD_XP[k]} XP × ${dockMult} because the fire is ${dockMult === 3 ? 'Hot' : 'Warm'}` : undefined}>{WOOD_XP[k] * dockMult} XP</span>
            </button>
          ))}
          {collection.potions.length > 0 && !placingId && (
            <div className="c3-shelf" role="group" aria-label="Your potions. Drag one onto a fire.">
              {collection.potions.map((p) => (
                <button key={p.id} type="button" className="c3-flask" title={`${POTIONS[p.kind].name}: ${POTIONS[p.kind].blurb(p.power)} Drag onto a fire.`} aria-label={`${POTIONS[p.kind].name} potion. Drag onto a fire.`} onPointerDown={dragFlask(p.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') showTip(p.id, e.currentTarget); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPotionTip(null); }}>
                  <PotionBottle kind={p.kind} color={p.color} power={p.power} size={40} />
                </button>
              ))}
            </div>
          )}
        </section>}
      </div>

      {SANDBOX && <div className="c3-testtag" aria-label="Test copy, your real data is safe">Test copy</div>}
      {pop && (() => { const f = shown.find((x) => x.area.id === pop.id); if (!f) return null; return (
        <div className="c3-pop" ref={popEl} aria-hidden="true">
          <div className={`c3-pop-in${pop.up ? ' up' : ''}`} key={pop.key}>
            {pop.up && pop.from && pop.to && pop.tierFrom && pop.tierTo ? (
              <>
                <LevelUp from={pop.from} to={pop.to} tierFrom={pop.tierFrom} tierTo={pop.tierTo} text={pop.text ?? 'Level up'} />
                {pop.gainXp ? <span className="c3-pop-gain">+{pop.gainXp} XP{pop.mult && pop.mult > 1 ? ` · ×${pop.mult}` : ''}</span> : null}
              </>
            ) : (
              <>
                {pop.gainXp ? <span className="c3-pop-gain">+{pop.gainXp} XP{pop.mult && pop.mult > 1 ? ` · ×${pop.mult}` : ''}</span> : null}
                <Shield level={f.lvl} tier={f.tier} size={52} />
              </>
            )}
            <span className="c3-pop-name">{f.area.name || 'New area'}</span>
            <span className="c3-pop-xp">{f.xp} / {xpToReach(f.lvl + 1)} XP</span>
          </div>
        </div>
      ); })()}
      {toast && (
        <div className="c3-toast" key={toast.key} role="status">
          {toast.gem && <Gem color={toast.gem.color} rarity={toast.gem.rarity} size={30} />}
          <span>{toast.text}</span>
        </div>
      )}
      {rankOpen && (
        <RankingScreen
          now={now} events={events}
          rows={shown.map((f) => ({ id: f.area.id, name: f.area.name, swatch: PALETTES[f.color].swatch, level: f.lvl, tier: f.tier, xp: f.xp, heat: f.pct, frozen: f.frozen, ruined: f.ruin >= 1 }))}
          onPick={(id) => { setRankOpen(false); setSel(id); setFocusId(id); }}
          onClose={() => setRankOpen(false)}
        />
      )}
      {thoughtsOf && !thoughtEdit && (() => {
        const f = fires.find((x) => x.area.id === thoughtsOf);
        if (!f) return null;
        return <ThoughtsSheet fireName={f.area.name} thoughts={f.thoughts ?? []} now={clock.getTime()} onPin={(id, pinned) => patchThoughtOf(f.area.id, id, { pinned })} onAdd={() => setThoughtEdit({ fireId: f.area.id, id: null })} onEdit={(id) => setThoughtEdit({ fireId: f.area.id, id })} onClose={() => setThoughtsOf(null)} />;
      })()}
      {thoughtEdit && (() => {
        const f = fires.find((x) => x.area.id === thoughtEdit.fireId);
        const t = thoughtEdit.id ? f?.thoughts?.find((x) => x.id === thoughtEdit.id) : undefined;
        if (!f || (thoughtEdit.id && !t)) return null;
        return <ThoughtEditor key={thoughtEdit.id ?? 'new'} fireName={f.area.name} initial={t?.text} pinned={t?.pinned} look={t?.look} moved={!!(t?.dx || t?.dy)} onResetPlace={t ? () => patchThoughtOf(f.area.id, t.id, { dx: null, dy: null }) : undefined} onSave={(text, style) => saveThought(f.area.id, thoughtEdit.id, text, style)} onDelete={t ? () => deleteThought(f.area.id, t.id) : undefined} onClose={() => setThoughtEdit(null)} />;
      })()}
      {journalOpen && (
        <JournalScreen
          now={clock.getTime()} journal={journal}
          fires={shown.map((f) => ({ id: f.area.id, name: f.area.name, swatch: PALETTES[f.color].swatch }))}
          events={events}
          ash={shown.flatMap((f) => (f.ash ?? []).map((a) => ({ fireId: f.area.id, doneAt: a.doneAt })))}
          onAdd={(day, text) => setJournal((all) => addNote(all, day, text, Date.now(), `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`))}
          onEdit={(day, id, text) => setJournal((all) => editNote(all, day, id, text, Date.now()))}
          onRemove={(day, id) => setJournal((all) => removeNote(all, day, id, Date.now()))}
          onClose={() => setJournalOpen(false)}
        />
      )}
      {tasksOpen && (
        <TasksScreen
          now={clock.getTime()} icons={icons} onRelight={relightTask}
          ashRows={shown.flatMap((f) => (f.ash ?? []).map((item) => ({ fireId: f.area.id, fireName: f.area.name, swatch: PALETTES[f.color].swatch, item })))}
          rows={shown.flatMap((f) => (f.burning ?? []).map((task) => ({ fireId: f.area.id, fireName: f.area.name, swatch: PALETTES[f.color].swatch, frozen: f.frozen, task })))}
          onDone={(fireId, id) => finishTask(fireId, id)} onChange={updateTask}
          onOpen={(id) => { setTasksOpen(false); setSel(id); setFocusId(id); setPanel('burning'); }}
          onClose={() => setTasksOpen(false)}
        />
      )}
      {potionsOpen && <PotionGuide onOpenGems={() => { setPotionsOpen(false); setCollectOpen(true); }} onClose={() => setPotionsOpen(false)} />}
      {potionTip && !flask && (() => {
        const p = collection.potions.find((x) => x.id === potionTip.id);
        if (!p) return null;
        const info = POTIONS[p.kind];
        const left = Math.max(8, Math.min(window.innerWidth - 248, potionTip.x - 120));
        return (
          <div className="c3-ptip" role="tooltip" style={{ left, top: potionTip.y - 8 }}>
            <b>{info.name}</b>
            <span>{info.blurb(p.power)}</span>
            <small>{RARITIES[p.power]?.name ?? 'Common'} strength · drag it onto a fire</small>
          </div>
        );
      })()}
      {flask && (() => { const p = collection.potions.find((x) => x.id === flask.id); return p ? <div className="c3-flask-ghost" style={{ transform: `translate(${flask.x - 30}px, ${flask.y - 58}px) scale(1.5)` }}><PotionBottle kind={p.kind} color={p.color} power={p.power} size={60} /></div> : null; })()}
      {collectOpen && <CollectionScreen collection={collection} onGround={ground.length} onFuse={doFuse} onBrew={doBrew} onClose={() => setCollectOpen(false)} />}
      {logOpen && (
        <SparkLog
          events={events} now={now}
          onEdit={(id, patch) => setEvents((all) => all.map((e) => (e.id === id ? { ...e, ...patch } : e)))}
          onDelete={(id) => setEvents((all) => all.filter((e) => e.id !== id))}
          onClose={() => setLogOpen(false)}
        />
      )}
      {menu && !drag && (
        <>
          <div className="c3-menu-scrim" onPointerDown={() => setMenu(null)} />
          <div className="c3-menu" style={{ left: Math.max(70, Math.min(menu.x, (stageRef.current?.clientWidth ?? 390) - 70)), top: Math.max(120, menu.y - 20) }}>
            <button type="button" className="c3-menu-item" onClick={() => archive(menu.id)}>Archive this fire</button>
            <button type="button" className="c3-menu-item" onClick={() => { setConfirmDel(menu.id); setMenu(null); }}>Delete this fire</button>
          </div>
        </>
      )}
      {cloud.state.kind === 'signed-in' && cloud.state.conflict && (
        <Sheet label="Your cloud already has data" onClose={() => undefined} closable={false}>
          <h2>Your cloud already has fires</h2>
          <p>It has {cloud.state.conflict.fires.length} {cloud.state.conflict.fires.length === 1 ? 'fire' : 'fires'}, and this device has {fires.length}. Which should we keep?</p>
          <div className="sheet-actions">
            <Button variant="navy" block onClick={() => void cloud.resolve('cloud')}>Use the cloud copy</Button>
            <button type="button" className="sheet-link" onClick={() => void cloud.resolve('device')}>Keep this device's data (replaces the cloud)</button>
          </div>
        </Sheet>
      )}
      {confirmReset && (
        <ConfirmSheet
          title="Erase everything?" body="All your fires and your spark history on this device will be removed. Export a backup first if you might want them back."
          confirmLabel="Yes, erase it all" cancelLabel="Keep it" onConfirm={eraseAll} onCancel={() => setConfirmReset(false)}
        />
      )}
      {confirmDel && (
        <ConfirmSheet
          title={`Delete ${fires.find((f) => f.area.id === confirmDel)?.area.name || 'this area'}?`}
          body="Are you sure you want to delete it? Its fire and history go away for good."
          confirmLabel="Yes, delete it" cancelLabel="Keep it"
          onConfirm={() => removeFire(confirmDel)} onCancel={() => setConfirmDel(null)}
        />
      )}
      {pending && pendingFire && (
        <FeedSheet
          area={pendingFire.area} hours={HOURS}
          prefillMinutes={STICKS[pending.kind].minutes} prefillEffort={STICKS[pending.kind].effort}
          simple track
          footNote={<>Adds <b>+{STICKS[pending.kind].gain}%</b>: {pendingFire.area.name || 'this fire'} goes from <b>{Math.round(pendingFire.pct)}%</b> to <b>{Math.min(MAX_HEAT, Math.round(pendingFire.pct + STICKS[pending.kind].gain))}%</b>.</>}
          footNoteProgress={<>Nothing is added yet. When you tick it done, the fire gets <b>+{STICKS[pending.kind].gain}%</b> and <b>{WOOD_XP[pending.kind]} XP</b> or more.</>}
          onClose={cancelPending}
          onConfirm={(entry) => confirm(entry)}
        />
      )}
    </div>
  );
}
