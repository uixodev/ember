import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { holoMaterial } from './holo';
import { Celebration } from './celebrate';
import { buildGem, type GemModel } from './gems3d';
import type { Rarity } from './collection';
import { buildTier, type TierDecor } from './tiers';
import type { Tier } from './mastery';
import { buildCreature, buildPest, pestFor, autoCreature, CREATURE_IDS, type Creature, type CreatureId, type PestId, type PetId } from './creatures';
import { flameGeometry, type FlameShape } from './flame';
import { PALETTES, type PaletteId } from './palettes';
import { Particles } from './particles';
import { Atmosphere3D, type AtmoInput } from './atmosphere3d';
import type { CompanionFire } from './companion';
import { buildStick, makeWoodMaterials, STICKS, type StickKind, type StickObj, type WoodMaterials } from './sticks';
import * as TX from './textures';

export type Level = 0 | 1 | 2 | 3;
export type Size = 1 | 2 | 3 | 4;

/** How the flames look and move. */
export type FireStyle = 'camp' | 'inferno' | 'torch' | 'swirl' | 'wisp' | 'candle' | 'crystal' | 'bonfire' | 'ring' | 'fountain' | 'twin' | 'nova' | 'lotus' | 'meadow' | 'halo' | 'fireflies' | 'crown' | 'tornado' | 'helix' | 'henge' | 'volcano' | 'rose' | 'trio' | 'comet' | 'whirl' | 'magic' | 'melting';
/** Styles whose flames float and drift in the air instead of standing on the coals. */
const FLOATING: ReadonlySet<FireStyle> = new Set<FireStyle>(['wisp', 'halo', 'fireflies', 'comet']);
/** Styles whose whole flame group slowly turns. */
const SPINNING: Partial<Record<FireStyle, number>> = { swirl: 1.15, crystal: 0.35, tornado: 2.1, helix: 0.9, crown: -0.3, comet: 0 };
export const FIRE_STYLES: { id: FireStyle; name: string }[] = [
  { id: 'camp', name: 'Campfire' }, { id: 'inferno', name: 'Inferno' }, { id: 'torch', name: 'Torch' }, { id: 'swirl', name: 'Swirl' },
  { id: 'wisp', name: 'Wisps' }, { id: 'candle', name: 'Candle' }, { id: 'crystal', name: 'Crystal' },
  { id: 'bonfire', name: 'Bonfire' }, { id: 'ring', name: 'Ring of fire' }, { id: 'fountain', name: 'Fountain' }, { id: 'twin', name: 'Twin towers' },
  { id: 'nova', name: 'Nova' }, { id: 'lotus', name: 'Lotus' }, { id: 'meadow', name: 'Meadow' },
  { id: 'halo', name: 'Halo' }, { id: 'fireflies', name: 'Fireflies' }, { id: 'crown', name: 'Crown' }, { id: 'tornado', name: 'Tornado' },
  { id: 'helix', name: 'Helix' }, { id: 'henge', name: 'Henge' }, { id: 'volcano', name: 'Volcano' }, { id: 'rose', name: 'Rose' },
  { id: 'trio', name: 'Trio' }, { id: 'comet', name: 'Comet' },
  { id: 'whirl', name: 'Whirl' }, { id: 'magic', name: 'Magic flame' }, { id: 'melting', name: 'Melting fire' },
];

export interface FireSpec {
  id: string; level: Level; progress: number; size: Size; color: PaletteId; style: FireStyle;
  /** The fire creature that stands on a Hot fire: a kind, "auto" for a stable pick, or "none". */
  creature: CreatureId | 'auto' | 'none';
  /** Where the fire sits on the ground. Left out, it takes the next free spot in the grid. */
  pos?: { x: number; z: number };
  /** Heat right now in percent (can pass 100). Used for the weather and the companion. */
  heat?: number;
  /** Wood that stays in the fire while its task is in progress. Only the newest few are drawn. */
  logs?: { id: string; kind: StickKind }[];
  /** Mastery design, 1 to 7. */
  tier?: Tier;
  /** 0 all is well; above 0 a creature of gloom has found the fire; 1 it is wrecked. */
  ruin?: number;
  /** 0 none; above 0 black smoke rises because the fire is out and its XP is draining. */
  smoke?: number;
  /** Frozen: the flames, sparks, snow and creatures stand still under ice. */
  frozen?: boolean;
  /** Wears a golden crown and ring: the area to pay attention to. */
  focus?: 'gold' | 'silver' | 'bronze';
  /** Glows brighter (the Moonlight potion). */
  glow?: boolean;
}
export interface LabelPos {
  id: string; x: number; y: number; depth: number; visible: boolean;
  /** Screen point straight above the middle of the fire, for things that float over it. */
  ax: number; ay: number;
  /** In front of the camera, whether or not its name is showing. */
  inView: boolean;
  /** A screen point a little higher, clear of the flames, for a label that floats over the fire. */
  cx: number; cy: number;
  /** Something stands between the camera and that point (only worked out for the fires named in `setOcclusion`). */
  covered: boolean;
}
export interface CameraView { azimuth: number; polar: number; distance?: number }

/** A gem lying on the ground. `born` is when it dropped: a fresh one hops out of its fire, an old one is just there. */
export interface GroundGem { id: string; color: PaletteId; rarity: Rarity; x: number; z: number; born: number; fromX?: number; fromZ?: number; /** The name of the fire it dropped from. */ from?: string }

export interface DragState {
  dragging: boolean;
  kind?: StickKind;
  /** The fire the stick is over, if any. */
  overFire?: string | null;
  /** Finger position relative to the canvas, in pixels. */
  x: number;
  y: number;
}

export interface WorldOptions {
  onFrame: (labels: LabelPos[], pet?: ReturnType<Atmosphere3D['petInfo']>) => void;
  onSelectFire: (id: string | null) => void;
  /** A stick was let go over a fire: ask what you did. */
  onDrop: (fireId: string, kind: StickKind, stickId: number) => void;
  onDrag: (s: DragState) => void;
  onInteract?: () => void;
  /** The companion was tapped. */
  onPetTap?: () => void;
  /** A fire was carried to a new spot (move mode). */
  /** A fire was pressed and held without moving: where on the canvas, in pixels. */
  onFireHold?: (id: string, x: number, y: number) => void;
  /** A gem lying on the ground was tapped. */
  onGemTap?: (id: string) => void;
  onFireMoved?: (id: string, x: number, z: number) => void;
  reducedMotion: boolean;
}

const FIRE_SCALE: Record<Size, number> = { 1: 0.78, 2: 0.92, 3: 1.08, 4: 1.28 };
const FLAME_LEVEL: Record<Level, number> = { 3: 1, 2: 0.6, 1: 0.16, 0: 0 };
const COAL_GLOW: Record<Level, number> = { 3: 1.1, 2: 0.75, 1: 1.45, 0: 0 };
const HOVER_HEIGHT = 0.95;
const GX = 3.5;
const GZ = 3.2;
const SPARKS_PER = 12;
const SNOW_PER = 34;
const SMOKE_PER = 14;
/** The most campfires you can keep. */
export const MAX_FIRES = 50;
const DECOR_KINDS: StickKind[] = ['branch', 'kindling', 'log', 'split', 'branch', 'kindling'];

