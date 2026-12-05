import * as THREE from 'three';

const cache = new Map<string, THREE.MeshStandardMaterial>();
export interface MatOpts { rough?: number; metal?: number; emissive?: number; ei?: number; map?: THREE.Texture | null; transparent?: boolean; opacity?: number; flat?: boolean; side?: THREE.Side; }
/** Fine felt/paper grain used as a bump map on every material, so surfaces read as handmade rather than smooth CG plastic. */
let grain: THREE.Texture | null = null;
function grainTex(): THREE.Texture {
  if (grain) return grain;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const im = g.createImageData(128, 128); let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 128 * 128; i++) { const v = 128 + (rnd() - 0.5) * 150; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); g.globalAlpha = 0.5; g.filter = 'blur(1px)'; g.drawImage(c, 0, 0);
  grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(5, 5); return grain;
}
export function mat(color: number, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${o.rough}|${o.metal}|${o.emissive}|${o.ei}|${o.map?.uuid}|${o.opacity}|${o.flat}|${o.side}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: (o.metal ?? 0) > 0.3 ? (o.rough ?? 0.65) : Math.max(o.rough ?? 0.65, 0.62), metalness: o.metal ?? 0, bumpMap: grainTex(), bumpScale: 0.9, emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.ei ?? (o.emissive ? 1 : 0), map: o.map ?? null, transparent: o.transparent ?? (o.opacity !== undefined), opacity: o.opacity ?? 1,
      flatShading: o.flat ?? false, side: o.side ?? THREE.FrontSide });
    if (look.clay) { m.roughness = Math.max(m.roughness, 0.9); m.metalness *= 0.15; m.bumpMap = fingerTex(); m.bumpScale = 2.4; }
    cache.set(key, m);
  }
  return m;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!];
}
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const texCache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture) { let t = texCache.get(key); if (!t) { t = make(); texCache.set(key, t); } return t; }

export function stripeTex(c1: number, c2: number, repeat = 1): THREE.Texture {
  return cached(`stripe${c1}${c2}${repeat}`, () => {
    const [c, g] = canvas(128, 128); g.fillStyle = hex(c1); g.fillRect(0, 0, 128, 128); g.fillStyle = hex(c2);
    for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + 128, 128); g.lineTo(i * 32 + 128, 128); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function noiseTex(base: number, var_ = 22, seed = 1): THREE.Texture {
  return cached(`noise${base}${var_}${seed}`, () => {
    const [c, g] = canvas(128, 128); const r = ((base >> 16) & 255), gg = ((base >> 8) & 255), b = base & 255;
    let s = seed * 9301;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.fillStyle = hex(base); g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const v = (rnd() - 0.5) * var_ * 2; g.fillStyle = `rgb(${Math.max(0, Math.min(255, r + v))},${Math.max(0, Math.min(255, gg + v))},${Math.max(0, Math.min(255, b + v))})`;
      g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 5, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function skyTex(top: number, mid: number, bottom: number): THREE.Texture {
  const [c, g] = canvas(8, 256); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, hex(top)); gr.addColorStop(0.55, hex(mid)); gr.addColorStop(1, hex(bottom)); g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function letterTex(ch: string, bg = 0xe23b3b, fg = 0xffffff): THREE.Texture {
  return cached(`letter${ch}${bg}`, () => {
    const [c, g] = canvas(128, 128); g.fillStyle = hex(0xffd23f); g.fillRect(0, 0, 128, 128);
    g.fillStyle = hex(bg); g.fillRect(8, 8, 112, 112); g.fillStyle = hex(fg); g.font = 'bold 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 6; g.fillText(ch, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function sweaterTex(): THREE.Texture {
  return cached('sweater', () => {
    const [c, g] = canvas(128, 128); g.fillStyle = '#2f9e44'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d6336c'; for (let y = 0; y < 128; y += 32) g.fillRect(0, y + 8, 128, 8);
    g.fillStyle = '#fff'; for (let y = 4; y < 128; y += 32) for (let x = 4; x < 128; x += 16) { g.fillRect(x, y + ((x / 16) % 2) * 8, 4, 4); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function arrowTex(): THREE.Texture {
  return cached('arrow', () => {
    const [c, g] = canvas(128, 64); g.fillStyle = '#ff5ea8'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(14 + i * 38, 48); g.lineTo(34 + i * 38, 14); g.lineTo(54 + i * 38, 48); g.lineTo(44 + i * 38, 48); g.lineTo(34 + i * 38, 30); g.lineTo(24 + i * 38, 48); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function crackTex(base: number): THREE.Texture {
  return cached(`crack${base}`, () => {
    const [c, g] = canvas(128, 128); g.fillStyle = hex(base); g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(40,20,10,0.8)'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.beginPath(); let x = 10 + i * 20, y = 0; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 24; y += 22; g.lineTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function glowTex(color = '#ffffff'): THREE.Texture {
  return cached(`glow${color}`, () => {
    const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color + '88'); gr.addColorStop(1, color + '00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}

/** Claymation mode: matte, fingerprinted, slightly soft clay look applied to every cached material. */
let finger: THREE.Texture | null = null;
function fingerTex(): THREE.Texture {
  if (finger) return finger;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  let seed = 4242; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) { // thumbprint swirls: concentric arcs
    const x = rnd() * 256, y = rnd() * 256, r0 = 4 + rnd() * 8, rot = rnd() * 6.28;
    for (let k = 0; k < 7; k++) { g.strokeStyle = k % 2 ? 'rgba(60,60,60,.55)' : 'rgba(200,200,200,.55)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r0 + k * 2.4, (r0 + k * 2.4) * 0.8, rot, 0.3, 5.4); g.stroke(); }
  }
  for (let i = 0; i < 500; i++) { const v = 128 + (rnd() - 0.5) * 90; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 8, 0, 7); g.fill(); }
  finger = new THREE.CanvasTexture(c); finger.wrapS = finger.wrapT = THREE.RepeatWrapping; finger.repeat.set(2.5, 2.5); return finger;
}
export function setClayMaterials(on: boolean) {
  for (const m of cache.values()) {
    const u = m.userData as { clay0?: { rough: number; metal: number; bump: THREE.Texture | null; bs: number } };
    if (on) { u.clay0 ??= { rough: m.roughness, metal: m.metalness, bump: m.bumpMap, bs: m.bumpScale }; m.roughness = Math.max(m.roughness, 0.9); m.metalness = m.metalness * 0.15; m.bumpMap = fingerTex(); m.bumpScale = 2.4; }
    else if (u.clay0) { m.roughness = u.clay0.rough; m.metalness = u.clay0.metal; m.bumpMap = u.clay0.bump; m.bumpScale = u.clay0.bs; u.clay0 = undefined; }
    m.needsUpdate = true;
  }
}
/** Materials created while clay is on need the same treatment. */
export const look = { clay: false };
