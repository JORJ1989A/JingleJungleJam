import * as THREE from 'three';

export interface BurstOpts { color?: number | number[]; speed?: number; up?: number; life?: number; size?: number; grav?: number; spread?: number; z?: number; }

const VERT = `attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale;
void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }`;
const FRAG = `varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.12,d); gl_FragColor=vec4(vC.rgb, vC.a*a); }`;

export class Particles {
  mesh: THREE.Points; N: number; pos: Float32Array; col: Float32Array; size: Float32Array; vel: Float32Array; life: Float32Array; maxLife: Float32Array; grav: Float32Array; base: Float32Array; next = 0;
  mat: THREE.ShaderMaterial;
  constructor(N: number, additive: boolean) {
    this.N = N; this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.size = new Float32Array(N); this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N); this.maxLife = new Float32Array(N).fill(1); this.grav = new Float32Array(N); this.base = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { scale: { value: 600 } },
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  burst(x: number, y: number, n: number, o: BurstOpts = {}) {
    const cols = Array.isArray(o.color) ? o.color : [o.color ?? 0xffffff]; const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.N;
      const a = Math.random() * Math.PI * 2, sp = (o.speed ?? 4) * (0.35 + Math.random() * 0.65), sprd = o.spread ?? 1;
      this.pos[i * 3] = x + (Math.random() - 0.5) * 0.3; this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.3; this.pos[i * 3 + 2] = (o.z ?? 0.5) + (Math.random() - 0.5) * 0.8;
      this.vel[i * 3] = Math.cos(a) * sp * sprd; this.vel[i * 3 + 1] = Math.sin(a) * sp * sprd + (o.up ?? 0); this.vel[i * 3 + 2] = (Math.random() - 0.5) * sp * 0.4;
      c.setHex(cols[Math.floor(Math.random() * cols.length)]); this.col[i * 4] = c.r; this.col[i * 4 + 1] = c.g; this.col[i * 4 + 2] = c.b; this.col[i * 4 + 3] = 1;
      this.life[i] = this.maxLife[i] = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6); this.base[i] = (o.size ?? 0.35) * (0.6 + Math.random() * 0.8); this.size[i] = this.base[i]; this.grav[i] = o.grav ?? 9;
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; this.size[i] = 0; continue; }
      this.life[i] -= dt; const u = Math.max(0, this.life[i] / this.maxLife[i]);
      this.vel[i * 3 + 1] -= this.grav[i] * dt; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.col[i * 4 + 3] = Math.min(1, u * 1.6); this.size[i] = this.base[i] * (0.4 + 0.6 * u);
    }
    const g = this.mesh.geometry; (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.color as THREE.BufferAttribute).needsUpdate = true; (g.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** Ambient weather: snow, embers or sparkles drifting around the camera. */
export class Ambient {
  mesh: THREE.Points; N: number; pos: Float32Array; seed: Float32Array; cfg = { vy: -1.5, vx: 0.4 };
  mat: THREE.PointsMaterial;
  constructor(N: number) {
    this.N = N; this.pos = new Float32Array(N * 3); this.seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { this.pos[i * 3] = (Math.random() - 0.5) * 70; this.pos[i * 3 + 1] = (Math.random() - 0.5) * 30; this.pos[i * 3 + 2] = -20 + Math.random() * 35; this.seed[i] = Math.random() * 10; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cg = cv.getContext('2d')!; const gr = cg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#ffffffcc'); gr.addColorStop(1, '#ffffff00'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({ size: 0.16, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true, map: new THREE.CanvasTexture(cv), alphaTest: 0.02 });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false;
  }
  configure(color: number, size: number, vy: number, vx: number, additive: boolean, count: number) {
    this.mat.color.setHex(color); this.mat.size = size; this.cfg.vy = vy; this.cfg.vx = vx; this.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending; this.mat.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.min(count, this.N));
  }
  update(dt: number, t: number, cx: number, cy: number) {
    for (let i = 0; i < this.N; i++) {
      let x = this.pos[i * 3] + (this.cfg.vx + Math.sin(t * 0.7 + this.seed[i]) * 0.5) * dt, y = this.pos[i * 3 + 1] + this.cfg.vy * dt;
      if (y - cy < -16) y += 32; if (y - cy > 16) y -= 32; if (x - cx < -36) x += 72; if (x - cx > 36) x -= 72;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y;
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class Rings {
  group = new THREE.Group(); items: { m: THREE.Mesh; t: number; max: number; size: number }[] = [];
  constructor(n = 10) {
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.visible = false; this.group.add(m); this.items.push({ m, t: 0, max: 0.5, size: 3 }); }
  }
  spawn(x: number, y: number, color: number, size: number, flat = false) {
    const it = this.items.find(i => !i.m.visible) ?? this.items[0]; it.m.visible = true; it.t = 0; it.size = size; it.max = 0.55; (it.m.material as THREE.MeshBasicMaterial).color.setHex(color);
    it.m.position.set(x, y, 0.6); it.m.rotation.set(flat ? -Math.PI / 2.4 : 0, 0, 0);
  }
  update(dt: number) { for (const it of this.items) { if (!it.m.visible) continue; it.t += dt; const u = it.t / it.max; if (u >= 1) { it.m.visible = false; continue; } it.m.scale.setScalar(0.2 + u * it.size); (it.m.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9; } }
}
