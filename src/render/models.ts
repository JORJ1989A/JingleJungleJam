import * as THREE from 'three';
import { mat, stripeTex, letterTex, sweaterTex, arrowTex, crackTex, glowTex } from './materials';
import { detailHero } from './heroDetail';
import { buildExtraHero } from './heroes2';
import { addFineDetail } from './heroFine';
import type { HeroId, EnemyKind, BossKind } from '../sim/types';

type G = THREE.Group;
const sph = (r: number, m: THREE.Material, w = 32, h = 22) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m); o.castShadow = true; return o; };
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = true; return o; };
const cone = (r: number, h: number, m: THREE.Material, seg = 16) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); o.castShadow = true; return o; };
const box = (w: number, h: number, d: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
const cap = (r: number, len: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); o.castShadow = true; return o; };
function at<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T { o.position.set(x, y, z); return o; }
function sc<T extends THREE.Object3D>(o: T, x: number, y = x, z = x): T { o.scale.set(x, y, z); return o; }

/** A limb whose pivot is at the top; the capsule hangs down along -y. */
function limb(len: number, r: number, m: THREE.Material, x: number, y: number, z: number, endM?: THREE.Material): G {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(at(cap(r, Math.max(0.01, len - r * 2), m), 0, -len / 2, 0));
  if (endM) g.add(at(sph(r * 1.25, endM, 12, 8), 0, -len + r * 0.4, 0));
  return g;
}
function eyes(head: G, x: number, y: number, z: number, r: number, tired = false) {
  const w = mat(0xffffff, { rough: 0.3 }), k = mat(0x111111, { rough: 0.2 });
  for (const s of [-1, 1]) {
    head.add(at(sc(sph(r, w, 12, 10), 0.8, 1, 1), x, y, z * s)); head.add(at(sph(r * 0.55, k, 10, 8), x + r * 0.45, y, z * s));
    if (tired) head.add(at(box(r * 0.5, r * 0.9, r * 2.2, mat(0xe8a98a)), x + r * 0.2, y + r * 0.7, z * s));
  }
}

export interface Rig {
  root: G; spin: G; body: G; head: G; armL: G; armR: G; legL: G; legR: G; mats: THREE.MeshStandardMaterial[]; height: number; ball?: THREE.Object3D; extras: Record<string, THREE.Object3D>;
}

function collectMats(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const set = new Set<THREE.MeshStandardMaterial>(); root.traverse(o => { const m = (o as THREE.Mesh).material; if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) set.add(m as THREE.MeshStandardMaterial); });
  return [...set];
}

