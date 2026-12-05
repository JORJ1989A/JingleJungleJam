import * as THREE from 'three';
import { Rng } from '../sim/rng';
import type { HeroId } from '../sim/types';

/** Fine surface detail: thousands of instanced tufts, stitches, flakes, feathers and sparkles grown over each hero. Counts scale with the graphics mode. */
export const fine = { mult: 1 };
export function setHeroDetail(n: number) { fine.mult = n; }

type Shape = 'tuft' | 'dot' | 'blade' | 'flake' | 'stud' | 'sparkle';
interface Layer { p: 'body' | 'head'; c: [number, number, number]; r: [number, number, number]; n: number; shape: Shape; col: number[]; s: [number, number]; len?: number; skip?: 'face' | 'back' | 'front'; }

const geos: Partial<Record<Shape, THREE.BufferGeometry>> = {};
function geo(s: Shape): THREE.BufferGeometry {
  let g = geos[s]; if (g) return g;
  switch (s) {
    case 'tuft': g = new THREE.ConeGeometry(0.5, 1, 4).translate(0, 0.5, 0); break;
    case 'blade': g = new THREE.ConeGeometry(0.35, 1, 3).translate(0, 0.5, 0); break;
    case 'dot': g = new THREE.IcosahedronGeometry(0.5, 0); break;
    case 'flake': g = new THREE.OctahedronGeometry(0.5, 0); break;
    case 'stud': g = new THREE.SphereGeometry(0.5, 6, 4); break;
    default: g = new THREE.OctahedronGeometry(0.5, 0);
  }
  geos[s] = g; return g;
}
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function material(shape: Shape): THREE.MeshStandardMaterial {
  const sparkle = shape === 'sparkle', key = sparkle ? 'sp' : shape === 'stud' ? 'st' : 'm';
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: sparkle ? 0.2 : shape === 'stud' ? 0.3 : 0.95, metalness: shape === 'stud' ? 0.8 : 0, emissive: sparkle ? 0xffffff : 0x000000, emissiveIntensity: sparkle ? 1.4 : 0, flatShading: true }); matCache.set(key, m); }
  return m;
}

const L = (p: Layer['p'], c: Layer['c'], r: Layer['r'], n: number, shape: Shape, col: number[], s: Layer['s'], len = 1, skip?: Layer['skip']): Layer => ({ p, c, r, n, shape, col, s, len, skip });
const FACE: Layer['skip'] = 'face';

