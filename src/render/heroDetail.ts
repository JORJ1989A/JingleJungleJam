import * as THREE from 'three';
import { mat, glowTex } from './materials';
import type { HeroId } from '../sim/types';

type G = THREE.Group;
export interface Parts { body: G; head: G; armL: G; armR: G; legL: G; legR: G; }

const sph = (r: number, m: THREE.Material, w = 16, h = 12) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m); o.castShadow = true; return o; };
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = true; return o; };
const cone = (r: number, h: number, m: THREE.Material, seg = 10) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); o.castShadow = true; return o; };
const box = (w: number, h: number, d: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
const tor = (r: number, t: number, m: THREE.Material, arc = Math.PI * 2) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24, arc), m); o.castShadow = true; return o; };
const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => { o.position.set(x, y, z); return o; };
const sc = <T extends THREE.Object3D>(o: T, x: number, y = x, z = x): T => { o.scale.set(x, y, z); return o; };
const flat = <T extends THREE.Object3D>(o: T): T => { o.rotation.x = Math.PI / 2; return o; };
const glow = (c: string, s: number, op = 0.5) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); g.scale.set(s, s, 1); return g; };

/** Adds the shared face details: eyebrows, cheek blush and eye sparkles (improvements 1-3). */
function face(h: G, brow: THREE.Material, ex: number, ey: number, ez: number, r: number, blush = 0xff9a9a) {
  const pink = mat(blush, { rough: 0.9, opacity: 0.55 }), shine = mat(0xffffff, { emissive: 0xffffff, ei: 1.2 });
  for (const s of [-1, 1]) {
    h.add(at(box(r * 0.5, r * 0.35, r * 1.8, brow), ex - 0.02, ey + r * 1.6, ez * s).rotateX(s * 0.2));
    h.add(at(sc(sph(r * 1.1, pink, 8, 6), 0.35, 0.7, 1), ex + 0.03, ey - r * 2.2, ez * s * 1.3));
    h.add(at(sph(r * 0.22, shine, 6, 6), ex + r * 0.85, ey + r * 0.35, ez * s - r * 0.15));
  }
}

