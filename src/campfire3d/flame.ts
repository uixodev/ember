import * as THREE from 'three';

/** The overall shape of one flame. */
export type FlameShape = 'round' | 'slim' | 'crystal' | 'core' | 'curl' | 'curlL' | 'drop';

function colorize(g: THREE.BufferGeometry, ramp: string[]): void {
  const stops = ramp.map((c) => new THREE.Color(c));
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = Math.min(0.999, Math.max(0, p.getY(i)));
    const f = y * (stops.length - 1);
    const k = Math.floor(f);
    c.copy(stops[k]).lerp(stops[k + 1], f - k);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * A flame standing on y = 0, 1 tall, colours from the base up to the tip. Solid colours only.
 *  round: the familiar teardrop. slim: narrower, for torches and wisps. crystal: few angular sides.
 *  core: the bright inner flame of a candle, lighter than the outside.
 */
export function flameGeometry(ramp: string[], shape: FlameShape = 'round'): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const N = shape === 'crystal' ? 6 : 18;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    let r: number;
    if (shape === 'crystal') r = 0.5 * (1 - t) * (1 + 0.28 * Math.sin(Math.PI * t * 1.3));
    else if (shape === 'slim') r = 0.34 * Math.pow(1 - Math.pow(t, 1.35), 0.9);
    else if (shape === 'drop') r = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85) * (1 - 0.15 * t);
    else if (shape === 'curl' || shape === 'curlL') r = 0.4 * Math.pow(1 - Math.pow(t, 1.3), 0.85);
    else r = 0.5 * Math.pow(1 - Math.pow(t, 1.55), 0.78);
    pts.push(new THREE.Vector2(Math.max(0, r), t));
  }
  const g = new THREE.LatheGeometry(pts, shape === 'crystal' ? 5 : 14);
  // bodies of revolution are all alike, so bend and squash some of them into their own silhouettes
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, pos.getY(i)));
    let x = pos.getX(i), z = pos.getZ(i);
    if (shape === 'curl' || shape === 'curlL') {
      // an S that also winds round as it climbs, so it looks curved from every side, not only from the front
      const side = shape === 'curl' ? 1 : -1;
      const w = t * Math.PI * 1.7;
      x += side * 0.42 * t * Math.sin(w + 0.25);
      z += 0.32 * t * Math.sin(w + 1.9);
    }
    pos.setXYZ(i, x, pos.getY(i), z);
  }
  g.computeVertexNormals();
  colorize(g, shape === 'core' ? [ramp[0], ramp[0], ramp[1], ramp[1], ramp[2]] : ramp);
  return g;
}

/** A hanging drip: a round bulb at the bottom (y = -1) narrowing up to where it hangs from the flame (y = 0). Pale at the bottom. */
export function dripGeometry(ramp: string[]): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const r = t < 0.42 ? 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow((0.42 - t) / 0.42, 2))) : 0.5 * (1 - 0.6 * Math.pow((t - 0.42) / 0.58, 1.4));
    pts.push(new THREE.Vector2(Math.max(0.001, r), t));
  }
  const g = new THREE.LatheGeometry(pts, 14);
  colorize(g, [ramp[0], ramp[0], ramp[1], ramp[2], ramp[3]]);
  g.translate(0, -1, 0);
  return g;
}

/** A small round blob of fire, pale at the bottom, about 1 across, centred on the origin. */
export function blobGeometry(ramp: string[]): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.5, 14, 10);
  g.translate(0, 0.5, 0);
  colorize(g, [ramp[0], ramp[0], ramp[1], ramp[2], ramp[3]]);
  g.translate(0, -0.5, 0);
  return g;
}
