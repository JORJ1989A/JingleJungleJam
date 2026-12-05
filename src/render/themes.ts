import * as THREE from 'three';
import { mat, stripeTex, skyTex, noiseTex, glowTex } from './materials';
import { Rng } from '../sim/rng';
import type { ThemeId } from '../sim/types';

export interface ThemeCfg {
  sky: [number, number, number]; fog: number; fogNear: number; fogFar: number;
  hemi: [number, number, number]; sun: [number, number]; sunDir: [number, number, number];
  side: number; top: number; topAccent: number; abyss: number; bloom: number; exposure: number;
  particle: { color: number; size: number; vy: number; vx: number; count: number; additive: boolean };
  build: (g: THREE.Group, width: number, rng: Rng, animated: ((t: number) => void)[]) => void;
  topProp: (rng: Rng) => THREE.Object3D | null;
}

const sph = (r: number, m: THREE.Material, w = 12, h = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
const cyl = (rt: number, rb: number, h: number, m: THREE.Material, s = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);
const cone = (r: number, h: number, m: THREE.Material, s = 10) => new THREE.Mesh(new THREE.ConeGeometry(r, h, s), m);
const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const P = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
export const detail = { mult: 1, clay: false };
export function setDetail(n: number) { detail.mult = n; }
function scatter(g: THREE.Group, rng: Rng, x0: number, x1: number, step0: number, fn: (x: number, i: number) => THREE.Object3D | null) {
  const step = step0 >= 70 ? step0 : Math.max(0.35, step0 / detail.mult); // sparse foreground framing is never multiplied so it cannot block the camera
   let i = 0; for (let x = x0; x < x1; x += step * rng.range(0.7, 1.3), i++) { const o = fn(x, i); if (o) { const w = Math.sin(x * 12.9898 + i * 78.233) * 43758.5453, f = w - Math.floor(w), f2 = Math.abs(Math.sin(f * 91.7)); const k = detail.clay ? 2.6 : 1; o.rotation.z += (f - 0.5) * 0.1 * k; o.scale.x *= 1 + (f2 - 0.5) * 0.16 * k; o.scale.y *= 1 + (f - 0.5) * 0.2 * k; g.add(o); } }
}
const pastel = [0xff8fb3, 0xffd166, 0x8de1c0, 0x9ad0ff, 0xc3a6ff, 0xff9f7a];
const stripe = (a: number, b: number, rep = 2) => mat(0xffffff, { map: stripeTex(a, b, rep), rough: 0.35 });
const snowM = mat(0xf4fbff, { rough: 0.9 });
const pineSnow = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.9, flatShading: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

function pine(rng: Rng, scale: number, col = 0x1f7a4d) {
  const g = new THREE.Group(), m = mat(col, { rough: 0.9, flat: true });
  for (let i = 0; i < 4; i++) {
    const R = 1.6 - i * 0.28, H = 1.9, y0 = 1.6 + i * 1.15; const c = cone(R, H, m, 7); c.position.y = y0; g.add(c);
    // snow stays on the very top only: a cap on every tier showed as a white band under the tier above
    if (i === 3) { const cap = H * 0.3; const s = cone(R * 0.3 * 1.05, cap, pineSnow, 7); s.position.y = y0 + H / 2 - cap / 2 + 0.02; g.add(s); } // only the top tier shows a snow tip; lower tiers keep clean green edges
  }
  g.add(P(cyl(0.25, 0.3, 1.4, mat(0x5a3a1d), 6), 0, 0.7, 0)); g.scale.setScalar(scale * rng.range(0.85, 1.15)); return g;
}
function candyCane(h: number, a = 0xe8283c) {
  const g = new THREE.Group(), m = stripe(a, 0xffffff, Math.ceil(h / 2));
  g.add(P(cyl(0.45, 0.45, h, m, 10), 0, h / 2, 0)); const t = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.45, 8, 16, Math.PI), stripe(a, 0xffffff, 3)); t.position.set(-1.1, h, 0); g.add(t); return g;
}
function lollipop(rng: Rng) {
  const g = new THREE.Group(); g.add(P(cyl(0.1, 0.1, 3.2, mat(0xffffff), 6), 0, 1.6, 0));
  const d = cyl(1.1, 1.1, 0.3, stripe(rng.pick(pastel), 0xffffff, 3), 20); d.rotation.x = Math.PI / 2; d.position.y = 3.6; g.add(d); return g;
}
function gumdrop(rng: Rng, s: number) {
  const m = mat(rng.pick(pastel), { rough: 0.25, emissive: 0x222222, ei: 0.2 }); const o = sph(1, m, 16, 10); o.scale.set(1.1 * s, 0.9 * s, 1.1 * s); o.position.y = 0.1 * s; return o;
}
function hill(c: number, s: number) { const o = sph(1, mat(c, { rough: 1 }), 20, 10); o.scale.set(s * 1.7, s * 0.8, s); return o; }
function leafyForeground(rng: Rng, c: number) {
  const g = new THREE.Group(), m = mat(c, { rough: 1, flat: true });
  g.add(P(cyl(0.7, 1.0, 22, m, 6), 0, 8, 0)); for (let i = 0; i < 4; i++) g.add(P(cone(3 + i * 0.3, 4, m, 6), rng.range(-2, 2), 14 + i * 2.5, rng.range(-1, 1))); return g;
}