export function buildHero(id: HeroId): Rig {
  const root = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(spin); spin.add(body); body.add(head);
  let armL = new THREE.Group(), armR = new THREE.Group(), legL = new THREE.Group(), legR = new THREE.Group();
  let height = 1.7; let ball: THREE.Object3D | undefined; const extras: Record<string, THREE.Object3D> = {};
  const skin = mat(0xf2c6a0, { rough: 0.6 }), red = mat(0xd62839, { rough: 0.7 }), white = mat(0xf7f7f2, { rough: 0.9 }), black = mat(0x1b1b1f, { rough: 0.5 });
  const gold = mat(0xffd23f, { rough: 0.3, metal: 0.8 });

  switch (id) {
    case 'frosty': {
      const snow = mat(0xf4fbff, { rough: 0.85 }), coal = mat(0x151515, { rough: 0.4 }), wood = mat(0x6b4423);
      body.add(at(sc(sph(0.62, snow), 1, 0.92, 1), 0, 0.72, 0)); body.add(at(sph(0.46, snow), 0, 1.45, 0));
      head.position.set(0, 2.05, 0); head.add(sph(0.38, snow));
      eyes(head, 0.26, 0.08, 0.14, 0.07); head.add(at(cone(0.06, 0.4, mat(0xff7a1a, { rough: 0.5 })), 0.5, -0.02, 0).rotateZ(-Math.PI / 2));
      for (let i = 0; i < 5; i++) head.add(at(sph(0.025, coal, 6, 6), 0.32, -0.16 - Math.abs(i - 2) * 0.01, (i - 2) * 0.07));
      head.add(at(cyl(0.3, 0.3, 0.05, coal), 0, 0.3, 0)); head.add(at(cyl(0.2, 0.22, 0.32, coal), 0, 0.5, 0)); head.add(at(cyl(0.225, 0.225, 0.07, red), 0, 0.37, 0));
      body.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 8, 20), mat(0xe03131)), 0, 1.78, 0).rotateX(Math.PI / 2)); body.add(at(box(0.12, 0.5, 0.1, mat(0xe03131)), -0.25, 1.55, 0.3));
      for (let i = 0; i < 3; i++) body.add(at(sph(0.06, coal, 8, 8), 0.45 - i * 0.02, 1.22 - i * 0.28, 0.12));
      armL = new THREE.Group(); armL.position.set(0, 1.55, 0.44); armL.add(at(cyl(0.035, 0.035, 0.75, wood, 6), 0, -0.35, 0)); armL.add(at(cyl(0.02, 0.02, 0.25, wood, 6), 0.1, -0.7, 0).rotateZ(0.7));
      armR = new THREE.Group(); armR.position.set(0, 1.55, -0.44); armR.add(at(cyl(0.035, 0.035, 0.75, wood, 6), 0, -0.35, 0)); armR.add(at(cyl(0.02, 0.02, 0.25, wood, 6), 0.1, -0.7, 0).rotateZ(0.7));
      legL = limb(0.3, 0.17, snow, 0, 0.3, 0.28); legR = limb(0.3, 0.17, snow, 0, 0.3, -0.28); height = 2.45;
      ball = sph(0.95, snow, 28, 20); ball.position.y = 0.95; break;
    }
    case 'elf': {
      const green = mat(0x2f9e44, { rough: 0.8 }), stripe = mat(0xffffff, { map: stripeTex(0xd62839, 0xffffff, 2) });
      body.add(at(sc(cone(0.5, 0.95, green, 20), 1, 1, 1), 0, 0.95, 0)); body.add(at(cyl(0.5, 0.5, 0.1, gold, 20), 0, 0.62, 0));
      head.position.set(0, 1.55, 0); head.add(sph(0.36, skin)); eyes(head, 0.28, 0.05, 0.14, 0.08);
      head.add(at(cone(0.06, 0.12, mat(0xe99a8a)), 0.38, -0.04, 0).rotateZ(-Math.PI / 2)); head.add(at(sc(sph(0.08, mat(0xe86a6a), 8, 6), 0.4, 1, 1), 0.34, -0.17, 0));
      for (const s of [-1, 1]) head.add(at(sc(cone(0.12, 0.5, skin, 8), 1, 1, 0.5), 0, 0.1, s * 0.42).rotateX(s * -1.1));
      head.add(at(cone(0.38, 0.8, red, 20), -0.08, 0.55, 0).rotateZ(0.5)); head.add(at(sph(0.1, gold, 10, 8), -0.4, 0.88, 0)); head.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20), white), 0, 0.28, 0).rotateX(Math.PI / 2));
      armL = limb(0.6, 0.1, green, 0, 1.05, 0.5, skin); armR = limb(0.6, 0.1, green, 0, 1.05, -0.5, skin);
      legL = limb(0.55, 0.11, stripe, 0, 0.6, 0.18, mat(0x6b4423)); legR = limb(0.55, 0.11, stripe, 0, 0.6, -0.18, mat(0x6b4423)); height = 2.0; break;
    }
    case 'reindeer': {
      const brown = mat(0x9b6a3c, { rough: 0.8 }), light = mat(0xe8cfa6, { rough: 0.8 }), nose = mat(0xff2b2b, { rough: 0.2, emissive: 0xff2222, ei: 1.6 });
      body.add(at(sc(sph(0.55, brown), 1, 1.15, 0.9), 0, 0.95, 0)); body.add(at(sc(sph(0.4, light), 0.7, 1, 0.9), 0.2, 0.9, 0));
      head.position.set(0.1, 1.85, 0); head.add(sc(sph(0.38, brown), 1.1, 1, 0.95)); head.add(at(sc(sph(0.25, light), 1.2, 0.9, 0.9), 0.35, -0.12, 0)); head.add(at(sph(0.12, nose, 12, 10), 0.62, -0.05, 0));
      eyes(head, 0.28, 0.12, 0.17, 0.08);
      const ant = mat(0x6b4a2b, { rough: 0.7 });
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.add(at(cyl(0.035, 0.05, 0.6, ant, 6), 0, 0.3, 0)); a.add(at(cyl(0.03, 0.04, 0.35, ant, 6), 0.16, 0.5, 0).rotateZ(-0.9)); a.add(at(cyl(0.03, 0.04, 0.35, ant, 6), -0.12, 0.62, 0).rotateZ(0.8)); a.position.set(-0.05, 0.3, s * 0.2); a.rotation.x = s * 0.35; head.add(a);
        head.add(at(sc(sph(0.12, brown, 8, 6), 0.5, 1.2, 0.7), -0.12, 0.28, s * 0.3)); }
      body.add(at(cone(0.1, 0.25, white), -0.55, 0.8, 0).rotateZ(Math.PI / 2 + 0.2));
      armL = limb(0.7, 0.1, brown, 0, 1.25, 0.5, light); armR = limb(0.7, 0.1, brown, 0, 1.25, -0.5, light);
      legL = limb(0.7, 0.13, brown, 0, 0.7, 0.2, black); legR = limb(0.7, 0.13, brown, 0, 0.7, -0.2, black); height = 2.4; break;
    }
    case 'mallsanta': {
      const cheap = mat(0xc4262e, { rough: 0.95 }), fur = mat(0xe9e9e4, { rough: 1 }), tinsel = mat(0xc0c8d8, { rough: 0.2, metal: 0.9 });
      body.add(at(sc(sph(0.6, cheap), 1, 1.05, 0.95), 0, 0.95, 0)); body.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 24), black), 0, 0.85, 0).rotateX(Math.PI / 2)); body.add(at(box(0.18, 0.14, 0.04, gold), 0.55, 0.85, 0));
      body.add(at(box(0.22, 0.12, 0.03, white), 0.45, 1.2, 0.32).rotateY(0.4));
      body.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 20), tinsel), 0, 1.45, 0).rotateX(Math.PI / 2));
      head.position.set(0, 1.85, 0); head.add(sph(0.36, skin)); eyes(head, 0.28, 0.06, 0.14, 0.08, true);
      const beard = new THREE.Group(); for (let i = 0; i < 7; i++) beard.add(at(sph(0.16 + (i % 2) * 0.03, fur, 8, 6), 0.22, -0.2 - Math.abs(i - 3) * 0.05, (i - 3) * 0.1)); beard.rotation.z = 0.15; head.add(beard);
      head.add(at(cone(0.35, 0.65, cheap, 18), -0.08, 0.5, 0).rotateZ(0.55)); head.add(at(sph(0.1, fur, 8, 6), -0.4, 0.78, 0)); head.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 8, 20), fur), 0, 0.25, 0).rotateX(Math.PI / 2));
      head.add(at(sc(sph(0.16, fur, 8, 6), 1, 0.4, 1.8), 0.3, 0.1, 0));
      armL = limb(0.6, 0.12, cheap, 0, 1.4, 0.58, mat(0xffffff)); armR = limb(0.6, 0.12, cheap, 0, 1.4, -0.58, mat(0xffffff));
      legL = limb(0.5, 0.14, black, 0, 0.5, 0.22, black); legR = limb(0.5, 0.14, black, 0, 0.5, -0.22, black); height = 2.4; break;
    }
    case 'realsanta': {
      const coat = mat(0xb5121b, { rough: 0.75 }), fur = mat(0xffffff, { rough: 1 });
      body.add(at(sc(sph(0.62, coat), 1, 1.1, 0.95), 0, 1.0, 0)); body.add(at(cyl(0.64, 0.64, 0.28, fur, 20), 0, 0.5, 0)); body.add(at(box(1.1, 0.14, 0.3, black), 0, 0.95, 0)); body.add(at(box(0.2, 0.18, 0.34, gold), 0.45, 0.95, 0));
      body.add(at(cyl(0.05, 0.05, 1.2, fur, 6), 0.52, 1.0, 0));
      const sack = sph(0.45, mat(0x8a5a2b, { rough: 0.95 })); sack.position.set(-0.55, 1.35, 0); sack.scale.set(0.9, 1.15, 1); body.add(sack); extras.sack = sack; body.add(at(sph(0.08, red, 8, 6), -0.55, 1.78, 0));
      head.position.set(0, 2.0, 0); head.add(sph(0.38, skin)); eyes(head, 0.3, 0.06, 0.14, 0.075);
      const beard = new THREE.Group(); for (let i = 0; i < 9; i++) beard.add(at(sph(0.17 + (i % 3) * 0.03, fur, 8, 6), 0.2, -0.22 - Math.abs(i - 4) * 0.07, (i - 4) * 0.085)); head.add(beard);
      head.add(at(sph(0.1, mat(0xe9a090), 8, 6), 0.4, -0.02, 0)); head.add(at(cone(0.38, 0.8, coat, 18), -0.1, 0.55, 0).rotateZ(0.55)); head.add(at(sph(0.11, fur, 8, 6), -0.45, 0.88, 0)); head.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 8, 20), fur), 0, 0.27, 0).rotateX(Math.PI / 2));
      armL = limb(0.7, 0.14, coat, 0, 1.55, 0.62, mat(0xf5f5f5)); armR = limb(0.7, 0.14, coat, 0, 1.55, -0.62, mat(0xf5f5f5));
      legL = limb(0.55, 0.16, mat(0x14141a), 0, 0.55, 0.25, black); legR = limb(0.55, 0.16, mat(0x14141a), 0, 0.55, -0.25, black); height = 2.55;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffe9a0'), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(3.6, 3.6, 1); glow.position.set(0, 1.3, -0.3); body.add(glow); break;
    }
    case 'fatman': {
      const sweater = mat(0xffffff, { map: sweaterTex(), rough: 0.95 }), jeans = mat(0x3a5f9e, { rough: 0.9 });
      body.add(at(sc(sph(0.82, sweater), 1.05, 0.95, 1.0), 0, 1.0, 0)); body.add(at(box(1.4, 0.12, 0.2, black), 0, 0.82, 0.6).rotateY(0));
      head.position.set(0, 2.0, 0); head.add(sph(0.4, skin)); eyes(head, 0.32, 0.06, 0.15, 0.08);
      head.add(at(sc(sph(0.2, mat(0xf0a898), 10, 8), 1, 0.45, 1.7), 0.33, -0.16, 0)); head.add(at(sph(0.1, mat(0xe9a090), 8, 6), 0.42, 0.0, 0));
      const hb = mat(0x5a3a1d); head.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 20, Math.PI), hb), 0, 0.12, 0).rotateY(Math.PI / 2));
      for (const s of [-1, 1]) { head.add(at(cyl(0.02, 0.03, 0.4, hb, 6), -0.05, 0.55, s * 0.22).rotateX(s * 0.3)); head.add(at(cyl(0.02, 0.025, 0.2, hb, 6), 0.05, 0.7, s * 0.3).rotateZ(-0.6)); head.add(at(sph(0.06, mat(0xff2b2b, { emissive: 0xff2222, ei: 1.5 }), 8, 6), -0.05, 0.78, s * 0.2)); }
      armL = limb(0.7, 0.16, sweater, 0, 1.45, 0.82, skin); armR = limb(0.7, 0.16, sweater, 0, 1.45, -0.82, skin);
      legL = limb(0.55, 0.2, jeans, 0, 0.55, 0.3, black); legR = limb(0.55, 0.2, jeans, 0, 0.55, -0.3, black); height = 2.6; break;
    }
    default: { const x = buildExtraHero(id, body, head); armL = x.armL; armR = x.armR; legL = x.legL; legR = x.legR; height = x.height; ball = x.ball; break; }
  }
  detailHero(id, { body, head, armL, armR, legL, legR }); addFineDetail(id, body, head);
  body.add(legL, legR, armL, armR);
  if (ball) { ball.visible = false; root.add(ball); }
  // Normalise to approx 1.7-2.0 collision heights
  const targets: Record<HeroId, number> = { frosty: 1.75, elf: 1.5, reindeer: 1.85, mallsanta: 1.75, realsanta: 1.95, fatman: 1.9, crumb: 1.6, nutcracker: 1.9, waddles: 1.5, bruno: 1.95, halo: 1.6, cinder: 1.55, tintin: 1.8, flurry: 1.5, shelfie: 1.35, yule: 1.7, lumi: 1.8, fiddle: 1.9, molar: 1.55, nugget: 1.9, daisy: 1.9, pounce: 2.0, jester: 2.1, dotty: 2.1, blizzo: 2.1, choo: 1.7, dusty: 2.4, finch: 1.6, dolly: 1.7, sinker: 1.8, tinsel: 1.7, stag: 2.0, cogsby: 1.9, twirl: 1.6, cymbo: 1.6, patch: 1.7, tubby: 1.5, ripple: 1.6, jugsy: 1.8, croak: 1.5, riffraff: 1.6, chainsy: 1.9, scrimp: 1.7, quill: 1.7, bowler: 1.9, goggles: 1.5, puff: 1.5, glim: 1.9 };
  const s = targets[id] / height; root.scale.setScalar(s);
  const center = height * 0.4; spin.position.y = center; body.position.y = -center; root.userData.center = center;
  const mats = collectMats(root);
  return { root, spin, body, head, armL, armR, legL, legR, mats, height: targets[id], ball, extras };
}

