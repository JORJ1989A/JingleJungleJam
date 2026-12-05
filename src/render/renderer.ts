import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, noiseTex, stripeTex, crackTex, glowTex, arrowTex, setClayMaterials, look } from './materials';
import * as M from './models';
import { HERO_IDS } from '../sim/heroes';
import { setHeroDetail, fine } from './heroFine';
import { THEMES, skyFor, setDetail, addDetailLayer, detail } from './themes';
import type { ThemeCfg } from './themes';
import { Particles, Ambient, Rings } from './fx';
import { Rng } from '../sim/rng';
import type { Game, Proj } from '../sim/game';
import type { Level, Platform, SimEvent, HeroId, ThemeId, EnemyKind } from '../sim/types';

const GRADE = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, vig: { value: 0.65 }, tint: { value: new THREE.Color(1, 1, 1) }, flash: { value: 0 }, time: { value: 0 }, clay: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig; uniform vec3 tint; uniform float flash; uniform float time; uniform float clay; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 c=vUv-0.5; float d=dot(c,c); vec2 off=c*d*0.004; vec3 col=vec3(texture2D(tDiffuse,vUv+off).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-off).b);
      float l=dot(col,vec3(0.299,0.587,0.114));
      col=min(col,vec3(1.6)); col=col/(1.0+col*0.2)*1.0; col=mix(col,col*col*(3.0-2.0*clamp(col,0.0,1.0)),0.25);
      col=mix(col,col*vec3(1.03,0.97,0.9),smoothstep(0.5,0.0,l)*0.55);
      col=mix(col,col*vec3(1.07,1.02,0.92),smoothstep(0.45,1.0,l)*0.6); col=col*1.04+vec3(0.04,0.03,0.022);
      l=dot(col,vec3(0.299,0.587,0.114)); col=mix(vec3(l),col,0.98); col*=tint; col*=1.0-vig*smoothstep(0.1,0.6,d);
      float fr=floor(time*12.0); col=mix(col,col*vec3(1.05,1.0,0.93)+0.02,clay); col+=(hash(floor(vUv*vec2(900.0,506.0))+fr)-0.5)*(0.032+clay*0.03); float fib=hash(floor(vUv*vec2(240.0,135.0)))*0.5+hash(floor(vUv*vec2(60.0,34.0)))*0.5; col*=0.975+fib*(0.05+clay*0.06); col+=flash;
      gl_FragColor=vec4(col,1.0); }`,
};

const angleLerp = (a: number, b: number, t: number) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };
const D = 5; // platform z-depth

const THEME_TINT: Partial<Record<string, [number, number, number]>> = { forest: [1, 1, 1], ice: [0.96, 0.99, 1.06], ginger: [1.06, 1, 0.92], mall: [1.02, 0.98, 1.05], workshop: [1.04, 1, 0.94] };
export type Quality = 'potato' | 'low' | 'medium' | 'high' | 'ultra' | 'super';
export const QUALITY_ORDER: Quality[] = ['potato', 'low', 'medium', 'high', 'ultra', 'super'];
interface QCfg { pr: number; shadow: number; post: boolean; bloom: boolean; smaa: boolean; ambient: number; detail: number }
const WARM = new THREE.Color(0xffd7a0), WARM_G = new THREE.Color(0x8a5a3a);
const QCFG: Record<Quality, QCfg> = {
  potato: { pr: 0.6, shadow: 0, post: false, bloom: false, smaa: false, ambient: 0, detail: 0.25 },
  low: { pr: 1, shadow: 0, post: false, bloom: false, smaa: false, ambient: 200, detail: 0.5 },
  medium: { pr: 1.25, shadow: 1024, post: true, bloom: true, smaa: false, ambient: 1, detail: 1 },
  high: { pr: 2, shadow: 2048, post: true, bloom: true, smaa: true, ambient: 1, detail: 3 },
  ultra: { pr: 2, shadow: 4096, post: true, bloom: true, smaa: true, ambient: 1, detail: 10 },
  super: { pr: 3, shadow: 4096, post: true, bloom: true, smaa: true, ambient: 1.5, detail: 20 },
};

export class GameRenderer {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera; composer: EffectComposer; bloom: UnrealBloomPass; grade: ShaderPass; smaa: SMAAPass;
  hemi = new THREE.HemisphereLight(); sun = new THREE.DirectionalLight(); quality: Quality = 'ultra';
  levelGroup = new THREE.Group(); decor = new THREE.Group(); dyn = new THREE.Group();
  particles = new Particles(1400, false); sparkles = new Particles(900, true); ambient = new Ambient(900); rings = new Rings();
  rigs = new Map<HeroId, M.Rig>(); partnerKey: HeroId | null = null;
  time = 0; cam = { x: 0, y: 3, lookY: 3 }; turn = -0.5; partnerTurn = -0.5; theme: ThemeCfg = THEMES.forest; themeId: ThemeId = 'forest';
  mode: 'none' | 'backdrop' | 'game' = 'none'; animated: ((t: number) => void)[] = [];
  platMeshes = new Map<number, THREE.Object3D>(); enemyMeshes = new Map<number, M.EnemyRig>(); pickMeshes = new Map<number, THREE.Object3D>(); crateMeshes = new Map<number, THREE.Object3D>();
  hazMeshes = new Map<number, THREE.Object3D>(); cpMeshes = new Map<number, THREE.Object3D>(); cannonMeshes = new Map<number, { root: THREE.Group; barrel: THREE.Group }>();
  projMeshes = new Map<number, THREE.Object3D>(); bossRig: M.BossRig | null = null; chaseGroup: THREE.Group | null = null; exitGate: THREE.Object3D | null = null; beltTex: THREE.Texture[] = [];
  backdropHero: HeroId = 'frosty'; heroFocus = false; cycle = false; cycleT = 0; reduceFlash = false; shakeScale = 1; zoom = 1; winT = 0; hurtT = 0; runAcc = 0; trailAcc = 0; fireAcc = 0; gateAcc = 0; fovCur = 40; abyssMat: THREE.MeshStandardMaterial | null = null; rim = new THREE.DirectionalLight(); blobs = new Map<string, THREE.Mesh>(); anchorMeshes: { m: THREE.Object3D; x: number; y: number }[] = []; slamMark: THREE.Mesh | null = null; bossAura: THREE.Sprite | null = null; focusX = 0; camShake = 0; dead = false; lightTarget = new THREE.Object3D(); levelRef: Level | null = null; flash = 0;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 400);
    this.scene.add(this.hemi, this.sun, this.lightTarget, this.levelGroup, this.decor, this.dyn, this.particles.mesh, this.sparkles.mesh, this.ambient.mesh, this.rings.group);
    this.sun.target = this.lightTarget; this.sun.castShadow = true;
    this.rim.color.setHex(0xaad4ff); this.rim.intensity = 0.9; this.scene.add(this.rim, this.rim.target);
    const sc = this.sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 20; sc.bottom = -16; sc.near = 1; sc.far = 80; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.3, 0.8, 0.92); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GRADE); this.composer.addPass(this.grade); this.composer.addPass(new OutputPass()); this.smaa = new SMAAPass(); this.composer.addPass(this.smaa);
    this.setTheme('forest'); this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Rebuild every hero rig so the fine surface detail matches the current graphics mode. */
  rebuildHeroes() {
    for (const r of this.rigs.values()) { this.dyn.remove(r.root); r.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && (m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose(); }); }
    this.rigs.clear(); // rigs are rebuilt on demand with the new detail level
  }
  resScale = 1;
  /** Smooth dynamic resolution: the game nudges this between 0.6 and 1 to hold frame rate before dropping a whole graphics mode. */
  setResScale(v: number) { v = Math.max(0.6, Math.min(1, v)); if (Math.abs(v - this.resScale) < 0.04) return; this.resScale = v; this.resize(); }
  /** Claymation mode: clay materials, 12 fps stop-motion posing with a little frame-to-frame jitter, wobblier scenery. */
  clay = false;
  setClay(on: boolean) {
    if (on === this.clay) return; this.clay = on; look.clay = on; detail.clay = on; setClayMaterials(on); this.grade.uniforms.clay.value = on ? 1 : 0;
    if (this.mode === 'backdrop') this.showBackdrop(this.themeId, this.backdropHero);
  }
  private jit(id: number, f: number, amp: number) { const w = Math.sin(id * 12.9898 + f * 78.233) * 43758.5453; return ((w - Math.floor(w)) - 0.5) * amp; }
  setQuality(q: Quality) {
    const c = QCFG[q], was = this.quality; this.quality = q; setDetail(c.detail);
    if (fine.mult !== c.detail) { setHeroDetail(c.detail); if (this.rigs.size) this.rebuildHeroes(); }
    this.renderer.shadowMap.enabled = c.shadow > 0; this.sun.castShadow = c.shadow > 0;
    if (c.shadow) { this.sun.shadow.mapSize.set(c.shadow, c.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.bloom.enabled = c.bloom; this.smaa.enabled = c.smaa; this.resize();
    this.ambient.mesh.geometry.setDrawRange(0, Math.floor(c.ambient > 1 ? this.theme.particle.count * c.ambient : c.ambient === 1 ? this.theme.particle.count : c.ambient));
    if (was !== q && this.mode === 'backdrop') this.showBackdrop(this.themeId, this.backdropHero);
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, QCFG[this.quality].pr) * this.resScale;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const s = Math.min(1, w / 1280); for (const p of [this.particles, this.sparkles]) p.mat.uniforms.scale.value = h * pr * 0.55 * (0.8 + 0.2 * s);
  }

  private setTheme(id: ThemeId) {
    this.themeId = id; const t = THEMES[id]; this.theme = t;
    this.scene.background = skyFor(t); this.scene.fog = new THREE.Fog(t.fog, t.fogNear, t.fogFar);
    this.hemi.color.setHex(t.hemi[0]).lerp(WARM, 0.22); this.hemi.groundColor.setHex(t.hemi[1]).lerp(WARM_G, 0.35); this.hemi.intensity = t.hemi[2];
    this.sun.color.setHex(t.sun[0]).lerp(WARM, 0.4); this.sun.intensity = t.sun[1]; this.bloom.strength = t.bloom; this.renderer.toneMappingExposure = t.exposure;
    this.ambient.configure(t.particle.color, t.particle.size, t.particle.vy, t.particle.vx, t.particle.additive, Math.floor(QCFG[this.quality].ambient > 1 ? t.particle.count * QCFG[this.quality].ambient : QCFG[this.quality].ambient === 1 ? t.particle.count : QCFG[this.quality].ambient));
  }
  private clear(g: THREE.Object3D) {
    for (const c of [...g.children]) { g.remove(c); c.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !(m.geometry as THREE.BufferGeometry & { userData: { keep?: boolean } }).userData?.keep) { /* shared geos are re-uploaded on demand */ m.geometry.dispose?.(); } }); }
  }
  private resetEntities() {
    this.clear(this.levelGroup); this.clear(this.decor); this.animated = [];
    this.platMeshes.clear(); this.enemyMeshes.clear(); this.pickMeshes.clear(); this.crateMeshes.clear(); this.hazMeshes.clear(); this.cpMeshes.clear(); this.cannonMeshes.clear();
    for (const m of this.projMeshes.values()) this.dyn.remove(m); this.projMeshes.clear();
    if (this.bossRig) { this.dyn.remove(this.bossRig.root); this.bossRig = null; } this.chaseGroup = null; this.exitGate = null; this.beltTex = []; this.anchorMeshes = []; this.slamMark = null; this.bossAura = null; this.winT = 0; this.abyssMat = null;
    for (const b of this.blobs.values()) this.dyn.remove(b); this.blobs.clear();
    for (const r of this.rigs.values()) r.root.visible = false;
  }

  // ---------------------------------------------------------------- backdrop (menus)
  showBackdrop(theme: ThemeId, hero: HeroId) {
    this.resetEntities(); this.setTheme(theme); this.mode = 'backdrop'; this.heroFocus = false; this.cycle = false; this.cycleT = 0; this.backdropHero = hero; this.levelRef = null;
    const rng = new Rng(77); this.theme.build(this.decor, 140, rng, this.animated); addDetailLayer(this.decor, 140, rng, this.theme, this.animated);
    const ped = new THREE.Group(); const topC = this.theme.top;
    const base = new THREE.Mesh(new RoundedBoxGeometry(60, 1.2, 8, 3, 0.3), mat(this.theme.side, { rough: 0.9, map: noiseTex(this.theme.side, 20, 5) })); base.position.set(0, -0.6, 0); base.receiveShadow = true; ped.add(base);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(60.4, 0.5, 8.4, 3, 0.2), mat(topC, { rough: 0.8 })); cap.position.set(0, 0.0, 0); cap.receiveShadow = true; ped.add(cap); ped.position.x = 5;
    this.levelGroup.add(ped); this.cam.x = 5; this.cam.y = 2.2; this.cam.lookY = 1.6;
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), mat(this.theme.abyss, { rough: 1 })); abyss.rotation.x = -Math.PI / 2; abyss.position.set(0, -9, -60); this.levelGroup.add(abyss);
  }
  setBackdropHero(h: HeroId) { this.backdropHero = h; }

  // ---------------------------------------------------------------- level
  loadLevel(level: Level, hero: HeroId, partner: HeroId) {
    this.resetEntities(); const def = level.def; this.setTheme(def.theme); this.mode = 'game'; this.levelRef = level; this.partnerKey = partner; void hero;
    const rng = new Rng(def.seed ^ 0x9e3779b9); const T = this.theme;
    T.build(this.decor, level.width, rng, this.animated); addDetailLayer(this.decor, level.width, rng, T, this.animated);
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(level.width + 600, 400), mat(T.abyss, { rough: 1, emissive: T.abyss, ei: 0.2 })); abyss.rotation.x = -Math.PI / 2; abyss.position.set(level.width / 2, -15, -30); this.levelGroup.add(abyss); this.abyssMat = abyss.material as THREE.MeshStandardMaterial;
    for (const p of level.platforms) { const m = this.buildPlatform(p, T, rng); this.platMeshes.set(p.id, m); this.levelGroup.add(m); }
    for (const c of level.crates) { const m = M.buildCrate(); m.position.set(c.x, c.y, 0); this.crateMeshes.set(c.id, m); this.levelGroup.add(m); }
    for (const h of level.hazards) {
      const m = h.kind === 'spikes' ? M.buildSpikes(h.r - h.l) : M.buildFire(h.t - h.b); m.position.set((h.l + h.r) / 2, h.b, 0); this.hazMeshes.set(h.id, m); this.levelGroup.add(m);
    }
    for (const z of level.zones) {
      const w = z.r - z.l, h = z.t - z.b, col = z.kind === 'wind' ? 0xbfe9ff : z.kind === 'honey' ? 0xe8a21a : 0xffffff;
      const vol = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: z.kind === 'honey' ? 0.42 : 0.08, depthWrite: false, blending: z.kind === 'honey' ? THREE.NormalBlending : THREE.AdditiveBlending }));
      vol.position.set((z.l + z.r) / 2, z.b + h / 2, 0.4); this.levelGroup.add(vol);
      const bits: { m: THREE.Mesh; u: number; v: number; s: number }[] = [];
      const n = z.kind === 'honey' ? 10 : 14, rr = new Rng(z.id * 77 + 5);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(z.kind === 'wind' ? new THREE.BoxGeometry(1.6, 0.06, 0.06) : new THREE.SphereGeometry(z.kind === 'honey' ? 0.13 : 0.22, 8, 6), new THREE.MeshBasicMaterial({ color: z.kind === 'honey' ? 0xffd25a : 0xffffff, transparent: true, opacity: z.kind === 'honey' ? 0.8 : 0.55, depthWrite: false, blending: z.kind === 'honey' ? THREE.NormalBlending : THREE.AdditiveBlending }));
        this.levelGroup.add(m); bits.push({ m, u: rr.range(0, 1), v: rr.range(0.05, 0.95), s: rr.range(0.6, 1.4) });
      }
      this.animated.push(t => {
        for (const b of bits) {
          if (z.kind === 'wind') { const u = (b.u + t * 0.35 * b.s * Math.sign(z.force)) % 1; b.m.position.set(z.l + (u < 0 ? u + 1 : u) * w, z.b + b.v * h, 0.6); b.m.scale.x = Math.sign(z.force) || 1; }
          else if (z.kind === 'vent') { const v = (b.v + t * 0.5 * b.s) % 1; b.m.position.set((z.l + z.r) / 2 + Math.sin(t * 3 + b.u * 9) * w * 0.35, z.b + v * h, 0.6); b.m.scale.setScalar(0.6 + v * 1.2); (b.m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - v); }
          else { b.m.position.set(z.l + b.u * w, z.b + 0.1 + Math.abs(Math.sin(t * 1.6 * b.s + b.u * 20)) * h * 0.8, 0.6); }
        }
      });
    }
    for (const c of level.checkpoints) { const m = M.buildCheckpoint(); m.position.set(c.x, c.y, -1.2); this.cpMeshes.set(c.id, m); this.levelGroup.add(m); }
    for (const c of level.cannons) { const m = M.buildCannon(); m.root.position.set(c.x, c.y, 0); this.cannonMeshes.set(c.id, m); this.levelGroup.add(m.root); }
    for (const a of level.anchors) { const m = M.buildAnchor(); m.position.set(a.x, a.y, 0); this.levelGroup.add(m); this.anchorMeshes.push({ m, x: a.x, y: a.y }); this.animated.push(t => { m.rotation.y = Math.sin(t * 1.4) * 0.5; m.position.y = a.y + Math.sin(t * 2) * 0.1; }); }
    if (!level.boss) { const g = M.buildExitGate(); g.position.set(level.exit.x, level.exit.y, -1.5); this.levelGroup.add(g); this.exitGate = g; }
    for (const e of level.enemies) this.ensureEnemy(e.id, e.kind);
    if (level.boss) {
      this.bossRig = M.buildBoss(level.boss); this.dyn.add(this.bossRig.root);
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff3030'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); aura.scale.set(12, 12, 1); aura.position.y = 2; this.bossRig.root.add(aura); this.bossAura = aura;
      const mk = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.5, 32), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); mk.rotation.x = -Math.PI / 2; mk.visible = false; this.dyn.add(mk); this.slamMark = mk;
    }
    if (level.chase) this.buildChase(def.theme);
    if (level.arena) this.buildArenaDecor(level);
    this.cam.x = level.spawn.x + 3; this.cam.y = level.spawn.y + 3; this.cam.lookY = this.cam.y;
    this.sun.shadow.needsUpdate = true;
  }
  private buildArenaDecor(level: Level) {
    const a = level.arena!; const T = this.theme;
    for (let x = a.l + 4; x < a.r; x += 9) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 14, 8), mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, 6) })); pole.position.set(x, 7, -4); this.levelGroup.add(pole);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), mat(0xffd23f, { emissive: 0xffaa00, ei: 2 })); l.position.set(x, 14.2, -4); this.levelGroup.add(l); }
    for (const x of [a.l - 1.5, a.r + 1.5]) { const wall = new THREE.Mesh(new RoundedBoxGeometry(3, 16, D, 3, 0.2), mat(T.side, { rough: 0.9, map: noiseTex(T.side, 20, 9) })); wall.position.set(x, 8, 0); wall.castShadow = true; wall.receiveShadow = true; this.levelGroup.add(wall); }
  }
  private buildChase(theme: ThemeId) {
    const g = new THREE.Group(); const hot = theme === 'ginger';
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 70, 12), mat(hot ? 0x3a1608 : 0x2a2a30, { rough: 0.8, emissive: hot ? 0xff4400 : 0x773300, ei: 0.5 })); body.position.set(-3, 15, 0); g.add(body);
    const m = mat(hot ? 0xff6a1a : 0xffa43a, { emissive: hot ? 0xff4400 : 0xff8800, ei: 2.5, opacity: 0.92 });
    for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + (i % 3) * 0.5, 12, 10), m); s.position.set(0.5, -6 + i * 2.2, ((i % 5) - 2) * 1.8); s.name = 'f'; g.add(s); }
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff7a2a'), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(30, 60, 1); gl.position.set(1, 12, 3); g.add(gl);
    this.chaseGroup = g; this.dyn.add(g);
  }

  private buildPlatform(p: Platform, T: ThemeCfg, rng: Rng): THREE.Object3D {
    const g = new THREE.Group(), w = p.r - p.l, th = Math.min(p.t - p.b, 14); g.position.set((p.l + p.r) / 2, p.t, 0);
    const side = mat(T.side, { rough: 0.95, map: noiseTex(T.side, 18, 1 + p.variant) });
    const add = (o: THREE.Mesh, cast = true) => { o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    switch (p.kind) {
      case 'ground': case 'ice': case 'belt': case 'bounce': case 'brittle': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, th, D), side); body.position.y = -th / 2 - 0.1; add(body);
        let topM: THREE.Material;
        if (p.kind === 'ice') topM = mat(0xcfefff, { rough: 0.08, metal: 0.15, emissive: 0x2a6aa8, ei: 0.2 });
        else if (p.kind === 'belt') { const t = stripeTex(0x444a55, 0x2c2f3a, Math.max(2, w / 1.5)).clone(); t.needsUpdate = true; this.beltTex.push(t); topM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.5, color: 0xdddddd }); (topM as THREE.MeshStandardMaterial).userData.belt = p.belt; t.userData.belt = p.belt; }
        else if (p.kind === 'bounce') topM = M.bouncePadMat();
        else if (p.kind === 'brittle') topM = M.brittleMat();
        else topM = mat(T.top, { rough: 0.7 });
        const cap = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, 0.5, D + 0.12, 3, 0.18), topM); cap.position.y = -0.2; add(cap);
        if (p.kind === 'bounce') { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 8), mat(0xc0c8d8, { metal: 1, rough: 0.3 })); sp.position.y = -0.7; g.add(sp); g.userData.pad = true; }
        if (p.kind === 'ground' || p.kind === 'ice') {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.22, 0.16), mat(T.topAccent, { rough: 0.4 })); trim.position.set(0, -0.42, D / 2 + 0.06); g.add(trim);
          if (w > 5 && p.t > -1) { for (let x = -w / 2 + 3; x < w / 2 - 1.5; x += rng.range(4, 7)) { const o = T.topProp(rng); if (o) { o.position.x += x; o.position.y += 0.05; o.traverse(c => { (c as THREE.Mesh).castShadow = true; }); g.add(o); } } }
        }
        break;
      }
      case 'oneway': {
        const plank = new THREE.Mesh(new RoundedBoxGeometry(w, 0.42, 3.4, 3, 0.14), mat(0xffffff, { map: stripeTex(0xe8283c, 0xffffff, w / 1.5), rough: 0.35 })); plank.position.y = -0.21; add(plank);
        for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), mat(0xe8e8e8, { rough: 0.4 })); st.position.set(s * (w / 2 - 0.4), -1.0, -1); g.add(st); }
        break;
      }
      case 'crumble': {
        const b = new THREE.Mesh(new RoundedBoxGeometry(w, 0.8, 3.6, 3, 0.2), mat(0xffffff, { map: crackTex(0xc78a4a), rough: 0.9 })); b.position.y = -0.4; add(b);
        const ic = new THREE.Mesh(new RoundedBoxGeometry(w * 0.8, 0.1, 2.6, 2, 0.05), mat(0xffffff, { rough: 0.5 })); ic.position.y = 0.0; g.add(ic); break;
      }
      case 'moving': {
        const b = new THREE.Mesh(new RoundedBoxGeometry(w, 0.7, 3.8, 3, 0.2), mat(0x8a97a8, { rough: 0.3, metal: 0.8 })); b.position.y = -0.35; add(b);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.12, 3.9), mat(0xffd23f, { emissive: 0xffaa00, ei: 1.6 })); rim.position.y = -0.55; g.add(rim);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffd23f'), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(w * 2, 3, 1); gl.position.y = -0.8; g.add(gl); break;
      }
    }
    return g;
  }

  private ensureEnemy(id: number, kind: EnemyKind) {
    if (this.enemyMeshes.has(id)) return this.enemyMeshes.get(id)!;
    const r = M.buildEnemy(kind); const tint = ({ ice: 0x8fd0ff, ginger: 0xd8944f, mall: 0xff7acb, workshop: 0xa8a8c0 } as Record<string, number>)[this.mode === 'game' ? this.themeId : ''];
    if (tint) r.root.traverse(o => { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mm && mm.color && mm.emissiveIntensity < 0.5) mm.color.lerp(new THREE.Color(tint), 0.4); });
    this.enemyMeshes.set(id, r); this.dyn.add(r.root); return r;
  }
  /** Heroes are built the first time they are needed, so start-up only pays for the lead and partner. */
  private heroRig(id: HeroId) { let r = this.rigs.get(id); if (!r) { r = M.buildHero(id); M.initRigMats(r); r.root.visible = false; this.rigs.set(id, r); this.dyn.add(r.root); } return r; }

  // ---------------------------------------------------------------- events -> visuals
  handleEvents(events: SimEvent[], game: Game | null) {
    const P = this.particles, S = this.sparkles;
    for (const e of events) {
      switch (e.t) {
        case 'jump': P.burst(e.x, e.y + 0.1, 6, { color: 0xffffff, speed: 2.2, up: 1, life: 0.45, size: 0.5, grav: 1 }); break;
        case 'land': P.burst(e.x, e.y + 0.1, 8, { color: 0xeaf6ff, speed: 3, up: 1, life: 0.5, size: 0.55, grav: 2 }); break;
        case 'candy': S.burst(e.x, e.y, 5, { color: [0xff4d6d, 0xffffff, 0xffd23f], speed: 3, life: 0.5, size: 0.3, grav: 4 }); break;
        case 'ornament': S.burst(e.x, e.y, 40, { color: [0xffd23f, 0xffffff, 0xff8fa3], speed: 8, life: 1.1, size: 0.5, grav: 3 }); this.rings.spawn(e.x, e.y, 0xffd23f, 5); break;
        case 'letter': S.burst(e.x, e.y, 26, { color: [0xff3b5c, 0x69db7c, 0x4dabf7, 0xffd23f], speed: 6, life: 0.9, size: 0.45, grav: 3 }); this.rings.spawn(e.x, e.y, 0xffffff, 4); break;
        case 'heart': S.burst(e.x, e.y, 16, { color: [0xff3b5c, 0xff8fa3], speed: 4, life: 0.8, size: 0.45, grav: -1 }); break;
        case 'life': S.burst(e.x, e.y, 30, { color: [0xffd23f, 0x69db7c], speed: 6, life: 1.0, size: 0.5, grav: 0 }); this.rings.spawn(e.x, e.y, 0x69db7c, 5); break;
        case 'kill': case 'stomp': P.burst(e.x, e.y, 16, { color: [0x222222, 0x555555, 0xffffff], speed: 5, up: 2, life: 0.6, size: 0.5, grav: 7 }); S.burst(e.x, e.y, 8, { color: 0xffd23f, speed: 5, life: 0.5, size: 0.3 }); break;
        case 'clink': S.burst(e.x, e.y, 10, { color: [0xffffff, 0xffd23f], speed: 6, life: 0.35, size: 0.3 }); break;
        case 'crate': P.burst(e.x, e.y, 18, { color: [0xc1272d, 0xffd23f, 0xffffff], speed: 6, up: 3, life: 0.7, size: 0.5, grav: 12 }); break;
        case 'pound': P.burst(e.x, e.y + 0.2, 28, { color: 0xeaf6ff, speed: 7, up: 1, life: 0.6, size: 0.6, grav: 3 }); this.rings.spawn(e.x, e.y + 0.1, 0xffffff, (e.n ?? 2.4) * 1.4, true); break;
        case 'quake': P.burst(e.x, e.y + 0.2, 40, { color: 0xeaf6ff, speed: 9, up: 1, life: 0.7, size: 0.7, grav: 3 }); this.rings.spawn(e.x, e.y + 0.1, 0xffd23f, 7, true); break;
        case 'bounce': this.rings.spawn(e.x, e.y + 0.1, 0xff5ea8, 3.4, true); S.burst(e.x, e.y, 14, { color: [0xff5ea8, 0xffffff], speed: 5, up: 3, life: 0.5, size: 0.4 }); break;
        case 'hurt': S.burst(e.x, e.y, 22, { color: [0xff3030, 0xffffff], speed: 8, life: 0.5, size: 0.45, grav: 4 }); if (!this.reduceFlash) { this.flash = 0.5; this.hurtT = 0.7; } break;
        case 'die': S.burst(e.x, e.y, 40, { color: [0xff3030, 0xffd23f, 0xffffff], speed: 10, life: 1.1, size: 0.6, grav: 4 }); this.rings.spawn(e.x, e.y, 0xff6666, 6); break;
        case 'check': S.burst(e.x, e.y + 2.9, 30, { color: [0xffd23f, 0xffe9a0], speed: 5, life: 1, size: 0.4, grav: 2 }); this.rings.spawn(e.x, e.y + 2.9, 0xffd23f, 5); break;
        case 'cannon': P.burst(e.x + 1, e.y, 24, { color: [0x444444, 0xaaaaaa, 0xffa43a], speed: 7, life: 0.7, size: 0.8, grav: 0 }); this.rings.spawn(e.x + 1, e.y, 0xffa43a, 5); break;
        case 'special': case 'roll': S.burst(e.x, e.y + 0.8, 8, { color: [0xffffff, 0x9ad0ff], speed: 4, life: 0.35, size: 0.35, grav: 0 }); break;
        case 'snowtrail': P.burst(e.x, e.y, 2, { color: 0xffffff, speed: 1.5, life: 0.45, size: 0.6, grav: 0 }); break;
        case 'spin': S.burst(e.x, e.y + 0.4, 26, { color: [0xffd23f, 0xffffff], speed: 8, life: 0.5, size: 0.4, grav: 0 }); this.rings.spawn(e.x, e.y + 0.4, 0xffd23f, 5); break;
        case 'break': case 'secret': P.burst(e.x, e.y, 30, { color: [0x8a6a45, 0xc78a4a, 0xffffff], speed: 7, up: 3, life: 0.9, size: 0.6, grav: 12 }); S.burst(e.x, e.y, 20, { color: 0xffd23f, speed: 5, life: 0.8, size: 0.4 }); break;
        case 'crumble': P.burst(e.x, e.y, 14, { color: [0xc78a4a, 0xffffff], speed: 3, life: 0.7, size: 0.5, grav: 10 }); break;
        case 'bossHit': S.burst(e.x, e.y, 36, { color: [0xffd23f, 0xffffff, 0xff7a1a], speed: 9, life: 0.8, size: 0.6, grav: 2 }); this.rings.spawn(e.x, e.y, 0xffd23f, 6); if (!this.reduceFlash) this.flash = 0.4; break;
        case 'boom': if (e.n === 3) { this.rings.spawn(e.x, e.y, 0xffd23f, 10); this.rings.spawn(e.x, e.y, 0xff7a1a, 16); this.rings.spawn(e.x, e.y, 0xffffff, 6); } S.burst(e.x, e.y, 40, { color: [0xff7a1a, 0xffd23f, 0xff3030], speed: 9, life: 0.9, size: 0.8, grav: 2 }); P.burst(e.x, e.y, 18, { color: [0x333333, 0x666666], speed: 5, life: 1, size: 1.2, grav: -1 }); break;
        case 'bossSlam': this.rings.spawn(e.x, 0.2, 0xff8844, 9, true); P.burst(e.x, 0.3, 30, { color: [0xcccccc, 0xaa8866], speed: 8, up: 1, life: 0.7, size: 0.9, grav: 2 }); break;
        case 'bossBonk': S.burst(e.x, e.y, 24, { color: [0xffd23f, 0xffffff], speed: 8, life: 0.6, size: 0.5 }); break;
        case 'bossRoar': this.rings.spawn(e.x, e.y, 0xff3030, 14); if (!this.reduceFlash) this.flash = 0.35; break;
        case 'poof': P.burst(e.x, e.y, 10, { color: e.n === 1 ? [0xff7a1a, 0xffd23f] : e.n === 2 ? [0x9fe8ff, 0xffffff] : [0xffffff], speed: 4, life: 0.5, size: 0.6, grav: 0 }); break;
        case 'shatter': S.burst(e.x, 0.3, 14, { color: [0x9fe8ff, 0xffffff], speed: 6, up: 2, life: 0.6, size: 0.4, grav: 10 }); break;
        case 'summon': this.rings.spawn(e.x, e.y, 0xb28dff, 7); S.burst(e.x, e.y, 24, { color: [0xb28dff, 0xffffff], speed: 6, life: 0.7, size: 0.5 }); break;
        case 'bellAppear': S.burst(e.x, e.y, 60, { color: [0xffd23f, 0xffffff], speed: 10, life: 1.4, size: 0.7, grav: 0 }); this.rings.spawn(e.x, e.y, 0xffd23f, 12); break;
        case 'win': S.burst(e.x, e.y + 1, 80, { color: [0xff3b5c, 0x69db7c, 0x4dabf7, 0xffd23f, 0xffffff], speed: 12, life: 1.6, size: 0.7, grav: 5 }); break;
        case 'swap': S.burst(e.x, e.y, 22, { color: [0xffffff, 0x9ad0ff, 0xffd23f], speed: 6, life: 0.5, size: 0.45, grav: 0 }); this.rings.spawn(e.x, e.y, 0xffffff, 4); break;
        case 'hook': S.burst(e.x, e.y, 14, { color: [0xff8fa3, 0xffffff], speed: 4, life: 0.5, size: 0.4 }); break;
        case 'throw': P.burst(e.x, e.y, 4, { color: 0xffffff, speed: 2, life: 0.3, size: 0.4 }); break;
        case 'rolljump': S.burst(e.x, e.y + 0.3, 14, { color: [0xffffff, 0xffd23f], speed: 5, up: 1, life: 0.4, size: 0.4, grav: 0 }); this.rings.spawn(e.x, e.y + 0.2, 0xffd23f, 3, true); break;
        case 'drop': P.burst(e.x, e.y, 5, { color: 0xffffff, speed: 2, life: 0.35, size: 0.4, grav: 1 }); break;
        case 'rescue': S.burst(e.x, e.y + 1, 30, { color: [0xffffff, 0x9ad0ff], speed: 6, life: 0.8, size: 0.5, grav: -1 }); this.rings.spawn(e.x, e.y + 1, 0x9ad0ff, 6); break;
        case 'swoop': P.burst(e.x, e.y, 8, { color: [0xff6666, 0xffffff], speed: 3, life: 0.4, size: 0.5, grav: 0 }); break;
        case 'respawn': S.burst(e.x, e.y + 1, 30, { color: [0xffffff, 0xffd23f], speed: 6, life: 0.9, size: 0.5, grav: -1 }); this.rings.spawn(e.x, e.y + 1, 0xffffff, 5); break;
      }
    }
    void game;
  }

  // ---------------------------------------------------------------- frame
  render(game: Game | null, dt: number) {
    this.time += dt; const t = this.time;
    for (const f of this.animated) f(t);
    for (const bt of this.beltTex) { bt.offset.x -= (bt.userData.belt ?? 0) * dt * 0.12; }
    this.particles.update(dt); this.sparkles.update(dt); this.rings.update(dt); this.flash = Math.max(0, this.flash - dt * 2);
    this.grade.uniforms.time.value = this.time % 10; this.grade.uniforms.flash.value = this.reduceFlash ? 0 : this.flash * 0.08; this.hurtT = Math.max(0, this.hurtT - dt); { const h = this.hurtT; const wt = THEME_TINT[this.themeId] ?? [1, 1, 1]; (this.grade.uniforms.tint.value as THREE.Color).setRGB(wt[0], wt[1] * (1 - h * 0.45), wt[2] * (1 - h * 0.5)); }
    if (this.abyssMat) this.abyssMat.emissiveIntensity = 0.2 + Math.sin(t * 1.3) * 0.08;
    if (this.mode === 'game' && game) this.syncGame(game, dt);
    else if (this.mode === 'backdrop') this.syncBackdrop(dt);
    if (!QCFG[this.quality].post) this.renderer.render(this.scene, this.camera); else this.composer.render(dt);
  }

  private syncBackdrop(dt: number) {
    if (this.cycle) { this.cycleT += dt; if (this.cycleT > 6) { this.cycleT = 0; const ids: HeroId[] = HERO_IDS; this.backdropHero = ids[(ids.indexOf(this.backdropHero) + 1) % ids.length]; } }
    const rig = this.heroRig(this.backdropHero);
    for (const [id, r] of this.rigs) r.root.visible = id === this.backdropHero;
    const ang = this.time * 0.6; const slot = (this.time % 9);
    let anim = 'idle', yy = 0;
    if (slot > 3 && slot < 5.5) anim = 'run'; else if (slot >= 5.5 && slot < 6.4) { anim = 'jump'; const u = (slot - 5.5) / 0.9; yy = Math.sin(u * Math.PI) * 1.4; if (u > 0.5) anim = 'fall'; } else if (slot >= 6.4 && slot < 7.4) anim = 'roll'; else if (slot >= 7.4 && slot < 8.2) anim = 'win';
    rig.root.position.set(5, yy, 0); rig.root.rotation.y = -1.15 + Math.sin(ang) * 0.4;
    M.poseRig(rig, { anim, t: this.time, vx: anim === 'run' ? 8 : 0, vy: 0, squash: 0, invuln: 0, facing: 1, speed: 0 });
    const aspect = this.camera.aspect; const off = this.heroFocus ? 2.6 : 3.4; this.camera.position.set(5 - off - 0.4 + Math.sin(this.time * 0.2) * 0.6, 1.3, aspect < 1.4 ? 11 : 7.2); this.camera.lookAt(5 - off, 1.9, 0);
    this.sun.position.set(5 - 6, 14, 10); this.lightTarget.position.set(5, 0, 0); this.ambient.update(dt, this.time, 5, 3);
  }

  private syncGame(g: Game, dt: number) {
    const lv = g.level, p = g.p, t = this.time;
    // --- camera
    if (g.state === 'complete') this.winT += dt; else this.winT = 0;
    const boss = !!lv.arena; const dist = (boss ? 24 : lv.autorun ? 16.5 : 14.5) * this.zoom * (1 - Math.min(0.28, this.winT * 0.22));
    const aspect = this.camera.aspect; const d2 = aspect < 1.5 ? dist * (1.5 / aspect) ** 0.6 : dist;
    let tx = p.x + p.facing * (lv.autorun ? 3 : 2.5) + p.vx * 0.12, ty = p.y + 2.6;
    if (boss && g.boss) { tx = (p.x + g.boss.x) / 2; const a = lv.arena!; const half = d2 * Math.tan((this.camera.fov * Math.PI) / 360) * aspect; tx = Math.max(a.l + half - 1, Math.min(a.r - half + 1, tx)); tx = Math.max(p.x - half * 0.8, Math.min(p.x + half * 0.8, tx)); ty = 4.6; }
    if (p.vy < -14 && p.mode !== 'dead') ty -= Math.min(3.2, (-p.vy - 14) * 0.22);
    if (p.mode === 'dead') { tx = this.cam.x; ty = this.cam.y; }
    if (lv.chase) tx = Math.max(tx, lv.chase.x + 9);
    const k = 1 - Math.pow(0.0015, dt); this.cam.x += (tx - this.cam.x) * Math.min(1, k * (boss ? 1.2 : 1.0));
    const yk = 1 - Math.pow(0.02, dt); this.cam.y += (Math.max(ty, 2.8) - this.cam.y) * yk; this.cam.lookY = this.cam.y - 0.6;
    this.camShake = g.shake * this.shakeScale; const sx = (Math.random() - 0.5) * this.camShake * 0.7, sy = (Math.random() - 0.5) * this.camShake * 0.7;
    { const fastAnim = p.anim === 'dash' || p.anim === 'snow' || p.anim === 'flight' || p.anim === 'roll'; const tf = 40 + Math.min(5, Math.max(0, Math.abs(p.vx) - 8) * 0.6) + (fastAnim ? 2 : 0) + (p.mode === 'flight' ? 3 : 0); this.fovCur += (tf - this.fovCur) * Math.min(1, dt * 4); if (Math.abs(this.camera.fov - this.fovCur) > 0.02) { this.camera.fov = this.fovCur; this.camera.updateProjectionMatrix(); } }
    this.camera.position.set(this.cam.x + sx, this.cam.y + 2.6 + sy, d2);
    this.camera.lookAt(this.cam.x + sx, this.cam.lookY, 0);
    const sunO = this.theme.sunDir; this.sun.position.set(this.cam.x + sunO[0] * 22, this.cam.y + sunO[1] * 22, sunO[2] * 22); this.lightTarget.position.set(this.cam.x, this.cam.y - 2, 0);
    this.rim.position.set(this.cam.x + 8, this.cam.y + 9, -16); this.rim.target.position.set(this.cam.x, this.cam.y - 1, 0);
    this.ambient.update(dt, t, this.cam.x, this.cam.y);

    const near = (x: number, r = 42) => Math.abs(x - this.cam.x) < r;

    // --- platforms
    for (const pl of lv.platforms) {
      const m = this.platMeshes.get(pl.id); if (!m) continue;
      if (pl.kind === 'moving') m.position.set((pl.l + pl.r) / 2, pl.t, 0);
      else if (pl.kind === 'crumble') {
        if (pl.fallen) { m.userData.fy = (m.userData.fy ?? 0) - pl.fallV * dt; m.position.y = pl.t + m.userData.fy; m.rotation.z += dt * 0.8; m.visible = m.position.y > -30; }
        else { m.userData.fy = 0; m.visible = true; m.rotation.z = 0; m.position.y = pl.t; if (pl.crumbleT >= 0) m.position.x = (pl.l + pl.r) / 2 + Math.sin(t * 60) * 0.06; }
      } else if (pl.kind === 'brittle') m.visible = !pl.broken;
    }
    // --- pickups
    for (const k of lv.pickups) {
      let m = this.pickMeshes.get(k.id);
      if (!m) { m = k.kind === 'candy' ? M.buildCandy() : k.kind === 'ornament' ? M.buildOrnament() : k.kind === 'letter' ? M.buildLetter(k.letter) : k.kind === 'heart' ? M.buildHeart() : k.kind === 'life' ? M.buildLife() : M.buildBell(); this.pickMeshes.set(k.id, m); this.levelGroup.add(m); }
      m.visible = !k.taken && near(k.x, 40); if (!m.visible) continue;
      const b = Math.sin(t * 3 + k.id) * (k.kind === 'candy' ? 0.08 : 0.15); m.position.set(k.x, k.y + b, 0);
      m.rotation.y = k.kind === 'letter' ? Math.sin(t * 1.8 + k.id) * 0.5 : t * (k.kind === 'candy' ? 2.5 : 1.8) + k.id;
      if (k.kind === 'bell') m.rotation.z = Math.sin(t * 4) * 0.12;
      if (k.kind === 'ornament') m.scale.setScalar(1 + 0.09 * Math.sin(t * 4 + k.id));
    }
    for (const c of lv.crates) { const m = this.crateMeshes.get(c.id); if (m) m.visible = !c.broken && near(c.x); }
    for (const h of lv.hazards) {
      const m = this.hazMeshes.get(h.id); if (!m) continue; m.visible = near(h.l);
      if (h.kind === 'fire') { m.visible = m.visible && (h.active || h.warn); const s = h.active ? 1 : 0.18 + Math.sin(t * 40) * 0.05; m.scale.set(1, s, 1); m.children.forEach((c, i) => { if (c.name === 'flame') c.rotation.y = t * (3 + i); }); }
    }
    for (const c of lv.checkpoints) { const m = this.cpMeshes.get(c.id); if (!m) continue; const glow = m.getObjectByName('glow') as THREE.Sprite, lamp = m.getObjectByName('lamp') as THREE.Mesh; (glow.material as THREE.SpriteMaterial).opacity = c.active ? 0.8 + Math.sin(t * 5) * 0.15 : 0; (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = c.active ? 2.2 : 0.3 + Math.sin(t * 3 + c.id) * 0.12; }
    for (const c of lv.cannons) { const m = this.cannonMeshes.get(c.id); if (!m) continue; m.barrel.rotation.z = c.angle; }
    if (this.exitGate) {
      const bow = this.exitGate.getObjectByName('bow'); if (bow) bow.rotation.y = t;
      this.gateAcc += dt; if (this.gateAcc > 0.25 && near(lv.exit.x, 22)) { this.gateAcc = 0; this.sparkles.burst(lv.exit.x + (Math.random() - 0.5) * 4, lv.exit.y + 3 + Math.random() * 2, 2, { color: [0xffd23f, 0xffffff], speed: 1.5, life: 1.0, size: 0.4, grav: -0.5 }); }
    }
    for (const a of this.anchorMeshes) { const inRange = p.hero === 'elf' && Math.abs(a.x - p.x) < 8 && Math.abs(a.y - (p.y + 1)) < 7; const s0 = a.m.scale.x; a.m.scale.setScalar(s0 + ((inRange ? 1.5 : 1) - s0) * 0.15); }

    // --- enemies
    for (const e of lv.enemies) {
      const r = this.ensureEnemy(e.id, e.kind); const vis = (e.alive || e.deadT > 0) && near(e.x, 45); r.root.visible = vis; if (!vis) continue;
      if (r.root.userData.born === undefined) r.root.userData.born = this.time;
      const pop = Math.min(1, (this.time - r.root.userData.born) * 3), popS = pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.25 : 1;
      const dir = e.dir; r.root.position.set(e.x, e.y, 0); r.root.rotation.y = angleLerp(r.root.rotation.y, dir > 0 ? -0.45 : Math.PI + 0.45, 0.2);
      this.blob('e' + e.id, e.x, this.groundY(lv, e.x, e.y), e.w * 1.2, e.alive && e.kind !== 'drone' ? 0.3 : e.alive ? 0.22 : 0);
      if (!e.alive) { const u = Math.max(0, e.deadT / 0.6); r.root.scale.set(1 + (1 - u) * 0.4, Math.max(0.05, u * 0.5), 1 + (1 - u) * 0.4); continue; } r.root.scale.set(popS * pop, popS * pop, popS * pop);
      const et = this.clay ? Math.floor(e.t * 12) / 12 : e.t; const w = Math.sin(et * 9); r.inner.position.y = e.kind === 'drone' ? 0 : Math.abs(w) * 0.06; r.inner.rotation.z = e.kind === 'drone' ? -dir * 0.15 : w * 0.06;
      r.parts.forEach((pt, i) => { if (e.kind === 'drone') pt.rotation.y = t * 30; else pt.rotation.z = Math.sin(et * 9 + i * Math.PI) * 0.7; });
      if (e.kind === 'gremlin') r.inner.scale.set(1 - Math.min(0.2, Math.abs(e.vy) * 0.012) + (e.onGround ? -0.05 : 0.05), 1 + Math.min(0.25, Math.abs(e.vy) * 0.02), 1);
    }
    // --- hero & partner
    const lead = this.heroRig(p.hero); if (p.partner !== p.hero) this.heroRig(p.partner);
    for (const [id, r] of this.rigs) r.root.visible = (id === p.hero && p.mode !== 'cannon') || (id === p.partner && id !== p.hero && p.mode === 'normal' && p.partner !== p.hero);
    lead.root.position.set(p.x, p.y, 0);
    this.turn = angleLerp(this.turn, p.facing > 0 ? -0.5 : Math.PI + 0.5, 1 - Math.pow(0.0001, dt)); lead.root.rotation.y = this.turn;
    const anim = g.state === 'complete' && p.mode !== 'dead' ? 'win' : p.anim;
    this.heroFx(g, dt, anim);
    const ts = this.clay ? Math.floor(t * 12) / 12 : t, sf = Math.floor(t * 12);
    if (this.clay) { lead.root.position.x += this.jit(1, sf, 0.05); lead.root.position.y += Math.abs(this.jit(2, sf, 0.03)); lead.root.rotation.z = this.jit(3, sf, 0.07); } else lead.root.rotation.z = 0;
    M.poseRig(lead, { anim, t: ts, vx: p.vx, vy: p.vy, squash: p.landSquash, invuln: p.mode === 'dead' ? 0 : p.invuln, facing: p.facing, speed: Math.abs(p.vx) });
    if (p.partner !== p.hero) {
      const pr = this.heroRig(p.partner), tr = p.trail, i = Math.max(0, tr.length - 18), c = tr[i] ?? { x: p.x, y: p.y }, c2 = tr[Math.max(0, i - 3)] ?? c;
      const mv = c.x - c2.x, vy = (c.y - c2.y) / 0.05; pr.root.position.set(c.x - p.facing * 0.9, c.y, -0.6);
      this.partnerTurn = angleLerp(this.partnerTurn, p.facing > 0 ? -0.5 : Math.PI + 0.5, 1 - Math.pow(0.0001, dt)); pr.root.rotation.y = this.partnerTurn;
      pr.root.scale.setScalar((M.buildHeroScale(p.partner)) * 0.78);
      M.poseRig(pr, { anim: g.state === 'complete' ? 'win' : Math.abs(vy) > 1.2 ? (vy > 0 ? 'jump' : 'fall') : Math.abs(mv) > 0.01 ? 'run' : 'idle', t: ts, vx: mv * 60, vy, squash: 0, invuln: 0, facing: p.facing, speed: Math.abs(mv) * 60 });
    }
    // --- boss
    if (this.bossRig && g.boss) {
      const b = g.boss, r = this.bossRig; r.root.visible = b.state !== 'dead' || b.dying > 0.2; r.root.position.set(b.x, b.y, 0); r.root.rotation.y = angleLerp(r.root.rotation.y, b.dir > 0 ? -0.35 : Math.PI + 0.35, 0.15);
      let sy = 1, sx = 1, lean = 0, shake = 0;
      switch (b.state) {
        case 'telegraph': shake = Math.sin(t * 70) * 0.05; sy = 1 + Math.sin(b.t * 12) * 0.05; if (b.attack === 'slam') { sy = 0.85 + b.t * 0.1; sx = 1.1; } if (b.attack === 'charge') lean = 0.25; break;
        case 'attack': if (b.attack === 'charge') lean = -0.2 * b.dir; if (b.attack === 'slam') { sy = b.vy > 0 ? 1.15 : 0.9; sx = 1 / sy; } break;
        case 'stunned': lean = Math.sin(t * 6) * 0.08; sy = 0.92; break;
        case 'hurt': shake = Math.sin(t * 80) * 0.1; break;
        case 'dead': sy = Math.max(0.1, b.dying / 2.2); shake = Math.sin(t * 70) * 0.15; break;
      }
      r.body.scale.set(sx, sy, sx); r.body.position.x = shake; r.body.rotation.z = lean; r.arms.forEach((a, i) => { a.rotation.z = Math.sin(t * 2 + i) * 0.1 + (b.state === 'telegraph' ? 1.2 : 0) + (b.state === 'attack' && b.attack === 'slam' ? 2.5 : 0); });
      if (this.bossAura) (this.bossAura.material as THREE.SpriteMaterial).opacity = b.state === 'telegraph' ? 0.35 + 0.3 * Math.sin(t * 18) : 0;
      if (this.slamMark) { const on = b.state === 'telegraph' && b.attack === 'slam'; this.slamMark.visible = on; if (on) { this.slamMark.position.set(b.targetX, 0.15, 0); this.slamMark.scale.setScalar(1.2 + 0.2 * Math.sin(t * 14)); } }
      this.blob('boss', b.x, 0.03, b.w * 1.1, r.root.visible && b.y < 4 ? 0.35 : 0);
      r.stars.visible = b.state === 'stunned'; r.stars.position.set(0, b.h + 0.6, 0); r.stars.rotation.y = t * 4;
      const fl = b.flash > 0 && Math.floor(b.flash * 20) % 2 === 0 || b.state === 'telegraph' && Math.floor(b.t * 14) % 2 === 0;
      for (const m of r.mats) { if (m.userData.be === undefined) { m.userData.be = m.emissive.getHex(); m.userData.bi = m.emissiveIntensity; } m.emissive.setHex(fl ? 0xff3030 : m.userData.be); m.emissiveIntensity = fl ? 0.9 : m.userData.bi; }
    }
    // --- projectiles
    const seen = new Set<number>();
    for (const pr of g.projectiles) {
      seen.add(pr.id); let m = this.projMeshes.get(pr.id); if (!m) { m = this.buildProj(pr); this.projMeshes.set(pr.id, m); this.dyn.add(m); }
      m.position.set(pr.x, pr.y, 0);
      if (pr.kind === 'icicle') { const mk = m.getObjectByName('mark'); if (mk) { mk.visible = pr.warn > 0; mk.position.y = -pr.y + 0.1; (mk as THREE.Mesh).scale.setScalar(1 + Math.sin(t * 25) * 0.15); } m.visible = true; m.position.y += pr.warn > 0 ? Math.sin(t * 40) * 0.05 : 0; }
      if (pr.warn <= 0 && (pr.kind === 'fire' || pr.kind === 'ice' || pr.kind === 'gift') && Math.random() < 0.5) this.sparkles.burst(pr.x, pr.y, 1, { color: pr.kind === 'fire' ? [0xff8833, 0xffd23f] : pr.kind === 'ice' ? [0x9fe8ff, 0xffffff] : [0xffd23f, 0x69db7c], speed: 0.8, life: 0.35, size: 0.35, grav: 0 });
      if (pr.kind === 'gift') m.rotation.z = t * 10; if (pr.kind === 'fire' || pr.kind === 'ice') m.rotation.z = t * 8;
      if (pr.kind === 'wave') m.scale.set(1, 0.9 + Math.sin(t * 20) * 0.1, 1);
    }
    for (const [id, m] of this.projMeshes) if (!seen.has(id)) { this.dyn.remove(m); this.projMeshes.delete(id); }
    // --- chase wall
    if (this.chaseGroup && lv.chase) { this.chaseGroup.position.set(lv.chase.x, 0, 0); this.chaseGroup.children.forEach((c, i) => { if (c.name === 'f') { c.position.y = -6 + i * 2.2 + Math.sin(t * 5 + i) * 0.5; c.position.x = 0.5 + Math.sin(t * 3 + i) * 0.6; } }); }
    this.dead = p.mode === 'dead';
  }

  groundY(lv: Level, x: number, y: number): number {
    let best = -99; for (const pl of lv.platforms) { if (pl.broken || pl.fallen || x < pl.l || x > pl.r) continue; if (pl.t <= y + 0.15 && pl.t > best) best = pl.t; } return best === -99 ? y : best;
  }
  private blobGeo = new THREE.CircleGeometry(0.5, 20); private blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
  blob(key: string, x: number, y: number, size: number, opacity: number) {
    let b = this.blobs.get(key);
    if (!b) { if (opacity <= 0) return; b = new THREE.Mesh(this.blobGeo, this.blobMat.clone()); b.rotation.x = -Math.PI / 2; b.renderOrder = 1; this.dyn.add(b); this.blobs.set(key, b); }
    b.visible = opacity > 0; if (!b.visible) return; b.position.set(x, y + 0.04, 0.2); b.scale.set(size, size * 0.55, 1); (b.material as THREE.MeshBasicMaterial).opacity = opacity;
  }
  private heroFx(g: Game, dt: number, anim: string) {
    const p = g.p, lv = g.level; const gy = this.groundY(lv, p.x, p.y), air = Math.max(0, p.y - gy);
    this.blob('hero', p.x, gy, 1.5 * Math.max(0.5, 1 - air * 0.1), p.mode === 'cannon' ? 0 : 0.38 * Math.max(0.3, 1 - air * 0.07));
    if (p.partner !== p.hero && p.mode === 'normal') { const tr = p.trail[Math.max(0, p.trail.length - 18)]; if (tr) this.blob('partner', tr.x - p.facing * 0.9, this.groundY(lv, tr.x, tr.y), 1.1, 0.3); } else this.blob('partner', 0, 0, 1, 0);
    if (anim === 'run' && p.onGround) { this.runAcc += dt; if (this.runAcc > 0.13) { this.runAcc = 0; this.particles.burst(p.x - p.facing * 0.45, p.y + 0.06, 2, { color: 0xffffff, speed: 1.1, up: 0.7, life: 0.4, size: 0.42, grav: 0 }); } }
    if (anim === 'roll' || anim === 'dash' || anim === 'snow' || anim === 'flight') { this.trailAcc += dt; if (this.trailAcc > 0.035) { this.trailAcc = 0; this.sparkles.burst(p.x, p.y + 0.8, 2, { color: [0xffffff, 0x9ad0ff, 0xffd23f], speed: 0.5, life: 0.35, size: 0.55, grav: 0 }); } }
    if (p.hero === 'frosty' && p.mode === 'normal') {
      const near = lv.hazards.some(h => h.kind === 'fire' && Math.abs((h.l + h.r) / 2 - p.x) < 3.4 && Math.abs(h.b - p.y) < 3 && (h.active || h.warn));
      if (near) { this.fireAcc += dt; if (this.fireAcc > 0.09) { this.fireAcc = 0; this.particles.burst(p.x, p.y + 1.4, 2, { color: [0xffffff, 0xbfe9ff], speed: 0.8, up: 2.2, life: 0.6, size: 0.5, grav: -2 }); } }
    }
  }

  private buildProj(pr: Proj): THREE.Object3D {
    const g = new THREE.Group();
    const glow = (c: string, s: number) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(s, s, 1); return sp; };
    switch (pr.kind) {
      case 'gift': g.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mat(0x2f9e44, { rough: 0.4 }))); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 0.64), mat(0xffd23f))); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.64), mat(0xffd23f))); break;
      case 'fire': g.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), mat(0xff7a1a, { emissive: 0xff5500, ei: 3 }))); g.add(glow('#ff8833', 3)); break;
      case 'ice': g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat(0x9fe8ff, { emissive: 0x33aaff, ei: 2.5, rough: 0.1 }))); g.add(glow('#88ddff', 3)); break;
      case 'wave': { const c = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 8), mat(0xff8844, { emissive: 0xff5500, ei: 2.5, opacity: 0.9 })); c.rotation.z = pr.vx > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(c); g.add(glow('#ff8844', 3)); break; }
      case 'icicle': { const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 6), mat(0xbfefff, { emissive: 0x44aaff, ei: 1.2, rough: 0.1 })); c.rotation.z = Math.PI; g.add(c);
        const mk = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.8, 24), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.name = 'mark'; g.add(mk); break; }
    }
    return g;
  }
}
