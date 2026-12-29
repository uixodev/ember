import * as THREE from 'three';
import { Particles } from './particles';
import { buildPet, type Creature, type PetId } from './creatures';
import { PALETTES } from './palettes';
import { Companion, type CompanionFire } from './companion';
import type { Weather } from './atmosphere';

const RAIN = 520;
const SNOW = 420;
const LEAVES = 70;
const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));
const LEAF_COLORS = ['#E8863A', '#C9482F', '#E7B23C', '#9A5A2E'].map((c) => new THREE.Color(c));

export interface AtmoInput { weather: Weather; intensity: number; leaves: boolean }

/**
 * Weather that falls over the fires (rain, snow, autumn leaves), the wind that sways the flames,
 * and the small companion that walks between the fires.
 */
export class Atmosphere3D {
  /** Smoothed amounts, 0 to 1. */
  rain = 0;
  snow = 0;
  leaves = 0;
  wind = 0;
  readonly companion = new Companion();
  private input: AtmoInput = { weather: 'clear', intensity: 0.6, leaves: false };
  private still = false;
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPos = new Float32Array(RAIN * 6);
  private readonly rainState = new Float32Array(RAIN * 4); // x, y, z, speed
  private readonly snowP: Particles;
  private readonly leafP: Particles;
  private readonly snowState = new Float32Array(SNOW * 4); // x, y, z, phase
  private readonly leafState = new Float32Array(LEAVES * 4);
  private pet: { id: PetId; obj: Creature } | null = null;
  private petWanted: PetId | null = null;
  private petShown = 0;
  private area = { cx: 0, cz: 0, ex: 6, dz: 5 };