export interface PoseInput { anim: string; t: number; vx: number; vy: number; squash: number; invuln: number; facing: number; speed: number; }
export function poseRig(r: Rig, p: PoseInput) {
  const { anim, t } = p; const run = Math.min(1, Math.abs(p.vx) / 6);
  r.spin.rotation.set(0, 0, 0); r.body.rotation.set(0, 0, 0); r.body.scale.set(1, 1, 1); r.head.rotation.set(0, 0, 0);
  r.armL.rotation.set(0, 0, 0); r.armR.rotation.set(0, 0, 0); r.legL.rotation.set(0, 0, 0); r.legR.rotation.set(0, 0, 0);
  const center: number = r.root.userData.center; r.spin.position.y = center; r.body.position.y = -center; r.body.visible = true; if (r.ball) r.ball.visible = false;
  let sx = 1, sy = 1;
  switch (anim) {
    case 'run': {
      const f = t * 13 * (0.6 + 0.4 * run); r.legL.rotation.z = Math.sin(f) * 0.95; r.legR.rotation.z = -Math.sin(f) * 0.95;
      r.armL.rotation.z = -Math.sin(f) * 0.8; r.armR.rotation.z = Math.sin(f) * 0.8; r.body.rotation.z = -0.14; r.body.position.y = -center + Math.abs(Math.sin(f)) * 0.1;
      r.head.rotation.z = 0.1; break;
    }
    case 'idle': r.body.position.y = -center; sy = 1 + Math.sin(t * 2.2) * 0.02; sx = 1 - Math.sin(t * 2.2) * 0.012; r.armL.rotation.z = 0.08 + Math.sin(t * 2) * 0.04; r.armR.rotation.z = -0.08 - Math.sin(t * 2) * 0.04; r.head.rotation.z = Math.sin(t * 1.3) * 0.05; break;
    case 'jump': r.body.position.y = -center; r.legL.rotation.z = 0.7; r.legR.rotation.z = -0.45; r.armL.rotation.z = 2.3; r.armR.rotation.z = 2.5; sy = 1.1; sx = 0.93; r.body.rotation.z = -0.05; break;
    case 'fall': r.body.position.y = -center; r.legL.rotation.z = 0.25; r.legR.rotation.z = -0.35; r.armL.rotation.z = 2.7; r.armR.rotation.z = -2.7; r.armR.rotation.x = 0.3; sy = 1.05; break;
    case 'glide': r.body.position.y = -center; r.armL.rotation.z = 1.5; r.armR.rotation.z = -1.5; r.armL.rotation.x = 1.4; r.armR.rotation.x = -1.4; r.body.rotation.z = -0.35; r.legL.rotation.z = 0.5; r.legR.rotation.z = 0.5; break;
    case 'roll': case 'flight': case 'cannon': case 'dash': {
      r.body.position.y = -center; if (anim === 'dash') { r.body.rotation.z = -1.2; r.legL.rotation.z = -0.5; r.legR.rotation.z = -0.9; r.armL.rotation.z = 2.8; r.armR.rotation.z = 2.8; r.armL.rotation.x = 0.4; sy = 1; }
      else { r.spin.rotation.z = -t * 18 * (anim === 'roll' ? 1 : 0.35); r.legL.rotation.z = 1.6; r.legR.rotation.z = 1.6; r.armL.rotation.z = 1.6; r.armR.rotation.z = 1.6; sx = sy = 0.78; if (anim === 'roll') { r.body.position.y = -center * 0.78; r.spin.position.y = center * 0.78; } }
      break;
    }
    case 'snow': r.body.visible = false; if (r.ball) { r.ball.visible = true; r.ball.rotation.z = -t * 14; r.spin.rotation.z = 0; } else { r.spin.rotation.z = -t * 20; sx = sy = 0.8; r.body.visible = true; r.body.position.y = -center * 0.8; r.spin.position.y = center * 0.8; } break;
    case 'pound': r.body.position.y = -center; sx = 0.82; sy = 1.3; r.armL.rotation.z = 3.0; r.armR.rotation.z = 3.0; r.legL.rotation.z = 0.2; r.legR.rotation.z = -0.2; break;
    case 'spin': r.body.position.y = -center; r.body.rotation.y = -t * 26; r.armL.rotation.z = 1.6; r.armR.rotation.z = -1.6; break;
    case 'hook': r.body.position.y = -center; r.body.rotation.z = -0.5; r.armL.rotation.z = 3.0; r.armR.rotation.z = 2.8; break;
    case 'hurt': r.body.position.y = -center; r.body.rotation.z = 0.5; r.armL.rotation.z = 2.4; r.armR.rotation.z = 2.4; r.legL.rotation.z = -0.5; break;
    case 'win': r.body.position.y = -center + Math.abs(Math.sin(t * 6)) * 0.3; r.armL.rotation.z = 2.9 + Math.sin(t * 12) * 0.25; r.armR.rotation.z = 2.9 - Math.sin(t * 12) * 0.25; r.legL.rotation.z = Math.sin(t * 6) * 0.3; r.legR.rotation.z = -Math.sin(t * 6) * 0.3; r.head.rotation.z = Math.sin(t * 6) * 0.15; break;
    case 'dead': r.body.position.y = -center; r.spin.rotation.z = t * 8; r.armL.rotation.z = 2.5; r.armR.rotation.z = 2.5; break;
  }
  sy *= 1 - p.squash * 0.28; sx *= 1 + p.squash * 0.22;
  r.body.scale.set(sx, sy, sx);
  const flash = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
  for (const m of r.mats) { m.emissive.setHex(flash ? 0xff3030 : (m.userData.baseEmissive ?? 0)); if (flash) m.emissiveIntensity = 0.9; else m.emissiveIntensity = m.userData.baseEI ?? m.emissiveIntensity; }
}
export function initRigMats(r: Rig) { for (const m of r.mats) { m.userData.baseEmissive = m.emissive.getHex(); m.userData.baseEI = m.emissiveIntensity; } }