/** Per-hero layers. Counts are the Medium (x1) numbers; Ultra is x10 and Supercomputer x20. */
const SPECS: Record<HeroId, Layer[]> = {
  frosty: [L('body', [0, 0.72, 0], [0.62, 0.57, 0.62], 80, 'flake', [0xffffff, 0xdff4ff, 0xbfe9ff], [0.04, 0.09]), L('body', [0, 1.45, 0], [0.46, 0.46, 0.46], 50, 'flake', [0xffffff, 0xdff4ff], [0.04, 0.08]), L('head', [0, 0, 0], [0.38, 0.38, 0.38], 40, 'flake', [0xffffff, 0xdff4ff], [0.03, 0.07], 1, FACE), L('body', [0, 1.0, 0], [0.6, 0.9, 0.6], 60, 'sparkle', [0xffffff, 0xbfe9ff], [0.025, 0.05])],
  elf: [L('body', [0, 0.95, 0], [0.46, 0.5, 0.46], 100, 'tuft', [0x2f9e44, 0x3fb257, 0x278a3a], [0.05, 0.08], 0.5), L('head', [-0.08, 0.55, 0], [0.26, 0.4, 0.26], 60, 'tuft', [0xd62839, 0xe84a5a], [0.05, 0.08], 0.5), L('head', [-0.05, 0.12, 0], [0.34, 0.2, 0.34], 40, 'tuft', [0xd9731a, 0xe88a2a], [0.05, 0.09], 1.2), L('body', [0, 1.1, 0], [0.5, 0.7, 0.5], 40, 'sparkle', [0xffd23f, 0xffffff], [0.02, 0.04])],
  reindeer: [L('body', [0, 0.95, 0], [0.55, 0.63, 0.5], 220, 'tuft', [0x9b6a3c, 0x8a5c33, 0xad7b4b], [0.06, 0.1], 1.2), L('body', [0.2, 0.95, 0], [0.34, 0.42, 0.42], 90, 'tuft', [0xe8cfa6, 0xf2dcb4], [0.06, 0.1], 1.2), L('head', [0, 0, 0], [0.42, 0.38, 0.36], 120, 'tuft', [0x9b6a3c, 0x8a5c33], [0.05, 0.09], 1.1, FACE)],
  mallsanta: [L('body', [0, 0.95, 0], [0.6, 0.63, 0.57], 130, 'tuft', [0xc4262e, 0xd2383f, 0xb41e26], [0.05, 0.09], 0.6), L('head', [0.22, -0.22, 0], [0.2, 0.22, 0.36], 110, 'tuft', [0xe9e9e4, 0xffffff], [0.06, 0.1], 1.4), L('head', [-0.05, 0.3, 0], [0.4, 0.15, 0.4], 50, 'tuft', [0xe9e9e4], [0.06, 0.1], 1), L('body', [0, 0.85, 0], [0.62, 0.1, 0.6], 40, 'sparkle', [0xc0c8d8, 0xffffff], [0.02, 0.04])],
  realsanta: [L('body', [0, 1.0, 0], [0.62, 0.68, 0.59], 170, 'tuft', [0xb5121b, 0xc4222b, 0xa00f17], [0.05, 0.09], 0.6), L('head', [0.2, -0.3, 0], [0.22, 0.32, 0.42], 240, 'tuft', [0xffffff, 0xf2f2f2], [0.06, 0.12], 1.6), L('body', [0, 0.5, 0], [0.66, 0.16, 0.66], 70, 'tuft', [0xffffff], [0.06, 0.1], 1), L('body', [0, 1.0, 0], [0.7, 0.8, 0.7], 50, 'sparkle', [0xffd23f, 0xfff3b0], [0.02, 0.04])],
  fatman: [L('body', [0, 1.0, 0], [0.86, 0.78, 0.82], 280, 'dot', [0xe8e8e8, 0xf4f4f4, 0xd8d8d8], [0.05, 0.1]), L('body', [0, 1.0, 0], [0.86, 0.78, 0.82], 110, 'dot', [0xd62839, 0x2f9e44], [0.05, 0.09]), L('head', [-0.05, 0.28, 0], [0.32, 0.18, 0.32], 70, 'tuft', [0x5a3a1d, 0x6a4a2d], [0.05, 0.09], 1.1)],
  crumb: [L('body', [0, 1.0, 0], [0.55, 0.63, 0.44], 170, 'dot', [0xffffff, 0xfff0d0], [0.02, 0.05]), L('body', [0, 1.0, 0], [0.55, 0.63, 0.44], 90, 'dot', [0x7a4a22, 0x8a5a2e], [0.03, 0.06]), L('head', [0, 0, 0], [0.42, 0.42, 0.42], 90, 'dot', [0xffffff, 0xfff0d0, 0x7a4a22], [0.02, 0.05], 1, FACE), L('body', [0, 1.0, 0], [0.58, 0.66, 0.46], 50, 'sparkle', [0xffffff], [0.02, 0.04])],
  nutcracker: [L('body', [0, 1.0, 0], [0.5, 0.52, 0.36], 70, 'stud', [0xffd23f, 0xe8b800], [0.04, 0.07]), L('body', [0, 1.0, 0], [0.5, 0.52, 0.36], 120, 'tuft', [0xb5121b, 0xa00f17], [0.04, 0.07], 0.4), L('head', [0, 0, 0], [0.31, 0.31, 0.3], 80, 'dot', [0x8a5a2a, 0xe0b078], [0.03, 0.06], 1, FACE), L('head', [0, 0.62, 0], [0.3, 0.35, 0.3], 40, 'stud', [0xffd23f], [0.03, 0.05])],
  waddles: [L('body', [0, 0.95, 0], [0.6, 0.72, 0.57], 210, 'tuft', [0x1b1b1f, 0x2a2a30, 0x111114], [0.05, 0.09], 0.9), L('body', [0.22, 0.9, 0], [0.34, 0.54, 0.42], 120, 'tuft', [0xffffff, 0xf0f4f8], [0.05, 0.09], 0.9, 'back'), L('head', [0, 0, 0], [0.4, 0.4, 0.4], 90, 'tuft', [0x1b1b1f, 0x2a2a30], [0.04, 0.08], 0.9, FACE), L('body', [0, 1.0, 0], [0.65, 0.75, 0.62], 40, 'sparkle', [0xbfe9ff, 0xffffff], [0.02, 0.04])],
  bruno: [L('body', [0, 1.0, 0], [0.89, 0.85, 0.85], 420, 'tuft', [0xffffff, 0xf4f8ff, 0xe8eef8], [0.07, 0.12], 1.4), L('head', [0.1, 0, 0], [0.5, 0.5, 0.5], 220, 'tuft', [0xffffff, 0xf4f8ff], [0.06, 0.11], 1.3, FACE), L('body', [0, 1.0, 0], [0.92, 0.9, 0.9], 70, 'sparkle', [0xffffff, 0xbfe9ff], [0.02, 0.04])],
  halo: [L('body', [0, 0.85, 0], [0.5, 0.62, 0.5], 140, 'tuft', [0xffffff, 0xfff6dd], [0.05, 0.09], 0.7), L('body', [0, 0.9, 0], [0.55, 0.7, 0.55], 120, 'sparkle', [0xffd23f, 0xfff3b0, 0xffffff], [0.025, 0.05]), L('head', [-0.06, 0.15, 0], [0.4, 0.28, 0.4], 100, 'tuft', [0xffd966, 0xffe48a], [0.05, 0.09], 1.2), L('body', [-0.5, 1.2, 0.55], [0.1, 0.55, 0.45], 90, 'tuft', [0xffffff], [0.05, 0.1], 1.4), L('body', [-0.5, 1.2, -0.55], [0.1, 0.55, 0.45], 90, 'tuft', [0xffffff], [0.05, 0.1], 1.4)],
  cinder: [L('body', [0, 0.9, 0], [0.5, 0.55, 0.45], 130, 'flake', [0x8a1c2b, 0xa8283a, 0x6e1422], [0.05, 0.09]), L('head', [0, 0, 0], [0.4, 0.4, 0.4], 60, 'flake', [0x8a1c2b, 0xa8283a], [0.04, 0.07], 1, FACE), L('body', [0, 0.9, 0], [0.7, 0.8, 0.65], 50, 'sparkle', [0xff7a1a, 0xffc400], [0.03, 0.06]), L('head', [0, 0.1, 0], [0.5, 0.5, 0.5], 30, 'sparkle', [0xff7a1a, 0xffc400], [0.03, 0.06])],
  tintin: [L('body', [0, 1.0, 0], [0.46, 0.53, 0.33], 130, 'tuft', [0x1f4aa8, 0x2a5ac0], [0.04, 0.07], 0.4), L('body', [0, 1.0, 0], [0.46, 0.53, 0.33], 60, 'stud', [0xffd23f, 0xe8b800], [0.03, 0.06]), L('head', [0, 0.6, 0], [0.3, 0.3, 0.3], 60, 'tuft', [0xd62839, 0xe84a5a], [0.04, 0.07], 0.4), L('head', [0, 0, 0], [0.36, 0.36, 0.36], 40, 'dot', [0xf0b8a0, 0xe8a890], [0.03, 0.06], 1, FACE)],
  flurry: [L('body', [0, 0.85, 0], [0.4, 0.52, 0.4], 170, 'sparkle', [0xffffff, 0xbfe9ff, 0xdff4ff], [0.025, 0.055]), L('body', [0, 0.85, 0], [0.42, 0.52, 0.42], 90, 'tuft', [0xbfe9ff, 0xdff4ff], [0.04, 0.07], 0.6), L('head', [-0.05, 0.12, 0], [0.36, 0.27, 0.36], 90, 'tuft', [0xe8f2ff, 0xffffff], [0.04, 0.08], 1.2), L('body', [-0.4, 1.1, 0], [0.1, 0.6, 0.8], 90, 'sparkle', [0xffffff, 0xbfe9ff], [0.025, 0.05])],
  shelfie: [L('body', [0, 0.85, 0], [0.45, 0.54, 0.4], 190, 'tuft', [0xd62839, 0xe84a5a, 0xc01f30], [0.04, 0.07], 0.5), L('head', [0, 0, 0], [0.42, 0.42, 0.42], 70, 'tuft', [0xfbeee0, 0xffffff], [0.03, 0.06], 0.5, FACE), L('head', [-0.1, 0.62, 0], [0.3, 0.45, 0.3], 80, 'tuft', [0xd62839, 0xe84a5a], [0.04, 0.07], 0.5), L('body', [0, 1.0, 0], [0.5, 0.7, 0.45], 30, 'sparkle', [0xffffff], [0.02, 0.04])],
  yule: [L('body', [0, 0.95, 0], [0.75, 0.65, 0.58], 520, 'blade', [0xe3b94a, 0xd4a83a, 0xf0cc60], [0.035, 0.06], 2.4), L('head', [0.2, 0, 0], [0.42, 0.38, 0.36], 170, 'blade', [0xe3b94a, 0xd4a83a], [0.03, 0.055], 2, FACE), L('body', [0, 0.95, 0], [0.8, 0.7, 0.62], 60, 'sparkle', [0xffd23f, 0xfff0a0], [0.02, 0.04])],
};

