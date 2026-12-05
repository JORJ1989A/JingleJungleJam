import { buildLevel } from './levelgen';
import { moveBody, groundBelow, overlapBox, isSolid } from './physics';
import type { Body } from './physics';
import { HEROES, partnerMods } from './heroes';
import type { Mods } from './heroes';
import { createBoss, hitBoss, updateBoss } from './boss';
import type { Boss } from './boss';
import { emptyInput } from './types';
import type { Enemy, HeroId, InputState, Level, LevelDef, SimEvent, Platform, Cannon, Anchor, EnemyKind } from './types';

export interface Proj {
  id: number; kind: 'gift' | 'fire' | 'ice' | 'wave' | 'icicle'; x: number; y: number; vx: number; vy: number;
  r: number; life: number; friendly: boolean; warn: number; bounces?: number;
}
export type PlayerMode = 'normal' | 'dead' | 'cannon' | 'flight' | 'hook';
export interface Player extends Body {
  hero: HeroId; partner: HeroId; facing: 1 | -1; hp: number; maxHp: number; invuln: number; stun: number;
  coyote: number; jumpBuf: number; jumpsUsed: number; jumping: boolean; rollT: number; rollCd: number; airRolled: boolean;
  pounding: boolean; specialCd: number; snowT: number; dashT: number; dashSp: number; spinT: number; swapCd: number;
  mode: PlayerMode; deadT: number; cannon: Cannon | null; cannonT: number; flightT: number;
  hookTarget: Anchor | null; hookT: number; anim: string; landSquash: number; trail: { x: number; y: number }[];
  dropT: number; boostT: number; combo: number; lastSafe: { x: number; y: number } | null; safeT: number;
}
export type GameState = 'playing' | 'complete' | 'gameover';

const approach = (v: number, t: number, d: number) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

const WORLD_SPEED = [1, 1.25, 1.1, 1.3, 1.4];
export class Game {
  level: Level; p: Player; boss: Boss | null = null; projectiles: Proj[] = []; events: SimEvent[] = [];
  time = 0; levelTime = 0; candy = 0; lives: number; ornaments = new Set<number>(); letters: boolean[] = [false, false, false, false, false];
  secrets = 0; deaths = 0; state: GameState = 'playing'; exitOpen = true; shake = 0; mods: Mods;
  checkpoint: { x: number; y: number }; input: InputState = emptyInput(); chaseDelay = 2.5; toastMsg = ''; toastT = 0;
  enemiesDefeated = 0; kills = 0; nextPid = 1; introT = 1.4; bounced = 0;
  hitstop = 0; slowT = 0; seenHints = new Set<string>(); deathSpots: number[] = []; stuckShown = new Set<number>(); blockedT = 0; toastQ: string[] = []; rescues = 0; bestCombo = 0;

  infinite = false;
  constructor(def: LevelDef | Level, lead: HeroId, partner: HeroId, lives = 5, opts: { maxHp?: number; infinite?: boolean } = {}) {
    this.infinite = !!opts.infinite;
    this.level = 'platforms' in def ? def : buildLevel(def);
    this.lives = lives;
    const h = HEROES[lead];
    this.mods = partnerMods(partner === lead ? null : partner);
    this.checkpoint = { ...this.level.spawn };
    this.p = {
      x: this.level.spawn.x, y: this.level.spawn.y, w: h.w * 0.75, h: h.h * 0.95, vx: 0, vy: 0, onGround: false, standing: null,
      hero: lead, partner, facing: 1, hp: opts.maxHp ?? 3, maxHp: opts.maxHp ?? 3, invuln: 0, stun: 0, coyote: 0, jumpBuf: 0, jumpsUsed: 0, jumping: false,
      rollT: 0, rollCd: 0, airRolled: false, pounding: false, specialCd: 0, snowT: 0, dashT: 0, dashSp: 0, spinT: 0, swapCd: 0,
      mode: 'normal', deadT: 0, cannon: null, cannonT: 0, flightT: 0, hookTarget: null, hookT: 0, anim: 'idle', landSquash: 0, trail: [],
      dropT: 0, boostT: 0, combo: 0, lastSafe: null, safeT: 0,
    };
    if (this.level.boss && this.level.bossSpawn) { this.boss = createBoss(this.level.boss, this.level.bossSpawn.x, 0); this.exitOpen = false; }
    if (this.level.def.mode === 'boss') this.exitOpen = false;
  }