// ------------------------------------------------------------------ enemies
export interface EnemyRig { root: G; inner: G; parts: THREE.Object3D[]; }
export function buildEnemy(kind: EnemyKind): EnemyRig {
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); const parts: THREE.Object3D[] = [];
  const evil = mat(0xff3030, { emissive: 0xff2200, ei: 1.8 }), white = mat(0xffffff, { rough: 0.3 });
  const face = (g: G, x: number, y: number, z: number, r: number) => { for (const s of [-1, 1]) { g.add(at(sph(r, white, 10, 8), x, y, z * s)); g.add(at(sph(r * 0.5, mat(0x111111), 8, 6), x + r * 0.5, y - r * 0.1, z * s * 1.05)); g.add(at(box(r * 2.6, r * 0.5, r * 0.8, mat(0x111111)), x + 0.02, y + r * 1.1, z * s).rotateZ(s * 0.5)); } };
  switch (kind) {
    case 'coal': {
      const m = mat(0x1d1d22, { rough: 0.35, metal: 0.15, flat: true });
      inner.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), m), 0, 0.55, 0)); (inner.children[0] as THREE.Mesh).castShadow = true;
      const g = new THREE.Group(); g.position.set(0.1, 0.62, 0); face(g, 0.4, 0.05, 0.2, 0.1); inner.add(g);
      const l = limb(0.2, 0.09, m, 0, 0.2, 0.25), r = limb(0.2, 0.09, m, 0, 0.2, -0.25); inner.add(l, r); parts.push(l, r);
      inner.add(at(sph(0.1, evil, 8, 6), -0.2, 0.9, 0.1)); break;
    }
    case 'nut': {
      const red = mat(0xc1272d, { rough: 0.5 }), blue = mat(0x1f4ea1, { rough: 0.5 }), gold = mat(0xffd23f, { rough: 0.3, metal: 0.8 }), skin = mat(0xf2d0a4);
      inner.add(at(box(0.7, 0.8, 0.5, red), 0, 0.75, 0)); inner.add(at(box(0.74, 0.1, 0.54, gold), 0, 0.55, 0));
      const head = new THREE.Group(); head.position.set(0, 1.35, 0); head.add(sph(0.3, skin)); head.add(at(cyl(0.28, 0.3, 0.6, blue, 12), 0, 0.42, 0)); head.add(at(sph(0.08, gold, 8, 6), 0, 0.78, 0));
      head.add(at(box(0.3, 0.2, 0.34, mat(0xffffff)), 0.28, -0.22, 0)); face(head, 0.25, 0.05, 0.12, 0.07); inner.add(head); parts.push(head);
      const l = limb(0.6, 0.1, blue, 0, 0.3, 0.2), r = limb(0.6, 0.1, blue, 0, 0.3, -0.2); inner.add(l, r); parts.push(l, r);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 16), mat(0xc0c8d8, { rough: 0.2, metal: 0.9 })); sh.rotation.x = Math.PI / 2; sh.position.set(0.3, 0.8, 0.45); sh.castShadow = true; inner.add(sh); break;
    }
    case 'gremlin': {
      const m = mat(0xbfe6ff, { rough: 0.8 });
      inner.add(at(sph(0.5, m), 0, 0.5, 0)); const g = new THREE.Group(); g.position.set(0, 0.55, 0); face(g, 0.38, 0.05, 0.17, 0.1); inner.add(g);
      for (const s of [-1, 1]) inner.add(at(cone(0.1, 0.4, m, 6), -0.1, 0.95, s * 0.28).rotateX(s * -0.4));
      inner.add(at(box(0.4, 0.06, 0.2, mat(0x222a44)), 0.4, 0.3, 0)); const l = limb(0.2, 0.08, m, 0, 0.15, 0.2), r = limb(0.2, 0.08, m, 0, 0.15, -0.2); inner.add(l, r); parts.push(l, r); break;
    }
    case 'drone': {
      const m = mat(0xe03131, { rough: 0.35, metal: 0.4 }), gr = mat(0xdddddd, { rough: 0.3, metal: 0.8 });
      inner.add(at(sc(sph(0.5, m), 1.2, 0.8, 1), 0, 0.45, 0)); inner.add(at(cone(0.15, 0.7, m, 8), -0.6, 0.5, 0).rotateZ(Math.PI / 2)); inner.add(at(cyl(0.04, 0.04, 0.3, gr, 6), 0, 0.95, 0));
      const rot = new THREE.Group(); rot.position.y = 1.12; rot.add(box(1.7, 0.04, 0.12, gr)); rot.add(box(0.12, 0.04, 1.7, gr)); inner.add(rot); parts.push(rot);
      const g = new THREE.Group(); g.position.set(0.3, 0.5, 0); face(g, 0.4, 0, 0.18, 0.1); inner.add(g); inner.add(at(sph(0.08, evil, 8, 6), 0.1, 0.1, 0)); break;
    }
    case 'hog': {
      const m = mat(0x7a4bd6, { rough: 0.4, flat: true }), t = mat(0xffe08a, { rough: 0.3, metal: 0.6 });
      inner.add(at(sc(sph(0.55, m), 1.1, 0.9, 1), 0, 0.55, 0));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 1.2 - 0.1, c = cone(0.07, 0.4, t, 5); c.position.set(Math.cos(a + 1.9) * 0.5, 0.55 + Math.sin(a + 1.9) * 0.5, ((i % 2) - 0.5) * 0.5); c.rotation.z = a + 1.9 - Math.PI / 2; inner.add(c); }
      const g = new THREE.Group(); g.position.set(0.1, 0.55, 0); face(g, 0.5, 0, 0.18, 0.09); inner.add(g); inner.add(at(sph(0.1, mat(0x111111), 8, 6), 0.68, -0.08, 0));
      const l = limb(0.2, 0.08, m, 0, 0.2, 0.25), r = limb(0.2, 0.08, m, 0, 0.2, -0.25); inner.add(l, r); parts.push(l, r); break;
    }
  }
  return { root, inner, parts };
}