function gingerHouse(rng: Rng, s: number) {
  const g = new THREE.Group(), dough = mat(0xb5651d, { rough: 0.9, map: noiseTex(0xb5651d, 16, 3) }), ice = mat(0xffffff, { rough: 0.5 });
  g.add(P(box(4, 3, 3.4, dough), 0, 1.5, 0)); const roof = cone(3.2, 2.2, mat(0xd94f5c, { rough: 0.6 }), 4); roof.rotation.y = Math.PI / 4; roof.position.y = 4.1; roof.scale.set(1.15, 1, 1); g.add(roof);
  g.add(P(box(1.1, 1.8, 0.1, mat(0x3a2410)), 0, 0.9, 1.72)); g.add(P(box(0.9, 0.9, 0.1, mat(0xffe08a, { emissive: 0xffaa33, ei: 1.3 })), 1.3, 1.9, 1.72)); g.add(P(box(0.9, 0.9, 0.1, mat(0xffe08a, { emissive: 0xffaa33, ei: 1.3 })), -1.3, 1.9, 1.72));
  for (let i = 0; i < 6; i++) g.add(P(sph(0.22, mat(rng.pick(pastel), { rough: 0.3 }), 8, 6), -2.2 + i * 0.88, 3.05, 1.75));
  g.add(P(box(4.2, 0.18, 3.6, ice), 0, 3.05, 0)); g.scale.setScalar(s); return g;
}

function gear(r: number, teeth: number, c: number, spokes = true) {
  const g = new THREE.Group(), m = mat(c, { rough: 0.4, metal: 0.8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 28), m); g.add(ring);
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; const t = box(r * 0.28, r * 0.28, r * 0.25, m); t.position.set(Math.cos(a) * (r + r * 0.1), Math.sin(a) * (r + r * 0.1), 0); t.rotation.z = a; g.add(t); }
  if (spokes) for (let i = 0; i < 4; i++) { const s = box(r * 1.9, r * 0.1, r * 0.12, m); s.rotation.z = (i / 4) * Math.PI; g.add(s); }
  g.add(sph(r * 0.2, m, 10, 8)); return g;
}
function toyBlocks(rng: Rng) {
  const g = new THREE.Group(); const cs = [0xe03131, 0x1c7ed6, 0xf08c00, 0x2f9e44, 0x9c36b5];
  for (let i = 0; i < 4; i++) { const s = rng.range(1.6, 2.6); const b = box(s, s, s, mat(rng.pick(cs), { rough: 0.5 })); b.position.set(rng.range(-1.5, 1.5), s / 2 + (i > 1 ? 2 : 0), rng.range(-0.5, 0.5)); b.rotation.y = rng.range(-0.4, 0.4); g.add(b); } return g;
}