  // ---- helpers exposed to boss code ----
  emit(t: string, x: number, y: number, n?: number, msg?: string) { this.events.push({ t, x, y, n, msg }); }
  toast(msg: string) {
    if (this.toastT > 0.4 && this.toastMsg !== msg) { if (this.toastQ.length < 4 && !this.toastQ.includes(msg)) this.toastQ.push(msg); return; }
    this.toastMsg = msg; this.toastT = 2.2; this.emit('toast', 0, 0, 0, msg);
  }
  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }
  spawnProj(kind: Proj['kind'], x: number, y: number, vx: number, vy: number, warn: number) {
    const r = kind === 'wave' ? 0.5 : kind === 'icicle' ? 0.5 : 0.4;
    this.projectiles.push({ id: this.nextPid++, kind, x, y, vx, vy, r, life: 6, friendly: false, warn });
  }
  spawnEnemy(kind: EnemyKind, x: number, y: number) {
    const sizes: Record<EnemyKind, [number, number]> = { coal: [1.0, 0.95], nut: [1.0, 1.6], gremlin: [0.95, 0.95], drone: [1.1, 0.9], hog: [1.2, 1.0] };
    const [w, h] = sizes[kind];
    if (this.boss && this.level.enemies.filter(e => e.alive).length >= 4) return;
    this.level.enemies.push({ id: this.level.nextId++, kind, x, y, w, h, vx: 0, vy: 0, dir: x < this.p.x ? 1 : -1, alive: true, deadT: 0, baseX: x, baseY: y, t: 0,
      onGround: false, standing: null, hopT: 0.4, armored: kind === 'nut', spiky: kind === 'hog', active: true, swoop: 0, tx: 0, ty: 0, sx: 0, sy: 0 });
  }
  openExit() {
    this.exitOpen = true; const a = this.level.arena!;
    this.level.pickups.push({ id: this.level.nextId++, kind: 'bell', x: (a.l + a.r) / 2, y: 1.4, letter: 0, taken: false });
    this.toast('The Golden Bell appears!'); this.emit('bellAppear', (a.l + a.r) / 2, 1.4, 0);
  }

  get mode() { return this.p.mode; }
  isAttacking() { const p = this.p; return p.rollT > 0 || p.snowT > 0 || p.dashT > 0 || p.spinT > 0 || p.pounding || p.mode === 'flight'; }

  // ---- main step ----
  step(dt: number, inp: InputState) {
    if (this.state !== 'playing') return;
    if (this.hitstop > 0) { this.hitstop -= dt; this.input = inp; return; }
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.35; }
    this.input = inp; this.time += dt; this.shake = Math.max(0, this.shake - dt * 2.2);
    this.toastT = Math.max(0, this.toastT - dt);
    if (this.toastT <= 0 && this.toastQ.length) this.toast(this.toastQ.shift()!);
    if (this.introT > 0) { this.introT -= dt; if (this.boss) { this.updatePlatforms(dt); return; } }
    this.levelTime += dt;
    this.updatePlatforms(dt);
    this.updatePlayer(dt, inp);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    if (this.boss) { updateBoss(this, this.boss, dt); this.updateBossContact(); }
    this.updatePickups(dt);
    this.updateMisc(dt);
  }

  private updatePlatforms(dt: number) {
    for (const p of this.level.platforms) {
      p.dx = 0; p.dy = 0;
      if (p.kind === 'moving') {
        const w = p.r - p.l, nx = p.cx + Math.sin(this.time * p.speed + p.phase) * p.ax;
        const ny = p.cy + Math.sin(this.time * p.speed * 0.9 + p.phase) * p.ay;
        p.dx = nx - w / 2 - p.l; p.dy = ny - p.t; p.l = nx - w / 2; p.r = nx + w / 2; p.b += p.dy; p.t = ny;
      } else if (p.kind === 'crumble') {
        if (p.fallen) { p.respawnT -= dt; p.fallV += 30 * dt; if (p.respawnT <= 0) { p.fallen = false; p.crumbleT = -1; p.fallV = 0; } }
        else if (p.crumbleT >= 0) { p.crumbleT += dt; if (p.crumbleT > 0.55) { p.fallen = true; p.respawnT = 3.2; p.fallV = 0; this.emit('crumble', (p.l + p.r) / 2, p.t, 0); } }
      }
    }
    for (const h of this.level.hazards) {
      if (h.kind === 'fire') { const u = (this.time + h.phase) % h.period; h.active = u < h.onT; h.warn = !h.active && u > h.period - 0.55; }
    }
    for (const c of this.level.cannons) { c.t += dt; c.cooldown = Math.max(0, c.cooldown - dt); if (!c.occupied) c.angle = c.a0 + (c.a1 - c.a0) * (0.5 + 0.5 * Math.sin(c.t * 2)); }
  }

  // ---- player ----
  hurtPlayer(srcX: number, dmg = 1) {
    const p = this.p, h = HEROES[p.hero];
    if (p.invuln > 0 || p.snowT > 0 || p.mode === 'dead' || p.mode === 'flight' || p.mode === 'cannon') return;
    p.hp -= dmg; p.invuln = 1.7 * this.mods.invuln; p.pounding = false; p.rollT = 0; p.dashT = 0; p.spinT = 0; p.combo = 0; this.hitstop = 0.08;
    this.emit('hurt', p.x, p.y + 1, 0);
    if (p.hp <= 0) { this.killPlayer('hurt'); return; }
    if (!h.knockResist) { p.vx = (p.x < srcX ? -1 : 1) * 7; p.vy = 9; p.stun = 0.28; }
    else { p.vy = 5; }
  }
  killPlayer(why: string) {
    const p = this.p; if (p.mode === 'dead') return;
    p.mode = 'dead'; p.deadT = 1.3; p.vy = 14; p.vx = 0; p.pounding = false; this.deaths++; this.deathSpots.push(p.x);
    this.emit('die', p.x, p.y + 1, 0, why);
  }
  private respawn() {
    const p = this.p;
    if (!this.infinite) this.lives--;
    if (this.lives < 0) { this.state = 'gameover'; this.emit('gameover', p.x, p.y, 0); return; }
    p.mode = 'normal'; p.hp = p.maxHp; p.x = this.checkpoint.x; p.y = this.checkpoint.y; p.vx = p.vy = 0;
    p.invuln = 2.5; p.rollT = p.snowT = p.dashT = p.spinT = 0; p.pounding = false; p.onGround = false; p.standing = null;
    if (this.level.chase) { this.level.chase.x = this.checkpoint.x - 16; this.chaseDelay = 2; }
    this.projectiles.length = 0; this.emit('respawn', p.x, p.y, 0);
  }

  private special() {
    const p = this.p, h = HEROES[p.hero], inp = this.input;
    p.specialCd = 1.0;
    switch (h.kind) {
      case 'roll': p.snowT = h.spT; p.vx = p.facing * h.spS; p.specialCd = h.spCd; this.emit('special', p.x, p.y, 0); break;
      case 'hook': {
        let tgt: Anchor | null = null, best = 99;
        for (const a of this.level.anchors) { const dx = (a.x - p.x) * p.facing; if (dx > -1.5 && dx < 8 && Math.abs(a.y - (p.y + 1)) < 7 && Math.abs(a.x - p.x) < best) { best = Math.abs(a.x - p.x); tgt = a; } }
        if (tgt) { p.mode = 'hook'; p.hookTarget = tgt; p.hookT = 0; p.specialCd = 0.6; this.emit('hook', tgt.x, tgt.y, 0); }
        else { p.dashT = h.spT; p.dashSp = h.spS; p.vy = 0; p.specialCd = h.spCd; this.emit('special', p.x, p.y, 0); }
        break;
      }
      case 'dash': p.dashT = h.spT; p.dashSp = h.spS; p.vy = Math.max(p.vy, 0); p.specialCd = h.spCd; this.emit('special', p.x, p.y, 0); break;
      case 'throw':
        this.projectiles.push({ id: this.nextPid++, kind: 'gift', x: p.x + p.facing * 0.7, y: p.y + 1.1, vx: p.facing * h.spS + p.vx * 0.3, vy: 7, r: 0.4, life: 2.2, friendly: true, warn: 0 });
        p.specialCd = h.spCd; this.emit('throw', p.x, p.y + 1, 0); break;
      case 'spin': p.spinT = h.spT; p.vy = Math.max(p.vy, 3.5); p.specialCd = h.spCd; this.emit('spin', p.x, p.y + 1, 0); break;
      case 'quake':
        if (!p.onGround) { p.pounding = true; p.vy = -38; p.vx *= 0.2; }
        else { this.radial(p.x, p.y + 0.4, h.spS, true); this.shake = Math.max(this.shake, 0.9); this.emit('quake', p.x, p.y, 0); this.breakBrittleNear(p.x, p.y, h.spS); p.specialCd = h.spCd; }
        break;
      case 'leap': p.vy = h.spS; p.onGround = false; p.standing = null; p.jumping = true; p.specialCd = h.spCd; this.emit('special', p.x, p.y, 0); break;
      case 'blast': this.radial(p.x + p.facing * 1.2, p.y + 0.9, h.spS, true); this.shake = Math.max(this.shake, 0.5); this.emit('quake', p.x + p.facing * 1.2, p.y, 0); this.breakBrittleNear(p.x, p.y, h.spS); p.specialCd = h.spCd; break;
    }
    void h; void inp;
  }

  radial(x: number, y: number, r: number, breakCrates: boolean) {
    for (const e of this.level.enemies) if (e.alive && Math.hypot(e.x - x, (e.y + e.h / 2) - y) < r + e.w / 2) this.killEnemy(e);
    if (breakCrates) for (const c of this.level.crates) if (!c.broken && Math.hypot(c.x - x, c.y + c.h / 2 - y) < r + 0.6) this.breakCrate(c);
    for (let i = this.projectiles.length - 1; i >= 0; i--) { const pr = this.projectiles[i]; if (!pr.friendly && pr.kind !== 'icicle' && Math.hypot(pr.x - x, pr.y - y) < r) this.projectiles.splice(i, 1); }
    if (this.boss && this.boss.state === 'stunned' && Math.hypot(this.boss.x - x, this.boss.y + this.boss.h / 2 - y) < r + this.boss.w / 2) hitBoss(this, this.boss);
  }
  breakBrittleNear(x: number, y: number, r: number) {
    for (const pl of this.level.platforms) if (pl.kind === 'brittle' && !pl.broken && pl.t <= y + 0.3 && pl.t >= y - 1.2 && pl.r > x - r && pl.l < x + r) this.breakBrittle(pl);
  }
  breakBrittle(pl: Platform) { pl.broken = true; this.secrets++; this.emit('break', (pl.l + pl.r) / 2, pl.t, 0); this.emit('secret', (pl.l + pl.r) / 2, pl.t, 0); this.toast('Secret room found!'); }

  private updatePlayer(dt: number, inp: InputState): void {
    const p = this.p, h = HEROES[p.hero], lv = this.level, mods = this.mods;
    p.invuln = Math.max(0, p.invuln - dt); p.stun = Math.max(0, p.stun - dt); p.rollCd = Math.max(0, p.rollCd - dt);
    p.specialCd = Math.max(0, p.specialCd - dt); p.swapCd = Math.max(0, p.swapCd - dt); p.landSquash = Math.max(0, p.landSquash - dt * 4);
    p.dropT = Math.max(0, p.dropT - dt); p.boostT = Math.max(0, p.boostT - dt);
    p.rollT = Math.max(0, p.rollT - dt); p.snowT = Math.max(0, p.snowT - dt); p.dashT = Math.max(0, p.dashT - dt); p.spinT = Math.max(0, p.spinT - dt);

    if (p.mode === 'dead') { p.deadT -= dt; p.vy -= 38 * dt; p.y += p.vy * dt; p.anim = 'dead'; if (p.deadT <= 0) this.respawn(); return; }

    if (inp.swapPressed && p.swapCd <= 0 && p.partner !== p.hero && p.mode === 'normal') {
      const old = p.hero; p.hero = p.partner; p.partner = old; this.mods = partnerMods(p.partner); p.swapCd = 0.6; p.invuln = Math.max(p.invuln, 0.6);
      const nh = HEROES[p.hero]; p.w = nh.w * 0.75; p.h = nh.h * 0.95; p.rollT = p.snowT = p.dashT = p.spinT = 0; p.jumpsUsed = 0;
      this.emit('swap', p.x, p.y + 1, 0);
      this.updatePlayer(0.0001, { ...inp, swapPressed: false }); return;
    }

    if (p.mode === 'cannon') {
      const c = p.cannon!; p.cannonT += dt; c.t += dt; c.angle = c.a0 + (c.a1 - c.a0) * (0.5 + 0.5 * Math.sin(c.t * 2));
      p.x = c.x; p.y = c.y + 0.3; p.vx = p.vy = 0; p.anim = 'cannon';
      if (inp.jumpPressed || inp.rollPressed || inp.specialPressed || p.cannonT > 3.4) {
        p.mode = 'flight'; p.vx = Math.cos(c.angle) * c.speed; p.vy = Math.sin(c.angle) * c.speed; p.flightT = 0; p.facing = 1;
        c.occupied = false; c.cooldown = 1.2; this.emit('cannon', c.x, c.y + 1, 1);
      }
      return;
    }
    if (p.mode === 'hook') {
      const a = p.hookTarget!; p.hookT += dt; p.anim = 'hook';
      const dx = a.x - p.x, dy = a.y - (p.y + 1.0), d = Math.hypot(dx, dy);
      if (d < 0.8 || p.hookT > 0.9) { p.mode = 'normal'; p.vx = p.facing * 9; p.vy = 13; p.jumpsUsed = 0; p.hookTarget = null; }
      else { p.x += (dx / d) * 26 * dt; p.y += (dy / d) * 26 * dt; p.vx = (dx / d) * 8; p.vy = 0; p.facing = dx >= 0 ? 1 : -1; }
      return;
    }

    // Facing & horizontal intent
    let dirIn = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const auto = lv.autorun > 0;
    if (auto) dirIn = 1;
    if (p.stun > 0) dirIn = 0;
    if (dirIn !== 0 && p.mode === 'normal' && p.rollT <= 0 && p.dashT <= 0) p.facing = dirIn > 0 ? 1 : -1;
    const maxSp = h.speed * mods.speed * (auto ? lv.autorun / 8 * (inp.left ? 0.7 : inp.right ? 1.08 : 1) : 1);
    const ice = p.standing?.kind === 'ice';

    if (p.mode === 'flight') {
      p.flightT += dt;
    } else if (p.rollT > 0) {
      p.vx = p.facing * h.rollSpeed;
    } else if (p.boostT > 0 && !p.onGround) {
      p.vx = approach(p.vx, dirIn * maxSp * 1.15 + (dirIn === 0 ? p.facing * maxSp * 0.6 : 0), 6 * dt);
    } else if (p.dashT > 0) {
      p.vx = p.facing * p.dashSp;
    } else if (p.snowT > 0) {
      if (dirIn !== 0) p.facing = dirIn > 0 ? 1 : -1;
      p.vx = approach(p.vx, p.facing * 16, 80 * dt);
    } else if (p.stun <= 0) {
      const acc = p.onGround ? (ice ? 9 : 85) : 48;
      if (dirIn !== 0) p.vx = approach(p.vx, dirIn * maxSp, acc * dt);
      else p.vx = approach(p.vx, 0, p.onGround ? (ice ? 2.4 : 75) : 7 * dt * 60 * dt);
    }

    this.zoneEffects(dt, maxSp);

    // Jump
    if (p.onGround) { p.coyote = 0.12; p.jumpsUsed = 0; p.airRolled = false; } else p.coyote -= dt;
    if (inp.jumpPressed) p.jumpBuf = 0.16; else p.jumpBuf -= dt;
    if (inp.down && inp.jumpPressed && p.onGround && p.standing?.kind === 'oneway' && p.mode === 'normal') { p.dropT = 0.3; p.y -= 0.06; p.onGround = false; p.standing = null; p.jumpBuf = 0; this.emit('drop', p.x, p.y, 0); }
    if (p.jumpBuf > 0 && p.mode === 'normal' && p.stun <= 0 && !p.pounding) {
      if (p.onGround && p.standing?.kind === 'bounce') { p.vy = 27 * this.mods.bounce; p.jumpBuf = 0; p.jumping = false; p.coyote = 0; this.emit('bounce', p.x, p.y, 1); }
      else if (p.coyote > 0) {
        p.vy = h.jumpV * mods.jump; p.jumpBuf = 0; p.coyote = 0; p.jumping = true; this.emit('jump', p.x, p.y, 0);
        if (p.rollT > 0) { p.rollT = 0; p.boostT = 0.45; p.vx = p.facing * h.rollSpeed * 1.1; this.emit('rolljump', p.x, p.y, 0); }
      }
      else if (h.doubleJump && p.jumpsUsed < 1 && !p.onGround) { p.vy = h.jumpV * 0.92 * mods.jump; p.jumpsUsed++; p.jumpBuf = 0; p.jumping = true; this.emit('jump', p.x, p.y, 1); }
    }
    if (!inp.jump && p.jumping && p.vy > 0) { p.vy *= 0.5; p.jumping = false; }
    if (p.vy <= 0) p.jumping = false;

    // Roll / specials / pound
    if (inp.rollPressed && p.rollCd <= 0 && p.rollT <= 0 && p.mode === 'normal' && !p.pounding && p.stun <= 0 && p.snowT <= 0 && p.dashT <= 0 && (p.onGround || !p.airRolled)) {
      p.rollT = h.rollTime * mods.roll; p.rollCd = p.rollT + 0.2; if (!p.onGround) p.airRolled = true; this.emit('roll', p.x, p.y, 0);
    }
    if (inp.specialPressed && p.specialCd <= 0 && p.mode === 'normal' && !p.pounding && p.stun <= 0) this.special();
    else if (inp.specialPressed && p.specialCd > 0 && p.mode === 'normal' && this.blockedT <= 0) { this.blockedT = 1.5; this.toast('Special is recharging…'); }
    if (inp.downPressed && !p.onGround && !p.pounding && p.mode === 'normal' && p.snowT <= 0) { p.pounding = true; p.vy = -36; p.vx *= 0.2; p.rollT = 0; this.emit('poundStart', p.x, p.y, 0); }

    // Gravity
    if (p.pounding) { p.vy = -36; p.vx *= 0.9; }
    else {
      let g = h.gravity; if (p.dashT > 0) g *= 0.1; if (p.spinT > 0) g *= 0.25; if (p.vy < 0) g *= 1.2;
      if (inp.jump && Math.abs(p.vy) < 2.4 && !p.onGround && p.mode === 'normal') g *= 0.62;
      p.vy -= g * dt;
      if (h.glide && inp.jump && p.vy < -2.6 && !p.onGround && p.mode === 'normal' && p.stun <= 0) p.vy = Math.max(p.vy, -2.6);
      p.vy = Math.max(p.vy, h.floaty ? -15 : -32);
    }
    // Hitbox
    p.h = (p.rollT > 0 || p.snowT > 0) ? h.h * 0.6 : h.h * 0.95;

    const res = moveBody(p, lv.platforms, dt);
    if (p.standing?.kind === 'belt' && p.mode === 'normal') p.x += p.standing.belt * dt;
    if (res.wall !== 0) {
      const brittleWall = res.wallPlat?.kind === 'brittle';
      if (brittleWall && (p.rollT > 0 || p.snowT > 0 || p.dashT > 0)) this.breakBrittle(res.wallPlat!);
      else { if (p.rollT > 0) { p.rollT = 0; this.emit('bonk', p.x + res.wall * p.w / 2, p.y + 0.8, 0); } p.vx = 0; }
    }
    if (res.landed) {
      if (res.wasAirborne) {
        p.landSquash = 1; this.emit('land', p.x, p.y, 0); p.jumpsUsed = 0; p.combo = 0;
        if (p.pounding) {
          p.pounding = false; const r = HEROES[p.hero].poundRadius * mods.poundMul;
          this.radial(p.x, p.y + 0.3, r, true); this.shake = Math.max(this.shake, 0.55 + r * 0.08); this.emit('pound', p.x, p.y, r);
          this.breakBrittleNear(p.x, p.y + 0.01, 0.2);
          if (res.landed.kind === 'brittle') { p.vy = -6; }
        }
        if (res.landed.kind === 'bounce') { p.vy = 21 * mods.bounce; this.emit('bounce', p.x, p.y, 0); this.bounced++; p.onGround = false; p.standing = null; p.jumping = false; }
      }
      if (res.landed.kind === 'crumble' && res.landed.crumbleT < 0) res.landed.crumbleT = 0;
    }
    if (p.mode === 'flight' && (p.onGround || p.flightT > 3.2 || res.wall !== 0)) { p.mode = 'normal'; p.vx *= 0.5; }

    // Bounds
    if (lv.arena) p.x = Math.max(lv.arena.l + p.w / 2, Math.min(lv.arena.r - p.w / 2, p.x));
    else if (p.x < 0.6) { p.x = 0.6; if (p.vx < 0) p.vx = 0; }
    if (p.onGround && p.standing && p.mode === 'normal' && (p.standing.kind === 'ground' || p.standing.kind === 'ice' || p.standing.kind === 'belt') && p.x > p.standing.l + 1 && p.x < p.standing.r - 1 && p.standing.r - p.standing.l >= 3) {
      p.safeT += dt; if (p.safeT > 0.35) { p.lastSafe = { x: p.x, y: p.y }; p.safeT = 0; }
    } else if (!p.onGround) p.safeT = 0;
    if (p.y < lv.deathY) {
      const ok = p.lastSafe && p.hp > 1 && !lv.arena && !(lv.chase && p.lastSafe.x < lv.chase.x + 4);
      if (ok) {
        p.hp -= 1; p.x = p.lastSafe!.x; p.y = p.lastSafe!.y + 0.05; p.vx = p.vy = 0; p.invuln = 2; p.rollT = p.snowT = p.dashT = p.spinT = 0; p.pounding = false; p.mode = 'normal'; p.combo = 0; this.rescues++;
        this.emit('rescue', p.x, p.y, 0); this.toast('Whoa! Rescued from the pit (-1 heart)'); return;
      }
      this.killPlayer('pit'); return;
    }

    // Hazards, cannons, anchors
    for (const hz of lv.hazards) if (hz.active && overlapBox(p.x, p.y, p.w * 0.8, p.h * 0.8, (hz.l + hz.r) / 2, hz.b, hz.r - hz.l, hz.t - hz.b)) {
      if (p.snowT <= 0) { this.hurtPlayer((hz.l + hz.r) / 2, p.hero === 'frosty' && hz.kind === 'fire' ? 2 : 1); if ((p.mode as PlayerMode) !== 'dead') p.vy = Math.max(p.vy, 10); }
    }
    for (const c of lv.cannons) {
      if (p.mode === 'normal' && !c.occupied && c.cooldown <= 0 && Math.abs(p.x - c.x) < 1.0 && Math.abs(p.y + 0.8 - (c.y + 0.7)) < 1.6) {
        c.occupied = true; p.cannon = c; p.mode = 'cannon'; p.cannonT = 0; p.rollT = 0; p.pounding = false; this.emit('cannonEnter', c.x, c.y, 0);
      }
    }
    // Spin attack & roll collisions with objects
    if (p.spinT > 0) this.radial(p.x, p.y + 1, 2.7, true);
    if (p.rollT > 0 || p.snowT > 0 || p.dashT > 0) for (const c of lv.crates) if (!c.broken && overlapBox(p.x, p.y, p.w + 0.5, p.h, c.x, c.y, c.w, c.h)) this.breakCrate(c);
    if (p.snowT > 0 && Math.random() < dt * 20) this.emit('snowtrail', p.x, p.y + 0.5, 0);

    // anim
    p.anim = p.pounding ? 'pound' : p.snowT > 0 ? 'snow' : p.rollT > 0 ? 'roll' : p.spinT > 0 ? 'spin' : p.dashT > 0 ? 'dash' : p.mode === 'flight' ? 'flight'
      : p.stun > 0 ? 'hurt' : !p.onGround ? (p.vy > 0 ? 'jump' : (HEROES[p.hero].glide && this.input.jump && p.vy < -1 ? 'glide' : 'fall')) : Math.abs(p.vx) > 0.8 ? 'run' : 'idle';
    p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 40) p.trail.shift();
  }

  // ---- enemies ----
  killEnemy(e: Enemy) {
    if (!e.alive) return; e.alive = false; e.deadT = 0.6; this.kills++; this.hitstop = Math.max(this.hitstop, 0.03);
    this.emit('kill', e.x, e.y + e.h / 2, e.kind === 'nut' ? 1 : 0);
    this.addCandy(2);
  }
  addCandy(n: number) { this.candy += n; while (this.candy >= 65) { this.candy -= 65; this.lives++; this.emit('life', this.p.x, this.p.y + 2, 0); this.toast('65 candy! Extra life!'); } }
  breakCrate(c: { broken: boolean; x: number; y: number; contents: string; w: number; h: number }) {
    if (c.broken) return; c.broken = true; this.emit('crate', c.x, c.y + 0.5, 0);
    if (c.contents === 'candy') { this.addCandy(5); this.emit('candy', c.x, c.y + 1, 5); }
    if (c.contents === 'heart') this.level.pickups.push({ id: this.level.nextId++, kind: 'heart', x: c.x, y: c.y + 0.8, letter: 0, taken: false });
    if (c.contents === 'life') this.level.pickups.push({ id: this.level.nextId++, kind: 'life', x: c.x, y: c.y + 0.8, letter: 0, taken: false });
  }

  private updateEnemies(dt: number) {
    const p = this.p, lv = this.level, inp = this.input;
    for (const e of lv.enemies) {
      if (!e.alive) { e.deadT -= dt; continue; }
      e.active = Math.abs(e.x - p.x) < 40 || !!this.boss;
      if (!e.active) continue;
      e.t += dt;
      if (e.kind === 'drone') {
        const nx = e.baseX + Math.sin(e.t * 0.9) * 4; e.dir = Math.cos(e.t * 0.9) > 0 ? 1 : -1;
        e.hopT -= dt;
        if (e.swoop > 0) {
          e.swoop -= dt; const u = e.swoop > 0.5 ? (1 - (e.swoop - 0.5) / 0.5) : e.swoop / 0.5;
          e.x = e.sx + (e.tx - e.sx) * u; e.y = e.sy + (e.ty - e.sy) * u; e.dir = e.tx > e.sx ? 1 : -1;
          if (e.swoop <= 0) e.hopT = 3;
        } else {
          e.x = nx; e.y = e.baseY + Math.sin(e.t * 1.7) * 0.6;
          if (e.hopT <= 0 && Math.abs(p.x - e.x) < 5.5 && p.y < e.y - 0.6 && p.y > e.y - 6 && p.mode === 'normal') { e.swoop = 1.0; e.sx = e.x; e.sy = e.y; e.tx = p.x; e.ty = p.y + 0.6; this.emit('swoop', e.x, e.y, 0); }
        }
      } else {
        const speed = (e.kind === 'nut' ? 1.6 : e.kind === 'hog' ? 1.9 : 2.3) * (WORLD_SPEED[lv.def.world] ?? 1);
        if (e.kind === 'gremlin') {
          e.hopT -= dt;
          if (e.onGround) { e.vx = 0; if (e.hopT <= 0) { e.hopT = 1.2; e.dir = Math.abs(p.x - e.x) < 14 ? (p.x > e.x ? 1 : -1) : e.dir; if (!groundBelow(lv.platforms, e.x + e.dir * 3.4, e.y, 5)) e.dir *= -1; e.vy = 11.5; e.vx = e.dir * 3.6; } }
        } else if (e.onGround) {
          e.vx = e.dir * speed;
          if (!groundBelow(lv.platforms, e.x + e.dir * (e.w / 2 + 0.3), e.y, 1.3)) e.dir *= -1;
        }
        e.vy -= 38 * dt; e.vy = Math.max(e.vy, -30);
        const r = moveBody(e, lv.platforms, dt);
        if (r.wall !== 0) e.dir = -r.wall;
        if (e.y < lv.deathY) { e.alive = false; e.deadT = 0; }
        if (this.boss && lv.arena) e.x = Math.max(lv.arena.l + 1, Math.min(lv.arena.r - 1, e.x));
      }
      // Contact with the player
      if (p.mode === 'dead' || p.mode === 'cannon' || p.mode === 'hook') continue;
      const attacking = this.isAttacking();
      if (overlapBox(p.x, p.y, p.w + (attacking ? 0.5 : 0), p.h, e.x, e.y, e.w * 0.9, e.h)) {
        if (attacking) { this.killEnemy(e); if (p.pounding) { /* handled at landing */ } }
        else if (p.vy < 0 && p.y > e.y + e.h * 0.5 && p.mode === 'normal') {
          if (e.spiky) this.hurtPlayer(e.x);
          else if (e.armored) { p.vy = 10; this.emit('clink', e.x, e.y + e.h, 0); }
          else {
            this.killEnemy(e); p.vy = (inp.jump ? 17 : 12) * HEROES[p.hero].bounceMul * this.mods.bounce; p.jumpsUsed = 0; p.jumping = false; p.airRolled = false;
            p.combo++; this.bestCombo = Math.max(this.bestCombo, p.combo); this.emit('stomp', e.x, e.y + e.h, p.combo);
            if (p.combo >= 2) { this.addCandy(Math.min(20, p.combo * 3)); this.toast(`Stomp combo x${p.combo}!`); }
          }
        } else this.hurtPlayer(e.x);
      }
    }
    // Remove long-dead
    if (lv.enemies.length > 400) lv.enemies = lv.enemies.filter(e => e.alive || e.deadT > 0);
  }

  private updateBossContact() {
    const b = this.boss!, p = this.p; if (b.state === 'dead' || b.state === 'intro' || p.mode === 'dead') return;
    if (!overlapBox(p.x, p.y, p.w + (this.isAttacking() ? 0.4 : 0), p.h, b.x, b.y, b.w * 0.8, b.h * 0.9)) return;
    const vulnerable = b.state === 'stunned' && b.invuln <= 0;
    const above = p.vy < 0 && p.y > b.y + b.h * 0.6;
    if (vulnerable && (above || this.isAttacking())) {
      hitBoss(this, b);
      if (above) { p.vy = 16; p.jumpsUsed = 0; p.pounding = false; }
      else { p.vx = -Math.sign(b.x - p.x) * 8; p.rollT = 0; p.snowT = 0; p.dashT = 0; p.vy = 7; }
    } else if (above && p.mode === 'normal') { p.vy = 14; p.pounding = false; this.emit('clink', b.x, b.y + b.h, 0); }
    else if (this.isAttacking() && !vulnerable) { p.vx = -Math.sign(b.x - p.x) * 6; p.rollT = 0; p.dashT = 0; p.vy = Math.max(p.vy, 5); this.emit('clink', b.x, p.y + 1, 0); }
    else if (b.state !== 'stunned' && b.state !== 'hurt') this.hurtPlayer(b.x);
  }

  // ---- projectiles ----
  private updateProjectiles(dt: number) {
    const p = this.p, lv = this.level;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]; pr.life -= dt; let remove = pr.life <= 0;
      if (pr.warn > 0) { pr.warn -= dt; if (pr.kind === 'icicle' && pr.warn <= 0) pr.vy = -22; }
      else {
        if (pr.kind === 'gift') pr.vy -= 30 * dt;
        if (pr.kind === 'icicle' && pr.vy === 0) pr.vy = -22;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
        if (pr.kind === 'wave' && (pr.x < (lv.arena?.l ?? 0) || pr.x > (lv.arena?.r ?? 1e9))) remove = true;
        if ((pr.kind === 'fire' || pr.kind === 'ice') && (pr.y < 0.2 || (lv.arena && (pr.x < lv.arena.l || pr.x > lv.arena.r)))) { remove = true; this.emit('poof', pr.x, Math.max(pr.y, 0), pr.kind === 'fire' ? 1 : 2); }
        if (pr.kind === 'icicle' && pr.y < 0.1) { remove = true; this.emit('shatter', pr.x, 0, 0); }
        if (pr.kind === 'gift') {
          for (const pl of lv.platforms) if (isSolid(pl) && pl.kind !== 'oneway' && pr.x > pl.l && pr.x < pl.r && pr.y > pl.b && pr.y < pl.t) {
            if (pr.vy < 0 && pr.y > pl.t - 0.7 && (pr.bounces ?? 0) < 1) { pr.bounces = (pr.bounces ?? 0) + 1; pr.vy = 8; pr.y = pl.t + 0.4; this.emit('poof', pr.x, pr.y, 3); }
            else { remove = true; this.emit('poof', pr.x, pr.y, 3); }
          }
          for (const e of lv.enemies) if (e.alive && overlapBox(pr.x, pr.y - pr.r, pr.r * 2, pr.r * 2, e.x, e.y, e.w, e.h)) { this.killEnemy(e); remove = true; }
          for (const c of lv.crates) if (!c.broken && overlapBox(pr.x, pr.y - pr.r, pr.r * 2, pr.r * 2, c.x, c.y, c.w, c.h)) { this.breakCrate(c); remove = true; }
          if (this.boss && overlapBox(pr.x, pr.y - pr.r, pr.r * 2, pr.r * 2, this.boss.x, this.boss.y, this.boss.w * 0.8, this.boss.h)) { hitBoss(this, this.boss); remove = true; this.emit('poof', pr.x, pr.y, 3); }
        } else if (p.mode !== 'dead') {
          const hit = pr.kind === 'wave'
            ? overlapBox(p.x, p.y, p.w, p.h, pr.x, pr.y - 0.4, 1.0, 0.8)
            : overlapBox(p.x, p.y, p.w, p.h, pr.x, pr.y - pr.r, pr.r * 2, pr.r * 2);
          if (hit && pr.warn <= 0) {
            if (p.snowT > 0 || p.spinT > 0) { if (pr.kind !== 'wave') remove = true; }
            else { this.hurtPlayer(pr.x); if (pr.kind !== 'wave') remove = true; }
          }
        }
      }
      if (remove) this.projectiles.splice(i, 1);
    }
  }

  // ---- pickups & misc ----
  private updatePickups(dt: number) {
    const p = this.p, lv = this.level; if (p.mode === 'dead') return;
    const mag = this.mods.magnet;
    for (const k of lv.pickups) {
      if (k.taken) continue;
      const dx = p.x - k.x, dy = (p.y + p.h / 2) - k.y;
      let d = Math.hypot(dx, dy);
      if (k.kind === 'candy' && mag > 0 && d < mag && d > 0.01) { k.x += (dx / d) * 16 * dt; k.y += (dy / d) * 16 * dt; d = Math.hypot(p.x - k.x, p.y + p.h / 2 - k.y); }
      if ((k.kind === 'ornament' || k.kind === 'letter') && d < 2.6 && d > 0.01) { k.x += (dx / d) * 9 * dt; k.y += (dy / d) * 9 * dt; d = Math.hypot(p.x - k.x, p.y + p.h / 2 - k.y); }
      const reach = k.kind === 'candy' ? 0.95 : k.kind === 'ornament' || k.kind === 'letter' ? 1.5 : 1.2;
      if (d > reach) continue;
      k.taken = true;
      switch (k.kind) {
        case 'candy': this.addCandy(1); this.emit('candy', k.x, k.y, 1); break;
        case 'ornament': this.ornaments.add(k.id); this.emit('ornament', k.x, k.y, 0); this.toast(`Golden Ornament ${this.ornaments.size}/${lv.ornamentCount}`); break;
        case 'letter': this.letters[k.letter] = true; this.emit('letter', k.x, k.y, k.letter); break;
        case 'heart': p.hp = Math.min(p.maxHp, p.hp + 1); this.emit('heart', k.x, k.y, 0); break;
        case 'life': this.lives++; this.emit('life', k.x, k.y, 0); this.toast('Extra life!'); break;
        case 'bell': this.complete(); break;
      }
    }
    for (const c of lv.crates) {
      if (c.broken) continue;
      if (p.vy < -5 && p.mode === 'normal' && overlapBox(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h) && p.y > c.y + c.h * 0.5) { this.breakCrate(c); p.vy = 9; }
    }
    for (const cp of lv.checkpoints) {
      if (!cp.active && Math.abs(p.x - cp.x) < 1.3 && Math.abs(p.y - cp.y) < 2.5) {
        cp.active = true; this.checkpoint = { x: cp.x, y: cp.y }; p.hp = p.maxHp; this.emit('check', cp.x, cp.y, 0); this.toast('Checkpoint!');
      }
    }
  }

  private static HINTS = [
    { x: 8, msg: 'Hold → to run. Press Space to jump!' }, { x: 30, msg: 'Jump on enemies to stomp them' }, { x: 58, msg: 'Press Shift to roll: it breaks crates' },
    { x: 95, msg: 'Press ↓ in the air to ground pound' }, { x: 140, msg: 'Press Tab to swap heroes. Your partner gives a perk!' },
    { x: 190, msg: 'Press C for your hero special' }, { x: 240, msg: 'Pound cracked floors to find secret rooms' },
  ];
  get chaseGap() { return this.level.chase ? this.p.x - this.level.chase.x : 99; }
  /** World mechanics: wind pushes sideways, honey slows ground running, steam vents lift. */
  private zoneEffects(dt: number, maxSp: number) {
    const p = this.p; if (p.mode !== 'normal' && p.mode !== 'flight') return;
    for (const z of this.level.zones) {
      if (p.x < z.l || p.x > z.r || p.y > z.t || p.y < z.b - 1.5) continue;
      if (z.kind === 'wind') { if (p.rollT <= 0 && p.dashT <= 0) { p.x += z.force * 0.3 * dt; if (!p.onGround) p.vx += z.force * dt; } }
      else if (z.kind === 'honey') { if (p.onGround && p.rollT <= 0) p.vx = Math.max(-maxSp * z.force, Math.min(maxSp * z.force, p.vx)); }
      else { p.vy = Math.min(p.vy + z.force * dt, 10); p.onGround = false; p.standing = null; p.jumping = false; }
    }
  }
  private tip(key: string, msg: string) { if (this.seenHints.has(key)) return; this.seenHints.add(key); this.toast(msg); }
  /** Teaching tips: each shows once ever (persisted by the app), the first time the player meets the thing. */
  private tipUpdate(dt: number) {
    const p = this.p, lv = this.level; this.blockedT = Math.max(0, this.blockedT - dt);
    if (p.mode !== 'normal' || this.state !== 'playing') return;
    if (lv.def.id === 'w1l1') Game.HINTS.forEach((h, i) => { if (p.x > h.x) this.tip('t' + i, h.msg); });
    const KINDS: Partial<Record<string, string>> = {
      ice: 'Ice is slippery: start slowing down early.', crumble: 'Crumbling floor! Keep moving and do not wait.', bounce: 'Bouncy pad! Hold Space as you land to bounce higher.',
      belt: 'Conveyor belt: it carries you along. Run against it to hold your place.', oneway: 'Thin platforms: press down and jump to drop through.',
      moving: 'Moving platform: wait for it, then hop on.', brittle: 'Cracked floor: ground-pound it to find a secret room.',
    };
    const ahead = p.x + 9;
    for (const pl of lv.platforms) if (pl.r > p.x - 2 && pl.l < ahead) { const m = KINDS[pl.kind]; if (m) this.tip('k:' + pl.kind, m); }
    for (const z of lv.zones) if (z.r > p.x - 2 && z.l < ahead) this.tip('k:' + z.kind, z.kind === 'wind' ? 'Gusty wind! It pushes you along or against you. Lean into it.' : z.kind === 'honey' ? 'Sticky honey slows you down. Jump over the pools.' : 'Steam vent! Stand in it to float up to the high candy.');
    if (this.boss) {
      const b = this.boss;
      if (b.state === 'telegraph') this.tip('b:tele', 'The boss is winding up. Get ready to dodge!');
      if (b.state === 'attack') this.tip('b:' + b.attack, ({ charge: 'It charges! Jump over it or stand on high ground.', slam: 'It is jumping onto you. Keep moving, then run in when it lands.', shoot: 'It is firing. Stay moving and jump the shots.', rain: 'Look up! Things are falling. Find the gaps.', summon: 'It called helpers. Stomp them or avoid them.' } as Record<string, string>)[b.attack] ?? 'Dodge its attack!');
      if (b.state === 'stunned') this.tip('b:stun', 'It is dizzy! Stomp it or roll into it now. That is the only time it can be hurt.');
    }
    if (lv.anchors.some(a => a.x > p.x - 2 && a.x < ahead)) this.tip('k:hook', 'Hook anchors: heroes with a hook special (C) can swing from them.');
    if (lv.checkpoints.some(c => c.x > p.x - 2 && c.x < ahead)) this.tip('k:check', 'Checkpoints refill your hearts and are where you restart.');
    if (this.deathSpots.length >= 3) {
      const last = this.deathSpots[this.deathSpots.length - 1], zone = Math.round(last / 10), near = this.deathSpots.filter(x => Math.abs(x - last) < 8).length;
      if (near >= 3 && !this.stuckShown.has(zone)) { this.stuckShown.add(zone); this.toast('Stuck? Try Shift to roll, Tab to swap heroes, or hold Space for a higher jump.'); }
    }
  }
  private updateMisc(dt: number) {
    const p = this.p, lv = this.level;
    this.tipUpdate(dt);
    if (lv.chase && p.mode !== 'dead') {
      if (this.chaseDelay > 0) this.chaseDelay -= dt; else lv.chase.x += lv.chase.speed * dt;
      if (p.x - 0.4 < lv.chase.x) this.killPlayer('chase');
    }
    if (!lv.boss && this.exitOpen && p.mode !== 'dead' && Math.abs(p.x - lv.exit.x) < 1.8 && p.y >= lv.exit.y - 0.5 && p.y < lv.exit.y + 4) this.complete();
  }

  complete() {
    if (this.state !== 'playing') return; this.state = 'complete'; this.emit('win', this.p.x, this.p.y, 0);
  }

  result() {
    const lettersN = this.letters.filter(Boolean).length;
    const boss = !!this.level.boss, par = boss ? 120 : Math.round(this.level.width / 6.5);
    let score = 0;
    if (boss) score = (this.deaths === 0 ? 8 : this.deaths <= 1 ? 5 : this.deaths <= 3 ? 3 : 0) + (this.levelTime < par ? 5 : this.levelTime < par * 1.6 ? 2 : 0) + (this.bestCombo >= 2 ? 1 : 0);
    else score = this.ornaments.size * 2 + lettersN + (this.deaths === 0 ? 2 : 0) + (this.levelTime < par ? 2 : 0) + (this.secrets >= this.level.secretCount && this.level.secretCount > 0 ? 1 : 0);
    const rank = score >= (boss ? 13 : 14) ? 'S' : score >= (boss ? 9 : 11) ? 'A' : score >= (boss ? 5 : 7) ? 'B' : 'C';
    return { par, rank, rescues: this.rescues, bestCombo: this.bestCombo, time: this.levelTime, candy: this.candy, ornaments: this.ornaments.size, ornamentTotal: this.level.ornamentCount, letters: lettersN,
      secrets: this.secrets, secretTotal: this.level.secretCount, deaths: this.deaths, lives: this.lives, kills: this.kills,
      perfect: this.ornaments.size >= this.level.ornamentCount && lettersN === 5 };
  }
}