const rngOf = (seed: number) => { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Fire slots, the most central first, so the main area gets the middle. */
export function layoutFires(n: number): { x: number; z: number }[] {
  if (n === 0) return [];
  const cols = n <= 3 ? n : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const slots: { x: number; z: number }[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = r < rows - 1 ? cols : n - (rows - 1) * cols;
    for (let c = 0; c < inRow; c++) slots.push({ x: (c - (inRow - 1) / 2) * GX, z: (r - (rows - 1) / 2) * GZ });
  }
  return slots.sort((a, b) => Math.hypot(a.x, a.z * 1.2) - Math.hypot(b.x, b.z * 1.2));
}

interface Tongue { mesh: THREE.Mesh; shape: FlameShape; baseW: number; baseH: number; phase: number; speed: number; need: number; x: number; z: number; orbitR: number; orbitA: number; hover: number; lean: number }

interface LogObj { id: string; obj: StickObj; pivot: THREE.Group; shown: number; leaving: boolean; phase: number }

interface FireObj {
  id: string; spec: FireSpec; group: THREE.Group; scale: number; pos: THREE.Vector3;
  tongues: Tongue[]; coals: THREE.Mesh[]; stones: THREE.Mesh[]; hotPool: THREE.Mesh; coldPool: THREE.Mesh; ring: THREE.Mesh; hit: THREE.Mesh; ash: THREE.Mesh;
  shownF: number; shownCoal: number; shownCold: number; flare: number; excite: number; index: number;
  paintedLevel: Level | null; paintedColor: PaletteId | null;
  logs: LogObj[];
  tier: Tier; decor: TierDecor | null;
  frozenT: number; frozenShown: number; frozenPainted: boolean; ice: THREE.Group | null; smokeTimer?: number; decorGrow: number; tierSeen: boolean; ruinShown: number; charred: boolean; pest: { id: PestId; obj: Creature } | null; pestShown: number; focusObj: { level: string; group: THREE.Group; crown: THREE.Group; ring: THREE.Mesh } | null; focusShown: number; focusTop: number;
  flames: THREE.Group; creature: { id: CreatureId; obj: Creature } | null; creatureShown: number; facing: number;
}

type Anim =
  | { kind: 'return'; t: number; dur: number; from: THREE.Vector3; yaw0: number }
  | { kind: 'fly'; t: number; dur: number; from: THREE.Vector3; fireId: string }
  | { kind: 'burn'; t: number; dur: number; fireId: string }
  | { kind: 'vanish'; t: number; dur: number; from: THREE.Vector3 };

interface StickRun { obj: StickObj; state: 'drag' | 'hold' | 'anim'; anim: Anim | null; target: THREE.Vector3; tilt: number; fireId?: string; burnMats?: THREE.MeshStandardMaterial[] }

export class CampfireWorld {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  private readonly controls: OrbitControls;
  private readonly raycaster = new THREE.Raycaster();
  private readonly fires = new Map<string, FireObj>();
  private readonly sticks = new Map<number, StickRun>();
  private readonly flameGeos = new Map<string, THREE.BufferGeometry>();
  private creaturesAlways = false;
  private readonly poolTex = new Map<PaletteId, THREE.CanvasTexture>();
  private coldTex!: THREE.CanvasTexture;
  private readonly flameMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private readonly holoMat = holoMaterial();
  private readonly wood: WoodMaterials;
  private readonly stoneMats: THREE.MeshStandardMaterial[];
  private readonly frostMats: THREE.MeshStandardMaterial[];
  private readonly charMats: THREE.MeshStandardMaterial[];
  private readonly coalGeo = new THREE.IcosahedronGeometry(0.17, 0);
  private readonly stoneGeo = new THREE.IcosahedronGeometry(0.28, 1);
  private readonly discGeo = new THREE.CircleGeometry(2.3, 36);
  private readonly ringGeo = new THREE.RingGeometry(1.32, 1.5, 48);
  private readonly hitGeo = new THREE.CylinderGeometry(1.25, 1.25, 2.4, 10);
  private readonly ashGeo = new THREE.SphereGeometry(0.8, 16, 8);
  private readonly ground: THREE.Mesh;
  private readonly light = new THREE.PointLight(0xff9a2e, 0, 9, 1.2);
  private readonly hemi = new THREE.HemisphereLight(0xcfc9ff, 0x2c2266, 1.05);
  private readonly sunLight = new THREE.DirectionalLight(0xdad5ff, 0.7);
  private readonly atmo: Atmosphere3D;
  /** 0 day, 1 night: the fires shine brighter in the dark. */
  private night = 0;
  private readonly sparks: Particles;
  private readonly burst: Particles;
  private readonly flies: Particles;
  private readonly snow: Particles;
  private readonly sparkLife = new Float32Array(MAX_FIRES * SPARKS_PER);
  private readonly sparkVel = new Float32Array(MAX_FIRES * SPARKS_PER * 3);
  private celebration!: Celebration;
  private smoke!: Particles;
  private readonly smokeLife = new Float32Array(MAX_FIRES * SMOKE_PER);
  private readonly smokeAge = new Float32Array(MAX_FIRES * SMOKE_PER);
  private readonly smokeVel = new Float32Array(MAX_FIRES * SMOKE_PER * 3);
  private readonly smokeBase = new Float32Array(MAX_FIRES * SMOKE_PER);
  private smokeCursor = 0;
  private smokeClock = 0;
  private readonly burstLife = new Float32Array(90);
  private readonly burstVel = new Float32Array(90 * 3);
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly textures: THREE.Texture[] = [];
  private nextStickId = 1;
  private extent = 5;
  private depth = 4;
  private center = new THREE.Vector3(0, 0.6, 0);
  private drag: { run: StickRun; pointer: number } | null = null;
  private hover: string | null = null;
  private selected: string | null = null;
  private showAll = false;
  private down = { x: 0, y: 0, t: 0 };
  private fly: { from: CameraView & { distance: number }; to: CameraView & { distance: number }; t: number } | null = null;
  private baseDistance = 11;
  private raf = 0;
  private last = performance.now();
  private elapsed = 0;
  private running = true;
  private visible = true;
  private width = 1;
  private height = 1;
  private lightTarget = new THREE.Vector3();
  private insetTop = 0;
  private insetBottom = 0;
  private targetTop = 0;
  private targetBottom = 0;
  private insetRight = 0;
  private targetRight = 0;
  private lastOffset = NaN;
  private lastOffsetX = NaN;
  private ro: ResizeObserver;
  private io: IntersectionObserver;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly opts: WorldOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(this.pixelRatioFor('full'));
    this.renderer.setClearColor(0x000000, 0);

    this.wood = makeWoodMaterials();
    const dot = TX.dotSprite();
    const glow = TX.glowSprite();
    const flake = TX.flakeSprite();
    const ground = TX.groundTexture();
    this.coldTex = this.makePool(['#7FB4F5', '#3F63C8', '#2C3C9A']);
    this.textures.push(this.wood.bark, this.wood.endGrain, this.wood.inner, dot, glow, flake, ground, this.coldTex);

    this.stoneMats = [0x8f88ec, 0x7d76df, 0xa59ff2].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
    this.frostMats = [0xaebbe8, 0x9aa9dc, 0xc4cff2].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true }));
    this.charMats = [0x35305f, 0x2b2752, 0x403a70].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
    this.disposables.push(...this.stoneMats, ...this.frostMats, ...this.charMats, this.flameMat, this.holoMat, this.coalGeo, this.stoneGeo, this.discGeo, this.ringGeo, this.hitGeo, this.ashGeo);

    this.sunLight.position.set(-4, 8, 6);
    this.scene.add(this.hemi, this.sunLight, this.light);
    this.atmo = new Atmosphere3D(this.scene, dot, flake);
    this.atmo.setStill(this.opts.reducedMotion);

    this.ground = new THREE.Mesh(new THREE.CircleGeometry(1, 56), new THREE.MeshBasicMaterial({ map: ground, transparent: true, depthWrite: false }));
    this.ground.rotation.x = -Math.PI / 2;
    this.scene.add(this.ground);

    this.sparks = new Particles(MAX_FIRES * SPARKS_PER, dot);
    this.burst = new Particles(90, dot);
    this.flies = new Particles(14, glow);
    this.snow = new Particles(MAX_FIRES * SNOW_PER, flake);
    for (const p of [this.sparks, this.burst, this.flies, this.snow]) this.scene.add(p.points);
    this.smoke = new Particles(MAX_FIRES * SMOKE_PER, glow);
    this.scene.add(this.smoke.points);
    this.disposables.push(this.smoke);
    const ink = new THREE.Color('#0B0924');
    for (let i = 0; i < this.smoke.count; i++) this.smoke.setColor(i, ink);
    this.celebration = new Celebration(dot);
    this.scene.add(this.celebration.group);
    this.disposables.push(this.celebration);
    this.disposables.push(this.sparks, this.burst, this.flies, this.snow);
    const fly = new THREE.Color('#FFE98A');
    for (let i = 0; i < this.flies.count; i++) { this.flies.size[i] = 0.4; this.flies.setColor(i, fly); }

    this.camera.position.set(0, 6, 11);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointercancel', this.onUp);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(this.center);
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.8;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = 1.42;
    this.controls.autoRotate = false;
    this.controls.addEventListener('start', () => this.interacted());
    this.controls.addEventListener('change', () => this.boost(800));

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    this.io.observe(canvas);
    document.addEventListener('visibilitychange', this.onVis);
    this.resize();
    this.loop();
  }

  // ---- palettes --------------------------------------------------------------------------------

  private makePool(stops: string[]): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, stops[0]);
    gr.addColorStop(0.3, stops[1]);
    gr.addColorStop(0.62, stops[2]);
    gr.addColorStop(1, 'rgba(44,34,102,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  private flameFor(id: PaletteId, shape: FlameShape = 'round'): THREE.BufferGeometry {
    const key = `${id}:${shape}`;
    let g = this.flameGeos.get(key);
    if (!g) { g = flameGeometry(PALETTES[id].ramp, shape); this.flameGeos.set(key, g); this.disposables.push(g); }
    return g;
  }

  private poolFor(id: PaletteId): THREE.CanvasTexture {
    let t = this.poolTex.get(id);
    if (!t) { t = this.makePool(PALETTES[id].pool); this.poolTex.set(id, t); this.textures.push(t); }
    return t;
  }

  /** Apply a fire's colour: flames, coals and the glow on the ground. */
  private paint(f: FireObj, id: PaletteId): void {
    f.tongues.forEach((t) => { t.mesh.geometry = this.flameFor(id, t.shape); });
    const mk = f.flames.userData.magic as ReturnType<CampfireWorld['magicKit']> | undefined;
    if (mk) { mk.mats[0].color.set(PALETTES[id].ramp[1]); mk.mats[1].color.set(PALETTES[id].ramp[0]); mk.sprites.forEach((m) => m.color.set(PALETTES[id].ramp[1])); }
    this.dropCreature(f);
    f.coals.forEach((c) => (c.material as THREE.MeshStandardMaterial).emissive.setHex(PALETTES[id].coal));
    const mat = f.hotPool.material as THREE.MeshBasicMaterial;
    mat.map = this.poolFor(id);
    mat.needsUpdate = true;
    f.paintedColor = id;
  }

  // ---- building -------------------------------------------------------------------------------

  /** Melting fire: a painted flame that always faces the camera. Wax-like drips swell at its lower edge, stretch, let go
   *  and fall, and the peaks on top lick up and down. Redrawn a few times a second from the fire's own colours. */
  private meltingKit(color: PaletteId): { sprite: THREE.Sprite; draw: (t: number, color: PaletteId) => void } {
    const W = 384, H = 480;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(0.5, 0.0);
    sprite.userData.w = 2.0; sprite.userData.h = 2.7;
    sprite.scale.set(2.0, 2.7, 1);
    this.disposables.push(mat);
    type P = [number, number];
    const Y0 = 0.68;
    const DRIPS: { x: number; len: number; ph: number }[] = [
      { x: 0.15, len: 0.2, ph: 0.1 }, { x: 0.29, len: 0.27, ph: 0.55 }, { x: 0.43, len: 0.16, ph: 0.3 },
      { x: 0.58, len: 0.29, ph: 0.85 }, { x: 0.72, len: 0.19, ph: 0.45 }, { x: 0.86, len: 0.24, ph: 0.7 },
    ];
    const smooth = (pts: P[], fill: string, k: number, ax: number, ay: number) => {
      const q = pts.map(([x, y]) => [(ax + (x - ax) * k) * W, (ay + (y - ay) * k) * H] as P);
      const n = q.length, mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      g.beginPath();
      const m0 = mid(q[n - 1], q[0]);
      g.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) { const m = mid(q[i], q[(i + 1) % n]); g.quadraticCurveTo(q[i][0], q[i][1], m[0], m[1]); }
      g.closePath(); g.fillStyle = fill; g.fill();
    };
    const draw = (t: number, id: PaletteId) => {
      const ramp = PALETTES[id].ramp;
      g.clearRect(0, 0, W, H);
      const w = (i: number, sp = 1) => Math.sin(t * 2.3 * sp + i * 1.9) * 0.018;
      // the top edge: peaks that lick up and down
      const top: P[] = [[0.5, 0.03 + w(0)], [0.58, 0.2], [0.63, 0.4 + w(1)], [0.72, 0.34], [0.8, 0.18 + w(2, 1.3)], [0.86, 0.36], [0.92, 0.5 + w(3)], [0.96, 0.64], [0.94, Y0 - 0.02]];
      const left: P[] = [[0.06, Y0 - 0.02], [0.04, 0.64], [0.08, 0.5 + w(4)], [0.15, 0.4], [0.2, 0.22 + w(5, 1.2)], [0.28, 0.36], [0.36, 0.44 + w(6)], [0.42, 0.22 + w(7, 0.9)]];
      // the bottom edge, right to left: each drip swells, stretches, lets go, and the bit that let go falls
      const bottom: P[] = [];
      const drops: { x: number; y: number; r: number; a: number }[] = [];
      [...DRIPS].reverse().forEach((d) => {
        const cyc = (t * 0.28 + d.ph) % 1;
        const grow = cyc < 0.72 ? 1 - Math.pow(1 - cyc / 0.72, 2) : Math.max(0, 1 - (cyc - 0.72) / 0.1);
        const len = d.len * grow + 0.004;
        const wd = 0.042 * (0.7 + 0.3 * grow);
        bottom.push([d.x + wd * 1.3, Y0], [d.x + wd * 0.8, Y0 + len * 0.55], [d.x + wd * 1.25, Y0 + len * 0.9], [d.x, Y0 + len + wd * 1.1], [d.x - wd * 1.25, Y0 + len * 0.9], [d.x - wd * 0.8, Y0 + len * 0.55], [d.x - wd * 1.3, Y0]);
        if (cyc >= 0.72) { const f = (cyc - 0.72) / 0.28; drops.push({ x: d.x, y: Y0 + d.len + wd * 1.1 + f * f * (1 - Y0 - d.len) , r: 0.03 * (1 - 0.6 * f), a: 1 - f }); }
        else if (cyc > 0.55) { /* the bulb is about to go: it sags */ }
        bottom.push([d.x - wd * 2.6, Y0 - 0.012]);
      });
      const pts = [...top, ...bottom, ...left];
      const anchorX = 0.5, anchorY = 0.72;
      ([[1, ramp[3]], [0.82, ramp[2]], [0.6, ramp[1]], [0.38, ramp[0]]] as [number, string][]).forEach(([k, col]) => smooth(pts, col, k, anchorX, anchorY));
      // falling drops: small flames of the same layers, thinning out as they fall
      for (const d of drops) {
        if (d.a <= 0.02) continue;
        ([[1, ramp[3]], [0.62, ramp[1]]] as [number, string][]).forEach(([k, col]) => {
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(d.x * W, d.y * H, d.r * W * k * 0.9, d.r * H * k * 1.25, 0, 0, Math.PI * 2);
          g.fill();
        });
      }
      tex.needsUpdate = true;
    };
    draw(0.5, color);
    return { sprite, draw };
  }

  /** The extras of the Magic flame: a tilted glowing ring with a bead running round it, and four sparkles. */
  private magicKit(color: PaletteId): { group: THREE.Group; pivot: THREE.Group; bead: THREE.Mesh; stars: THREE.Sprite[]; mats: THREE.MeshBasicMaterial[]; sprites: THREE.SpriteMaterial[] } {
    const group = new THREE.Group();
    const ramp = PALETTES[color].ramp;
    const ringMat = new THREE.MeshBasicMaterial({ color: ramp[1], side: THREE.DoubleSide });
    const beadMat = new THREE.MeshBasicMaterial({ color: ramp[0] });
    const pivot = new THREE.Group();
    pivot.position.y = 0.85;
    const tilt = new THREE.Group();
    tilt.rotation.x = -Math.PI / 2 + 0.55;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.08, 72), ringMat);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), beadMat);
    tilt.add(ring, bead);
    pivot.add(tilt);
    group.add(pivot);
    this.disposables.push(ring.geometry, bead.geometry, ringMat, beadMat);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 7 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    g.closePath(); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    const sprites: THREE.SpriteMaterial[] = [];
    const stars: THREE.Sprite[] = [];
    [[-1.15, 1.55, 0.2, 0.34], [1.05, 1.95, -0.1, 0.26], [0.9, 0.45, 0.5, 0.2], [-0.8, 0.3, -0.6, 0.16]].forEach(([x, y, z, sc]) => {
      const m = new THREE.SpriteMaterial({ map: tex, color: ramp[1], depthWrite: false });
      const sp = new THREE.Sprite(m);
      sp.position.set(x, y, z); sp.scale.setScalar(sc); sp.userData.base = sc;
      group.add(sp); stars.push(sp); sprites.push(m); this.disposables.push(m);
    });
    return { group, pivot, bead, stars, mats: [ringMat, beadMat], sprites };
  }

  /** Where the flames of each style stand, and how big they are. */
  private tonguePlan(style: FireStyle, r: () => number): { x: number; z: number; w: number; h: number; shape: FlameShape; speed?: number; orbitR?: number; orbitA?: number; hover?: number; lean?: number }[] {
    const out: { x: number; z: number; w: number; h: number; shape: FlameShape; speed?: number; orbitR?: number; orbitA?: number; hover?: number; lean?: number }[] = [];
    const ring = (count: number, radius: number, minH: number, maxH: number, wMul: number, shape: FlameShape = 'round', speed?: number, lean?: number, cx = 0, cz = 0) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + r();
        const h = minH + r() * (maxH - minH);
        out.push({ x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius, w: (0.34 + (h / 1.6) * 0.26 + r() * 0.08) * wMul, h, shape, speed, lean });
      }
    };
    if (style === 'camp') { ring(1, 0, 1.35, 1.55, 1); ring(4, 0.2, 0.85, 1.25, 1); ring(6, 0.4, 0.45, 0.8, 1); }
    else if (style === 'inferno') { ring(1, 0, 1.9, 2.2, 1.25); ring(6, 0.3, 1.3, 1.8, 1.2); ring(9, 0.58, 0.8, 1.3, 1.15); ring(8, 0.82, 0.45, 0.8, 1.1); }
    else if (style === 'torch') { ring(1, 0, 2.2, 2.4, 0.62, 'slim', 3); ring(3, 0.1, 1.5, 2, 0.6, 'slim', 3.4); ring(4, 0.2, 0.9, 1.3, 0.55, 'slim', 3.8); }
    else if (style === 'crystal') { ring(1, 0, 1.5, 1.7, 0.95, 'crystal', 0.9); ring(5, 0.28, 0.9, 1.4, 0.9, 'crystal', 1); ring(7, 0.55, 0.5, 0.9, 0.85, 'crystal', 1.1); }
    else if (style === 'swirl') {
      for (let i = 0; i < 15; i++) {
        const a = i * 0.72;
        const rad = 0.06 + i * 0.034;
        out.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, w: 0.42 - i * 0.012, h: 1.75 - i * 0.075, shape: 'round', speed: 2.4 });
      }
    } else if (style === 'candle') {
      out.push({ x: 0, z: 0, w: 0.55, h: 1.5, shape: 'drop', speed: 1.3 });
      out.push({ x: 0, z: 0, w: 0.3, h: 0.9, shape: 'core', speed: 1.6 });
    } else if (style === 'bonfire') {
      ring(1, 0, 2.5, 2.8, 1.3); ring(5, 0.3, 1.8, 2.3, 1.2, 'round', undefined, -0.1); ring(8, 0.6, 1.1, 1.6, 1.15, 'round', undefined, -0.14); ring(10, 0.9, 0.5, 0.95, 1.1, 'round', undefined, -0.18);
    } else if (style === 'ring') {
      ring(13, 0.85, 0.85, 1.35, 0.85, 'round', undefined, -0.3); ring(8, 0.55, 0.4, 0.7, 0.8, 'round', undefined, -0.2);
    } else if (style === 'fountain') {
      ring(1, 0, 1.8, 2.1, 0.7, 'slim', 2.6); ring(9, 0.22, 1.3, 1.8, 0.7, 'slim', 2.6, 0.5); ring(7, 0.35, 0.8, 1.2, 0.65, 'slim', 2.9, 0.75);
    } else if (style === 'twin') {
      ring(1, 0, 1.7, 1.95, 0.95, 'round', undefined, undefined, -0.5, 0); ring(5, 0.25, 0.8, 1.4, 0.9, 'round', undefined, undefined, -0.5, 0);
      ring(1, 0, 1.7, 1.95, 0.95, 'round', undefined, undefined, 0.5, 0); ring(5, 0.25, 0.8, 1.4, 0.9, 'round', undefined, undefined, 0.5, 0);
    } else if (style === 'nova') {
      ring(1, 0, 1.7, 1.95, 0.55, 'crystal', 1.1); ring(10, 0.1, 1.3, 1.9, 0.5, 'crystal', 1.2, 0.6); ring(8, 0.2, 0.7, 1.1, 0.5, 'crystal', 1.3, 0.95);
    } else if (style === 'lotus') {
      ring(1, 0, 1.7, 1.9, 0.9); ring(6, 0.3, 1.2, 1.5, 1, 'round', undefined, 0.3); ring(7, 0.5, 0.85, 1.1, 1.1, 'round', undefined, 0.6);
    } else if (style === 'meadow') {
      for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.95; out.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, w: 0.2 + r() * 0.1, h: 0.4 + r() * 0.6, shape: 'slim', speed: 2 + r() * 1.5 }); }
    } else if (style === 'halo') {
      // a ring of small flames floating in the air, hovering all at one height
      for (let i = 0; i < 9; i++) out.push({ x: 0, z: 0, w: 0.3, h: 0.62, shape: 'round', speed: 1.5, orbitR: 0.82, orbitA: (i / 9) * Math.PI * 2, hover: 1.25 });
      out.push({ x: 0, z: 0, w: 0.5, h: 1.0, shape: 'round', speed: 1.4 });
    } else if (style === 'fireflies') {
      for (let i = 0; i < 16; i++) out.push({ x: 0, z: 0, w: 0.14 + r() * 0.06, h: 0.26 + r() * 0.16, shape: 'round', speed: 1.8 + r() * 1.5, orbitR: 0.15 + r() * 0.95, orbitA: r() * 6.28, hover: 0.2 + r() * 1.9 });
    } else if (style === 'comet') {
      // one bright head chased by a tail of smaller flames along the same orbit
      out.push({ x: 0, z: 0, w: 0.42, h: 1.0, shape: 'round', speed: 1.4, orbitR: 0.75, orbitA: 0, hover: 0.95 });
      for (let i = 0; i < 8; i++) out.push({ x: 0, z: 0, w: 0.4 - i * 0.03, h: 0.85 - i * 0.07, shape: 'round', speed: 1.6, orbitR: 0.75, orbitA: -i * 0.3, hover: 0.9 - i * 0.04 });
    } else if (style === 'crown') {
      // pointed flames round the rim, tall and short taking turns, leaning out like a crown
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const tall = i % 2 === 0; out.push({ x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, w: tall ? 0.46 : 0.36, h: tall ? 1.7 : 1.05, shape: 'crystal', speed: 1.2, lean: 0.18 }); }
      ring(1, 0, 0.7, 0.9, 0.7, 'round');
    } else if (style === 'tornado') {
      // a funnel: narrow at the bottom, flames spiral wider and taller as they climb
      for (let i = 0; i < 18; i++) { const a = i * 0.85; const rad = 0.05 + i * 0.04; out.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, w: 0.3 + i * 0.012, h: 0.5 + i * 0.1, shape: 'slim', speed: 2.8, lean: 0.12 + i * 0.012 }); }
    } else if (style === 'helix') {
      // two strands winding round each other
      for (let i = 0; i < 16; i++) for (const side of [0, Math.PI]) { const a = i * 0.7 + side; out.push({ x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, w: 0.24, h: 0.6 + ((i % 8) / 8) * 1.2, shape: 'slim', speed: 2.2 }); }
    } else if (style === 'henge') {
      // standing stones of fire
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push({ x: Math.cos(a) * 0.7, z: Math.sin(a) * 0.7, w: 0.42, h: 1.5, shape: 'slim', speed: 1.1 }); }
      ring(1, 0, 0.5, 0.65, 0.6, 'round');
    } else if (style === 'volcano') {
      ring(1, 0, 2.3, 2.6, 0.7, 'slim', 2.4); ring(6, 0.25, 1.2, 1.8, 0.6, 'slim', 2.6, 0.55); ring(12, 0.8, 0.35, 0.6, 1.1, 'round', undefined, -0.1);
    } else if (style === 'rose') {
      // petals folded in round a bud
      ring(1, 0, 1.5, 1.7, 0.7, 'round'); ring(5, 0.22, 1.25, 1.5, 0.95, 'round', undefined, -0.35); ring(7, 0.45, 0.95, 1.2, 1, 'round', undefined, -0.3); ring(9, 0.68, 0.6, 0.85, 1, 'round', undefined, -0.2);
    } else if (style === 'trio') {
      for (const [cx, cz, hh] of [[0, -0.5, 1.9], [-0.55, 0.38, 1.4], [0.55, 0.38, 1.4]] as const) { ring(1, 0, hh, hh + 0.2, 0.85, 'round', undefined, undefined, cx, cz); ring(4, 0.2, hh * 0.5, hh * 0.75, 0.75, 'round', undefined, undefined, cx, cz); }
    } else if (style === 'whirl') {
      // a ring of curling flames, all swinging the same way round
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; out.push({ x: Math.cos(a) * 0.5, z: Math.sin(a) * 0.5, w: 0.72, h: 1.5, shape: 'curl', speed: 1.3 }); }
      out.push({ x: 0, z: 0, w: 0.45, h: 0.8, shape: 'round', speed: 1.5 });
    } else if (style === 'magic') {
      // a tall flame with a swoosh on each side, like the fire in a spell: a ring and sparkles are added around it
      out.push({ x: 0, z: 0, w: 0.62, h: 2.2, shape: 'round', speed: 1.3 });
      out.push({ x: -0.34, z: 0.05, w: 1.0, h: 1.7, shape: 'curlL', speed: 1.6 });
      out.push({ x: 0.34, z: -0.05, w: 1.0, h: 1.5, shape: 'curl', speed: 1.8 });
      out.push({ x: 0, z: 0.1, w: 0.5, h: 0.8, shape: 'core', speed: 2 });
    } else if (style === 'melting') {
      // drawn as one painted picture that always faces you (see meltingKit); this tongue is only here for its height
      out.push({ x: 0, z: 0, w: 0.001, h: 2.0, shape: 'round', speed: 1 });
    } else {
      // wisps: small flames that float and drift around above the coals
      for (let i = 0; i < 8; i++) out.push({ x: 0, z: 0, w: 0.3 + r() * 0.08, h: 0.55 + r() * 0.3, shape: i % 2 ? 'curl' : 'curlL', speed: 1.4 + r(), orbitR: 0.28 + r() * 0.5, orbitA: r() * 6.28, hover: 0.5 + r() * 0.9 });
    }
    return out;
  }

  private buildFire(spec: FireSpec, index: number): FireObj {
    const r = rngOf(100 + index * 17);
    const group = new THREE.Group();
    const scale = FIRE_SCALE[spec.size];
    group.scale.setScalar(scale);
    const stones: THREE.Mesh[] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2;
      const m = new THREE.Mesh(this.stoneGeo, this.stoneMats[i % 3]);
      m.position.set(Math.cos(a) * 0.98, 0.1, Math.sin(a) * 0.98);
      m.scale.set(1.15, 0.64, 0.95 + r() * 0.25);
      m.rotation.y = r() * 6;
      m.userData.ruin = { a, ry: m.rotation.y, k: [r(), r(), r(), r()] };
      group.add(m);
      stones.push(m);
    }
    const ashMat = new THREE.MeshStandardMaterial({ color: 0x2a1820, roughness: 1 });
    this.disposables.push(ashMat);
    const ash = new THREE.Mesh(this.ashGeo, ashMat);
    ash.scale.set(1, 0.16, 1);
    ash.position.y = 0.06;
    group.add(ash);

    const coals: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) {
      const cm = new THREE.MeshStandardMaterial({ color: 0x4a2420, emissive: 0xff7a2e, emissiveIntensity: 0, roughness: 0.8 });
      this.disposables.push(cm);
      const m = new THREE.Mesh(this.coalGeo, cm);
      const a = (i / 7) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36);
      m.scale.set(1.2, 0.7, 1);
      m.rotation.set(r(), r() * 6, r());
      group.add(m);
      coals.push(m);
    }

    const tongues: Tongue[] = [];
    const fireGroup = new THREE.Group();
    fireGroup.position.y = 0.14;
    group.add(fireGroup);
    const plan = this.tonguePlan(spec.style, r);
    plan.forEach((p, n) => {
      const m = new THREE.Mesh(this.flameFor(spec.color, p.shape), this.flameMat);
      m.position.set(p.x, 0, p.z);
      fireGroup.add(m);
      tongues.push({ mesh: m, shape: p.shape, baseW: p.w, baseH: p.h, phase: r() * 10, speed: p.speed ?? 1.6 + r() * 1.6, need: n / plan.length, x: p.x, z: p.z, orbitR: p.orbitR ?? 0, orbitA: p.orbitA ?? 0, hover: p.hover ?? 0, lean: p.lean ?? NaN });
    });

    if (spec.style === 'melting') { const kit = this.meltingKit(spec.color); fireGroup.add(kit.sprite); fireGroup.userData.melt = { ...kit, drawn: -1 }; }
    if (spec.style === 'magic') { const kit = this.magicKit(spec.color); fireGroup.add(kit.group); fireGroup.userData.magic = kit; }

    const hotPool = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ map: this.poolFor(spec.color), transparent: true, depthWrite: false, opacity: 0 }));
    const coldPool = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ map: this.coldTex, transparent: true, depthWrite: false, opacity: 0 }));
    for (const p of [hotPool, coldPool]) { p.rotation.x = -Math.PI / 2; p.position.y = 0.02; group.add(p); this.disposables.push(p.material as THREE.Material); }

    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    group.add(ring);
    this.disposables.push(ring.material as THREE.Material);

    const hit = new THREE.Mesh(this.hitGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.y = 1.1;
    hit.userData.fireId = spec.id;
    group.add(hit);
    this.disposables.push(hit.material as THREE.Material);

    // a few pieces of wood lying about, for scenery only
    const placed = 2 + (index % 2);
    for (let i = 0; i < placed; i++) {
      const kind = DECOR_KINDS[(index * 2 + i) % DECOR_KINDS.length];
      const stick = buildStick(-1 - index * 10 - i, kind, this.wood, 40 + index * 7 + i);
      const a = Math.PI * (0.62 + 0.55 * i) + r() * 0.5 + (index % 3) * 0.7;
      const d = 1.75 + r() * 0.35;
      stick.group.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      stick.group.rotation.y = a + Math.PI / 2 + (r() - 0.5) * 0.9;
      stick.group.scale.setScalar(0.8);
      stick.hit.visible = false;
      stick.shadow.position.set(stick.group.position.x, 0.015, stick.group.position.z);
      stick.shadow.rotation.z = -stick.group.rotation.y;
      stick.shadow.scale.multiplyScalar(0.8);
      group.add(stick.group, stick.shadow);
      this.disposables.push({ dispose: () => stick.mats.forEach((m) => m.dispose()) });
    }

    this.scene.add(group);
    return { id: spec.id, spec, logs: [], group, scale, flames: fireGroup, creature: null, creatureShown: 0, facing: 0, pos: new THREE.Vector3(), tongues, coals, stones, hotPool, coldPool, ring, hit, ash, shownF: FLAME_LEVEL[spec.level], shownCoal: COAL_GLOW[spec.level], shownCold: spec.level === 0 ? 1 : 0, flare: 0, excite: 0, index, paintedLevel: null, paintedColor: spec.color, tier: 1, decor: null, decorGrow: 1, tierSeen: false, frozenT: 0, frozenShown: 0, frozenPainted: false, ice: null, ruinShown: 0, charred: false, pest: null, pestShown: 0, focusObj: null, focusShown: 0, focusTop: 0 };
  }

  /** Create, update and arrange one campfire per area. */
  setFires(specs: FireSpec[]): void {
    this.occlusionIds = new Set(specs.filter((sp) => sp.logs?.length).map((sp) => sp.id));
    this.boost(1500);
    const capped = specs.slice(0, MAX_FIRES);
    const ids = new Set(capped.map((s) => s.id));
    for (const [id, f] of this.fires) if (!ids.has(id)) { this.dropCreature(f); this.dropPest(f); this.dropLogs(f); f.decor?.dispose(); this.scene.remove(f.group); this.fires.delete(id); }
    const slots = layoutFires(capped.length);
    capped.forEach((spec, i) => {
      let f = this.fires.get(spec.id);
      if (f && (f.spec.size !== spec.size || f.spec.style !== spec.style)) { this.dropCreature(f); this.dropPest(f); this.dropLogs(f); f.decor?.dispose(); this.scene.remove(f.group); f = undefined; }
      if (!f) { f = this.buildFire(spec, i); this.fires.set(spec.id, f); }
      f.spec = spec;
      f.index = i;
      this.applyTier(f, spec.tier ?? 1);
      this.syncLogs(f, spec.logs ?? []);
      f.pos.set(spec.pos?.x ?? slots[i].x, 0, spec.pos?.z ?? slots[i].z);
      f.group.position.copy(f.pos);
      if (f.paintedColor !== spec.color) this.paint(f, spec.color);
      if (f.paintedLevel !== spec.level) {
        const cold = spec.level === 0;
        if (!f.charred) f.stones.forEach((m, k) => { m.material = (cold ? this.frostMats : this.stoneMats)[k % 3]; });
        (f.ash.material as THREE.MeshStandardMaterial).color.set(cold ? 0x4a5384 : 0x2a1820);
        f.paintedLevel = spec.level;
      }
    });
    // fires added or taken away while you are looking around must not throw the camera somewhere else
    if (this.sigOf() !== this.fitSig) this.refit(this.fitSig !== '');
  }

  private fitSig = '';
  private sigOf(): string { return [...this.fires.values()].map((f) => `${f.id}:${f.pos.x.toFixed(2)},${f.pos.z.toFixed(2)}`).join('|'); }

  private applyTier(f: FireObj, tier: Tier): void {
    if (f.tier === tier && (f.decor || tier === 1)) return;
    if (f.decor) { f.group.remove(f.decor.group); f.decor.dispose(); f.decor = null; }
    // a design reached by feeding grows out of the ground when the level-up show starts, a moment after the wood lands
    if (tier > f.tier && f.tierSeen) f.decorGrow = -1.25;
    f.tierSeen = true;
    f.tier = tier;
    for (const tg of f.tongues) tg.mesh.material = tier >= 8 ? this.holoMat : this.flameMat;
    if (tier < 8) f.coals.forEach((c) => (c.material as THREE.MeshStandardMaterial).emissive.setHex(PALETTES[f.spec.color].coal));
    if (tier > 1) { f.decor = buildTier(tier); f.group.add(f.decor.group); }
  }

  /** Frame the camera around wherever the fires are now. */
  private holdCamera = false;
  private refit(keepTarget = false): void {
    this.fitSig = this.sigOf();
    this.holdCamera = keepTarget;
    let maxX = 2.8, minZ = -2.4, maxZ = 2.4;
    for (const f of this.fires.values()) { maxX = Math.max(maxX, Math.abs(f.pos.x) + 2.7); minZ = Math.min(minZ, f.pos.z - 2.4); maxZ = Math.max(maxZ, f.pos.z + 2.4); }
    this.extent = maxX;
    this.depth = (maxZ - minZ) / 2 + 0.8;
    this.center.set(0, 0.6, (minZ + maxZ) / 2);
    if (!keepTarget) this.controls.target.copy(this.center);
    this.ground.scale.setScalar(Math.max(this.extent, this.depth) + 3.2);
    this.ground.position.set(0, 0, this.center.z);
    this.resize();
    this.holdCamera = false;
  }

  // ---- moving fires -----------------------------------------------------------------------------

  private moveMode = false;
  private fireDrag: { id: string; pointer: number; dx: number; dz: number } | null = null;

  private focusTarget: THREE.Vector3 | null = null;

  /** Glide the camera in close to one fire. */
  focusFire(id: string, closeness = 0.5, farthest = Infinity): void {
    this.boost(2500);
    const f = this.fires.get(id);
    if (!f) return;
    this.focusTarget = new THREE.Vector3(f.pos.x, 0.7, f.pos.z);
    const from = this.current();
    this.controls.autoRotate = false;
    this.fly = { from, to: { azimuth: from.azimuth, polar: 1.0, distance: Math.max(this.controls.minDistance, Math.min(farthest, this.baseDistance * closeness)) }, t: 0 };
  }

  /** Is this spot on the ground inside the part of the screen the controls leave free? */
  isInView(x: number, z: number): boolean {
    const v = new THREE.Vector3(x, 0.4, z).project(this.camera);
    const px = (v.x * 0.5 + 0.5) * this.width, py = (-v.y * 0.5 + 0.5) * this.height;
    return v.z < 1 && px > 40 && px < this.width - this.insetRight - 40 && py > this.insetTop + 20 && py < this.height - this.insetBottom - 10;
  }

  /** Where on the ground the middle of what you are looking at lies. */
  groundPointAtView(): { x: number; z: number } {
    // the middle of the free part of the screen, between the controls at the top and the cards at the bottom
    const cy = (this.insetTop + (this.height - this.insetBottom)) / 2;
    this.raycaster.setFromCamera(new THREE.Vector2(0, -((cy / this.height) * 2 - 1)), this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return { x: hit.x, z: hit.z };
    return { x: this.controls.target.x, z: this.controls.target.z };
  }

  /** While on, dragging a fire carries it across the ground instead of turning the camera. */
  setMoveMode(on: boolean): void { this.moveMode = on; }

  private groundAt(clientX: number, clientY: number): THREE.Vector3 | null {
    this.raycaster.setFromCamera(this.ndcAt(clientX, clientY), this.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  private lastPointer = { x: 0, y: 0 };
  private onMove = (e: PointerEvent) => {
    this.lastPointer = { x: e.clientX, y: e.clientY };
    const d = this.fireDrag;
    if (!d || e.pointerId !== d.pointer) return;
    const f = this.fires.get(d.id);
    const g = this.groundAt(e.clientX, e.clientY);
    if (!f || !g) return;
    let x = Math.max(-22, Math.min(22, g.x + d.dx));
    let z = Math.max(-22, Math.min(22, g.z + d.dz));
    for (const o of this.fires.values()) {
      if (o === f) continue;
      const gap = 3.1, dist = Math.hypot(x - o.pos.x, z - o.pos.z);
      if (dist < gap) { const k = dist > 1e-3 ? gap / dist : 1; x = o.pos.x + (x - o.pos.x) * k; z = o.pos.z + (z - o.pos.z) * k; if (dist <= 1e-3) x += gap; }
    }
    f.pos.set(x, 0, z);
    f.group.position.set(x, 0.22, z);
  };

  private endFireDrag(): void {
    const d = this.fireDrag;
    if (!d) return;
    this.fireDrag = null;
    this.controls.enabled = true;
    const f = this.fires.get(d.id);
    if (!f) return;
    f.group.position.set(f.pos.x, 0, f.pos.z);
    this.opts.onFireMoved?.(d.id, f.pos.x, f.pos.z);
    this.refit(true);
  }

  // ---- public controls ------------------------------------------------------------------------

  /** Space covered by controls at the top and bottom, so the fires sit in the free middle. */
  /** `right` is the width of a side panel (wide screens): the scene is centred in what is left of the window. */
  setInsets(top: number, bottom: number, right = 0): void { this.targetTop = top; this.targetBottom = bottom; this.targetRight = right; }

  private applyOffset(force = false): void {
    const y = (this.insetBottom - this.insetTop) / 2;
    const x = this.insetRight / 2;
    if (!force && Math.abs(y - this.lastOffset) < 0.3 && Math.abs(x - this.lastOffsetX) < 0.3) return;
    this.lastOffset = y;
    this.lastOffsetX = x;
    this.camera.setViewOffset(this.width, this.height, x, y, this.width, this.height);
  }

  setSelected(id: string | null): void { this.selected = id; }
  /** Show a creature on every lit fire, not only the Hot ones (to preview them). */
  setCreaturesAlways(on: boolean): void { this.creaturesAlways = on; }
  setShowAllNames(on: boolean): void { this.showAll = on; }
  setAutoRotate(on: boolean): void { this.controls.autoRotate = on && !this.opts.reducedMotion; }

  /** The fire swells and throws sparks, in its own colours. */
  /** Black smoke curls up from a fire that is out but still has XP left to lose. More of it the longer it goes on. */
  private updateSmoke(dt: number): void {
    const n = this.smoke.count;
    let any = false;
    for (let i = 0; i < n; i++) {
      if (this.smokeLife[i] <= 0) { this.smoke.alpha[i] = 0; continue; }
      any = true;
      this.smokeAge[i] += dt;
      this.smokeLife[i] -= dt;
      const k = this.smokeAge[i] / (this.smokeAge[i] + Math.max(0.0001, this.smokeLife[i]));
      for (let c = 0; c < 3; c++) this.smoke.pos[i * 3 + c] += this.smokeVel[i * 3 + c] * dt;
      this.smokeVel[i * 3] += Math.sin(this.smokeAge[i] * 2 + i) * 0.25 * dt;
      this.smoke.size[i] = this.smokeBase[i] * (0.7 + k * 2.1);
      this.smoke.alpha[i] = Math.min(1, this.smokeAge[i] * 3) * (1 - k) * 0.85;
    }
    if (!this.opts.reducedMotion) {
      for (const f of this.fires.values()) {
        const amount = f.spec.smoke ?? 0;
        if (amount <= 0) continue;
        any = true;
        this.smokeClock += dt;
        const every = 1 / (3 + amount * 7);
        // one puff per tick of this fire's own clock
        f.smokeTimer = (f.smokeTimer ?? 0) + dt;
        while (f.smokeTimer >= every) {
          f.smokeTimer -= every;
          const i = this.smokeCursor++ % n;
          const life = 1.8 + Math.random() * 1.2;
          this.smokeLife[i] = life; this.smokeAge[i] = 0;
          this.smoke.pos.set([f.pos.x + (Math.random() - 0.5) * 0.7 * f.scale, 0.25 * f.scale, f.pos.z + (Math.random() - 0.5) * 0.7 * f.scale], i * 3);
          this.smokeVel.set([(Math.random() - 0.5) * 0.18, 0.55 + Math.random() * 0.4 + amount * 0.3, (Math.random() - 0.5) * 0.18], i * 3);
          this.smokeBase[i] = (0.8 + Math.random() * 0.5) * f.scale * (0.8 + amount * 0.6);
        }
      }
    }
    if (any) this.smoke.commit();
  }

  /** The level-up show on a fire. `big` for a new design: the decor then grows out of the ground too. */
  celebrate(fireId: string, colors: string[], big: boolean): void {
    this.boost(4000);
    const f = this.fires.get(fireId);
    if (!f) return;
    f.flare = 1;
    this.celebration.play(f.pos.x, f.pos.z, f.scale, colors, big, this.opts.reducedMotion);
  }

  // ---- wood that stays in the fire while its task is in progress --------------------------------

  private logHash(id: string, n: number): number { let h = 17 + n * 31; for (const c of id) h = (Math.imul(h, 33) + c.charCodeAt(0)) | 0; return ((h >>> 0) % 1000) / 1000; }

  private syncLogs(f: FireObj, want: { id: string; kind: StickKind }[]): void {
    const shown = want.slice(-5);
    const ids = new Set(shown.map((w) => w.id));
    for (const l of f.logs) if (!ids.has(l.id)) l.leaving = true;
    for (const w of shown) {
      const have = f.logs.find((l) => l.id === w.id);
      if (have) { have.leaving = false; continue; }
      const obj = buildStick(-1, w.kind, this.wood, Math.floor(this.logHash(w.id, 1) * 1e6));
      // charred wood: one dark material for the whole log, glowing a little in the fire's colour
      const char = new THREE.MeshStandardMaterial({ color: 0x2a1a15, roughness: 1, metalness: 0, flatShading: true, emissive: 0xff6a2e, emissiveIntensity: 0.05 });
      obj.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = char; });
      obj.mats.push(char);
      obj.hit.visible = false;
      obj.shadow.visible = false;
      // the logs lean together like a small tent over the coals, each from its own side
      const slot = shown.indexOf(w);
      const around = (slot / Math.max(3, shown.length)) * Math.PI * 2 + this.logHash(f.id, 6) * 6.28 + (this.logHash(w.id, 2) - 0.5) * 0.5;
      const len = 0.95 * f.scale;
      const size = len / obj.length;
      const lean = 0.95 + this.logHash(w.id, 3) * 0.2;
      const pivot = new THREE.Group();
      pivot.rotation.y = around;
      pivot.userData.size = 1;
      obj.group.scale.setScalar(size);
      obj.group.rotation.z = Math.PI - lean;
      obj.group.position.set(Math.cos(lean) * len * 0.5 + 0.04, Math.sin(lean) * len * 0.5 + 0.1, 0);
      pivot.add(obj.group);
      pivot.scale.setScalar(0.001);
      f.group.add(pivot);
      f.logs.push({ id: w.id, obj, pivot, shown: 0, leaving: false, phase: this.logHash(w.id, 5) * 6 });
    }
    this.boost(2000);
  }

  private updateLogs(f: FireObj, dt: number, t: number): void {
    if (f.logs.length === 0) return;
    const glow = new THREE.Color(PALETTES[f.spec.color].coal);
    for (let i = f.logs.length - 1; i >= 0; i--) {
      const l = f.logs[i];
      l.shown = damp(l.shown, l.leaving ? 0 : 1, l.leaving ? 6 : 3, dt);
      l.pivot.scale.setScalar(Math.max(0.001, l.shown));
      const pulse = this.opts.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.6 + l.phase);
      for (const m of l.obj.mats) { const sm = m as THREE.MeshStandardMaterial; if (sm.emissive) { sm.emissive.copy(glow); sm.emissiveIntensity = (0.02 + 0.1 * pulse) * (f.spec.frozen ? 0.2 : 1); } }
      if (l.leaving && l.shown < 0.02) { this.disposeLog(f, l); f.logs.splice(i, 1); }
    }
  }

  private disposeLog(f: FireObj, l: LogObj): void {
    f.group.remove(l.pivot);
    l.obj.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    l.obj.mats.forEach((m) => m.dispose());
  }

  private dropLogs(f: FireObj): void { for (const l of f.logs) this.disposeLog(f, l); f.logs = []; }

  /** Light and shadow for the time of day: `night` 0 to 1, `glow` 0 to 1 around sunrise and sunset. */
  setSky(night: number, glow: number): void {
    this.night = night;
    const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    this.hemi.intensity = 1.05 - 0.5 * night;
    this.hemi.color.copy(mix(0xcfc9ff, 0x7f8cff, night)).lerp(new THREE.Color(0xffc9a0), glow * 0.45);
    this.hemi.groundColor.copy(mix(0x2c2266, 0x120f44, night));
    this.sunLight.intensity = 0.7 - 0.4 * night + glow * 0.25;
    this.sunLight.color.copy(mix(0xdad5ff, 0x8fa0ff, night)).lerp(new THREE.Color(0xffa866), glow * 0.7);
    (this.ground.material as THREE.MeshBasicMaterial).color.copy(mix(0xffffff, 0x8f92d8, night));
    this.boost(1200);
  }

  /** Rain, snow, falling leaves and wind. */
  setWeather(w: AtmoInput): void { this.atmo.set(w); this.boost(1500); }
  /** The creature that walks between the fires, or null for none. */
  setCompanion(kind: PetId | null): void { this.atmo.setCompanion(kind); this.boost(1500); }
  /** Which fire is under this point of the screen (pixels, window coordinates), or null. Used to drop a potion on a fire. */
  fireAtPoint(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    const hit = this.raycaster.intersectObjects([...this.fires.values()].map((f) => f.hit), false)[0];
    return hit ? (hit.object.userData.fireId as string) : null;
  }
  /** The companion runs to a fire you just fed. */
  cheerCompanion(fireId: string): void { this.atmo.cheer(fireId); this.boost(3000); }

  flare(fireId: string): void {
    this.boost(3500);
    const f = this.fires.get(fireId);
    if (!f) return;
    f.flare = 1;
    const r = Math.random;
    const colors = PALETTES[f.spec.color].sparks.map((c) => new THREE.Color(c));
    for (let i = 0; i < this.burst.count; i++) {
      this.burstLife[i] = 0.8 + r() * 1.0;
      this.burst.pos.set([f.pos.x + (r() - 0.5) * 0.5, 0.7, f.pos.z + (r() - 0.5) * 0.5], i * 3);
      this.burstVel.set([(r() - 0.5) * 2.2, 2 + r() * 2.8, (r() - 0.5) * 2.2], i * 3);
      this.burst.size[i] = 0.07 + r() * 0.1;
      this.burst.setColor(i, colors[i % 3]);
    }
  }

  /** The held stick flies into its fire and burns away. */
  consumeStick(stickId: number): void {
    this.boost(3500);
    const run = this.sticks.get(stickId);
    if (!run || !run.fireId) return;
    run.state = 'anim';
    run.anim = { kind: 'fly', t: 0, dur: 0.38, from: run.obj.group.position.clone(), fireId: run.fireId };
  }

  /** Nothing was logged: the stick fades away, back into the inventory. */
  returnStick(stickId: number): void {
    const run = this.sticks.get(stickId);
    if (!run) return;
    this.hover = null;
    run.state = 'anim';
    run.anim = { kind: 'vanish', t: 0, dur: 0.38, from: run.obj.group.position.clone() };
  }

  flyTo(view: CameraView): void {
    this.boost(2500);
    this.focusTarget = null;
    const from = this.current();
    let d = view.azimuth - from.azimuth;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.fly = { from, to: { azimuth: from.azimuth + d, polar: view.polar, distance: view.distance ?? this.baseDistance }, t: 0 };
    this.controls.autoRotate = false;
  }

  /** Little pictures of each kind of wood, for the inventory. */
  renderIcons(): Partial<Record<StickKind, string>> {
    const out: Partial<Record<StickKind, string>> = {};
    const W = 220;
    const H = 130;
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5fd0, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const cam = new THREE.OrthographicCamera(-1.35, 1.35, 0.8, -0.8, 0.1, 20);
    cam.position.set(0, 3.2, 3.4);
    cam.lookAt(0, 0.2, 0);
    const buf = new Uint8Array(W * H * 4);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d')!;
    const prevTarget = this.renderer.getRenderTarget();
    try {
      for (const kind of Object.keys(STICKS) as StickKind[]) {
        const s = buildStick(-999, kind, this.wood, 7);
        s.group.children.forEach((c) => { if (c !== s.hit) c.position.x += 0; });
        s.hit.visible = false;
        const scale = Math.min(2.4 / s.length, 1.25);
        s.group.scale.setScalar(scale);
        s.group.rotation.y = -0.45;
        s.group.position.set(0, -0.02, 0);
        scene.add(s.group);
        this.renderer.setRenderTarget(rt);
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.clear();
        this.renderer.render(scene, cam);
        this.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        const img = g.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
        g.clearRect(0, 0, W, H);
        g.putImageData(img, 0, 0);
        out[kind] = canvas.toDataURL('image/png');
        scene.remove(s.group);
        s.mats.forEach((m) => m.dispose());
      }
    } catch {
      /* icons are a nicety: the inventory falls back to plain shapes */
    } finally {
      this.renderer.setRenderTarget(prevTarget);
      rt.dispose();
    }
    return out;
  }

  /** A little picture of each fire style, burning in the given colour, for the style picker. */
  renderStyleIcons(color: PaletteId): Partial<Record<FireStyle, string>> {
    const out: Partial<Record<FireStyle, string>> = {};
    const W = 160, H = 160;
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5fd0, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(-2, 4, 3);
    scene.add(key);
    const cam = new THREE.OrthographicCamera(-1.5, 1.5, 2.3, -0.7, 0.1, 20);
    cam.position.set(0, 1.3, 4.6);
    cam.lookAt(0, 0.9, 0);
    const buf = new Uint8Array(W * H * 4);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d')!;
    const prevTarget = this.renderer.getRenderTarget();
    try {
      for (const { id } of FIRE_STYLES) {
        const group = new THREE.Group();
        const stoneGeo = this.stoneGeo;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.2;
          const m = new THREE.Mesh(stoneGeo, this.stoneMats[i % 3]);
          m.position.set(Math.cos(a) * 0.98, 0.1, Math.sin(a) * 0.98);
          m.scale.set(1.15, 0.64, 1);
          group.add(m);
        }
        const flames = new THREE.Group();
        flames.position.y = 0.14;
        group.add(flames);
        const r = rngOf(100);
        for (const p of this.tonguePlan(id, r)) {
          const mesh = new THREE.Mesh(this.flameFor(color, p.shape), this.flameMat);
          if (FLOATING.has(id)) {
            const a = p.orbitA ?? 0;
            mesh.position.set(Math.cos(a) * (p.orbitR ?? 0), (p.hover ?? 0) * 1.2, Math.sin(a) * (p.orbitR ?? 0));
            mesh.scale.set(p.w * 1.0, p.h * 1.35, p.w * 1.0);
          } else if (id === 'swirl') {
            const ang = Math.atan2(p.z, p.x);
            mesh.position.set(p.x, 0, p.z);
            mesh.scale.set(p.w * 1.12, p.h * 1.3, p.w * 1.12);
            mesh.rotation.set(Math.cos(ang) * 0.42, 0, Math.sin(ang) * 0.42);
          } else {
            mesh.position.set(p.x, 0, p.z);
            mesh.scale.set(p.w * 1.12, p.h * 1.3, p.w * 1.12);
            if (p.lean === undefined) mesh.rotation.z = p.x * 0.12;
            else { const len = Math.hypot(p.x, p.z) || 1; mesh.rotation.z = -(p.x / len) * p.lean; mesh.rotation.x = (p.z / len) * p.lean; }
          }
          flames.add(mesh);
        }
        if (id === 'melting') { const kit = this.meltingKit(color); kit.draw(1.7, color); flames.add(kit.sprite); }
        if (id === 'magic') { const kit = this.magicKit(color); flames.add(kit.group); kit.pivot.rotation.y = 0.6; kit.stars.forEach((sp) => { sp.scale.setScalar(sp.userData.base * 1.2); }); }
        group.rotation.y = 0.4;
        scene.add(group);
        this.renderer.setRenderTarget(rt);
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.clear();
        this.renderer.render(scene, cam);
        this.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        const img = g.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
        g.clearRect(0, 0, W, H);
        g.putImageData(img, 0, 0);
        out[id] = canvas.toDataURL('image/png');
        scene.remove(group);
      }
    } catch {
      /* pictures are a nicety: the picker falls back to names */
    } finally {
      this.renderer.setRenderTarget(prevTarget);
      rt.dispose();
    }
    return out;
  }

  /** A little picture of each creature, for the collection. */
  renderCreatureIcons(color: PaletteId = 'classic'): Partial<Record<CreatureId, string>> {
    const out: Partial<Record<CreatureId, string>> = {};
    const W = 160, H = 160;
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-0.85, 0.85, 0.85, -0.85, 0.1, 20);
    cam.position.set(0, 0.7, 4);
    cam.lookAt(0, 0.7, 0);
    const buf = new Uint8Array(W * H * 4);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d')!;
    const prevTarget = this.renderer.getRenderTarget();
    try {
      for (const id of CREATURE_IDS) {
        const c = buildCreature(id, PALETTES[color].ramp);
        c.tick(1.2);
        c.group.position.y = 0;
        scene.add(c.group);
        this.renderer.setRenderTarget(rt);
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.clear();
        this.renderer.render(scene, cam);
        this.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
        const img = g.createImageData(W, H);
        for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
        g.clearRect(0, 0, W, H);
        g.putImageData(img, 0, 0);
        out[id] = canvas.toDataURL('image/png');
        scene.remove(c.group);
        c.dispose();
      }
    } catch {
      /* pictures are a nicety: the collection falls back to names */
    } finally {
      this.renderer.setRenderTarget(prevTarget);
      rt.dispose();
    }
    return out;
  }

  private current(): CameraView & { distance: number } {
    return { azimuth: this.controls.getAzimuthalAngle(), polar: this.controls.getPolarAngle(), distance: this.camera.position.distanceTo(this.controls.target) };
  }

  private place(v: CameraView & { distance: number }): void {
    const t = this.controls.target;
    this.camera.position.set(t.x + v.distance * Math.sin(v.polar) * Math.sin(v.azimuth), t.y + v.distance * Math.cos(v.polar), t.z + v.distance * Math.sin(v.polar) * Math.cos(v.azimuth));
  }

  private interacted(): void { this.opts.onInteract?.(); this.fly = null; this.focusTarget = null; this.controls.autoRotate = false; }

  // ---- dragging wood out of the inventory ------------------------------------------------------

  private ndcAt(clientX: number, clientY: number): THREE.Vector2 {
    const rect = this.canvas.getBoundingClientRect();
    // below the picture (over the inventory) the wood stays just inside the bottom edge
    const y = Math.max(-0.86, -((clientY - rect.top) / rect.height) * 2 + 1);
    return new THREE.Vector2(Math.max(-0.95, Math.min(0.95, ((clientX - rect.left) / rect.width) * 2 - 1)), y);
  }

  /** Pick a piece of wood up from the inventory. */
  beginTrayDrag(kind: StickKind, clientX: number, clientY: number, pointer: number): void {
    if (this.drag) return;
    const id = this.nextStickId++;
    const obj = buildStick(id, kind, this.wood, id * 31 + 7);
    obj.shadow.visible = true;
    this.scene.add(obj.group, obj.shadow);
    const run: StickRun = { obj, state: 'drag', anim: null, target: new THREE.Vector3(), tilt: 0 };
    this.sticks.set(id, run);
    obj.group.scale.setScalar(0.35);
    obj.group.rotation.y = -0.5;
    this.drag = { run, pointer };
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.fly = null;
    this.opts.onInteract?.();
    this.moveTrayDrag(clientX, clientY, true);
  }

  moveTrayDrag(clientX: number, clientY: number, snap = false): void {
    if (!this.drag) return;
    this.raycaster.setFromCamera(this.ndcAt(clientX, clientY), this.camera);
    const hit = new THREE.Vector3();
    const run = this.drag.run;
    if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -HOVER_HEIGHT), hit)) {
      const lim = Math.max(this.extent, this.depth) + 2.5;
      run.target.set(Math.max(-lim, Math.min(lim, hit.x)), HOVER_HEIGHT, Math.max(this.center.z - lim, Math.min(this.center.z + lim, hit.z)));
      if (snap) run.obj.group.position.copy(run.target);
    }
    let over: string | null = null;
    let best = Infinity;
    for (const f of this.fires.values()) {
      const d = Math.hypot(run.target.x - f.pos.x, run.target.z - f.pos.z);
      if (d < 1.55 * f.scale + 0.45 && d < best) { best = d; over = f.id; }
    }
    this.hover = over;
    const rect = this.canvas.getBoundingClientRect();
    this.opts.onDrag({ dragging: true, kind: run.obj.kind, overFire: over, x: clientX - rect.left, y: clientY - rect.top });
  }

  /** Let go. Over a fire it asks what you did; anywhere else the wood goes back into the inventory. */
  endTrayDrag(drop: boolean): void {
    if (!this.drag) return;
    const { run } = this.drag;
    this.drag = null;
    this.controls.enabled = true;
    this.opts.onDrag({ dragging: false, x: 0, y: 0 });
    if (drop && this.hover) {
      run.state = 'hold';
      run.fireId = this.hover;
      this.opts.onDrop(this.hover, run.obj.kind, run.obj.id);
    } else {
      this.returnStick(run.obj.id);
    }
    this.hover = null;
  }

  // ---- taps on the scene ------------------------------------------------------------------------

  private holdTimer = 0;
  private clearHold(): void { window.clearTimeout(this.holdTimer); this.holdTimer = 0; }

  private onDown = (e: PointerEvent) => {
    this.boost();
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    this.lastPointer = { x: e.clientX, y: e.clientY };
    if (!e.isPrimary) this.clearHold();
    if (this.drag) return;
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    const hit = this.raycaster.intersectObjects([...this.fires.values()].map((f) => f.hit), false)[0];
    if (!this.moveMode) {
      this.clearHold();
      if (hit && e.isPrimary) {
        const fireId = hit.object.userData.fireId as string;
        const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
        this.holdTimer = window.setTimeout(() => {
          this.holdTimer = 0;
          if (Math.hypot(this.lastPointer.x - e.clientX, this.lastPointer.y - e.clientY) < 10 && !this.drag) this.opts.onFireHold?.(fireId, sx, sy);
        }, 550);
      }
      return;
    }
    if (!hit) return;
    const id = hit.object.userData.fireId as string;
    const f = this.fires.get(id);
    const g = this.groundAt(e.clientX, e.clientY);
    if (!f || !g) return;
    this.fireDrag = { id, pointer: e.pointerId, dx: f.pos.x - g.x, dz: f.pos.z - g.z };
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.fly = null;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.opts.onSelectFire(id);
    this.opts.onInteract?.();
  };
  private onUp = (e: PointerEvent) => {
    this.clearHold();
    if (this.fireDrag) { this.endFireDrag(); return; }
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8 || performance.now() - this.down.t > 450) return;
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    if (this.atmo.petAt(e.clientX - rect.left, e.clientY - rect.top, this.camera, this.width, this.height)) { this.atmo.poke(); this.boost(2500); this.opts.onPetTap?.(); return; }
    const gem = this.raycaster.intersectObjects([...this.gems.values()].filter((g) => g.anim?.kind !== 'collect').map((g) => g.hit), false)[0];
    if (gem) { this.opts.onGemTap?.(gem.object.userData.gemId as string); return; }
    const hit = this.raycaster.intersectObjects([...this.fires.values()].map((f) => f.hit), false)[0];
    this.opts.onSelectFire(hit ? (hit.object.userData.fireId as string) : null);
  };
  // ---- gems on the ground -------------------------------------------------------------------------

  private readonly gems = new Map<string, { id: string; model: GemModel; hit: THREE.Mesh; at: THREE.Vector3; anim: { kind: 'hop' | 'collect'; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3 } | null; spec: GroundGem }>();
  private glowTex: THREE.Texture | null = null;

  /** Bring the gems on the ground in line with this list: new ones appear (hopping out of the fire if they just dropped), gone ones vanish. */
  setGems(list: GroundGem[]): void {
    this.boost(1500);
    const ids = new Set(list.map((x) => x.id));
    for (const [id, o] of this.gems) if (!ids.has(id) && o.anim?.kind !== 'collect') this.removeGem(id);
    for (const sp of list) {
      if (this.gems.has(sp.id)) continue;
      if (!this.glowTex) { this.glowTex = TX.glowSprite(); this.textures.push(this.glowTex); }
      const model = buildGem(sp.color, sp.rarity, this.holoMat, this.glowTex);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.position.y = 0.3;
      model.group.add(hit);
      hit.userData.gemId = sp.id;
      const at = new THREE.Vector3(sp.x, 0, sp.z);
      model.group.position.copy(at);
      this.scene.add(model.group);
      const fresh = performance.now() > 0 && Date.now() - sp.born < 1500 && sp.fromX !== undefined;
      const rec = { id: sp.id, model, hit, at, anim: null as null | { kind: 'hop' | 'collect'; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3 }, spec: sp };
      if (fresh) { rec.anim = { kind: 'hop', t: 0, dur: 0.9, from: new THREE.Vector3(sp.fromX, 0.8, sp.fromZ), to: at.clone() }; model.group.position.copy(rec.anim.from); }
      this.gems.set(sp.id, rec);
    }
  }

  private removeGem(id: string): void {
    const o = this.gems.get(id);
    if (!o) return;
    this.scene.remove(o.model.group);
    (o.hit.geometry as THREE.BufferGeometry).dispose();
    (o.hit.material as THREE.Material).dispose();
    o.model.dispose();
    this.gems.delete(id);
  }

  /** The gem flies up to the top right of the screen, where the menu is, and is gone. */
  collectGem(id: string): void {
    const o = this.gems.get(id);
    if (!o || o.anim?.kind === 'collect') return;
    this.boost(2000);
    const target = new THREE.Vector3(0.78, 0.86, 0.5).unproject(this.camera);
    o.anim = { kind: 'collect', t: 0, dur: 0.75, from: o.model.group.position.clone(), to: target };
  }

  private updateGems(dt: number, t: number): void {
    for (const [id, o] of this.gems) {
      const a = o.anim;
      if (a) {
        a.t = Math.min(1, a.t + dt / a.dur);
        const k = a.t;
        if (a.kind === 'hop') {
          o.model.group.position.set(a.from.x + (a.to.x - a.from.x) * k, a.from.y * (1 - k) + Math.sin(Math.PI * k) * 1.6 + Math.abs(Math.sin(k * 9)) * 0.1 * (1 - k) * k * 4, a.from.z + (a.to.z - a.from.z) * k);
          o.model.stone.rotation.x = (1 - k) * 5;
        } else {
          const e = k * k;
          o.model.group.position.lerpVectors(a.from, a.to, e);
          o.model.group.scale.setScalar(Math.max(0.05, (1 - e * 0.9)) * (o.model.group.userData.base ??= o.model.group.scale.x));
        }
        if (a.t >= 1) { if (a.kind === 'collect') { this.removeGem(id); continue; } o.anim = null; o.model.stone.rotation.x = 0; o.model.group.position.copy(o.at); }
      }
      o.model.update(t + o.at.x);
    }
  }

  private quality: 'full' | 'saver' = 'full';
  private activeUntil = 0;
  private pixelRatioFor(q: 'full' | 'saver'): number { return Math.min(window.devicePixelRatio || 1, q === 'saver' ? 1 : 1.5); }
  /** Keep drawing at full speed for a moment (something is moving or about to). */
  private boost(ms = 2500): void { this.activeUntil = Math.max(this.activeUntil, performance.now() + ms); }

  /** Battery saver: lower resolution and a slower frame rate. */
  setQuality(q: 'full' | 'saver'): void {
    if (q === this.quality) return;
    this.quality = q;
    this.renderer.setPixelRatio(this.pixelRatioFor(q));
    this.resize();
  }

  private onVis = () => { this.running = document.visibilityState === 'visible'; };

  /** Back from the background: forget the time that passed and fit the screen again. */
  wake(): void { this.last = performance.now(); this.running = document.visibilityState === 'visible'; this.resize(); }

  // ---- frame ----------------------------------------------------------------------------------

  private resize(): void {
    const box = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    this.width = Math.max(1, Math.round(box.width));
    this.height = Math.max(1, Math.round(box.height));
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    const vFov = (this.camera.fov * Math.PI) / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const fit = (this.extent * 0.88) / Math.tan(hFov / 2);
    // the scene lives in the part of the screen the controls leave free
    const free = Math.max(0.4, 1 - Math.min(0.5, 300 / this.height));
    const fitV = (this.depth * 0.95) / (Math.tan(vFov / 2) * free);
    const first = this.baseDistance === 11;
    const next = Math.max(7, Math.min(fit, 40), fitV);
    const changed = Math.abs(next - this.baseDistance) > 0.01;
    this.baseDistance = next;
    this.controls.minDistance = next * 0.3;
    this.controls.maxDistance = next * 1.3;
    // start closer than the whole-world fit, so the fires fill the screen; the fit stays as the zoom-out limit
    const start = next * (this.camera.aspect > 1 ? 1.0 : 0.92);
    if (first || (changed && !this.drag && !this.holdCamera)) this.place({ azimuth: this.current().azimuth || 0, polar: first ? 0.84 : this.current().polar, distance: first ? start : Math.min(this.current().distance, next) });
    this.camera.updateProjectionMatrix();
    this.applyOffset(true);
    const pxH = this.height * this.renderer.getPixelRatio();
    for (const p of [this.sparks, this.burst, this.flies, this.snow, this.smoke, this.celebration.stars]) p.setScale(pxH, this.camera.fov);
    this.atmo.setPointScale(pxH, this.camera.fov);
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    // Save battery: when nothing is being touched or fed, draw about half as often (the flames still look alive)
    const busy = now < this.activeUntil || this.drag !== null || this.fireDrag !== null || this.fly !== null || this.sticks.size > 0 && [...this.sticks.values()].some((x) => x.state !== 'hold' || x.anim !== null);
    const fps = this.quality === 'saver' ? (busy ? 30 : 15) : (busy ? 60 : 30);
    if (now - this.last < 1000 / fps - 3) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.running || !this.visible) return;
    this.elapsed += dt;
    this.insetTop = damp(this.insetTop, this.targetTop, 7, dt);
    this.insetBottom = damp(this.insetBottom, this.targetBottom, 7, dt);
    this.insetRight = damp(this.insetRight, this.targetRight, 7, dt);
    this.applyOffset();
    this.holoMat.uniforms.uTime.value = this.elapsed;
    this.update(dt, this.elapsed);
    this.updateGems(dt, this.elapsed);
    this.controls.update();
    // two-finger panning stays over the fires: pull the target back and carry the camera with it
    const t = this.controls.target;
    const cx = Math.max(-this.extent, Math.min(this.extent, t.x));
    const cz = Math.max(this.center.z - this.depth, Math.min(this.center.z + this.depth, t.z));
    if (cx !== t.x || cz !== t.z) { this.camera.position.x += cx - t.x; this.camera.position.z += cz - t.z; t.x = cx; t.z = cz; }
    this.renderer.render(this.scene, this.camera);
    this.emitLabels();
  };

  private update(dt: number, clock: number): void {
    const t = clock;
    const calm = this.opts.reducedMotion;
    if (this.fly) {
      this.fly.t = Math.min(1, this.fly.t + dt / 0.85);
      const k = ease(this.fly.t);
      const { from, to } = this.fly;
      this.controls.target.lerp(this.focusTarget ?? this.center, Math.min(1, dt * 6));
      this.place({ azimuth: from.azimuth + (to.azimuth - from.azimuth) * k, polar: from.polar + (to.polar - from.polar) * k, distance: from.distance + (to.distance - from.distance) * k });
      if (this.fly.t >= 1) this.fly = null;
    }
    const r = Math.random;
    let anyWarm = false;

    for (const f of this.fires.values()) {
      // a frozen fire keeps the moment it froze at: its flames, decor and creature stand still
      if (!f.spec.frozen) f.frozenT = clock;
      const t = f.frozenT;
      this.updateFreeze(f, dt);
      this.updateFocus(f, dt, clock);
      const lvl = f.spec.level;
      const sparkCols = PALETTES[f.spec.color].sparks.map((c) => new THREE.Color(c));
      // rain hisses on a weak fire: it burns a little smaller until the sky clears
      const wet = f.spec.heat !== undefined && f.spec.heat < 50 ? this.atmo.rain * 0.2 : 0;
      const target = FLAME_LEVEL[lvl] * (0.82 + 0.18 * f.spec.progress) * (1 - wet);
      f.shownF = damp(f.shownF, target, 2.4, dt);
      f.shownCoal = damp(f.shownCoal, COAL_GLOW[lvl], 2.4, dt);
      f.shownCold = damp(f.shownCold, lvl === 0 || f.spec.frozen ? 1 : 0, 2.2, dt);
      f.flare = Math.max(0, f.flare - dt * 1.3);
      if (f.decor && !this.opts.reducedMotion) f.decor.tick(t + f.index, Math.min(1, f.shownF * 1.2 + f.shownCoal * 0.15));
      else if (f.decor) f.decor.tick(0, Math.min(1, f.shownF));
      const over = this.hover === f.id;
      f.excite = damp(f.excite, over ? 1 : 0, 8, dt);
      const F = f.shownF;
      const boost = 1 + f.flare * 0.4 + f.excite * 0.14 + this.night * 0.06 * F + (f.spec.glow ? 0.18 : 0);
      if (F > 0.3) anyWarm = true;

      const style = f.spec.style;
      f.flames.rotation.y = calm ? 0 : t * (SPINNING[style] ?? 0);
      const amp = style === 'crystal' ? 0.35 : style === 'candle' ? 0.6 : 1;
      for (const tg of f.tongues) {
        const on = F * 1.18 > tg.need * 0.92;
        tg.mesh.visible = on;
        if (!on) continue;
        const k = 0.3 + 1.0 * F;
        const w = calm ? 0 : Math.sin(t * tg.speed + tg.phase) * amp;
        const w2 = calm ? 0 : Math.sin(t * tg.speed * 0.7 + tg.phase * 1.7) * amp;
        const wd = (0.62 + F * 0.5) * (1 + f.flare * 0.25);
        if (FLOATING.has(style)) {
          const a = style === 'comet' ? tg.orbitA + t * 1.5 : style === 'halo' ? tg.orbitA + t * 0.35 : tg.orbitA + t * 0.55 * (0.6 + (tg.phase % 1));
          tg.mesh.position.set(Math.cos(a) * tg.orbitR, tg.hover * (0.4 + F * 0.8) + (calm ? 0 : Math.sin(t * 1.3 + tg.phase) * 0.14), Math.sin(a) * tg.orbitR);
          tg.mesh.scale.set(tg.baseW * (0.9 + 0.2 * w2) * wd, tg.baseH * (0.55 + F * 0.8) * (1 + 0.18 * w) * boost, tg.baseW * (0.9 - 0.2 * w2) * wd);
          tg.mesh.rotation.set(0.1 * w2, 0, 0.1 * w);
        } else if (style === 'swirl' || style === 'tornado') {
          const ang = Math.atan2(tg.z, tg.x);
          tg.mesh.scale.set(tg.baseW * (1 + 0.08 * w2) * wd, tg.baseH * k * (1 + 0.1 * w) * boost, tg.baseW * (1 - 0.08 * w2) * wd);
          tg.mesh.rotation.set(Math.cos(ang) * 0.42, 0, Math.sin(ang) * 0.42);
        } else {
          tg.mesh.scale.set(tg.baseW * (1 + 0.1 * w2) * wd, tg.baseH * k * (1 + 0.13 * w) * boost, tg.baseW * (1 - 0.1 * w2) * wd);
          if (Number.isNaN(tg.lean)) {
            tg.mesh.rotation.z = 0.12 * w2 + tg.x * 0.12;
            tg.mesh.rotation.x = 0.1 * Math.cos(t * tg.speed * 0.8 + tg.phase) * amp - tg.z * 0.12;
          } else {
            // an explicit lean in radians: outward when positive, towards the middle when negative
            const len = Math.hypot(tg.x, tg.z) || 1;
            tg.mesh.rotation.z = 0.1 * w2 - (tg.x / len) * tg.lean;
            tg.mesh.rotation.x = 0.08 * Math.cos(t * tg.speed * 0.8 + tg.phase) * amp + (tg.z / len) * tg.lean;
          }
        }
      }
      const mt = f.flames.userData.melt as { sprite: THREE.Sprite; draw: (t: number, c: PaletteId) => void; drawn: number; paintedColor?: PaletteId | null } | undefined;
      if (mt) {
        const on = Math.min(1, F * 1.25);
        mt.sprite.visible = on > 0.04;
        // repaint about 20 times a second (once, when motion is reduced)
        const tt = calm ? 0.5 : t * 1 + f.index * 3.1;
        if (mt.sprite.visible && (mt.drawn < 0 || (!calm && tt - mt.drawn > 0.05) || f.paintedColor !== mt.paintedColor)) { mt.draw(tt, f.spec.color); mt.drawn = tt; mt.paintedColor = f.paintedColor; }
        const sway = calm ? 0 : Math.sin(t * 1.6 + f.index) * 0.02;
        mt.sprite.scale.set(mt.sprite.userData.w * (0.6 + 0.4 * on) * boost, mt.sprite.userData.h * (0.3 + 0.7 * on) * boost, 1);
        (mt.sprite.material as THREE.SpriteMaterial).rotation = sway;
      }
      const mk = f.flames.userData.magic as ReturnType<CampfireWorld['magicKit']> | undefined;
      if (mk) {
        const on = Math.min(1, F * 1.3);
        mk.group.visible = on > 0.05;
        mk.group.scale.setScalar(0.4 + 0.6 * on);
        mk.pivot.rotation.y = calm ? 0.6 : t * 0.5;
        mk.pivot.rotation.z = calm ? 0 : Math.sin(t * 0.9) * 0.08;
        const ba = calm ? 0 : t * 2.2;
        mk.bead.position.set(Math.cos(ba) * 1.03, Math.sin(ba) * 1.03, 0);
        mk.stars.forEach((sp, i) => { sp.scale.setScalar(sp.userData.base * (calm ? 1 : 0.65 + 0.45 * Math.sin(t * 2.4 + i * 1.7))); });
      }
      if (!calm && this.atmo.wind > 0.02) { const lean = this.atmo.lean(t + f.index * 0.7); for (const tg of f.tongues) if (tg.mesh.visible) tg.mesh.rotation.z += lean * (style === 'crystal' ? 0.2 : 1); }
      this.updateLogs(f, dt, t);
      this.updateCreature(f, dt, t);
      this.updateRuin(f, dt, t);
      f.coals.forEach((c, i) => {
        const m = c.material as THREE.MeshStandardMaterial;
        const pulse = calm ? 0.5 : Math.sin(t * (lvl === 1 ? 2.2 : 3.2) + i * 1.7) * 0.5 + 0.5;
        m.emissiveIntensity = f.shownCoal * (0.6 + 0.6 * pulse) * (1 + f.flare * 0.8);
        if (f.tier >= 8) m.emissive.setHSL((t * 0.07 + i / 7) % 1, 0.6, 0.62);
      });
      (f.hotPool.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (F * 1.1 + (lvl === 1 ? 0.3 : 0)) * (1 + this.night * 0.4));
      f.hotPool.scale.setScalar((0.7 + F * 0.5 + f.flare * 0.15) * (1 + this.night * 0.14 * F));
      (f.coldPool.material as THREE.MeshBasicMaterial).opacity = f.shownCold * 0.85;
      const ringMat = f.ring.material as THREE.MeshBasicMaterial;
      ringMat.opacity = over ? 0.75 + (calm ? 0 : 0.18 * Math.sin(t * 7)) : this.selected === f.id ? 0.28 : 0;
      f.ring.scale.setScalar(over ? 1.06 + (calm ? 0 : 0.04 * Math.sin(t * 7)) : 1);

      for (let n = 0; n < SPARKS_PER; n++) {
        const i = f.index * SPARKS_PER + n;
        if (f.spec.frozen) continue;
        this.sparkLife[i] -= dt;
        if (this.sparkLife[i] <= 0) {
          if (calm || F < 0.12 || n > 2 + F * 10) { this.sparks.alpha[i] = 0; continue; }
          const a = r() * Math.PI * 2;
          const d = r() * 0.35 * f.scale;
          this.sparks.pos.set([f.pos.x + Math.cos(a) * d, 0.6 * f.scale + r() * 0.5, f.pos.z + Math.sin(a) * d], i * 3);
          this.sparkVel.set([(r() - 0.5) * 0.5, 0.7 + r() * (0.8 + F), (r() - 0.5) * 0.5], i * 3);
          this.sparkLife[i] = 0.9 + r() * 1.4;
          this.sparks.size[i] = 0.04 + r() * 0.05;
          this.sparks.setColor(i, sparkCols[i % 3]);
        }
        for (let k = 0; k < 3; k++) this.sparks.pos[i * 3 + k] += this.sparkVel[i * 3 + k] * dt;
        this.sparks.alpha[i] = Math.min(1, this.sparkLife[i] * 1.5);
      }

      for (let n = 0; n < SNOW_PER; n++) {
        const i = f.index * SNOW_PER + n;
        if (f.shownCold < 0.05 || n >= f.shownCold * SNOW_PER) { this.snow.alpha[i] = 0; continue; }
        if (this.snow.alpha[i] === 0 || this.snow.pos[i * 3 + 1] < 0.05) {
          const a = r() * Math.PI * 2;
          const d = Math.sqrt(r()) * 1.7 * f.scale;
          this.snow.pos.set([f.pos.x + Math.cos(a) * d, 0.4 + r() * 2.6, f.pos.z + Math.sin(a) * d], i * 3);
          this.snow.size[i] = 0.1 + r() * 0.08;
          this.snow.setColor(i, new THREE.Color('#ffffff'));
        }
        if (!calm && !f.spec.frozen) {
          this.snow.pos[i * 3 + 1] -= dt * (0.25 + (n % 5) * 0.08);
          this.snow.pos[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.12;
        }
        this.snow.alpha[i] = 0.55 + ((i * 13) % 40) / 100;
      }
    }
    for (let i = this.fires.size * SPARKS_PER; i < this.sparks.count; i++) this.sparks.alpha[i] = 0;
    for (let i = this.fires.size * SNOW_PER; i < this.snow.count; i++) this.snow.alpha[i] = 0;
    this.sparks.commit();
    this.snow.commit();

    for (let i = 0; i < this.burst.count; i++) {
      if (this.burstLife[i] <= 0) { this.burst.alpha[i] = 0; continue; }
      this.burstLife[i] -= dt;
      this.burstVel[i * 3 + 1] -= 2.4 * dt;
      for (let k = 0; k < 3; k++) this.burst.pos[i * 3 + k] += this.burstVel[i * 3 + k] * dt;
      this.burst.alpha[i] = Math.max(0, Math.min(1, this.burstLife[i] * 1.6));
    }
    this.burst.commit();
    this.updateSmoke(dt);
    this.celebration.update(dt);

    const flyOn = anyWarm && !calm;
    for (let i = 0; i < this.flies.count; i++) {
      const a = t * 0.1 * (1 + (i % 3) * 0.3) + i * 1.3;
      const d = (this.extent * 0.55) + (i % 5) * 0.6;
      this.flies.pos.set([Math.cos(a) * d + Math.sin(t * 0.6 + i) * 0.4, 0.8 + (i % 4) * 0.5 + Math.sin(t * 0.9 + i * 2) * 0.3, this.center.z + Math.sin(a) * d * 0.8], i * 3);
      this.flies.alpha[i] = flyOn ? 0.18 + 0.5 * Math.max(0, Math.sin(t * 1.2 + i * 2.1)) : 0;
    }
    this.flies.commit();

    const lit = this.fires.get(this.hover ?? this.selected ?? '');
    if (lit) { this.lightTarget.set(lit.pos.x, 1.3 * lit.scale, lit.pos.z); this.light.color.set(PALETTES[lit.spec.color].swatch); }
    this.light.position.lerp(this.lightTarget, 1 - Math.exp(-dt * 6));
    const want = lit && lit.shownF > 0.05 ? (4 + lit.shownF * 16) * (calm ? 1 : 1 + 0.07 * Math.sin(t * 13)) * (1 + lit.excite * 0.4) : 0;
    this.light.intensity = damp(this.light.intensity, want, 6, dt);

    this.atmo.setArea(this.center.x, this.center.z, this.extent, this.depth);
    this.atmo.update(dt, t);
    const pals: CompanionFire[] = [];
    for (const f of this.fires.values()) pals.push({ id: f.id, x: f.pos.x, z: f.pos.z, heat: f.spec.heat ?? f.spec.level * 33, ruined: (f.spec.ruin ?? 0) >= 1 });
    this.atmo.updateCompanion(dt, t, pals);

    this.updateSticks(dt, t);
  }

  private creatureFor(f: FireObj): CreatureId | null {
    const c = f.spec.creature;
    return c === 'none' ? null : c === 'auto' ? autoCreature(f.id) : c;
  }

  private focusKit: { gold: THREE.MeshStandardMaterial; metals: Record<string, { mat: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial; ring: number }>; glow: THREE.MeshBasicMaterial; band: THREE.BufferGeometry; prong: THREE.BufferGeometry; ball: THREE.BufferGeometry; ring: THREE.BufferGeometry } | null = null;

  /** A golden crown floating over the fire and a golden ring round its stones, for the areas that need attention. */
  private updateFocus(f: FireObj, dt: number, t: number): void {
    const want = f.spec.focus ? 1 : 0;
    f.focusShown = damp(f.focusShown, want, want ? 3 : 4, dt);
    if (Math.abs(f.focusShown - want) < 0.003) f.focusShown = want;
    if (f.focusObj && f.spec.focus && f.focusObj.level !== f.spec.focus) { f.group.remove(f.focusObj.group); (f.focusObj.ring.material as THREE.Material).dispose(); f.focusObj = null; }
    if (f.focusShown <= 0 && f.focusObj) { f.group.remove(f.focusObj.group); (f.focusObj.ring.material as THREE.Material).dispose(); f.focusObj = null; return; }
    if (f.focusShown <= 0) return;
    if (!f.focusObj) {
      if (!this.focusKit) {
        this.focusKit = {
          gold: new THREE.MeshStandardMaterial({ color: 0xffc93a, emissive: 0xffa400, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.55, flatShading: true, side: THREE.DoubleSide }),
          glow: new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.85, depthWrite: false }),
          metals: Object.fromEntries(([['gold', 0xffc93a, 0xffa400, 0xffd84d], ['silver', 0xdfe6ee, 0x9fb4c8, 0xeaf1f8], ['bronze', 0xc9803f, 0x8a4a14, 0xe0a060]] as const).map(([k, c, e, g]) => [k, {
            mat: new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.55, flatShading: true, side: THREE.DoubleSide }),
            glow: new THREE.MeshBasicMaterial({ color: g, transparent: true, opacity: 0.85, depthWrite: false }), ring: g,
          }])),
          band: new THREE.CylinderGeometry(0.3, 0.24, 0.15, 10, 1, true),
          prong: new THREE.ConeGeometry(0.07, 0.24, 6),
          ball: new THREE.SphereGeometry(0.045, 8, 6),
          ring: new THREE.TorusGeometry(1.42, 0.055, 6, 48),
        };
        this.disposables.push(this.focusKit.gold, ...Object.values(this.focusKit.metals).flatMap((m) => [m.mat, m.glow]), this.focusKit.glow, this.focusKit.band, this.focusKit.prong, this.focusKit.ball, this.focusKit.ring);
      }
      const k = this.focusKit;
      const lvl = f.spec.focus ?? 'gold';
      const m = k.metals[lvl];
      const group = new THREE.Group();
      const crown = new THREE.Group();
      crown.add(new THREE.Mesh(k.band, m.mat));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const prong = new THREE.Mesh(k.prong, m.mat);
        prong.position.set(Math.cos(a) * 0.27, 0.19, Math.sin(a) * 0.27);
        const ball = new THREE.Mesh(k.ball, m.glow);
        ball.position.set(Math.cos(a) * 0.27, 0.33, Math.sin(a) * 0.27);
        crown.add(prong, ball);
      }
      const ring = new THREE.Mesh(k.ring, new THREE.MeshBasicMaterial({ color: m.ring, transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      group.add(crown, ring);
      f.group.add(group);
      f.focusObj = { level: lvl, group, crown, ring };
    }
    // float over the head of the creature standing on the flames, or over the flames
    if (!f.focusTop || this.labelFrame % 6 === 0) {
      const flames = (2.05 + (f.tier >= 7 ? 0.55 : 0)) * f.scale;
      const cr = f.creature && f.creatureShown > 0.05 ? new THREE.Box3().setFromObject(f.creature.obj.group).max.y : 0;
      f.focusTop = Math.max(flames + 0.15 * f.scale, cr + 0.1 * f.scale);
    }
    const o = f.focusObj;
    const e = f.focusShown;
    const calm = this.opts.reducedMotion;
    o.crown.position.y = (f.focusTop - f.group.position.y) / f.scale + (calm ? 0 : Math.sin(t * 2.1 + f.index) * 0.05);
    o.crown.rotation.y = calm ? 0 : t * 0.9;
    o.crown.scale.setScalar(Math.max(0.001, e) * 1.7);
    const pulse = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 2.4 + f.index);
    o.ring.scale.setScalar(0.6 + 0.4 * e);
    (o.ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * e * pulse;
  }

  /** Ice grows around a frozen fire and melts away when it is let go. The flames stay as they were, locked in. */
  private updateFreeze(f: FireObj, dt: number): void {
    const want = f.spec.frozen ? 1 : 0;
    f.frozenShown = damp(f.frozenShown, want, want ? 3 : 2.2, dt);
    if (Math.abs(f.frozenShown - want) < 0.003) f.frozenShown = want;
    if (f.frozenShown > 0 && !f.ice) {
      const ice = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xcdeaff, emissive: 0x7fbfff, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, flatShading: true });
      const tip = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe6ff, emissiveIntensity: 0.5, roughness: 0.1, flatShading: true });
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.3;
        const h = 0.7 + ((i * 37) % 10) / 10 * 0.9;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.17 + (i % 3) * 0.04, h, 6), i % 3 === 0 ? tip : mat);
        spike.position.set(Math.cos(a) * 1.18, h / 2, Math.sin(a) * 1.18);
        spike.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35);
        ice.add(spike);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.9;
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), tip);
        cap.position.set(Math.cos(a) * 0.55, 1.5 + (i % 2) * 0.3, Math.sin(a) * 0.55);
        cap.scale.set(1, 1.6, 1);
        ice.add(cap);
      }
      f.group.add(ice);
      f.ice = ice;
    }
    if (f.ice) {
      const k = f.frozenShown;
      const e = k >= 1 ? 1 : k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 4);
      f.ice.scale.setScalar(Math.max(0.001, e));
      f.ice.visible = k > 0.002;
      if (k <= 0) {
        f.group.remove(f.ice);
        f.ice.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (m.material !== undefined) (m.material as THREE.Material).dispose(); } });
        f.ice = null;
      }
    }
    // the stones frost over
    const frosty = f.frozenShown > 0.4;
    if (frosty !== f.frozenPainted) {
      f.frozenPainted = frosty;
      if (!f.charred) f.stones.forEach((m, k) => { m.material = (frosty || f.spec.level === 0 ? this.frostMats : this.stoneMats)[k % 3]; });
    }
  }

  private dropPest(f: FireObj): void {
    if (!f.pest) return;
    this.scene.remove(f.pest.obj.group);
    f.pest.obj.dispose();
    f.pest = null;
    f.pestShown = 0;
  }

  /**
   * A fire nobody has fed for a long time: a creature of gloom circles it, then comes closer, and finally the stones
   * are knocked about and the ring lies in ruins. The wreck stays; feeding the fire builds it back up.
   */
  private updateRuin(f: FireObj, dt: number, t: number): void {
    const target = Math.max(0, Math.min(1, f.spec.ruin ?? 0));
    f.ruinShown = damp(f.ruinShown, target, target < f.ruinShown ? 3.2 : 1.1, dt);
    if (Math.abs(f.ruinShown - target) < 0.002) f.ruinShown = target;
    const rs = f.ruinShown;
    // the stones
    const broken = rs * rs * (3 - 2 * rs);
    const char = rs > 0.55;
    if (char !== f.charred) {
      f.charred = char;
      f.stones.forEach((m, k) => { m.material = char ? this.charMats[k % 3] : (f.spec.level === 0 ? this.frostMats : this.stoneMats)[k % 3]; });
      (f.ash.material as THREE.MeshStandardMaterial).color.set(char ? 0x14102e : f.spec.level === 0 ? 0x4a5384 : 0x2a1820);
    }
    f.stones.forEach((m) => {
      const d = m.userData.ruin as { a: number; ry: number; k: number[] };
      const out = 0.98 + broken * (0.15 + d.k[0] * 0.55);
      const a = d.a + broken * (d.k[1] - 0.5) * 0.5;
      m.position.set(Math.cos(a) * out, 0.1 - broken * 0.05 * d.k[2], Math.sin(a) * out);
      m.rotation.set(broken * (d.k[2] - 0.5) * 1.5, d.ry + broken * d.k[3] * 2, broken * (d.k[3] - 0.5) * 1.5);
    });
    f.ash.scale.set(1 + 0.3 * broken, 0.16, 1 + 0.3 * broken);
    f.coals.forEach((c) => { c.visible = rs < 0.6; });
    f.decorGrow = Math.min(1, f.decorGrow + dt / 1.1);
    if (f.decor) { const g = f.decorGrow, eg = g >= 1 ? 1 : 1 - Math.pow(1 - g, 3) * Math.cos(g * 5.5); f.decor.group.scale.setScalar(Math.max(0.001, eg)); }
    if (f.decor) { f.decor.group.rotation.set(broken * 0.1, 0, broken * 0.16); f.decor.group.position.y = -0.12 * broken; }
    // the creature
    const want = target > 0.02;
    f.pestShown = damp(f.pestShown, want ? 1 : 0, want ? 1.4 : 4, dt);
    if (want && !f.pest) {
      const id = pestFor(f.id);
      const obj = buildPest(id);
      this.scene.add(obj.group);
      f.pest = { id, obj };
      f.pestShown = 0;
    }
    if (!f.pest) return;
    if (!want && f.pestShown < 0.01) { this.dropPest(f); return; }
    const near = Math.min(1, Math.max(0, (rs - 0.08) / 0.8));
    const radius = (2.7 - 2.1 * near * near) * f.scale;
    const angle = f.index * 1.9 + t * 0.4 * (1 - near) + (rs >= 0.999 ? Math.sin(t * 0.7) * 0.4 : 0);
    const hop = near > 0.3 && rs < 0.999 ? Math.abs(Math.sin(t * 6)) * 0.1 * f.scale : 0;
    const px = f.pos.x + Math.cos(angle) * radius;
    const pz = f.pos.z + Math.sin(angle) * radius;
    const e = 1 - Math.pow(1 - f.pestShown, 3);
    f.pest.obj.group.position.set(px, hop, pz);
    f.pest.obj.group.scale.setScalar(Math.max(0.001, f.scale * 1.35 * e));
    // it watches the fire from afar, and once it is in the wreck it turns to you
    const toFire = Math.atan2(f.pos.x - px, f.pos.z - pz);
    const toYou = Math.atan2(this.camera.position.x - px, this.camera.position.z - pz);
    const turn = Math.atan2(Math.sin(toYou - toFire), Math.cos(toYou - toFire));
    f.pest.obj.group.rotation.y = toFire + turn * Math.min(1, Math.max(0, (near - 0.6) / 0.35));
    f.pest.obj.group.visible = f.pestShown > 0.01;
    if (!this.opts.reducedMotion) f.pest.obj.tick(t + f.index);
  }

  private dropCreature(f: FireObj): void {
    if (!f.creature) return;
    this.scene.remove(f.creature.obj.group);
    f.creature.obj.dispose();
    f.creature = null;
    f.creatureShown = 0;
  }

  /** A creature of fire stands on the Hot fires: it grows out of the flames, faces you and bobs. */
  private updateCreature(f: FireObj, dt: number, t: number): void {
    const id = this.creatureFor(f);
    const want = id !== null && (f.spec.level === 3 || (this.creaturesAlways && f.shownF > 0.12));
    f.creatureShown = damp(f.creatureShown, want ? 1 : 0, want ? 2.6 : 5, dt);
    if (want && id && (!f.creature || f.creature.id !== id)) {
      this.dropCreature(f);
      const obj = buildCreature(id, PALETTES[f.spec.color].ramp);
      this.scene.add(obj.group);
      f.creature = { id, obj };
      f.creatureShown = 0;
      this.flare(f.id);
    }
    if (!f.creature) return;
    f.creature.obj.setMaterial(f.tier >= 8 ? this.holoMat : null);
    if (!want && f.creatureShown < 0.01) { this.dropCreature(f); return; }
    const show = f.creatureShown;
    const F0 = f.shownF;
    // stand on the tallest flame that is burning right now
    let top = 0;
    for (const tg of f.tongues) {
      if (!tg.mesh.visible) continue;
      top = Math.max(top, FLOATING.has(f.spec.style) ? tg.hover * (0.4 + F0 * 0.8) + tg.baseH * 0.9 : tg.baseH * (0.3 + F0));
    }
    const bob = this.opts.reducedMotion ? 0 : Math.sin(t * 2 + f.index) * 0.05;
    const e = show < 1 ? 1 - Math.pow(1 - show, 3) * (1 + 0.6 * Math.cos(show * 3)) : 1;
    const base = f.scale * 1.25 * (1 + f.flare * 0.15);
    f.creature.obj.group.scale.setScalar(Math.max(0.001, base * Math.max(0, e)));
    if (!this.opts.reducedMotion) f.creature.obj.tick(t + f.index * 1.7);
    const own = (f.creature.obj.group.userData.bob as number | undefined) ?? 0;
    f.creature.obj.group.position.set(f.pos.x, (0.14 + top * 0.82) * f.scale + bob + own * base, f.pos.z);
    const want2 = Math.atan2(this.camera.position.x - f.pos.x, this.camera.position.z - f.pos.z);
    let d = want2 - f.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.facing += d * (1 - Math.exp(-dt * 4));
    f.creature.obj.group.rotation.y = f.facing;
    f.creature.obj.group.visible = show > 0.01;
  }

  private updateSticks(dt: number, t: number): void {
    const calm = this.opts.reducedMotion;
    for (const run of [...this.sticks.values()]) {
      const g = run.obj.group;
      const sh = run.obj.shadow;
      if (run.state === 'drag') {
        const before = g.position.x;
        g.position.x = damp(g.position.x, run.target.x, 16, dt);
        g.position.y = damp(g.position.y, run.target.y, 14, dt);
        g.position.z = damp(g.position.z, run.target.z, 16, dt);
        const vx = (g.position.x - before) / Math.max(dt, 0.001);
        run.tilt = damp(run.tilt, Math.max(-0.5, Math.min(0.5, -vx * 0.06)), 10, dt);
        g.rotation.z = run.tilt;
        g.rotation.x = damp(g.rotation.x, calm ? 0 : Math.sin(t * 5) * 0.04, 8, dt);
        g.scale.setScalar(damp(g.scale.x, 1.08, 12, dt));
      } else if (run.state === 'hold') {
        const f = this.fires.get(run.fireId ?? '');
        if (f) {
          g.position.x = damp(g.position.x, f.pos.x, 9, dt);
          g.position.z = damp(g.position.z, f.pos.z, 9, dt);
          g.position.y = damp(g.position.y, 1.25 * f.scale + (calm ? 0 : Math.sin(t * 3) * 0.06), 9, dt);
        }
        g.rotation.z = damp(g.rotation.z, 0, 8, dt);
        g.rotation.y += dt * (calm ? 0 : 0.6);
      } else if (run.anim) {
        this.stepAnim(run, dt);
      }
      if (!this.sticks.has(run.obj.id)) continue;
      sh.position.set(g.position.x, 0.015, g.position.z);
      sh.rotation.z = -g.rotation.y;
      (sh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.5 - Math.max(0, g.position.y) * 0.25);
      sh.visible = g.scale.x > 0.05;
    }
  }

  private stepAnim(run: StickRun, dt: number): void {
    const a = run.anim!;
    const g = run.obj.group;
    a.t = Math.min(a.dur, a.t + dt);
    const k = a.t / a.dur;
    if (a.kind === 'vanish') {
      const e = ease(k);
      g.scale.setScalar(Math.max(0.01, 1.08 * (1 - e)));
      g.position.y = a.from.y - e * 0.5;
      if (k >= 1) this.retire(run);
    } else if (a.kind === 'fly') {
      const f = this.fires.get(a.fireId);
      const to = f ? new THREE.Vector3(f.pos.x, 0.5 * f.scale, f.pos.z) : a.from;
      const e = ease(k);
      g.position.lerpVectors(a.from, to, e);
      g.rotation.z = (1 - e) * g.rotation.z + e * 0.2;
      if (k >= 1) {
        this.flare(a.fireId);
        // each stick gets its own materials so it can darken and glow without touching the others
        const mats: THREE.MeshStandardMaterial[] = [];
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || o === run.obj.hit) return;
          const list = Array.isArray(m.material) ? m.material : [m.material];
          const cloned = list.map((x) => { const c = (x as THREE.MeshStandardMaterial).clone(); mats.push(c); return c; });
          m.material = Array.isArray(m.material) ? cloned : cloned[0];
        });
        run.burnMats = mats;
        run.anim = { kind: 'burn', t: 0, dur: 1.25, fireId: a.fireId };
      }
    } else if (a.kind === 'burn') {
      const char = new THREE.Color(0x140c10);
      const fire = this.fires.get(a.fireId);
      const glowHex = fire ? PALETTES[fire.spec.color].coal : 0xff6a2e;
      for (const m of run.burnMats ?? []) {
        m.color.lerp(char, 0.1 + k * 0.1);
        m.emissive.setHex(glowHex);
        m.emissiveIntensity = Math.sin(Math.PI * Math.min(1, k * 1.2)) * 1.6;
      }
      const s = 1 - ease(Math.max(0, (k - 0.25) / 0.75)) * 0.92;
      g.scale.set(s, s, s);
      if (Math.random() < 0.5 && !this.opts.reducedMotion) {
        const i = Math.floor(Math.random() * this.burst.count);
        if (this.burstLife[i] <= 0) {
          const cols = PALETTES[fire?.spec.color ?? 'classic'].sparks;
          this.burstLife[i] = 0.6;
          this.burst.pos.set([g.position.x + (Math.random() - 0.5) * 0.4, g.position.y + 0.2, g.position.z + (Math.random() - 0.5) * 0.4], i * 3);
          this.burstVel.set([(Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.6], i * 3);
          this.burst.size[i] = 0.05 + Math.random() * 0.06;
          this.burst.setColor(i, new THREE.Color(cols[i % 3]));
        }
      }
      if (k >= 1) this.retire(run);
    }
  }

  /** The stick is gone (burned, or put back in the inventory). */
  private retire(run: StickRun): void {
    this.sticks.delete(run.obj.id);
    this.scene.remove(run.obj.group, run.obj.shadow);
    run.burnMats?.forEach((m) => m.dispose());
    run.obj.mats.forEach((m) => m.dispose());
  }

  private occlusionIds = new Set<string>();
  private creatureTop = new Map<string, number>();
  private capSmooth = new Map<string, number>();
  private covered = new Map<string, boolean>();
  private labelFrame = 0;

  /** Is anything solid between the camera and this point? Looks at every fire's meshes, so a fire in front hides it. */
  private isCovered(point: THREE.Vector3): boolean {
    const origin = this.camera.position;
    const dir = point.clone().sub(origin);
    const far = dir.length() - 0.15;
    if (far <= 0) return false;
    this.raycaster.set(origin, dir.normalize());
    this.raycaster.near = 0; this.raycaster.far = far;
    this.raycaster.params.Points = { threshold: 0 };
    const roots = [...this.fires.values()].map((f) => f.group);
    const hits = this.raycaster.intersectObjects(roots, true);
    this.raycaster.far = Infinity;
    return hits.some((h) => (h.object as THREE.Mesh).isMesh && (h.object as THREE.Mesh).visible && h.object.userData.fireId === undefined);
  }

  private emitLabels(): void {
    const out: LabelPos[] = [];
    this.labelFrame++;
    const v = new THREE.Vector3();
    for (const f of this.fires.values()) {
      // a small sign on the ground in front of the fire
      v.set(f.pos.x, 0.12, f.pos.z + 1.55 * f.scale);
      const dist = v.distanceTo(this.camera.position);
      v.project(this.camera);
      const wanted = this.showAll || this.selected === f.id || this.hover === f.id;
      const top = new THREE.Vector3(f.pos.x, (2.05 + (f.tier >= 7 ? 0.55 : 0)) * f.scale, f.pos.z).project(this.camera);
      let capY = (2.05 + (f.tier >= 7 ? 0.55 : 0) + 0.75) * f.scale;
      // a creature standing on the flames reaches higher: float the label over its head, not through it
      if (f.creature && f.creatureShown > 0.05 && f.spec.logs?.length) {
        if (this.labelFrame % 3 === 0 || !this.creatureTop.has(f.id)) this.creatureTop.set(f.id, new THREE.Box3().setFromObject(f.creature.obj.group).max.y + 0.3 * f.scale);
        const top = this.creatureTop.get(f.id) ?? 0;
        const prev = this.capSmooth.get(f.id) ?? top;
        const sm = prev + (Math.max(capY, top) - prev) * 0.25;
        this.capSmooth.set(f.id, sm);
        capY = Math.max(capY, sm);
      } else this.capSmooth.delete(f.id);
      // a crowned fire: keep the label above the crown, not through it
      if (f.spec.focus && f.focusTop) capY = Math.max(capY, f.focusTop + 0.85 * f.scale);
      const cap = new THREE.Vector3(f.pos.x, capY, f.pos.z);
      let covered = false;
      if (this.occlusionIds.has(f.id)) {
        if (this.labelFrame % 4 === 0 || !this.covered.has(f.id)) this.covered.set(f.id, this.isCovered(cap));
        covered = this.covered.get(f.id) ?? false;
      }
      const capS = cap.clone().project(this.camera);
      out.push({ cx: (capS.x * 0.5 + 0.5) * this.width, cy: (-capS.y * 0.5 + 0.5) * this.height, covered, id: f.id, ax: (top.x * 0.5 + 0.5) * this.width, ay: (-top.y * 0.5 + 0.5) * this.height, x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height, depth: Math.max(0, Math.min(1, (dist - this.baseDistance * 0.45) / (this.baseDistance * 1.0))), visible: v.z < 1 && wanted, inView: v.z < 1 });
    }
    this.opts.onFrame(out, this.atmo.petInfo(this.camera, this.width, this.height));
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    this.clearHold();
    document.removeEventListener('visibilitychange', this.onVis);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    this.controls.dispose();
    this.atmo.dispose();
    for (const f of this.fires.values()) { this.dropCreature(f); this.dropPest(f); this.dropLogs(f); }
    for (const id of [...this.gems.keys()]) this.removeGem(id);
    this.disposables.forEach((d) => d.dispose());
    this.textures.forEach((t) => t.dispose());
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.renderer.dispose();
  }
}
