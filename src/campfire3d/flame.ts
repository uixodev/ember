import * as THREE from 'three';

/** The overall shape of one flame. */
export type FlameShape = 'round' | 'slim' | 'crystal' | 'core' | 'curl' | 'curlL' | 'drop' | 'drip' | 'smoke';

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
    else if (shape === 'drip') r = t < 0.42 ? 0.46 * Math.sqrt(Math.max(0, 1 - Math.pow((0.42 - t) / 0.42, 2))) : 0.46 * (1 - 0.6 * Math.pow((t - 0.42) / 0.58, 1.4));
    else if (shape === 'smoke') r = 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7) * (0.8 + 0.3 * t);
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
    if (shape === 'smoke') {
      // a billowing plume that sways one way and then back as it climbs
      x += 0.55 * t * Math.sin(t * Math.PI * 1.9 + 0.3);
      z += 0.3 * t * Math.sin(t * Math.PI * 1.9 + 2.0);
    } else if (shape === 'curl' || shape === 'curlL') {
      // an S that also winds round as it climbs, so it looks curved from every side, not only from the front
      const side = shape === 'curl' ? 1 : -1;
      const w = t * Math.PI * 1.7;
      x += side * 0.42 * t * Math.sin(w + 0.25);
      z += 0.32 * t * Math.sin(w + 1.9);
    }
    pos.setXYZ(i, x, pos.getY(i), z);
  }
  g.computeVertexNormals();
  // smoke is purple whatever the fire's colour, paler towards the top
  colorize(g, shape === 'smoke' ? ['#6C5AC8', '#7B69D8', '#8D7CE6', '#A092F0', '#B4A9F6'] : shape === 'core' ? [ramp[0], ramp[0], ramp[1], ramp[1], ramp[2]] : ramp);
  return g;
}
