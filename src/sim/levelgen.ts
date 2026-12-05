import { Rng } from './rng';
import { makePlat } from './types';
import type { Level, LevelDef, Platform, EnemyKind, PKind, Hazard } from './types';

interface B {
  x: number; y: number; L: Level; rng: Rng; d: number; def: LevelDef;
  spans: { x0: number; x1: number; y: number }[]; ornaments: number; belt: number;
}
const DEPTH = 14;
const id = (b: B) => b.L.nextId++;

function gnd(b: B, len: number, kind: PKind = 'ground', span = true): Platform {
  const p = makePlat(id(b), kind, b.x, b.x + len, b.y, b.y - DEPTH);
  p.variant = b.rng.int(0, 3);
  b.L.platforms.push(p);
  if (span && kind !== 'crumble') b.spans.push({ x0: b.x, x1: b.x + len, y: b.y });
  b.x += len;
  return p;
}
function candy(b: B, x: number, y: number) { b.L.pickups.push({ id: id(b), kind: 'candy', x, y, letter: 0, taken: false }); b.L.candyCount++; }
function arc(b: B, x0: number, x1: number, y: number, h: number, n: number) {
  n = Math.max(3, Math.ceil(n * 0.65)); // fewer, more deliberate pickups (was a constant stream of candy)
  for (let i = 0; i < n; i++) { const u = n === 1 ? 0.5 : i / (n - 1); candy(b, x0 + (x1 - x0) * u, y + Math.sin(u * Math.PI) * h); }
}
function line(b: B, x0: number, y0: number, x1: number, y1: number, n: number) {
  for (let i = 0; i < n; i++) { const u = n === 1 ? 0.5 : i / (n - 1); candy(b, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u); }
}
function enemy(b: B, kind: EnemyKind, x: number, y: number) {
  const sizes: Record<EnemyKind, [number, number]> = { coal: [1.0, 0.95], nut: [1.0, 1.6], gremlin: [0.95, 0.95], drone: [1.1, 0.9], hog: [1.2, 1.0] };
  const [w, h] = sizes[kind];
  b.L.enemies.push({ id: id(b), kind, x, y, w, h, vx: 0, vy: 0, dir: b.rng.chance(0.5) ? 1 : -1, alive: true, deadT: 0,
    baseX: x, baseY: y, t: b.rng.range(0, 6), onGround: false, standing: null, hopT: b.rng.range(0, 1.2),
    armored: kind === 'nut', spiky: kind === 'hog', active: false, swoop: 0, tx: 0, ty: 0, sx: 0, sy: 0 });
}
function crate(b: B, x: number, y: number, contents: 'candy' | 'heart' | 'life' | 'none' = 'candy') {
  b.L.crates.push({ id: id(b), x, y, w: 1.1, h: 1.1, contents, broken: false });
}
function ornament(b: B, x: number, y: number) { b.L.pickups.push({ id: id(b), kind: 'ornament', x, y, letter: 0, taken: false }); b.L.ornamentCount++; b.ornaments++; }
function hazard(b: B, kind: 'spikes' | 'fire', l: number, r: number, h: number, period = 0, onT = 0, phase = 0) {
  const hz: Hazard = { id: id(b), kind, l, r, b: b.y, t: b.y + h, period, onT, phase, active: kind === 'spikes', warn: false };
  b.L.hazards.push(hz);
}
const hasEnemyRoom = (b: B) => b.x > 12;