function addClouds(g: THREE.Group, w: number, rng: Rng, anim: ((t: number) => void)[], color = '#ffffff', y0 = 30, y1 = 60) {
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), transparent: true, opacity: rng.range(0.35, 0.7), depthWrite: false, fog: false }));
    const sx = rng.range(30, 70); sp.scale.set(sx, sx * 0.3, 1); const bx = rng.range(-60, w + 120), by = rng.range(y0, y1); sp.position.set(bx, by, rng.range(-150, -110)); const spd = rng.range(0.3, 0.9);
    anim.push(t => { sp.position.x = bx + t * spd; });
    g.add(sp);
  }
}
function addStars(g: THREE.Group, w: number, rng: Rng, n = 260) {
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = rng.range(-80, w + 160); pos[i * 3 + 1] = rng.range(25, 95); pos[i * 3 + 2] = rng.range(-170, -130); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false, depthWrite: false })));
}
function addSun(g: THREE.Group, w: number, color: string, anim: ((t: number) => void)[]) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sp.scale.set(90, 90, 1); sp.position.set(w * 0.3, 60, -160); g.add(sp); anim.push(t => { sp.scale.setScalar(90 + Math.sin(t * 0.4) * 4); });
}

export const THEMES: Record<ThemeId, ThemeCfg> = {
  forest: {
    sky: [0x6ec6ff, 0xbfe9ff, 0xffe6f2], fog: 0xcfeaff, fogNear: 40, fogFar: 190, hemi: [0xdff4ff, 0xffd6e8, 1.1], sun: [0xfff2d6, 2.4], sunDir: [-0.5, 1, 0.8],
    side: 0x7d4f3b, top: 0xf6fbff, topAccent: 0x9be3b0, abyss: 0x35509a, bloom: 0.28, exposure: 1.05,
    particle: { color: 0xffffff, size: 0.16, vy: -1.6, vx: 0.4, count: 700, additive: false },
    build(g, w, rng, anim) {
      addClouds(g, w, rng, anim); addSun(g, w, '#fff6c8', anim);
      scatter(g, rng, -60, w + 80, 38, (x, i) => P(hill([0xffc2d8, 0xc6f1dc, 0xcfe0ff][i % 3], rng.range(22, 34)), x, -14, -95));
      scatter(g, rng, -50, w + 60, 16, (x, i) => P(candyCane(rng.range(12, 22), i % 3 ? 0xe8283c : 0x2f9e44), x, -4, rng.range(-48, -32)));
      scatter(g, rng, -40, w + 50, 7, x => P(pine(rng, rng.range(1.5, 2.2)), x, -2, rng.range(-26, -14)));
      scatter(g, rng, -30, w + 40, 5.5, x => P(pine(rng, 1), x, -0.5, rng.range(-9, -5)));
      scatter(g, rng, -30, w + 40, 11, x => P(lollipop(rng), x, -0.4, rng.range(-12, -6)));
      scatter(g, rng, -30, w + 40, 4, x => P(gumdrop(rng, rng.range(0.5, 1.3)), x, -0.3, rng.range(-7, -3.6)));
      scatter(g, rng, -10, w + 30, 70, x => P(leafyForeground(rng, 0x15402a), x, -9, rng.range(9, 12)));
    },
    topProp(rng) { if (rng.chance(0.5)) { const o = gumdrop(rng, rng.range(0.35, 0.7)); o.position.z = -2.1; o.position.y = 0.2; return o; } const c = candyCane(rng.range(1.5, 2.6)); c.scale.setScalar(0.6); c.position.z = -2; return c; },
  },
  ice: {
    sky: [0x0a1a4a, 0x2a5aa8, 0x9fd8ff], fog: 0x9fcdf0, fogNear: 35, fogFar: 170, hemi: [0xb8dcff, 0x6a86c8, 1.0], sun: [0xcfe6ff, 2.0], sunDir: [-0.4, 1, 0.9],
    side: 0x5a9bd4, top: 0xeaf8ff, topAccent: 0xbfe9ff, abyss: 0x153d7a, bloom: 0.35, exposure: 1.0,
    particle: { color: 0xffffff, size: 0.14, vy: -1.4, vx: 1.6, count: 900, additive: false },
    build(g, w, rng, anim) {
      const aur = new THREE.Mesh(new THREE.PlaneGeometry(w + 300, 70, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float t; void main(){ float w=sin(vUv.x*40.0+t*0.6)*0.5+sin(vUv.x*17.0-t*0.4)*0.5; float band=smoothstep(0.0,0.5,vUv.y)*smoothstep(1.0,0.4,vUv.y); vec3 c=mix(vec3(0.1,1.0,0.6),vec3(0.6,0.3,1.0),vUv.y+w*0.2); gl_FragColor=vec4(c, band*(0.35+0.25*w)*0.7); }' }));
      aur.position.set(w / 2, 45, -130); g.add(aur); addStars(g, w, rng, 320); addClouds(g, w, rng, anim, '#cfe6ff', 20, 40); anim.push(t => { (aur.material as THREE.ShaderMaterial).uniforms.t.value = t; });
      scatter(g, rng, -60, w + 80, 30, (x, i) => { const c = cone(rng.range(18, 30), rng.range(40, 70), mat(i % 2 ? 0xdff1ff : 0xb8d6f5, { rough: 0.9, flat: true }), 6); return P(c, x, 10, -110); });
      scatter(g, rng, -50, w + 60, 12, x => { const c = new THREE.Group(); for (let k = 0; k < 4; k++) { const s = cone(rng.range(0.8, 1.6), rng.range(7, 15), mat(0xa6e4ff, { rough: 0.1, metal: 0.2, emissive: 0x2a7aa8, ei: 0.5, opacity: 0.8, flat: true }), 5); s.position.set(rng.range(-3, 3), rng.range(3, 6), rng.range(-2, 2)); s.rotation.z = rng.range(-0.4, 0.4); c.add(s); } return P(c, x, -2, rng.range(-40, -22)); });
      scatter(g, rng, -40, w + 50, 8, x => P(pine(rng, rng.range(1.5, 2.1), 0x2c6a7a), x, -1, rng.range(-22, -12)));
      scatter(g, rng, -30, w + 40, 6, x => { const c = cone(rng.range(0.5, 1.0), rng.range(2, 4), mat(0xbfe9ff, { rough: 0.1, opacity: 0.85, emissive: 0x2a7aa8, ei: 0.4, flat: true }), 5); return P(c, x, 1, rng.range(-8, -4)); });
      scatter(g, rng, -10, w + 30, 70, x => P(leafyForeground(rng, 0x0b2a4a), x, -9, rng.range(8, 11)));
    },
    topProp(rng) { const c = cone(rng.range(0.3, 0.6), rng.range(0.9, 1.8), mat(0xbfe9ff, { rough: 0.1, opacity: 0.85, emissive: 0x2a7aa8, ei: 0.4, flat: true }), 5); c.position.set(0, 0.5, -2); return c; },
  },
  ginger: {
    sky: [0x3a2a6a, 0xff8c5a, 0xffd9a0], fog: 0xf0b88a, fogNear: 35, fogFar: 170, hemi: [0xffe0b8, 0xaa6a4a, 1.3], sun: [0xffc680, 2.6], sunDir: [-0.7, 0.8, 0.8],
    side: 0xb5651d, top: 0xffffff, topAccent: 0xff8fb3, abyss: 0x5a1a1a, bloom: 0.32, exposure: 1.05,
    particle: { color: 0xffe0b0, size: 0.13, vy: -1.2, vx: 0.8, count: 600, additive: true },
    build(g, w, rng, anim) {
      addClouds(g, w, rng, anim, '#ffd7b0', 25, 55); addSun(g, w, '#ffb06a', anim); addStars(g, w, rng, 120);
      scatter(g, rng, -60, w + 80, 34, (x, i) => P(hill([0xc7843d, 0xb5651d, 0xd9a05b][i % 3], rng.range(24, 36)), x, -14, -100));
      scatter(g, rng, -50, w + 60, 14, x => P(gingerHouse(rng, rng.range(2.4, 3.6)), x, -3, rng.range(-50, -32)));
      scatter(g, rng, -40, w + 50, 10, x => P(gingerHouse(rng, rng.range(1.2, 1.7)), x, -1, rng.range(-20, -13)));
      scatter(g, rng, -30, w + 40, 9, x => P(lollipop(rng), x, -0.4, rng.range(-12, -6)));
      scatter(g, rng, -30, w + 40, 7, x => { const c = candyCane(rng.range(6, 10), 0xe8283c); return P(c, x, -1, rng.range(-12, -7)); });
      scatter(g, rng, -30, w + 40, 4, x => P(gumdrop(rng, rng.range(0.6, 1.5)), x, -0.3, rng.range(-7, -3.6)));
      scatter(g, rng, -10, w + 30, 70, x => P(leafyForeground(rng, 0x3a1a10), x, -9, rng.range(8, 11)));
    },
    topProp(rng) { const o = gumdrop(rng, rng.range(0.3, 0.6)); o.position.z = -2.1; o.position.y = 0.2; return o; },
  },
  mall: {
    sky: [0x0c1030, 0x1d2760, 0x3a2f7a], fog: 0x2a2f6a, fogNear: 30, fogFar: 150, hemi: [0xdce4ff, 0x8a6a8a, 1.5], sun: [0xffe6c8, 2.3], sunDir: [-0.3, 1, 0.9],
    side: 0x6a5d7a, top: 0xf2e8d8, topAccent: 0xffd23f, abyss: 0x120a2a, bloom: 0.5, exposure: 1.0,
    particle: { color: 0xffe9a8, size: 0.2, vy: 0.25, vx: 0.2, count: 400, additive: true },
    build(g, w, rng, anim) {
      const wall = box(w + 300, 70, 1, mat(0x1a1d4a, { rough: 0.8 })); wall.position.set(w / 2, 25, -85); g.add(wall);
      scatter(g, rng, -60, w + 80, 22, x => { const win = new THREE.Group(); win.add(P(box(10, 26, 0.5, mat(0x7ab8ff, { emissive: 0x3a78d4, ei: 0.9, opacity: 0.8 })), 0, 13, 0)); win.add(P(cyl(5, 5, 0.5, mat(0x7ab8ff, { emissive: 0x3a78d4, ei: 0.9, opacity: 0.8 }), 20), 0, 26, 0).rotateX(Math.PI / 2)); return P(win, x, -4, -80); });
      scatter(g, rng, -50, w + 60, 14, x => { const c = new THREE.Group(); c.add(P(cyl(1.4, 1.6, 30, mat(0xe9dfcf, { rough: 0.4 }), 14), 0, 15, 0)); for (const y of [2, 14, 28]) c.add(P(cyl(1.9, 1.9, 0.6, mat(0xffd23f, { metal: 0.9, rough: 0.2 }), 14), 0, y, 0)); return P(c, x, -4, rng.range(-34, -28)); });
      scatter(g, rng, -40, w + 50, 9, x => { const t = pine(rng, rng.range(1.0, 1.4), 0x1f7a4d); const lights = new THREE.Group(); for (let i = 0; i < 14; i++) { const s = sph(0.12, mat(rng.pick([0xff3b5c, 0xffd23f, 0x4dabf7, 0x69db7c]), { emissive: 0xffffff, ei: 1.8 }), 6, 5); const a = i * 1.9, h = 2 + (i % 7) * 1.1; s.position.set(Math.cos(a) * (1.7 - h * 0.15), h, Math.sin(a) * (1.7 - h * 0.15)); lights.add(s); } t.add(lights); return P(t, x, -1, rng.range(-18, -12)); });
      scatter(g, rng, -30, w + 40, 7, x => { const s = new THREE.Group(); s.add(P(box(3.2, 1.2, 0.2, mat(0x111111, { rough: 0.4 })), 0, 0, 0)); s.add(P(box(2.9, 0.9, 0.22, mat(rng.pick([0xff3b8d, 0x38d9a9, 0xffd23f]), { emissive: 0xffffff, ei: 1.2 })), 0, 0, 0)); s.add(P(cyl(0.05, 0.05, 6, mat(0x333333), 5), 0, -3, 0)); return P(s, x, 7, rng.range(-10, -7)); });
      scatter(g, rng, -30, w + 40, 4, x => { const wreath = new THREE.Mesh(new THREE.TorusGeometry(1, 0.28, 8, 20), mat(0x1f7a4d, { rough: 0.9 })); const b = P(sph(0.18, mat(0xff3b5c, { emissive: 0xff2255, ei: 1.0 }), 6, 5), 0, -1, 0.3); wreath.add(b); return P(wreath, x, rng.range(10, 14), rng.range(-9, -6)); });
      scatter(g, rng, -10, w + 30, 70, x => P(leafyForeground(rng, 0x0a0820), x, -9, rng.range(8, 11)));
      // distant bokeh lights
      for (let i = 0; i < 120; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffd9a0'), transparent: true, opacity: rng.range(0.2, 0.7), depthWrite: false, blending: THREE.AdditiveBlending })); const sz = rng.range(3, 10); s.scale.set(sz, sz, 1); s.position.set(rng.range(-50, w + 80), rng.range(0, 40), rng.range(-75, -45)); g.add(s); }
      void anim;
    },
    topProp(rng) { const o = box(0.5, 0.5, 0.5, mat(rng.pick([0xe03131, 0x1c7ed6, 0x2f9e44]), { rough: 0.4 })); o.position.set(0, 0.25, -2.1); o.rotation.y = rng.range(0, 3); return o; },
  },
  workshop: {
    sky: [0x1a0f2a, 0x4a2a3a, 0x9a5a3a], fog: 0x7a4a46, fogNear: 34, fogFar: 160, hemi: [0xffe6c8, 0x8a5a4a, 1.7], sun: [0xffc890, 2.6], sunDir: [-0.4, 1, 0.9],
    side: 0x7a4a3a, top: 0xe8d8c0, topAccent: 0xff9f43, abyss: 0x1a0808, bloom: 0.45, exposure: 1.05,
    particle: { color: 0xffa04d, size: 0.12, vy: 1.4, vx: 0.4, count: 500, additive: true },
    build(g, w, rng, anim) {
      addStars(g, w, rng, 90);
      scatter(g, rng, -60, w + 80, 26, (x, i) => { const gr = gear(rng.range(8, 16), 14, [0x6a5a4a, 0x8a6a3a, 0x5a4a5a][i % 3]); gr.position.set(x, rng.range(8, 24), rng.range(-110, -70)); const sp = rng.range(0.06, 0.18) * (i % 2 ? 1 : -1); anim.push(t => { gr.rotation.z = t * sp; }); return gr; });
      scatter(g, rng, -50, w + 60, 18, x => { const c = new THREE.Group(); c.add(P(cyl(2, 2.4, 28, mat(0x4a3a3a, { rough: 0.8 }), 8), 0, 14, 0)); c.add(P(cyl(2.4, 2.4, 1, mat(0x2a1a1a), 8), 0, 28.5, 0)); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff9f43'), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(12, 12, 1); gl.position.y = 29; c.add(gl); return P(c, x, -6, rng.range(-60, -44)); });
      scatter(g, rng, -50, w + 60, 14, (x, i) => { const gr = gear(rng.range(3, 5.5), 10, [0x9a7a4a, 0x7a8a9a][i % 2]); gr.position.set(x, rng.range(5, 12), rng.range(-30, -20)); const sp = rng.range(0.4, 0.9) * (i % 2 ? 1 : -1); anim.push(t => { gr.rotation.z = t * sp; }); return gr; });
      scatter(g, rng, -40, w + 50, 10, x => P(toyBlocks(rng), x, -2, rng.range(-18, -10)));
      scatter(g, rng, -30, w + 40, 8, x => { const p = cyl(0.5, 0.5, 14, mat(0x8a6a4a, { metal: 0.8, rough: 0.4 }), 8); p.rotation.z = Math.PI / 2; return P(p, x, rng.range(8, 14), rng.range(-9, -6)); });
      scatter(g, rng, -30, w + 40, 9, x => { const s = new THREE.Group(); s.add(P(cyl(0.9, 1.1, 2.6, mat(0xd94f5c, { rough: 0.5 }), 10), 0, 1.3, 0)); s.add(P(sph(0.8, mat(0xf2c6a0), 10, 8), 0, 3.3, 0)); s.add(P(cyl(0.6, 0.8, 1.2, mat(0x1c3a7a), 10), 0, 4.3, 0)); return P(s, x, -0.4, rng.range(-10, -6)); });
      scatter(g, rng, -10, w + 30, 70, x => P(leafyForeground(rng, 0x1a0a0a), x, -9, rng.range(8, 11)));
    },
    topProp(rng) { const g = gear(rng.range(0.4, 0.8), 8, 0x8a6a3a, false); g.position.set(0, 0.6, -2.2); return g; },
  },
};

export function skyFor(t: ThemeCfg) { return skyTex(t.sky[0], t.sky[1], t.sky[2]); }

/** Extra map detail: a ground sheet behind the play lane plus thousands of instanced pebbles, crystals, flowers and fairy lights. Scales with detail.mult. */
export function addDetailLayer(g: THREE.Group, w: number, rng: Rng, t: ThemeCfg, anim: ((t: number) => void)[]) {
  const m = detail.mult; if (m < 0.5) return;
  const len = w + 120;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(len, 70), mat(t.top, { rough: 0.95, map: noiseTex(t.top, 40, 11) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(w / 2, -0.6, -39); ground.receiveShadow = true; g.add(ground);
  const accent = [t.topAccent, t.side, 0xff5a7a, 0xffd166, 0x8de1c0, 0x9ad0ff, 0xffffff];
  const kinds: { geo: THREE.BufferGeometry; n: number; size: [number, number]; lift: number }[] = [
    { geo: new THREE.IcosahedronGeometry(0.5, 0), n: 14, size: [0.12, 0.45], lift: 0.1 },   // pebbles / snow clumps
    { geo: new THREE.ConeGeometry(0.4, 1.6, 5), n: 6, size: [0.3, 0.9], lift: 0.7 },          // crystals / spikes
    { geo: new THREE.SphereGeometry(0.5, 8, 6), n: 8, size: [0.1, 0.3], lift: 0.3 },          // sprinkles / berries
    { geo: new THREE.CylinderGeometry(0.04, 0.06, 1, 5), n: 5, size: [0.4, 1.3], lift: 0.5 }, // stalks / candles
  ];
  for (const k of kinds) {
    const count = Math.floor((w + 80) * k.n * Math.min(m, 20) / 10);
    const mesh = new THREE.InstancedMesh(k.geo, mat(0xffffff, { rough: 0.7, flat: true }), count); mesh.castShadow = false; mesh.receiveShadow = true;
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const sz = rng.range(k.size[0], k.size[1]);
      d.position.set(rng.range(-40, w + 40), -0.6 + k.lift * sz, rng.range(-3.4, -48)); d.rotation.set(rng.range(-0.2, 0.2), rng.range(0, 6.28), rng.range(-0.2, 0.2)); d.scale.set(sz, sz * rng.range(0.8, 1.6), sz); d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, c.setHex(accent[Math.floor(rng.range(0, accent.length))]).offsetHSL(0, 0, rng.range(-0.06, 0.06)));
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; g.add(mesh);
  }
  // fairy lights: glowing sprites strung in drooping arcs across the mid-ground
  const lights = Math.floor(Math.min(m, 20) * 14);
  const lm = new THREE.SpriteMaterial({ map: glowTex('#ffe9a0'), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const sprites: { s: THREE.Sprite; y: number; ph: number }[] = [];
  for (let i = 0; i < lights; i++) {
    const sp = new THREE.Sprite(lm.clone()); (sp.material as THREE.SpriteMaterial).color.setHex(accent[i % accent.length]); const x = rng.range(-20, w + 30);
    const y = 3 + Math.sin(x * 0.35) * 0.8 + rng.range(0, 5); sp.position.set(x, y, rng.range(-12, -4)); sp.scale.setScalar(rng.range(0.4, 0.9)); g.add(sp); sprites.push({ s: sp, y, ph: rng.range(0, 6.28) });
  }
  if (sprites.length) anim.push(tm => { for (const o of sprites) { o.s.position.y = o.y + Math.sin(tm * 1.3 + o.ph) * 0.25; (o.s.material as THREE.SpriteMaterial).opacity = 0.55 + Math.sin(tm * 2.1 + o.ph) * 0.3; } });
  // layered distant mountain ridges for depth (high detail and above)
  if (m >= 3) for (let r = 0; r < Math.min(6, Math.floor(m / 2)); r++) {
    const col = new THREE.Color(t.fog).lerp(new THREE.Color(t.side), 0.15 + r * 0.05);
    const rid = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), new THREE.MeshBasicMaterial({ color: col, fog: true }));
    for (let x = -80; x < w + 100; x += rng.range(14, 26)) { const c = rid.clone(); const hgt = rng.range(18, 40); c.scale.set(rng.range(18, 32), hgt, 8); c.position.set(x, hgt / 2 - 14, -120 - r * 22); c.rotation.y = Math.PI / 4; g.add(c); }
  }
}