// ------------------------------------------------------------------ bosses
export interface BossRig { root: G; body: G; arms: G[]; stars: G; eyes: THREE.Mesh[]; mats: THREE.MeshStandardMaterial[]; }
export function buildBoss(kind: BossKind): BossRig {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const arms: G[] = []; const eyesM: THREE.Mesh[] = [];
  const white = mat(0xffffff, { rough: 0.3 }), black = mat(0x111111, { rough: 0.3 });
  const bigEyes = (g: G, x: number, y: number, z: number, r: number) => { for (const s of [-1, 1]) { g.add(at(sph(r, white, 14, 10), x, y, z * s)); const p = at(sph(r * 0.55, black, 10, 8), x + r * 0.55, y, z * s); g.add(p); eyesM.push(p); g.add(at(box(r * 2.8, r * 0.6, r * 0.9, black), x, y + r * 1.3, z * s).rotateZ(s * 0.45)); } };
  switch (kind) {
    case 'gumdrop': {
      const m = mat(0xe5195e, { rough: 0.15, metal: 0.1, emissive: 0x550018, ei: 0.5, opacity: 0.92 }), sugar = mat(0xffffff, { rough: 1 });
      body.add(at(sc(sph(1.7, m, 32, 24), 1, 0.95, 0.95), 0, 1.6, 0)); for (let i = 0; i < 60; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2, q = at(sph(0.05, sugar, 4, 4), Math.cos(a) * Math.sin(b + 0.3) * 1.65, 1.6 + Math.cos(b + 0.3) * 1.55, Math.sin(a) * Math.sin(b + 0.3) * 1.5); body.add(q); }
      const f = new THREE.Group(); f.position.set(0, 1.9, 0); bigEyes(f, 1.45, 0.1, 0.55, 0.32); f.add(at(sc(sph(0.6, black, 12, 8), 0.4, 0.55, 1.2), 1.62, -0.55, 0)); body.add(f);
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 1.5, s * 1.55); a.add(at(sph(0.38, m, 14, 10), 0, -0.4, 0)); body.add(a); arms.push(a); }
      body.add(at(sph(0.5, m, 12, 8), -0.7, 0.35, 0.8)); body.add(at(sph(0.5, m, 12, 8), -0.7, 0.35, -0.8)); break;
    }
    case 'icicle': {
      const ice = mat(0x9fe8ff, { rough: 0.1, metal: 0.2, emissive: 0x2288aa, ei: 0.6, opacity: 0.88 }), steel = mat(0xc9d6e6, { rough: 0.25, metal: 0.9 });
      body.add(at(sc(cone(1.5, 3.0, ice, 8), 1, 1, 0.9), 0, 1.7, 0).rotateZ(Math.PI)); body.add(at(sph(0.9, ice, 16, 12), 0, 3.0, 0)); body.add(at(cone(0.55, 1.4, steel, 8), 0, 4.2, 0));
      for (let i = 0; i < 7; i++) { const c = cone(0.22, 1.1 + (i % 3) * 0.3, ice, 6); c.position.set(Math.cos(i) * 1.3, 2.5, Math.sin(i) * 0.9); c.rotation.z = Math.cos(i) * 0.6; body.add(c); }
      const f = new THREE.Group(); f.position.set(0, 3.0, 0); bigEyes(f, 0.72, 0.05, 0.3, 0.2); body.add(f);
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 2.2, s * 1.2); a.add(at(cone(0.28, 1.6, steel, 6), 0, -0.8, 0).rotateZ(Math.PI)); body.add(a); arms.push(a); } break;
    }
    case 'gingerbrute': {
      const dough = mat(0xb5651d, { rough: 0.85 }), ice = mat(0xffffff, { rough: 0.5 });
      body.add(at(sc(sph(1.4, dough, 20, 14), 1, 1.2, 0.55), 0, 2.0, 0)); body.add(at(sph(0.95, dough, 20, 14), 0, 3.3, 0)); [0, 1, 2].forEach(i => body.add(at(sph(0.12, mat([0xe03131, 0x2f9e44, 0x1c7ed6][i]), 8, 6), 1.3 * 0.6, 2.5 - i * 0.55, 0.78)));
      const f = new THREE.Group(); f.position.set(0, 3.35, 0); bigEyes(f, 0.82, 0.1, 0.34, 0.2); f.add(at(box(0.08, 0.5, 0.9, ice), 0.9, -0.4, 0).rotateX(Math.PI / 2).rotateZ(0)); body.add(f);
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 2.7, s * 1.2); a.add(at(sc(sph(0.4, dough, 12, 8), 1, 2.2, 1), 0, -0.9, 0)); a.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 6, 12), ice), 0, -0.4, 0).rotateX(Math.PI / 2)); body.add(a); arms.push(a);
        const l = new THREE.Group(); l.position.set(0, 0.9, s * 0.55); l.add(at(sc(sph(0.45, dough, 12, 8), 1, 2.1, 1), 0, -0.4, 0)); body.add(l); }
      body.add(at(sph(0.2, mat(0xff5500, { emissive: 0xff3300, ei: 2 }), 8, 6), 1.1, 0.9, 0)); break;
    }
    case 'mannequin': {
      const skinM = mat(0xf1ece4, { rough: 0.3 }), suit = mat(0x2b2f6b, { rough: 0.6 }), tie = mat(0xe03131);
      body.add(at(sc(sph(1.1, suit, 20, 14), 1, 1.5, 0.75), 0, 2.3, 0)); body.add(at(box(0.3, 1.2, 0.1, tie), 0.9, 2.3, 0.05)); body.add(at(sph(0.7, skinM, 18, 14), 0, 4.0, 0)); body.add(at(box(0.5, 0.3, 0.5, skinM), 0, 3.4, 0));
      const f = new THREE.Group(); f.position.set(0, 4.05, 0); f.add(at(box(0.1, 0.22, 0.9, mat(0x111111, { rough: 0.1 })), 0.62, 0.08, 0)); body.add(f);
      body.add(at(box(0.5, 0.35, 0.04, mat(0xffe08a)), 0.75, 2.9, 0.62).rotateY(0.3));
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 3.0, s * 1.15); a.add(at(cap(0.22, 1.8, suit), 0, -1, 0)); a.add(at(sph(0.28, skinM, 10, 8), 0, -2.0, 0)); body.add(a); arms.push(a);
        const l = new THREE.Group(); l.position.set(0, 1.3, s * 0.5); l.add(at(cap(0.3, 1.1, mat(0x1b1d44)), 0, -0.6, 0)); body.add(l); } break;
    }
    case 'king': {
      const fur = mat(0x3c8d4b, { rough: 1 }), dark = mat(0x23402b, { rough: 1 }), crown = mat(0x1a1a1a, { rough: 0.3, metal: 0.3 }), cape = mat(0x7a0f1f, { rough: 0.8, side: THREE.DoubleSide });
      body.add(at(sc(sph(1.7, fur, 24, 16), 1, 1.2, 1), 0, 2.2, 0)); body.add(at(sph(1.05, fur, 20, 14), 0.2, 4.2, 0)); body.add(at(box(0.15, 3.2, 3.2, cape), -1.3, 2.6, 0).rotateZ(0.1));
      for (let i = 0; i < 28; i++) { const a = i * 2.4, c = cone(0.18, 0.7, dark, 5); c.position.set(Math.cos(a) * 1.5, 1.2 + (i % 7) * 0.55, Math.sin(a) * 1.4); c.rotation.z = Math.cos(a) * -1.1; body.add(c); }
      const f = new THREE.Group(); f.position.set(0.2, 4.25, 0); bigEyes(f, 0.9, 0.12, 0.4, 0.22); f.add(at(sc(sph(0.5, mat(0x111111), 12, 8), 0.35, 0.5, 1.3), 1.0, -0.4, 0));
      for (const s of [-1, 1]) f.add(at(cone(0.14, 0.5, white, 6), 0.95, -0.55, s * 0.28).rotateZ(Math.PI)); body.add(f);
      for (let i = 0; i < 5; i++) body.add(at(cone(0.22, 0.75, crown, 5), 0.2 + Math.cos(i * 1.26) * 0.7, 5.35, Math.sin(i * 1.26) * 0.7));
      body.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 18), crown), 0.2, 5.05, 0).rotateX(Math.PI / 2));
      body.add(at(sph(0.14, mat(0xff2b2b, { emissive: 0xff2222, ei: 2 }), 8, 6), 0.9, 5.1, 0));
      for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 3.2, s * 1.7); a.add(at(cap(0.4, 1.6, fur), 0, -1.1, 0)); a.add(at(sph(0.5, dark, 10, 8), 0, -2.0, 0)); body.add(a); arms.push(a); } break;
    }
  }
  const stars = new THREE.Group(); const gold = mat(0xffd23f, { emissive: 0xffaa00, ei: 1.5 });
  for (let i = 0; i < 4; i++) stars.add(at(sph(0.2, gold, 6, 6), Math.cos(i * 1.57) * 1.2, 0, Math.sin(i * 1.57) * 1.2)); root.add(stars);
  body.traverse(o => { (o as THREE.Mesh).castShadow = true; });
  return { root, body, arms, stars, eyes: eyesM, mats: collectMats(root) };
}

