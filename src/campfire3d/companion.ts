/**
 * A small creature that walks between the fires. It keeps the cold ones company, runs to a fire you just fed
 * and hops for joy, and rests by the warm ones. Pure logic, no drawing, so it can be tested.
 */
export interface CompanionFire { id: string; x: number; z: number; /** Heat in percent, can pass 100. */ heat: number; ruined?: boolean }
export type Mood = 'happy' | 'calm' | 'sad';

const STAND = 1.9;
const hashAngle = (id: string): number => { let h = 7; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return ((h >>> 0) % 628) / 100; };

export const moodFor = (heat: number): Mood => (heat >= 70 ? 'happy' : heat >= 30 ? 'calm' : 'sad');

export class Companion {
  x = 0;
  z = 3;
  heading = 0;
  mood: Mood = 'calm';
  /** 0 to 1: joy right after a feeding. */
  joy = 0;
  walking = false;
  target: string | null = null;
  private wait = 1;
  private run = 0;
  private placed = false;

  private spot(f: CompanionFire): { x: number; z: number } {
    const a = hashAngle(f.id);
    return { x: f.x + Math.cos(a) * STAND, z: f.z + Math.sin(a) * STAND };
  }

  /** Run to a fire you just fed. */
  cheer(fireId: string): void {
    this.target = fireId;
    this.run = 6;
    this.joy = 1;
    this.wait = 0;
  }

  update(dt: number, fires: CompanionFire[], rnd: () => number = Math.random): void {
    const live = fires.filter((f) => !f.ruined);
    if (live.length === 0) { this.walking = false; this.mood = 'calm'; this.joy = Math.max(0, this.joy - dt * 0.5); return; }
    if (!this.placed) { this.x = live.reduce((n, f) => n + f.x, 0) / live.length; this.z = live.reduce((n, f) => n + f.z, 0) / live.length + 3; this.placed = true; }
    this.joy = Math.max(0, this.joy - dt * 0.35);
    this.run = Math.max(0, this.run - dt);
    let goal = live.find((f) => f.id === this.target);
    if (!goal) this.target = null;
    if (!goal && (this.wait -= dt) <= 0) {
      const coldest = live.reduce((a, b) => (b.heat < a.heat ? b : a));
      // the coldest fire gets the most company
      goal = rnd() < (coldest.heat < 30 ? 0.55 : 0.2) ? coldest : live[Math.floor(rnd() * live.length)];
      this.target = goal.id;
    }
    if (!goal) { this.walking = false; this.mood = moodFor(this.nearest(live).heat); return; }
    const s = this.spot(goal);
    const dx = s.x - this.x, dz = s.z - this.z;
    const d = Math.hypot(dx, dz);
    this.mood = moodFor(goal.heat);
    if (d < 0.12) {
      this.walking = false;
      this.target = null;
      this.wait = goal.heat < 30 ? 9 + rnd() * 6 : 4 + rnd() * 5;
      return;
    }
    const speed = this.run > 0 ? 3.6 : goal.heat < 30 ? 0.9 : 1.5;
    const step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.z += (dz / d) * step;
    this.walking = true;
    // turn smoothly to face where it is going
    const want = Math.atan2(dx, dz);
    let diff = want - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.heading += diff * Math.min(1, dt * 8);
  }

  private nearest(fires: CompanionFire[]): CompanionFire {
    return fires.reduce((a, b) => (Math.hypot(b.x - this.x, b.z - this.z) < Math.hypot(a.x - this.x, a.z - this.z) ? b : a));
  }
}