type Seg = (b: B) => void;
const SEG: Record<string, Seg> = {
  run(b) {
    const len = b.rng.int(10, 15), x0 = b.x; gnd(b, len);
    arc(b, x0 + 2, x0 + len - 2, b.y + 0.9, 1.4, 6);
    if (b.d > 0.45 && b.rng.chance(0.45) && hasEnemyRoom(b)) enemy(b, 'coal', x0 + len * 0.6, b.y);
  },
  wind(b) { // ice world: a steady gust pushes you along or against you
    const x0 = b.x, len = 18; gnd(b, len); const dir = b.rng.chance(0.5) ? 1 : -1;
    b.L.zones.push({ id: id(b), kind: 'wind', l: x0 + 1, r: x0 + len - 1, b: b.y, t: b.y + 6, force: dir * (11 + b.d * 6) });
    arc(b, x0 + 3, x0 + len - 3, b.y + 1.2, 2.2, 7); if (b.d > 0.4 && hasEnemyRoom(b)) enemy(b, 'coal', x0 + len * 0.55, b.y);
  },
  honey(b) { // ginger world: sticky honey slows your run, so jump the pools
    const x0 = b.x, len = 16; gnd(b, len);
    b.L.zones.push({ id: id(b), kind: 'honey', l: x0 + 3, r: x0 + len - 3, b: b.y, t: b.y + 0.9, force: 0.5 });
    arc(b, x0 + 3, x0 + len - 3, b.y + 1.4, 2.4, 7); if (b.d > 0.45 && hasEnemyRoom(b)) enemy(b, 'coal', x0 + len * 0.7, b.y);
  },
  vent(b) { // workshop: steam vents lift you up to high candy and ornaments
    const x0 = b.x, len = 18; gnd(b, len); const cx = x0 + len / 2;
    b.L.zones.push({ id: id(b), kind: 'vent', l: cx - 1.4, r: cx + 1.4, b: b.y, t: b.y + 9, force: 58 });
    line(b, cx, b.y + 2, cx, b.y + 8, 6); candy(b, cx, b.y + 8.8);
    if (b.d > 0.5 && hasEnemyRoom(b)) enemy(b, 'drone', x0 + 4, b.y + 3);
  },
  walker(b) {
    const len = 13, x0 = b.x; gnd(b, len);
    const n = 1 + Math.min(2, Math.floor(b.d * 3 * b.rng.next()));
    for (let i = 0; i < n; i++) enemy(b, 'coal', x0 + 5 + i * 3.5, b.y);
    arc(b, x0 + 2, x0 + len - 2, b.y + 0.9, 1.6, 7);
  },
  nut(b) { const x0 = b.x; gnd(b, 15); enemy(b, 'nut', x0 + 8, b.y); if (b.d > 0.5) enemy(b, 'coal', x0 + 12, b.y); arc(b, x0 + 3, x0 + 13, b.y + 0.9, 1.8, 6); },
  hop(b) { const x0 = b.x; gnd(b, 15); enemy(b, 'gremlin', x0 + 7, b.y); if (b.d > 0.4) enemy(b, 'gremlin', x0 + 11, b.y); arc(b, x0 + 2, x0 + 13, b.y + 1, 2, 7); },
  fly(b) { const x0 = b.x; gnd(b, 15); enemy(b, 'drone', x0 + 8, b.y + 2.4); if (b.d > 0.55) enemy(b, 'drone', x0 + 12, b.y + 3.2); line(b, x0 + 2, b.y + 0.9, x0 + 6, b.y + 0.9, 4); },
  hog(b) { const x0 = b.x; gnd(b, 15); enemy(b, 'hog', x0 + 8, b.y); arc(b, x0 + 4, x0 + 12, b.y + 1.2, 2.2, 6); },
  crates(b) {
    const x0 = b.x; gnd(b, 13);
    crate(b, x0 + 4, b.y, 'candy'); crate(b, x0 + 4, b.y + 1.1, b.rng.chance(0.4) ? 'heart' : 'candy');
    crate(b, x0 + 8.5, b.y, b.rng.chance(0.15) ? 'life' : 'candy');
    arc(b, x0 + 2, x0 + 11, b.y + 2.4, 1.2, 6);
  },
  hill(b) {
    const steps = b.rng.int(3, 5), h = 0.9, w = 2.4, x0 = b.x; gnd(b, 3);
    for (let i = 1; i <= steps; i++) { b.y += h; gnd(b, w, 'ground', false); }
    gnd(b, 4);
    for (let i = 1; i <= steps; i++) { b.y -= h; gnd(b, w, 'ground', false); }
    arc(b, x0 + 3, b.x - 3, b.y + 0.9 + steps * h, 1.2, 8);
    if (b.d > 0.5) enemy(b, 'coal', x0 + 3 + steps * w + 1.5, b.y + steps * h);
  },
  gap(b) {
    const w = 3 + b.d * 1.2 + b.rng.range(0, 0.3), x0 = b.x;
    arc(b, x0 - 0.5, x0 + w + 0.5, b.y + 1, 2.4, 6);
    if (b.d > 0.25 && b.rng.chance(0.5)) b.L.anchors.push({ id: id(b), x: x0 + w / 2, y: b.y + 4.4 });
    b.x += w; gnd(b, 5);
  },
  plat(b) {
    const x0 = b.x, y = b.y, T = 0.5;
    const A = makePlat(id(b), 'oneway', x0 + 1.8, x0 + 5.0, y + 1.2, y + 1.2 - T);
    const Bp = makePlat(id(b), 'oneway', x0 + 6.0, x0 + 9.2, y + 1.2, y + 1.2 - T);
    const C = makePlat(id(b), 'oneway', x0 + 3.8, x0 + 7.0, y + 3.4, y + 3.4 - T);
    b.L.platforms.push(A, Bp, C);
    ornament(b, x0 + 5.4, y + 4.5);
    line(b, x0 + 2.2, y + 2.2, x0 + 4.6, y + 2.2, 3); line(b, x0 + 6.4, y + 2.2, x0 + 8.8, y + 2.2, 3);
    b.x += 11; gnd(b, 5);
  },
  bounce(b) {
    gnd(b, 5); const x0 = b.x; const pad = gnd(b, 2.6, 'bounce', false);
    const hi = makePlat(id(b), 'oneway', x0 - 0.8, x0 + 3.4, b.y + 7.0, b.y + 6.5);
    b.L.platforms.push(hi); void pad;
    ornament(b, x0 + 1.3, b.y + 8.2);
    line(b, x0 + 1.3, b.y + 2, x0 + 1.3, b.y + 6.4, 4);
    gnd(b, 6);
  },
  spikes(b) {
    const x0 = b.x, len = 12; gnd(b, len);
    const w = b.d > 0.5 ? 3.2 : 2.2; hazard(b, 'spikes', x0 + len / 2 - w / 2, x0 + len / 2 + w / 2, 0.8);
    arc(b, x0 + len / 2 - w / 2 - 0.5, x0 + len / 2 + w / 2 + 0.5, b.y + 1, 2.4, 6);
  },
  crumble(b) {
    const x0 = b.x;
    for (let i = 0; i < 4; i++) { const p = makePlat(id(b), 'crumble', x0 + 0.8 + i * 2.8, x0 + 0.8 + i * 2.8 + 2.4, b.y, b.y - 0.8); b.L.platforms.push(p); }
    line(b, x0 + 1.5, b.y + 1, x0 + 10.5, b.y + 1, 7);
    b.x += 12.4; gnd(b, 5);
  },
  moving(b) {
    const x0 = b.x, pitW = 12;
    const p = makePlat(id(b), 'moving', x0 + 4.25, x0 + 7.75, b.y, b.y - 0.8);
    p.cx = x0 + pitW / 2; p.cy = b.y; p.ax = 3.5; p.speed = 0.9; p.phase = b.rng.range(0, 6);
    p.l = p.cx - 1.75; p.r = p.cx + 1.75; b.L.platforms.push(p);
    arc(b, x0 + 1, x0 + 11, b.y + 2, 1.2, 6);
    b.x += pitW; gnd(b, 5);
  },
  ice(b) { const x0 = b.x; gnd(b, 17, 'ice'); enemy(b, 'coal', x0 + 8, b.y); if (b.d > 0.4) enemy(b, 'coal', x0 + 13, b.y); arc(b, x0 + 2, x0 + 15, b.y + 0.9, 1.6, 8); },
  cannon(b) {
    const px = b.x, p = gnd(b, 6); void p;
    b.L.cannons.push({ id: id(b), x: px + 3, y: b.y, a0: 0.52, a1: 1.05, speed: 24, angle: 0.8, occupied: false, cooldown: 0, t: 0 });
    const cx = px + 3;
    for (let i = 0; i < 7; i++) { const u = (i + 1) / 8, dx = 14.5 * u; candy(b, cx + dx, b.y + 0.4 + Math.tan(0.8) * dx - (9.81 * 0 + 38 * dx * dx) / (2 * 576 * Math.cos(0.8) ** 2)); }
    b.x = cx + 11.5; gnd(b, 14);
  },
  secret(b) {
    gnd(b, 6); const x0 = b.x;
    const br = makePlat(id(b), 'brittle', x0, x0 + 3, b.y, b.y - 0.8); b.L.platforms.push(br); b.spans.push({ x0, x1: x0 + 3, y: b.y });
    const floorY = b.y - 5.5;
    const fl = makePlat(id(b), 'bounce', x0, x0 + 3, floorY, floorY - 3); b.L.platforms.push(fl);
    ornament(b, x0 + 1.5, floorY + 1.6); line(b, x0 + 1.5, b.y + 1.6, x0 + 1.5, b.y + 3, 3);
    b.L.secretCount++; b.x += 3; gnd(b, 6);
  },
  belt(b) { const x0 = b.x; const p = gnd(b, 10, 'belt'); b.belt = b.belt ? -b.belt : (b.rng.chance(0.5) ? 1 : -1); p.belt = b.belt * 4.2; enemy(b, 'coal', x0 + 6, b.y); arc(b, x0 + 2, x0 + 8, b.y + 1, 1.6, 6); gnd(b, 5); },
  fire(b) {
    const x0 = b.x; gnd(b, 15);
    hazard(b, 'fire', x0 + 4, x0 + 4.9, 3.2, 2.6, 1.1, 0); hazard(b, 'fire', x0 + 9, x0 + 9.9, 3.2, 2.6, 1.1, 1.3);
    arc(b, x0 + 2, x0 + 13, b.y + 1, 1.8, 8);
  },
  check(b) { const x0 = b.x; gnd(b, 5); b.L.checkpoints.push({ id: id(b), x: x0 + 2.5, y: b.y, active: false }); },
};