const UP = new THREE.Vector3(0, 1, 0);
/** Number of instanced details the hero gets at the current graphics mode. */
export function fineCount(id: HeroId, mult = fine.mult) { return SPECS[id].reduce((a, l) => a + Math.floor(l.n * mult), 0); }

export function addFineDetail(id: HeroId, body: THREE.Group, head: THREE.Group) {
  if (fine.mult <= 0) return;
  const rng = new Rng(id.length * 7919 + id.charCodeAt(0) * 31);
  const d = new THREE.Object3D(), col = new THREE.Color(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const l of SPECS[id]) {
    const count = Math.floor(l.n * fine.mult); if (count <= 0) continue;
    const mesh = new THREE.InstancedMesh(geo(l.shape), material(l.shape), count); mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
    let made = 0, guard = 0;
    while (made < count && guard++ < count * 12) {
      n.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)); if (n.lengthSq() < 0.01 || n.lengthSq() > 1) continue; n.normalize();
      if (l.skip === 'face' && n.x > 0.3 && n.y > -0.6 && n.y < 0.6) continue;
      if (l.skip === 'back' && n.x < 0.1) continue; if (l.skip === 'front' && n.x > 0) continue;
      const sz = rng.range(l.s[0], l.s[1]);
      d.position.set(l.c[0] + n.x * l.r[0], l.c[1] + n.y * l.r[1], l.c[2] + n.z * l.r[2]);
      if (l.shape === 'tuft' || l.shape === 'blade') {
        const g = new THREE.Vector3(n.x / l.r[0], n.y / l.r[1], n.z / l.r[2]).normalize(); q.setFromUnitVectors(UP, g); d.quaternion.copy(q); d.rotateY(rng.range(0, 6.28));
        d.scale.set(sz, sz * (l.len ?? 1) * 0.6 * rng.range(0.8, 1.3), sz); d.position.addScaledVector(g, -sz * 0.15);
      } else { d.quaternion.identity(); d.rotation.set(rng.range(0, 3), rng.range(0, 3), 0); d.scale.setScalar(sz); }
      d.updateMatrix(); mesh.setMatrixAt(made, d.matrix);
      mesh.setColorAt(made, col.setHex(l.col[Math.floor(rng.range(0, l.col.length)) % l.col.length]).offsetHSL(0, 0, rng.range(-0.04, 0.04)));
      made++;
    }
    mesh.count = made; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    (l.p === 'head' ? head : body).add(mesh);
  }
}