  constructor(private readonly scene: THREE.Scene, dot: THREE.Texture, flake: THREE.Texture) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xc9d9ff, transparent: true, opacity: 0, depthWrite: false });
    this.rainLines = new THREE.LineSegments(g, m);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    g.setDrawRange(0, 0);
    this.snowP = new Particles(SNOW, flake);
    this.leafP = new Particles(LEAVES, dot);
    for (let i = 0; i < SNOW; i++) { this.snowP.setColor(i, new THREE.Color(0xffffff)); this.snowP.size[i] = 0.2 + Math.random() * 0.2; }
    for (let i = 0; i < LEAVES; i++) { this.leafP.setColor(i, LEAF_COLORS[i % LEAF_COLORS.length]); this.leafP.size[i] = 0.32 + Math.random() * 0.2; }
    this.scatter(this.rainState, RAIN);
    this.scatter(this.snowState, SNOW);
    this.scatter(this.leafState, LEAVES);
    for (let i = 0; i < RAIN; i++) this.rainState[i * 4 + 3] = 13 + Math.random() * 5;
    this.snowP.points.visible = false;
    this.leafP.points.visible = false;
    scene.add(this.rainLines, this.snowP.points, this.leafP.points);
  }

  private scatter(a: Float32Array, n: number): void {
    for (let i = 0; i < n; i++) { a[i * 4] = Math.random(); a[i * 4 + 1] = Math.random() * 9; a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random() * 6.28; }
  }

  set(input: AtmoInput): void { this.input = input; }
  /** With reduced motion nothing falls and nothing sways, the sky still changes. */
  setStill(still: boolean): void { this.still = still; }
  setPointScale(px: number, fov: number): void { this.snowP.setScale(px, fov); this.leafP.setScale(px, fov); }
  setArea(cx: number, cz: number, ex: number, dz: number): void { this.area = { cx, cz, ex: ex + 4, dz: dz + 4 }; }

  /** How far the flames lean in the wind right now (radians). */
  lean(t: number): number {
    if (this.still) return 0;
    return this.wind * (0.12 + 0.12 * Math.sin(t * 0.8) * Math.sin(t * 0.37 + 1));
  }

  update(dt: number, t: number): void {
    const { weather, intensity, leaves } = this.input;
    const on = !this.still;
    this.rain = damp(this.rain, on && weather === 'rain' ? intensity : 0, 0.8, dt);
    this.snow = damp(this.snow, on && weather === 'snow' ? intensity : 0, 0.8, dt);
    this.leaves = damp(this.leaves, on && leaves ? (weather === 'wind' ? 1 : 0.55) : 0, 0.8, dt);
    const windTarget = this.still ? 0 : weather === 'wind' ? 0.5 + 0.5 * intensity : weather === 'rain' ? 0.25 * intensity : weather === 'snow' ? 0.15 : leaves ? 0.15 : 0.04;
    this.wind = damp(this.wind, windTarget, 0.6, dt);
    const { cx, cz, ex, dz } = this.area;
    const drift = this.wind * 2.4 * (0.7 + 0.3 * Math.sin(t * 0.6));

    // rain: slanted streaks
    const nRain = Math.floor(RAIN * Math.min(1, this.rain * 1.1));
    this.rainLines.visible = nRain > 4;
    if (this.rainLines.visible) {
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = 0.18 + 0.34 * Math.min(1, this.rain);
      const s = this.rainState;
      for (let i = 0; i < nRain; i++) {
        s[i * 4 + 1] -= s[i * 4 + 3] * dt;
        s[i * 4] += (drift * dt) / (2 * ex);
        if (s[i * 4 + 1] < 0) { s[i * 4 + 1] += 9.5; s[i * 4] = Math.random(); s[i * 4 + 2] = Math.random(); }
        s[i * 4] -= Math.floor(s[i * 4]);
        const x = cx - ex + s[i * 4] * ex * 2, z = cz - dz + s[i * 4 + 2] * dz * 2, y = s[i * 4 + 1];
        const o = i * 6;
        this.rainPos[o] = x; this.rainPos[o + 1] = y; this.rainPos[o + 2] = z;
        this.rainPos[o + 3] = x - drift * 0.04; this.rainPos[o + 4] = y + 0.42; this.rainPos[o + 5] = z;
      }
      this.rainLines.geometry.setDrawRange(0, nRain * 2);
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    this.fall(this.snowP, this.snowState, SNOW, this.snow, 0.8, 0.95, 0.6, drift, dt, t, ex, dz, cx, cz);
    this.fall(this.leafP, this.leafState, LEAVES, this.leaves, 0.55, 1, 1.4, drift * 1.6, dt, t, ex, dz, cx, cz);
  }

  private fall(p: Particles, s: Float32Array, n: number, amount: number, speed: number, alpha: number, sway: number, drift: number, dt: number, t: number, ex: number, dz: number, cx: number, cz: number): void {
    const count = Math.floor(n * Math.min(1, amount));
    p.points.visible = count > 0 || p.alpha.some((a) => a > 0);
    if (!p.points.visible) return;
    for (let i = 0; i < n; i++) {
      if (i >= count) { p.alpha[i] = Math.max(0, p.alpha[i] - dt * 1.5); continue; }
      s[i * 4 + 1] -= speed * (0.7 + (i % 5) * 0.12) * dt;
      s[i * 4] += (drift * dt) / (2 * ex);
      if (s[i * 4 + 1] < 0.05) { s[i * 4 + 1] = 8.5 + Math.random(); s[i * 4] = Math.random(); s[i * 4 + 2] = Math.random(); }
      s[i * 4] -= Math.floor(s[i * 4]);
      const ph = s[i * 4 + 3];
      p.pos[i * 3] = cx - ex + s[i * 4] * ex * 2 + Math.sin(t * 1.3 + ph) * 0.25 * sway;
      p.pos[i * 3 + 1] = s[i * 4 + 1];
      p.pos[i * 3 + 2] = cz - dz + s[i * 4 + 2] * dz * 2 + Math.cos(t * 1.1 + ph) * 0.2 * sway;
      p.alpha[i] = Math.min(alpha, p.alpha[i] + dt * 1.5);
    }
    p.commit();
  }

  // ---- the companion ----------------------------------------------------------------------

  /** Which creature walks around, or null for none. */
  setCompanion(kind: PetId | null): void { this.petWanted = kind; }
  cheer(fireId: string): void { this.companion.cheer(fireId); }

  updateCompanion(dt: number, t: number, fires: CompanionFire[]): void {
    const want = this.petWanted;
    if (this.pet && this.pet.id !== want) this.dropPet();
    if (want && !this.pet && fires.length > 0) {
      const obj = buildPet(want, PALETTES.sky.ramp);
      obj.group.scale.setScalar(0.8);
      this.scene.add(obj.group);
      this.pet = { id: want, obj };
      this.petShown = 0;
    }
    if (!this.pet) return;
    this.petShown = damp(this.petShown, want && fires.length > 0 ? 1 : 0, 3, dt);
    if (!want && this.petShown < 0.02) { this.dropPet(); return; }
    const c = this.companion;
    c.update(dt, fires);
    const g = this.pet.obj.group;
    const sad = c.mood === 'sad', happy = c.mood === 'happy' || c.joy > 0.3;
    const hop = this.still ? 0 : happy && !c.walking ? Math.abs(Math.sin(t * 8)) * 0.22 * (0.4 + 0.6 * c.joy + (c.mood === 'happy' ? 0.2 : 0)) : c.walking ? Math.abs(Math.sin(t * (c.joy > 0.2 ? 11 : 7))) * (c.joy > 0.2 ? 0.16 : 0.07) : 0;
    g.position.set(c.x, hop, c.z);
    g.rotation.y = c.heading;
    // a sad companion hangs its head and sits lower
    g.rotation.x = damp(g.rotation.x, sad && !c.walking ? 0.32 : 0, 4, dt);
    const squash = sad ? 0.86 : 1;
    g.scale.set(0.8 * this.petShown, 0.8 * this.petShown * squash, 0.8 * this.petShown);
    this.pet.obj.tick(t);
  }

  /** Where the companion is on the screen (just above its head), and what it is up to, for its speech bubble. */
  petInfo(camera: THREE.Camera, width: number, height: number): { x: number; y: number; inView: boolean; mood: 'happy' | 'calm' | 'sad'; target: string | null; walking: boolean; joy: number } | null {
    if (!this.pet || this.petShown < 0.5) return null;
    const v = new THREE.Vector3(this.companion.x, 1.0, this.companion.z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, inView: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1, mood: this.companion.mood, target: this.companion.target, walking: this.companion.walking, joy: this.companion.joy };
  }

  /** Is this screen point (in pixels) on the companion? A generous circle round its middle. */
  petAt(px: number, py: number, camera: THREE.Camera, width: number, height: number): boolean {
    if (!this.pet || this.petShown < 0.5) return false;
    const mid = new THREE.Vector3(this.companion.x, 0.4, this.companion.z).project(camera);
    const top = new THREE.Vector3(this.companion.x, 0.8, this.companion.z).project(camera);
    if (mid.z >= 1) return false;
    const x = (mid.x * 0.5 + 0.5) * width, y = (-mid.y * 0.5 + 0.5) * height;
    const r = Math.max(30, Math.abs(((-top.y * 0.5 + 0.5) * height) - y) * 1.3);
    return Math.hypot(px - x, py - y) < r;
  }

  /** A happy jump, as if tickled. */
  poke(): void { this.companion.joy = Math.max(this.companion.joy, 0.8); }

  private dropPet(): void {
    if (!this.pet) return;
    this.scene.remove(this.pet.obj.group);
    this.pet.obj.dispose();
    this.pet = null;
  }

  dispose(): void {
    this.dropPet();
    this.scene.remove(this.rainLines, this.snowP.points, this.leafP.points);
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.snowP.dispose();
    this.leafP.dispose();
  }
}
