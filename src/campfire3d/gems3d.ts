import * as THREE from 'three';
import type { Rarity } from './collection';
import { PALETTES, type PaletteId } from './palettes';
import { gemOutline } from './gemShapes';

/**
 * Precious stones to lie on the ground. Each colour has its own cut (see gemShapes), so a stone is known by its
 * outline. The better the rarity, the bigger, brighter and more sparkling. Legendary stones shimmer through soft rainbow colours.
 */
export interface GemModel {
  group: THREE.Group;
  /** The stone itself, which spins. */
  stone: THREE.Object3D;
  update: (t: number) => void;
  dispose: () => void;
}

const SIZE: Record<Rarity, number> = { common: 1.1, uncommon: 1.3, rare: 1.55, epic: 1.85, legendary: 2.15 };

const EDGE_VERT = `
varying vec3 vP;
void main() {
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const EDGE_FRAG = `
uniform float uTime;
varying vec3 vP;
vec3 hsl(float h, float s, float l) {
  vec3 k = mod(vec3(0.0, 8.0, 4.0) + h * 12.0, 12.0);
  vec3 a = vec3(s * min(l, 1.0 - l));
  return l - a * clamp(min(k - 3.0, 9.0 - k), -1.0, 1.0);
}
void main() {
  // rainbow bands that run around the outline
  float h = fract(vP.y * 2.6 + vP.x * 2.2 + vP.z * 1.4 + uTime * 0.4);
  gl_FragColor = vec4(hsl(h, 0.62, 0.84), 1.0);
}`;

export function buildGem(color: PaletteId, rarity: Rarity, holo: THREE.Material, glowTex: THREE.Texture): GemModel {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const base = new THREE.Color(PALETTES[color]?.swatch ?? '#9FB0D0');
  const bright = base.clone().lerp(new THREE.Color(0xffffff), 0.25);
  const g = <T extends THREE.BufferGeometry>(x: T): T => { geos.push(x); return x; };

  // each colour has its own cut (see gemShapes): a flat stone with bevelled edges, standing up and turning
  const shape = new THREE.Shape();
  gemOutline(color).forEach(([x, y], i) => (i === 0 ? shape.moveTo(x * 0.2, y * 0.2) : shape.lineTo(x * 0.2, y * 0.2)));
  shape.closePath();
  const depth = rarity === 'common' ? 0.11 : rarity === 'uncommon' ? 0.09 : 0.07;
  const geo = g(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 1, curveSegments: 6 }));
  geo.translate(0, 0, -depth / 2);

  // every stone keeps the colour of its fire, so you can tell where it came from; a legendary one glows brighter and
  // carries a white edge and a halo
  const lit = (): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color: bright, emissive: base, emissiveIntensity: 0.28 + 0.1 * ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(rarity), roughness: 0.1, metalness: 0.2, flatShading: true });
    mats.push(m);
    return m;
  };
  // The inside of every stone is the colour of its fire. A legendary one shines in rainbow colours only on the outside:
  // a bright edge around it, a halo and sparkles.
  const stoneMat: THREE.Material = lit();
  let rainbow: THREE.ShaderMaterial | null = null;
  void holo;
  const stone = new THREE.Mesh(geo, stoneMat);
  stone.position.y = 0.26;
  group.add(stone);
  if (rarity === 'legendary') {
    rainbow = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, side: THREE.BackSide });
    mats.push(rainbow);
    const hull = new THREE.Mesh(geo, rainbow);
    hull.scale.setScalar(1.13);
    stone.add(hull);
  }

  // a soft shadow and, for the better stones, a glow
  const shadow = new THREE.Mesh(g(new THREE.CircleGeometry(0.2, 16)), (() => { const m = new THREE.MeshBasicMaterial({ color: 0x0d0a30, transparent: true, opacity: 0.45, depthWrite: false }); mats.push(m); return m; })());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  group.add(shadow);
  let glow: THREE.Sprite | null = null;
  if (rarity === 'epic' || rarity === 'legendary' || rarity === 'rare') {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: rarity === 'legendary' ? 0xffffff : bright, transparent: true, opacity: rarity === 'rare' ? 0.35 : 0.6, depthWrite: false });
    mats.push(m);
    glow = new THREE.Sprite(m);
    glow.scale.setScalar(rarity === 'legendary' ? 1.3 : rarity === 'epic' ? 1.0 : 0.7);
    glow.position.y = 0.28;
    group.add(glow);
  }
  // sparkles for the top two
  const sparks: THREE.Mesh[] = [];
  if (rarity === 'epic' || rarity === 'legendary') {
    const sg = g(new THREE.OctahedronGeometry(0.035, 0));
    for (let i = 0; i < (rarity === 'legendary' ? 4 : 2); i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
      mats.push(m);
      const s = new THREE.Mesh(sg, m);
      group.add(s);
      sparks.push(s);
    }
  }
  group.scale.setScalar(SIZE[rarity]);

  return {
    group, stone,
    update: (t) => {
      stone.rotation.y = t * (rarity === 'common' ? 0.6 : 1.1);
      stone.position.y += (Math.sin(t * 2) * 0.012 - (stone.userData.lastBob ?? 0));
      stone.userData.lastBob = Math.sin(t * 2) * 0.012;
      if (glow) (glow.material as THREE.SpriteMaterial).opacity = (rarity === 'rare' ? 0.3 : 0.5) + Math.sin(t * 3) * 0.12;
      if (rainbow) {
        rainbow.uniforms.uTime.value = t;
        if (glow) (glow.material as THREE.SpriteMaterial).color.setHSL((t * 0.2) % 1, 0.55, 0.82);
        sparks.forEach((sp, i) => (sp.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.3 + i * 0.25) % 1, 0.6, 0.88));
      }
      sparks.forEach((s, i) => {
        const a = t * 1.6 + i * (Math.PI * 2 / sparks.length);
        s.position.set(Math.cos(a) * 0.3, 0.3 + Math.sin(t * 3 + i * 2) * 0.12, Math.sin(a) * 0.3);
        s.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(t * 5 + i)));
        s.rotation.y = t * 3;
      });
    },
    dispose: () => { geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); },
  };
}
