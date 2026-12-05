import * as THREE from 'three';
import { mat, glowTex } from './materials';
import type { HeroId } from '../sim/types';
import { buildToyHero } from './heroes3';

type G = THREE.Group;
export interface Extra { armL: G; armR: G; legL: G; legR: G; height: number; ball?: THREE.Object3D }

const sph = (r: number, m: THREE.Material, w = 28, h = 20) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m); o.castShadow = true; return o; };
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = true; return o; };
const cone = (r: number, h: number, m: THREE.Material, seg = 14) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); o.castShadow = true; return o; };
const box = (w: number, h: number, d: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
const cap = (r: number, len: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); o.castShadow = true; return o; };
const tor = (r: number, t: number, m: THREE.Material, arc = Math.PI * 2) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24, arc), m); o.castShadow = true; return o; };
const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => { o.position.set(x, y, z); return o; };
const sc = <T extends THREE.Object3D>(o: T, x: number, y = x, z = x): T => { o.scale.set(x, y, z); return o; };
const glow = (c: string, s: number, op = 0.5) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); g.scale.set(s, s, 1); return g; };
function limb(len: number, r: number, m: THREE.Material, x: number, y: number, z: number, endM?: THREE.Material): G {
  const g = new THREE.Group(); g.position.set(x, y, z); g.add(at(cap(r, Math.max(0.01, len - r * 2), m), 0, -len / 2, 0)); if (endM) g.add(at(sph(r * 1.25, endM, 12, 8), 0, -len + r * 0.4, 0)); return g;
}
function eyes(head: G, x: number, y: number, z: number, r: number, iris = 0x111111) {
  const w = mat(0xffffff, { rough: 0.3 }), k = mat(iris, { rough: 0.2 }), sh = mat(0xffffff, { emissive: 0xffffff, ei: 1.2 });
  for (const s of [-1, 1]) {
    head.add(at(sc(sph(r, w, 14, 10), 0.8, 1, 1), x, y, z * s)); head.add(at(sph(r * 0.55, k, 10, 8), x + r * 0.45, y, z * s)); head.add(at(sph(r * 0.2, sh, 6, 6), x + r * 0.85, y + r * 0.3, z * s - r * 0.15));
  }
}
function cheeks(head: G, x: number, y: number, z: number, r: number, c = 0xff8a8a) { const m = mat(c, { rough: 0.9, opacity: 0.55 }); for (const s of [-1, 1]) head.add(at(sc(sph(r, m, 8, 6), 0.35, 0.7, 1), x, y, z * s)); }
function smile(head: G, x: number, y: number, r: number, m: THREE.Material) { head.add(at(tor(r, r * 0.12, m, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), x, y, 0)); }