export const TOKENS = Object.keys(SEG);

function weightedPool(def: LevelDef) { return def.pool; }

export function makeRecipe(def: LevelDef, rng: Rng): string[] {
  const pool = weightedPool(def);
  const out: string[] = []; let last = '';
  for (let i = 0; i < def.segments; i++) {
    let t = rng.pick(pool), tries = 0;
    while (t === last && tries++ < 6) t = rng.pick(pool);
    out.push(t); last = t;
  }
  const req = def.mode === 'autorun' ? ['bounce', 'bounce', 'plat'] : ['bounce', 'secret', 'plat'];
  const slots = [0.2, 0.5, 0.8].map(f => Math.floor(out.length * f));
  req.forEach((r, i) => { out[slots[i]] = r; });
  const withChecks: string[] = []; let since = 0;
  for (const t of out) { withChecks.push(t); if (++since >= 7) { withChecks.push('check'); since = 0; } }
  return withChecks;
}

function emptyLevel(def: LevelDef): Level {
  return { def, platforms: [], enemies: [], pickups: [], crates: [], hazards: [], zones: [], checkpoints: [], cannons: [], anchors: [],
    spawn: { x: 3, y: 0 }, exit: { x: 0, y: 0 }, width: 0, deathY: -22, ornamentCount: 0, secretCount: 0, candyCount: 0,
    arena: null, autorun: def.mode === 'autorun' ? 10 : 0, chase: def.mode === 'chase' ? { x: -14, speed: def.chaseSpeed ?? 4.2 } : null,
    boss: def.boss ?? null, bossSpawn: null, nextId: 1 };
}