export function detailHero(id: HeroId, P: Parts) {
  const { body, head, armL, armR, legL, legR } = P;
  const gold = mat(0xffd23f, { rough: 0.3, metal: 0.8 }), white = mat(0xffffff, { rough: 1 }), black = mat(0x1b1b1f, { rough: 0.5 }), red = mat(0xd62839, { rough: 0.7 });
  const both = (f: (g: G, s: number) => void) => { f(armL, 1); f(armR, -1); };
  const feet = (f: (g: G, s: number) => void) => { f(legL, 1); f(legR, -1); };
  switch (id) {
    case 'frosty': {
      const wood = mat(0x6b4423), coal = mat(0x151515, { rough: 0.4 }), scarf = mat(0xe03131), snow = mat(0xf4fbff, { rough: 0.85 });
      face(head, coal, 0.26, 0.08, 0.14, 0.07, 0xff8a9a);
      both((a, s) => { for (let i = -1; i <= 1; i++) a.add(at(cyl(0.012, 0.018, 0.2, wood, 5), 0.05, -0.82, i * 0.05).rotateZ(0.5 + i * 0.1).rotateX(i * 0.5)); }); // 4,5 twig fingers
      for (let i = 0; i < 3; i++) head.add(at(tor(0.055 - i * 0.012, 0.008, mat(0xd45a00)), 0.4 + i * 0.1, -0.02, 0).rotateY(Math.PI / 2)); // 6 carrot ridges
      head.add(at(box(0.07, 0.07, 0.05, gold), 0.225, 0.37, 0)); // 7 hat buckle
      head.add(at(sc(sph(0.07, mat(0x2f9e44), 6, 6), 1, 0.3, 1.6), 0.0, 0.43, 0.2), at(sph(0.035, red, 6, 6), 0.02, 0.46, 0.2), at(sph(0.035, red, 6, 6), -0.03, 0.46, 0.25)); // 8 holly
      body.add(at(sph(0.01, scarf), 0, 0, 0)); body.add(at(box(0.12, 0.45, 0.1, scarf), 0.05, 1.5, 0.36).rotateX(0.2)); // 9 2nd scarf tail
      for (const y of [1.74, 1.82]) body.add(at(tor(0.405, 0.025, white), 0, y, 0).rotateX(Math.PI / 2)); // 10 scarf stripes
      for (let i = 0; i < 4; i++) body.add(at(box(0.02, 0.1, 0.02, scarf), -0.28 + i * 0.03, 1.27, 0.3)); // 11 fringe
      for (let i = 0; i < 6; i++) body.add(at(sph(0.07 + (i % 3) * 0.02, snow, 8, 6), Math.cos(i * 1.05) * 0.55, 0.2, Math.sin(i * 1.05) * 0.55)); // 12 snow lumps
      for (let i = 0; i < 3; i++) body.add(at(sph(0.025, white, 6, 6), 0.46 - i * 0.02 - 0.0, 1.24 - i * 0.28 + 0.03, 0.16)); // 13 button shine
      feet((l, s) => l.add(at(sc(sph(0.22, snow, 10, 8), 1.3, 0.5, 1), 0.05, -0.28, 0))); // 14 snow feet
      head.add(at(glow('#bfe9ff', 1.6, 0.25), -0.1, 0.1, 0)); // 15 frost halo
      for (let i = 0; i < 3; i++) body.add(at(glow('#ffffff', 0.25, 0.8), Math.cos(i * 2.1) * 0.5, 0.9 + i * 0.3, Math.sin(i * 2.1) * 0.5)); // 16 sparkles
      break;
    }
    case 'elf': {
      const green = mat(0x2f9e44, { rough: 0.8 }), orange = mat(0xd9731a, { rough: 0.9 }), brown = mat(0x6b4423);
      face(head, orange, 0.28, 0.05, 0.14, 0.08);
      head.add(at(tor(0.2, 0.04, white), -0.05, 0.62, 0).rotateZ(0.4 + Math.PI / 2).rotateX(0)); // 4 hat band
      head.add(at(sph(0.06, gold, 8, 6), 0.2, 0.42, 0)); // 5 hat badge
      head.add(at(sph(0.05, gold, 8, 6), -0.5, 0.98, 0.0)); // 6 second bell
      feet((l) => l.add(at(cone(0.08, 0.25, brown, 8), 0.2, -0.52, 0).rotateZ(-Math.PI / 2 + 0.6))); // 7 curled toes
      body.add(at(box(0.14, 0.12, 0.06, gold), 0.5, 0.62, 0)); // 8 buckle
      for (let i = 0; i < 8; i++) body.add(at(cone(0.06, 0.12, white, 4), Math.cos(i * 0.785) * 0.28, 1.3, Math.sin(i * 0.785) * 0.28).rotateZ(Math.PI)); // 9 zigzag collar
      for (let i = 0; i < 12; i++) body.add(at(sph(0.07, green, 6, 6), Math.cos(i * 0.5236) * 0.5, 0.47, Math.sin(i * 0.5236) * 0.5)); // 10 scalloped hem
      for (let i = 0; i < 3; i++) body.add(at(sph(0.03, red, 6, 6), 0.4 - i * 0.04, 1.1 - i * 0.2, 0)); // 11 buttons
      both((a) => a.add(at(tor(0.12, 0.03, white), 0, -0.5, 0).rotateX(Math.PI / 2))); // 12 cuffs
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) head.add(at(sph(0.012, mat(0xb3562f), 4, 4), 0.34, -0.05 + (i % 2) * 0.03, s * (0.14 + i * 0.03))); // 13 freckles
      for (const s of [-1, 1]) head.add(at(sph(0.035, gold, 6, 6), 0, -0.02, s * 0.6)); // 14 earrings
      for (const s of [-1, 1]) head.add(at(sc(sph(0.12, orange, 8, 6), 1, 0.7, 0.9), -0.05, 0.22, s * 0.28)); // 15 hair tufts
      head.add(at(glow('#ffe9a0', 0.9, 0.35), -0.4, 0.9, 0)); // 16 bell glow
      break;
    }
    case 'reindeer': {
      const brown = mat(0x9b6a3c, { rough: 0.8 }), light = mat(0xe8cfa6, { rough: 0.8 }), ant = mat(0x6b4a2b, { rough: 0.7 }), pink = mat(0xe89a8a);
      face(head, mat(0x5a3a1d), 0.28, 0.12, 0.17, 0.08);
      for (const s of [-1, 1]) {
        head.add(at(sc(sph(0.07, pink, 6, 6), 0.4, 1.2, 0.6), -0.11, 0.28, s * 0.3)); // 4 inner ears
        head.add(at(cone(0.03, 0.15, ant, 5), 0.1, 0.8, s * 0.27).rotateZ(-0.4)); // 5 extra tine
        head.add(at(sph(0.04, light, 6, 6), 0.25, 0.86, s * 0.2)); // 6 velvet tips
        head.add(at(sph(0.015, black, 4, 4), 0.72, -0.1, s * 0.05)); // 7 nostrils
      }
      body.add(at(sc(sph(0.28, light, 10, 8), 0.8, 1, 1), 0.4, 1.25, 0)); // 8 chest fur
      feet((l) => { l.add(at(cyl(0.12, 0.14, 0.12, black), 0, -0.68, 0)); l.add(at(tor(0.13, 0.03, white), 0, -0.55, 0).rotateX(Math.PI / 2)); }); // 9 hooves 10 fetlocks
      body.add(at(tor(0.55, 0.035, red), 0, 1.0, 0).rotateX(Math.PI / 2 - 0.2)); // 11 harness
      for (let i = 0; i < 3; i++) body.add(at(sph(0.06, gold, 8, 6), 0.55, 0.75 + i * 0.12, (i - 1) * 0.2)); // 12 bells
      body.add(at(box(0.5, 0.05, 0.8, mat(0xc21d33)), -0.2, 1.5, 0)); // 13 saddle blanket
      for (let i = 0; i < 4; i++) body.add(at(sc(sph(0.08, light, 6, 6), 1, 1, 0.3), -0.3 - (i % 2) * 0.1, 0.9 + i * 0.12, 0.45 * (i % 2 ? 1 : -1))); // 14 spots
      body.add(at(sph(0.12, white, 8, 6), -0.62, 0.8, 0)); // 15 fluffy tail
      head.add(at(glow('#ff3030', 0.9, 0.7), 0.62, -0.05, 0)); // 16 nose glow
      break;
    }
    case 'mallsanta': {
      const fur = mat(0xe9e9e4, { rough: 1 }), cheap = mat(0xc4262e, { rough: 0.95 });
      face(head, mat(0xdddddd), 0.28, 0.06, 0.14, 0.08);
      for (const s of [-1, 1]) head.add(at(tor(0.07, 0.01, gold), 0.36, 0.06, s * 0.14)); // 4 glasses
      head.add(at(cyl(0.01, 0.01, 0.1, gold, 4), 0.38, 0.07, 0).rotateX(Math.PI / 2)); // 5 bridge
      head.add(at(cyl(0.008, 0.008, 0.5, black, 4), 0, 0.0, 0.36).rotateZ(0)); // 6 elastic strap
      body.add(at(box(0.14, 0.05, 0.14, white), 0.58, 1.32, 0.18)); // 7 badge
      for (let i = 0; i < 3; i++) body.add(at(sph(0.04, mat([0xffd23f, 0x2f9e44, 0x4dabf7][i]), 6, 6), 0.55, 1.2 - i * 0.2, 0.1 * (i - 1))); // 8 mismatched buttons
      head.add(at(box(0.1, 0.06, 0.02, white), -0.4, 0.62, 0.12)); // 9 price tag
      for (let i = 0; i < 8; i++) body.add(at(box(0.04, 0.03, 0.03, gold), Math.cos(i * 0.785) * 0.59, 0.85, Math.sin(i * 0.785) * 0.59)); // 10 sequin belt
      both((a) => a.add(at(tor(0.14, 0.04, fur), 0, -0.5, 0).rotateX(Math.PI / 2))); // 11 fur cuffs
      feet((l) => l.add(at(box(0.04, 0.08, 0.08, gold), 0.14, -0.35, 0))); // 12 boot buckles
      body.add(at(box(0.08, 0.14, 0.02, white), 0.4, 1.0, 0.45).rotateY(0.6)); // 13 lanyard card
      head.add(at(sc(sph(0.14, fur, 8, 6), 1.2, 0.5, 1.6), 0.36, 0.02, 0)); // 14 mustache
      for (const s of [-1, 1]) head.add(at(sc(sph(0.06, fur, 6, 6), 1, 0.4, 1.4), 0.3, 0.18, s * 0.14)); // 15 bushy brows
      body.add(at(sph(0.06, cheap, 6, 6), 0.1, 1.6, 0)); // 16 neck bow-tie knot
      break;
    }
    case 'realsanta': {
      const coat = mat(0xb5651d), fur = mat(0xffffff, { rough: 1 });
      face(head, fur, 0.3, 0.06, 0.14, 0.075);
      body.add(at(tor(0.2, 0.02, gold), 0.5, 0.95, 0.0).rotateY(Math.PI / 2)); // 4 buckle ring
      for (let i = 0; i < 3; i++) body.add(at(sph(0.05, gold, 8, 6), 0.6, 1.2 - i * 0.2, 0.0)); // 5 coat buttons
      body.add(at(tor(0.66, 0.025, gold), 0, 0.64, 0).rotateX(Math.PI / 2)); // 6 hem embroidery
      both((a) => a.add(at(tor(0.17, 0.05, fur), 0, -0.6, 0).rotateX(Math.PI / 2))); // 7 fur cuffs
      feet((l) => { l.add(at(tor(0.18, 0.05, fur), 0, -0.4, 0).rotateX(Math.PI / 2)); l.add(at(box(0.05, 0.1, 0.1, gold), 0.17, -0.42, 0)); }); // 8 boot fur 9 boot buckle
      head.add(at(sc(sph(0.14, fur, 8, 6), 1.2, 0.5, 1.7), 0.34, 0.0, 0)); // 10 mustache
      for (const s of [-1, 1]) head.add(at(tor(0.06, 0.008, gold), 0.36, 0.06, s * 0.14)); // 11 spectacles
      head.add(at(sph(0.04, gold, 8, 6), -0.15, 0.58, 0.2)); // 12 hat star
      head.add(at(glow('#ffffff', 0.5, 0.3), -0.45, 0.88, 0)); // 13 pompom glow
      body.add(at(tor(0.2, 0.025, mat(0xc2a060)), -0.55, 1.7, 0).rotateX(Math.PI / 2)); // 14 sack rope
      for (let i = 0; i < 3; i++) body.add(at(i === 1 ? sph(0.1, mat(0x4dabf7), 8, 6) : box(0.14, 0.14, 0.14, mat([0xff2b2b, 0, 0x2f9e44][i])), -0.55 + (i - 1) * 0.12, 1.85, (i - 1) * 0.1)); // 15 toys
      body.add(at(glow('#ffd23f', 2.6, 0.18), 0, 0.15, 0)); // 16 golden aura
      break;
    }
    case 'fatman': {
      const sweater = mat(0xe8e8e8, { rough: 0.95 }), jeans = mat(0x3a5f9e, { rough: 0.9 }), dark = mat(0x3a2a1d);
      face(head, dark, 0.32, 0.06, 0.15, 0.08);
      body.add(at(tor(0.4, 0.07, sweater), 0, 1.7, 0).rotateX(Math.PI / 2)); // 4 collar
      both((a) => a.add(at(tor(0.17, 0.04, sweater), 0, -0.55, 0).rotateX(Math.PI / 2))); // 5 cuffs
      body.add(at(tor(0.8, 0.05, mat(0xcfcfcf)), 0, 0.42, 0).rotateX(Math.PI / 2)); // 6 hem rib
      body.add(at(box(0.18, 0.14, 0.04, gold), 0.0, 0.82, 0.72)); // 7 buckle
      for (const s of [-1, 1]) body.add(at(box(0.07, 0.9, 0.04, mat(0x2b2b30)), 0.3, 1.1, s * 0.5).rotateX(-s * 0.4)); // 8 suspenders
      head.add(at(sc(sph(0.3, mat(0xf2c6a0), 10, 8), 0.8, 0.5, 1), 0.12, -0.3, 0)); // 9 double chin
      head.add(at(sc(sph(0.2, dark, 8, 6), 0.7, 0.5, 1), 0.28, -0.22, 0).rotateZ(0)); // 10 stubble
      for (const s of [-1, 1]) head.add(at(sph(0.07, dark, 6, 6), -0.1, 0.1, s * 0.37)); // 11 side tufts
      for (const s of [-1, 1]) head.add(at(tor(0.07, 0.01, black), 0.4, 0.07, s * 0.15)); // 12 glasses
      feet((l) => { l.add(at(box(0.5, 0.06, 0.28, white), 0.08, -0.55, 0)); l.add(at(box(0.04, 0.06, 0.16, white), 0.22, -0.4, 0)); }); // 13 sneaker soles 14 laces
      feet((l) => l.add(at(box(0.18, 0.18, 0.04, mat(0x2f4c80)), 0.22, -0.28, 0))); // 15 knee patches
      body.add(at(sph(0.06, gold, 8, 6), 0.0, 1.55, 0.7)); // 16 jingle pin
      break;
    }
  }
}