export function buildExtraHero(id: HeroId, body: G, head: G): Extra {
  const skin = mat(0xf2c6a0, { rough: 0.6 }), white = mat(0xf7f7f2, { rough: 0.9 }), black = mat(0x1b1b1f, { rough: 0.5 }), red = mat(0xd62839, { rough: 0.7 }), gold = mat(0xffd23f, { rough: 0.3, metal: 0.8 });
  let armL: G, armR: G, legL: G, legR: G, height = 1.8; let ball: THREE.Object3D | undefined;
  switch (id) {
    case 'crumb': { // gingerbread
      const ck = mat(0xb5733a, { rough: 0.9 }), ic = mat(0xffffff, { rough: 0.6 }), gum = [mat(0xff3b5c, { rough: 0.3 }), mat(0x2f9e44, { rough: 0.3 }), mat(0x4dabf7, { rough: 0.3 })];
      body.add(at(sc(sph(0.55, ck), 1, 1.15, 0.8), 0, 1.0, 0)); head.position.set(0, 1.85, 0); head.add(sph(0.42, ck)); eyes(head, 0.33, 0.08, 0.15, 0.07); cheeks(head, 0.38, -0.05, 0.22, 0.09); smile(head, 0.4, -0.12, 0.14, ic);
      for (let i = 0; i < 3; i++) body.add(at(sph(0.07, gum[i], 10, 8), 0.5, 1.3 - i * 0.28, 0));
      for (let i = 0; i < 8; i++) head.add(at(sph(0.055, ic, 8, 6), Math.cos(i * 0.785) * 0.38, 0.1 + Math.sin(i * 0.785) * 0.4, 0).rotateY(0)); // icing frill around the head
      body.add(at(tor(0.4, 0.04, ic), 0, 1.5, 0).rotateX(Math.PI / 2));
      armL = limb(0.6, 0.12, ck, 0, 1.3, 0.55, ic); armR = limb(0.6, 0.12, ck, 0, 1.3, -0.55, ic); legL = limb(0.55, 0.14, ck, 0, 0.55, 0.22, ic); legR = limb(0.55, 0.14, ck, 0, 0.55, -0.22, ic); height = 2.1; break;
    }
    case 'nutcracker': {
      const coat = mat(0xb5121b, { rough: 0.6 }), blue = mat(0x1f3c88, { rough: 0.6 }), wood = mat(0xd9a066, { rough: 0.5 });
      body.add(at(box(0.95, 1.0, 0.7, coat), 0, 1.0, 0)); body.add(at(box(1.0, 0.12, 0.74, gold), 0, 0.52, 0)); for (let i = 0; i < 4; i++) body.add(at(sph(0.06, gold, 8, 6), 0.37, 1.35 - i * 0.2, 0));
      head.position.set(0, 1.95, 0); head.add(box(0.62, 0.62, 0.6, wood)); head.add(at(box(0.5, 0.22, 0.58, white), 0.12, -0.38, 0)); head.add(at(box(0.08, 0.16, 0.5, black), 0.36, -0.3, 0)); eyes(head, 0.31, 0.08, 0.17, 0.09, 0x2a1a0a);
      head.add(at(sc(sph(0.14, white, 8, 6), 1.2, 0.5, 2), 0.32, -0.1, 0)); head.add(at(cyl(0.3, 0.34, 0.7, black), 0, 0.62, 0)); head.add(at(cyl(0.35, 0.35, 0.06, gold), 0, 0.32, 0)); head.add(at(sph(0.06, red, 8, 6), 0.3, 0.9, 0));
      for (const s of [-1, 1]) body.add(at(box(0.3, 0.1, 0.22, gold), 0, 1.5, s * 0.55));
      armL = limb(0.7, 0.13, coat, 0, 1.45, 0.62, white); armR = limb(0.7, 0.13, coat, 0, 1.45, -0.62, white); legL = limb(0.6, 0.16, white, 0, 0.55, 0.25, black); legR = limb(0.6, 0.16, white, 0, 0.55, -0.25, black); height = 2.55; break;
    }
    case 'waddles': { // penguin
      const org = mat(0xff8c1a, { rough: 0.5 });
      body.add(at(sc(sph(0.6, black), 1, 1.2, 0.95), 0, 0.95, 0)); body.add(at(sc(sph(0.5, white), 0.7, 1.1, 0.9), 0.22, 0.9, 0));
      head.position.set(0, 1.95, 0); head.add(sph(0.4, black)); head.add(at(sc(sph(0.3, white), 0.6, 0.9, 1), 0.14, -0.05, 0)); eyes(head, 0.3, 0.1, 0.15, 0.08); head.add(at(cone(0.09, 0.3, org, 10), 0.46, -0.06, 0).rotateZ(-Math.PI / 2)); cheeks(head, 0.34, -0.06, 0.25, 0.08);
      body.add(at(tor(0.4, 0.09, mat(0x2f9e44)), 0.03, 1.55, 0).rotateX(Math.PI / 2)); head.add(at(cone(0.3, 0.5, red, 14), -0.08, 0.5, 0).rotateZ(0.5)); head.add(at(sph(0.08, white, 8, 6), -0.34, 0.74, 0));
      armL = limb(0.7, 0.1, black, 0, 1.4, 0.58); armR = limb(0.7, 0.1, black, 0, 1.4, -0.58); for (const a of [armL, armR]) a.children[0].scale.set(1, 1, 0.5);
      legL = limb(0.3, 0.12, org, 0, 0.35, 0.22); legR = limb(0.3, 0.12, org, 0, 0.35, -0.22); for (const l of [legL, legR]) l.add(at(sc(sph(0.18, org, 10, 8), 1.6, 0.4, 1), 0.12, -0.3, 0)); height = 2.2; break;
    }
    case 'bruno': { // polar bear
      const fur = mat(0xfafcff, { rough: 1 }), nose = mat(0x151515, { rough: 0.3 }), scarf = mat(0x2f9e44);
      body.add(at(sc(sph(0.85, fur), 1.05, 1, 1), 0, 1.0, 0)); body.add(at(tor(0.55, 0.1, scarf), 0.1, 1.72, 0).rotateX(Math.PI / 2));
      head.position.set(0.1, 2.0, 0); head.add(sph(0.5, fur)); head.add(at(sc(sph(0.28, fur), 1.1, 0.8, 1), 0.42, -0.14, 0)); head.add(at(sph(0.09, nose, 10, 8), 0.68, -0.05, 0)); eyes(head, 0.36, 0.14, 0.2, 0.07); cheeks(head, 0.4, -0.05, 0.3, 0.08, 0xffb3b3);
      for (const s of [-1, 1]) { head.add(at(sph(0.15, fur, 12, 8), -0.1, 0.42, s * 0.34)); head.add(at(sph(0.08, mat(0xffc0c0), 8, 6), -0.04, 0.42, s * 0.34)); }
      armL = limb(0.8, 0.2, fur, 0, 1.45, 0.85, fur); armR = limb(0.8, 0.2, fur, 0, 1.45, -0.85, fur); legL = limb(0.6, 0.22, fur, 0, 0.6, 0.38, fur); legR = limb(0.6, 0.22, fur, 0, 0.6, -0.38, fur);
      for (const l of [legL, legR, armL, armR]) for (const z of [-1, 0, 1]) l.add(at(cone(0.03, 0.08, nose, 5), 0.12, l === armL || l === armR ? -0.85 : -0.65, z * 0.07).rotateZ(-Math.PI / 2)); height = 2.7; break;
    }
    case 'halo': { // angel
      const robe = mat(0xffffff, { rough: 0.7, emissive: 0xfff3c0, ei: 0.12 }), hair = mat(0xffd966, { rough: 0.6 }), halo = mat(0xffe27a, { rough: 0.2, metal: 0.6, emissive: 0xffd23f, ei: 1.4 }), wing = mat(0xffffff, { rough: 0.5, emissive: 0xdff0ff, ei: 0.2 });
      body.add(at(cone(0.6, 1.3, robe, 22), 0, 0.85, 0)); body.add(at(tor(0.42, 0.05, gold), 0, 1.35, 0).rotateX(Math.PI / 2));
      head.position.set(0, 1.85, 0); head.add(sph(0.38, skin)); eyes(head, 0.3, 0.05, 0.14, 0.075, 0x3a6ea5); cheeks(head, 0.34, -0.08, 0.2, 0.08); smile(head, 0.36, -0.15, 0.1, mat(0xc0504d));
      head.add(at(sc(sph(0.4, hair, 18, 12), 1, 0.7, 1.02), -0.06, 0.15, 0)); for (let i = 0; i < 5; i++) head.add(at(sph(0.09, hair, 8, 6), 0.3, 0.18 - Math.abs(i - 2) * 0.03, (i - 2) * 0.12)); head.add(at(tor(0.26, 0.04, halo), 0, 0.72, 0).rotateX(Math.PI / 2)); head.add(at(glow('#ffe27a', 1.1, 0.5), 0, 0.72, 0));
      for (const s of [-1, 1]) { const w = at(sc(sph(0.5, wing, 16, 10), 0.18, 1.1, 0.7), -0.5, 1.25, s * 0.55); w.rotation.x = s * 0.5; body.add(w); const w2 = at(sc(sph(0.4, wing, 16, 10), 0.15, 0.8, 0.6), -0.45, 0.95, s * 0.6); w2.rotation.x = s * 0.8; body.add(w2); }
      armL = limb(0.6, 0.1, robe, 0, 1.3, 0.5, skin); armR = limb(0.6, 0.1, robe, 0, 1.3, -0.5, skin); legL = limb(0.3, 0.1, skin, 0, 0.3, 0.16, white); legR = limb(0.3, 0.1, skin, 0, 0.3, -0.16, white); body.add(at(glow('#fff3c0', 3, 0.28), -0.1, 1.1, 0)); height = 2.4; break;
    }
    case 'cinder': { // imp
      const skinR = mat(0xc4283c, { rough: 0.6 }), horn = mat(0x2a1a1a, { rough: 0.4 }), ember = mat(0xff7a1a, { rough: 0.3, emissive: 0xff5a00, ei: 1.3 });
      body.add(at(sc(sph(0.5, skinR), 1, 1.1, 0.9), 0, 0.9, 0)); body.add(at(sc(sph(0.35, mat(0xe86a5a)), 0.6, 1, 0.9), 0.2, 0.85, 0));
      head.position.set(0, 1.7, 0); head.add(sph(0.4, skinR)); eyes(head, 0.32, 0.08, 0.15, 0.09, 0xffc400); head.add(at(tor(0.17, 0.025, black, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), 0.4, -0.12, 0));
      for (const s of [-1, 1]) { head.add(at(cone(0.09, 0.45, horn, 8), -0.05, 0.42, s * 0.2).rotateX(s * -0.35)); head.add(at(sc(cone(0.14, 0.5, skinR, 8), 1, 1, 0.4), -0.05, 0.12, s * 0.45).rotateX(s * -1.2)); for (let i = 0; i < 2; i++) head.add(at(sph(0.03, white, 6, 4), 0.37, -0.12, s * (0.08 + i * 0.07))); }
      const tail = new THREE.Group(); for (let i = 0; i < 6; i++) tail.add(at(sph(0.07 - i * 0.004, skinR, 8, 6), -0.5 - i * 0.12, 0.5 + Math.sin(i * 0.6) * 0.25, 0)); tail.add(at(cone(0.12, 0.25, skinR, 3), -1.25, 0.9, 0).rotateZ(Math.PI / 2 + 0.8)); body.add(tail);
      body.add(at(glow('#ff6a00', 1.8, 0.28), 0, 0.9, 0)); head.add(at(sph(0.05, ember, 8, 6), -0.05, 0.62, 0));
      armL = limb(0.6, 0.1, skinR, 0, 1.15, 0.5, horn); armR = limb(0.6, 0.1, skinR, 0, 1.15, -0.5, horn); legL = limb(0.5, 0.11, skinR, 0, 0.5, 0.2, horn); legR = limb(0.5, 0.11, skinR, 0, 0.5, -0.2, horn); height = 2.1; break;
    }
    case 'tintin': { // toy soldier
      const blue = mat(0x1f4aa8, { rough: 0.5 }), redM = mat(0xd62839, { rough: 0.5 }), pink = mat(0xf0b8a0, { rough: 0.5 });
      body.add(at(box(0.9, 1.05, 0.65, blue), 0, 1.0, 0)); for (const s of [-1, 1]) body.add(at(box(0.08, 1.2, 0.04, white), 0.1, 1.05, s * 0.0 + 0.33).rotateZ(s * 0.5)); body.add(at(box(1.0, 0.12, 0.7, black), 0, 0.55, 0)); body.add(at(box(0.14, 0.12, 0.04, gold), 0.5, 0.55, 0));
      for (let i = 0; i < 3; i++) body.add(at(sph(0.05, gold, 8, 6), 0.34, 1.35 - i * 0.2, 0.15));
      body.add(at(cyl(0.2, 0.2, 0.3, redM, 18), -0.2, 0.9, 0.5).rotateX(Math.PI / 2)); body.add(at(cyl(0.2, 0.2, 0.02, white, 18), -0.2, 0.9, 0.66).rotateX(Math.PI / 2));
      head.position.set(0, 1.95, 0); head.add(sph(0.36, pink)); eyes(head, 0.29, 0.05, 0.13, 0.07); cheeks(head, 0.33, -0.08, 0.2, 0.09, 0xe8505a); head.add(at(sc(sph(0.1, black, 8, 6), 1.4, 0.4, 2.6), 0.33, -0.17, 0));
      head.add(at(cyl(0.3, 0.34, 0.6, redM), 0, 0.55, 0)); head.add(at(cyl(0.35, 0.35, 0.05, black), 0, 0.28, 0)); head.add(at(cyl(0.3, 0.3, 0.05, gold), 0, 0.83, 0)); head.add(at(sph(0.08, white, 8, 6), 0.02, 0.92, 0)); head.add(at(cyl(0.05, 0.05, 0.1, gold), 0.3, 0.6, 0).rotateZ(Math.PI / 2));
      armL = limb(0.7, 0.12, blue, 0, 1.45, 0.58, white); armR = limb(0.7, 0.12, blue, 0, 1.45, -0.58, white); legL = limb(0.6, 0.15, white, 0, 0.55, 0.24, black); legR = limb(0.6, 0.15, white, 0, 0.55, -0.24, black); height = 2.5; break;
    }
    case 'flurry': { // snow fairy
      const dress = mat(0xbfe9ff, { rough: 0.4, emissive: 0x9ad0ff, ei: 0.25 }), hair = mat(0xe8f2ff, { rough: 0.5 }), wing = mat(0xdff4ff, { rough: 0.2, opacity: 0.6, emissive: 0xaadfff, ei: 0.5 }), star = mat(0xfff0a0, { rough: 0.2, emissive: 0xffe066, ei: 1.5 });
      body.add(at(cone(0.5, 1.0, dress, 20), 0, 0.85, 0)); body.add(at(tor(0.3, 0.04, white), 0, 1.3, 0).rotateX(Math.PI / 2));
      head.position.set(0, 1.65, 0); head.add(sph(0.33, skin)); eyes(head, 0.26, 0.05, 0.12, 0.07, 0x4a6aa5); cheeks(head, 0.3, -0.08, 0.17, 0.07); smile(head, 0.32, -0.13, 0.09, mat(0xc0504d));
      head.add(at(sc(sph(0.36, hair, 18, 12), 1, 0.75, 1.02), -0.05, 0.12, 0)); head.add(at(tor(0.22, 0.03, mat(0xdfe8ff, { rough: 0.2, metal: 0.8 })), 0, 0.3, 0).rotateX(Math.PI / 2)); head.add(at(cone(0.06, 0.2, star, 5), 0.0, 0.5, 0)); head.add(at(glow('#aadfff', 1.2, 0.5), 0, 0.3, 0));
      for (const s of [-1, 1]) { const w = at(sc(sph(0.55, wing, 16, 10), 0.08, 1.1, 0.8), -0.4, 1.2, s * 0.5); w.rotation.x = s * 0.55; body.add(w); const w2 = at(sc(sph(0.4, wing, 16, 10), 0.07, 0.75, 0.7), -0.38, 0.9, s * 0.55); w2.rotation.x = s * 0.9; body.add(w2); }
      armL = limb(0.55, 0.08, skin, 0, 1.2, 0.4, skin); armR = limb(0.55, 0.08, skin, 0, 1.2, -0.4, skin); armL.add(at(cyl(0.015, 0.015, 0.6, mat(0xdfe8ff, { metal: 0.8, rough: 0.2 }), 6), 0.15, -0.55, 0).rotateZ(0.3), at(cone(0.09, 0.14, star, 5), 0.3, -0.85, 0));
      legL = limb(0.4, 0.07, skin, 0, 0.4, 0.15, white); legR = limb(0.4, 0.07, skin, 0, 0.4, -0.15, white); body.add(at(glow('#ffffff', 2.4, 0.3), 0, 1.0, 0)); height = 2.0; break;
    }
    case 'shelfie': { // elf on the shelf
      const felt = mat(0xd62839, { rough: 1 }), face = mat(0xfbeee0, { rough: 0.8 }), pale = mat(0xf2f2ee, { rough: 1 });
      body.add(at(sc(sph(0.45, felt), 1, 1.2, 0.9), 0, 0.85, 0)); body.add(at(tor(0.32, 0.07, white), 0, 1.3, 0).rotateX(Math.PI / 2)); for (let i = 0; i < 3; i++) body.add(at(sph(0.04, white, 6, 6), 0.4, 1.0 - i * 0.2, 0));
      head.position.set(0, 1.65, 0); head.add(sph(0.42, face)); eyes(head, 0.34, 0.06, 0.17, 0.1, 0x2a2a2a); cheeks(head, 0.4, -0.1, 0.24, 0.1, 0xff9a9a); head.add(at(sc(sph(0.05, mat(0xe86a6a), 6, 6), 1, 1, 1), 0.42, -0.04, 0)); smile(head, 0.4, -0.18, 0.12, mat(0xc0504d));
      head.add(at(cone(0.42, 0.9, felt, 18), -0.1, 0.62, 0).rotateZ(0.5)); head.add(at(sph(0.11, white, 10, 8), -0.52, 0.98, 0)); head.add(at(tor(0.4, 0.07, white), 0, 0.27, 0).rotateX(Math.PI / 2));
      for (const s of [-1, 1]) head.add(at(sc(cone(0.1, 0.4, face, 8), 1, 1, 0.5), 0, 0.05, s * 0.5).rotateX(s * -1.2));
      armL = limb(0.6, 0.09, felt, 0, 1.15, 0.45, pale); armR = limb(0.6, 0.09, felt, 0, 1.15, -0.45, pale); legL = limb(0.5, 0.1, pale, 0, 0.45, 0.18, felt); legR = limb(0.5, 0.1, pale, 0, 0.45, -0.18, felt); height = 1.9; break;
    }
    case 'yule': { // straw goat
      const straw = mat(0xe3b94a, { rough: 1 }), dark = mat(0x4a3a20, { rough: 0.8 }), ribbon = mat(0xd62839, { rough: 0.5 });
      body.add(at(sc(sph(0.65, straw), 1.15, 1, 0.9), 0, 0.95, 0)); for (let i = 0; i < 14; i++) { const a = i * 0.55; body.add(at(cone(0.04, 0.35, straw, 5), Math.cos(a) * 0.55, 0.95 + Math.sin(a) * 0.55, (i % 3 - 1) * 0.3).rotateZ(a - Math.PI / 2)); }
      body.add(at(tor(0.55, 0.06, ribbon), 0.15, 1.45, 0).rotateX(Math.PI / 2 - 0.2)); body.add(at(sph(0.1, ribbon, 8, 6), 0.4, 1.55, 0.05));
      head.position.set(0.2, 1.85, 0); head.add(sc(sph(0.38, straw), 1.1, 1, 0.95)); head.add(at(sc(sph(0.22, straw), 1.2, 0.9, 0.9), 0.38, -0.12, 0)); head.add(at(sph(0.06, dark, 8, 6), 0.62, -0.08, 0)); eyes(head, 0.3, 0.12, 0.17, 0.08, 0x2a1a0a); head.add(at(cone(0.08, 0.35, straw, 8), 0.45, -0.38, 0).rotateZ(Math.PI));
      for (const s of [-1, 1]) { const h = new THREE.Group(); h.add(at(cone(0.09, 0.5, dark, 8), 0, 0.2, 0), at(cone(0.07, 0.35, dark, 8), 0.12, 0.5, 0).rotateZ(-0.7)); h.position.set(-0.05, 0.25, s * 0.2); h.rotation.x = s * 0.4; head.add(h); head.add(at(sc(sph(0.12, straw, 8, 6), 1.2, 0.5, 0.7), -0.15, 0.1, s * 0.4)); }
      armL = limb(0.7, 0.09, straw, 0, 1.2, 0.55, dark); armR = limb(0.7, 0.09, straw, 0, 1.2, -0.55, dark); legL = limb(0.65, 0.11, straw, 0, 0.65, 0.25, dark); legR = limb(0.65, 0.11, straw, 0, 0.65, -0.25, dark); body.add(at(cone(0.1, 0.3, straw, 6), -0.7, 0.9, 0).rotateZ(Math.PI / 2 + 0.3)); height = 2.4; break;
    }
    default: return buildToyHero(id, body, head);
  }
  return { armL, armR, legL, legR, height, ball };
}