export function buildLevel(def: LevelDef): Level {
  const L = emptyLevel(def);
  const rng = new Rng(def.seed);
  const b: B = { x: 0, y: 0, L, rng, d: def.difficulty, def, spans: [], ornaments: 0, belt: 0 };

  if (def.mode === 'boss') {
    gnd(b, 46, 'ground', false);
    L.platforms.push(makePlat(id(b), 'ground', -3, 0, 16, -DEPTH), makePlat(id(b), 'ground', 46, 49, 16, -DEPTH));
    L.arena = { l: 0, r: 46 }; L.spawn = { x: 8, y: 0 }; L.bossSpawn = { x: 35, y: 0 };
    if (def.boss === 'king' || def.boss === 'mannequin') {
      L.platforms.push(makePlat(id(b), 'oneway', 10, 16, 3.4, 2.9), makePlat(id(b), 'oneway', 30, 36, 3.4, 2.9));
    }
    for (let i = 0; i < 6; i++) candy(b, 8 + i * 4, 1.2);
    L.exit = { x: 23, y: 0 }; L.width = 46;
    return L;
  }

  gnd(b, 16);
  for (let i = 0; i < 5; i++) candy(b, 5 + i * 1.5, 1);
  const recipe = def.recipe ?? makeRecipe(def, rng);
  for (const t of recipe) (SEG[t] ?? SEG.run)(b);
  gnd(b, 8);
  L.exit = { x: b.x + 4, y: b.y };
  gnd(b, 12);
  L.width = b.x;

  // Letters M-E-R-R-Y spread across the longer ground spans.
  const spans = b.spans.filter(s => s.x1 - s.x0 >= 9 && s.x0 > 20 && s.x1 < L.width - 25);
  for (let i = 0; i < 5 && spans.length; i++) {
    const s = spans[Math.min(spans.length - 1, Math.floor(((i + 0.5) / 5) * spans.length))];
    L.pickups.push({ id: id(b), kind: 'letter', x: (s.x0 + s.x1) / 2, y: s.y + 2.3, letter: i, taken: false });
  }
  // A couple of hearts and a 1-up along the way.
  if (spans.length > 4) {
    const s1 = spans[Math.floor(spans.length * 0.35)], s2 = spans[Math.floor(spans.length * 0.8)];
    L.pickups.push({ id: id(b), kind: 'heart', x: s1.x1 - 2, y: s1.y + 1.2, letter: 0, taken: false });
    L.pickups.push({ id: id(b), kind: 'life', x: s2.x0 + 2, y: s2.y + 1.4, letter: 0, taken: false });
  }
  return L;
}