// ------------------------------------------------------------------ pickups & props
let candyGeo: THREE.BufferGeometry | null = null;
export function buildCandy(): THREE.Mesh {
  if (!candyGeo) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(0, -0.28 + i * 0.056, 0));
    for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push(new THREE.Vector3(Math.sin(a) * 0.16, 0.28 + (1 - Math.cos(a)) * 0.1, 0)); }
    candyGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.055, 8, false);
  }
  const m = new THREE.Mesh(candyGeo, mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 3), rough: 0.35, emissive: 0x551111, ei: 0.9 })); m.castShadow = false; m.rotation.z = -0.2; m.scale.setScalar(1.7); return m;
}
export function buildOrnament(): G {
  const g = new THREE.Group(); const gold = mat(0xffd23f, { rough: 0.12, metal: 1, emissive: 0xaa6600, ei: 0.7 });
  g.add(sph(0.42, gold, 24, 16)); g.add(at(cyl(0.12, 0.14, 0.14, mat(0xc0c8d8, { metal: 1, rough: 0.2 })), 0, 0.46, 0)); g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), gold), 0, 0.6, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 6, 24), mat(0xff3b6b, { emissive: 0xff2255, ei: 0.8 })), 0, 0, 0)); 
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffd23f'), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2.2, 2.2, 1); g.add(glow); return g;
}
export function buildLetter(i: number): G {
  const g = new THREE.Group(); const ch = 'MERRY'[i]; const tex = letterTex(ch, [0xe23b3b, 0x2f9e44, 0x1c7ed6, 0xe8890c, 0x9c36b5][i]);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.22), [mat(0xffd23f), mat(0xffd23f), mat(0xffd23f), mat(0xffd23f), mat(0xffffff, { map: tex, emissive: 0x222222, ei: 0.5 }), mat(0xffffff, { map: tex, emissive: 0x222222, ei: 0.5 })]); g.add(m);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffffff'), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2, 2, 1); g.add(glow); return g;
}
export function buildHeart(): G {
  const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(0, -0.3); s.bezierCurveTo(-0.55, 0.05, -0.35, 0.5, 0, 0.2); s.bezierCurveTo(0.35, 0.5, 0.55, 0.05, 0, -0.3);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), mat(0xff3b5c, { rough: 0.25, emissive: 0xaa1133, ei: 0.8 }));
  m.position.z = -0.09; g.add(m); return g;
}
export function buildLife(): G {
  const g = new THREE.Group(); const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.48, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.add(at(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), mat(0xffd23f, { rough: 0.2, metal: 0.8, emissive: 0xaa7700, ei: 0.9 })), 0, 0, -0.07)); return g;
}
export function buildBell(): G {
  const g = new THREE.Group(); const pts: THREE.Vector2[] = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(new THREE.Vector2(0.15 + Math.pow(u, 1.8) * 0.9 + (u > 0.9 ? 0.12 : 0), u * 1.2)); }
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat(0xffd23f, { rough: 0.15, metal: 1, emissive: 0xaa7700, ei: 1.0, side: THREE.DoubleSide })); m.rotation.x = Math.PI; m.position.y = 1.3; g.add(m);
  g.add(at(sph(0.17, mat(0xffd23f, { metal: 1, rough: 0.2 }), 12, 10), 0, 0.1, 0)); g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 14), mat(0xff3b5c)), 0, 1.45, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffe08a'), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(5, 5, 1); glow.position.y = 0.7; g.add(glow); return g;
}
export function buildCrate(): G {
  const g = new THREE.Group(); const w = mat(0xc1272d, { rough: 0.5 }), r = mat(0xffd23f, { rough: 0.3, metal: 0.4 });
  g.add(at(box(1.1, 1.1, 1.1, w), 0, 0.55, 0)); g.add(at(box(0.18, 1.14, 1.14, r), 0, 0.55, 0)); g.add(at(box(1.14, 0.18, 1.14, r), 0, 0.55, 0)); g.add(at(box(1.14, 1.14, 0.18, r), 0, 0.55, 0));
  g.add(at(sc(sph(0.22, r, 10, 8), 1.4, 0.8, 0.8), 0.18, 1.2, 0.0)); g.add(at(sc(sph(0.22, r, 10, 8), 1.4, 0.8, 0.8), -0.18, 1.2, 0.0)); return g;
}
export function buildCheckpoint(): G {
  const g = new THREE.Group(); const metal = mat(0x2c2f3a, { rough: 0.4, metal: 0.7 });
  g.add(at(cyl(0.07, 0.09, 2.6, metal, 8), 0, 1.3, 0)); g.add(at(cyl(0.3, 0.2, 0.12, metal, 8), 0, 2.6, 0));
  const lamp = at(sph(0.28, mat(0xffe08a, { emissive: 0xffaa22, ei: 0.2, opacity: 0.95 }), 14, 10), 0, 2.9, 0); lamp.name = 'lamp'; g.add(lamp); g.add(at(cone(0.35, 0.3, metal, 8), 0, 3.25, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffcc66'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(4, 4, 1); glow.position.y = 2.9; glow.name = 'glow'; g.add(glow); return g;
}
export function buildCannon(): { root: G; barrel: G } {
  const root = new THREE.Group(), barrel = new THREE.Group(); const red = mat(0xc1272d, { rough: 0.4, metal: 0.3 }), gold = mat(0xffd23f, { rough: 0.3, metal: 0.8 });
  barrel.position.y = 0.7; const tube = cyl(0.55, 0.7, 1.8, red, 20); tube.rotation.z = -Math.PI / 2; tube.position.x = 0.4; barrel.add(tube);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 8, 20), gold); ring.rotation.y = Math.PI / 2; ring.position.x = 1.3; barrel.add(ring);
  barrel.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), mat(0x050505)), 1.32, 0, 0).rotateY(Math.PI / 2));
  root.add(barrel); root.add(at(cyl(0.7, 0.95, 0.5, mat(0x4b4f5c, { rough: 0.5, metal: 0.6 }), 16), 0, 0.25, 0));
  for (const s of [-1, 1]) { const w = cyl(0.4, 0.4, 0.15, gold, 14); w.rotation.x = Math.PI / 2; w.position.set(0, 0.4, s * 0.72); root.add(w); }
  return { root, barrel };
}
export function buildAnchor(): G {
  const g = new THREE.Group(); const m = mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 2), rough: 0.3 });
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 10, 24, Math.PI * 1.5), m), 0, 0, 0)); g.add(at(cyl(0.1, 0.1, 0.7, m, 8), 0.45, 0.35, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff8fa3'), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(2.4, 2.4, 1); g.add(glow); return g;
}
export function buildSpikes(w: number): G {
  const g = new THREE.Group(); const m = mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 1), rough: 0.35 }); const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) { const c = cone(0.28, 0.95, m, 8); c.position.set(-w / 2 + (i + 0.5) * (w / n), 0.42, ((i % 2) - 0.5) * 0.7); g.add(c); const c2 = cone(0.26, 0.85, m, 8); c2.position.set(-w / 2 + (i + 0.5) * (w / n), 0.38, ((i % 2) ? 0.7 : -0.7) * 0.5 + 0.4); g.add(c2); }
  return g;
}
export function buildFire(h: number): G {
  const g = new THREE.Group(); const m = mat(0xff7a1a, { emissive: 0xff5500, ei: 2.4, opacity: 0.9, rough: 0.2 });
  for (let i = 0; i < 3; i++) { const c = cone(0.5 - i * 0.12, h * (1 - i * 0.18), m, 10); c.position.y = (h * (1 - i * 0.18)) / 2; c.name = 'flame'; g.add(c); }
  g.add(at(cyl(0.45, 0.55, 0.3, mat(0x2c2f3a, { metal: 0.7, rough: 0.4 }), 10), 0, 0.1, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff8833'), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(4, 5, 1); glow.position.y = h / 2; g.add(glow); return g;
}
export function buildExitGate(): G {
  const g = new THREE.Group(); const red = mat(0xc1272d, { rough: 0.4 }), gold = mat(0xffd23f, { rough: 0.25, metal: 0.8, emissive: 0x664400, ei: 0.5 }), green = mat(0x2f9e44, { rough: 0.5 });
  g.add(at(box(2.8, 2.6, 2.6, red), 0, 1.3, 0)); g.add(at(box(0.5, 2.7, 2.7, gold), 0, 1.3, 0)); g.add(at(box(2.9, 0.5, 2.7, gold), 0, 1.3, 0)); g.add(at(box(3.0, 0.5, 2.8, green), 0, 2.7, 0));
  const bow = at(new THREE.Mesh(new THREE.TorusKnotGeometry(0.5, 0.17, 60, 8, 2, 3), gold), 0, 3.4, 0); bow.name = 'bow'; g.add(bow);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffe08a'), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(9, 9, 1); glow.position.y = 2; g.add(glow);
  for (const s of [-1, 1]) g.add(at(cyl(0.12, 0.14, 4.6, mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 3) }), 8), s * 2.6, 2.3, 0));
  g.add(at(box(5.4, 0.5, 0.4, mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 6) })), 0, 4.7, 0)); return g;
}
export function bouncePadMat() { return mat(0xffffff, { map: arrowTex(), emissive: 0xff2d7a, ei: 0.3, rough: 0.4 }); }
export function brittleMat() { return mat(0xffffff, { map: crackTex(0x8a6a45), rough: 0.9 }); }

const HERO_SCALE: Record<HeroId, number> = {} as Record<HeroId, number>;
export function buildHeroScale(id: HeroId): number {
  if (!HERO_SCALE[id]) { const r = buildHero(id); HERO_SCALE[id] = r.root.scale.x; }
  return HERO_SCALE[id];
}
