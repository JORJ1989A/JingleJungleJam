import type { BossKind } from './types';
import type { Game } from './game';

export interface Boss {
  kind: BossKind; x: number; y: number; w: number; h: number; vx: number; vy: number;
  hp: number; maxHp: number; phase: number; dir: number;
  state: 'intro' | 'idle' | 'telegraph' | 'attack' | 'stunned' | 'hurt' | 'dead';
  t: number; attack: string; invuln: number; stunDur: number; shots: number; shotT: number;
  rainT: number; rainLeft: number; dying: number; slamPhase: number; targetX: number; flash: number; name: string;
}

const SIZES: Record<BossKind, [number, number, string]> = {
  gumdrop: [3.6, 3.2, 'Big Gumdrop'], icicle: [3.2, 3.8, 'Sir Icicle'], gingerbrute: [2.8, 3.9, 'Baron Gingerbrute'],
  mannequin: [2.4, 3.9, 'Manager Mannequin'], king: [3.6, 4.4, 'The Grumble King'],
};
const PATTERNS: Record<BossKind, string[][]> = {
  gumdrop: [['slam'], ['slam', 'charge'], ['slam', 'charge', 'summon']],
  icicle: [['charge'], ['charge', 'rain'], ['rain', 'charge', 'shoot']],
  gingerbrute: [['shoot'], ['shoot', 'charge'], ['shoot', 'slam', 'summon']],
  mannequin: [['summon', 'charge'], ['summon', 'slam', 'shoot'], ['rain', 'summon', 'charge', 'slam']],
  king: [['charge', 'slam'], ['shoot', 'rain', 'charge'], ['slam', 'shoot', 'rain', 'summon', 'charge']],
};
const TELE: Record<string, number> = { charge: 0.85, slam: 0.9, shoot: 0.7, rain: 0.9, summon: 0.8 };
const SPEED = [1, 1.2, 1.4];

export function createBoss(kind: BossKind, x: number, y: number): Boss {
  const [w, h, name] = SIZES[kind];
  return { kind, x, y, w, h, vx: 0, vy: 0, hp: 9, maxHp: 9, phase: 0, dir: -1, state: 'intro', t: 0, attack: '', invuln: 0,
    stunDur: 2, shots: 0, shotT: 0, rainT: 0, rainLeft: 0, dying: 0, slamPhase: 0, targetX: x, flash: 0, name };
}

export function bossPhase(hp: number) { return hp > 6 ? 0 : hp > 3 ? 1 : 2; }

export function hitBoss(g: Game, b: Boss): boolean {
  if (b.state !== 'stunned' || b.invuln > 0) return false;
  b.hp -= 1; b.invuln = 1.0; b.flash = 0.5;
  g.emit('bossHit', b.x, b.y + b.h * 0.6); g.shake = Math.max(g.shake, 0.5); g.hitstop = 0.11;
  if (b.hp <= 0) {
    b.state = 'dead'; b.dying = 2.2; g.emit('boom', b.x, b.y + b.h / 2, 3);
    g.projectiles.length = 0; g.slowT = 1.3; for (const e of g.level.enemies) if (e.alive) { e.alive = false; e.deadT = 0.5; }
    return true;
  }
  const np = bossPhase(b.hp);
  b.state = 'hurt'; b.t = 0;
  if (np !== b.phase) { b.phase = np; b.t = -0.8; g.emit('bossRoar', b.x, b.y + b.h, np); g.projectiles.length = 0; { const a = g.level.arena!; g.level.pickups.push({ id: g.level.nextId++, kind: 'heart', x: (a.l + a.r) / 2, y: 1.3, letter: 0, taken: false }); } g.toast(np === 1 ? `${b.name} is getting angry!` : `${b.name} is furious!`); }
  return true;
}

export function updateBoss(g: Game, b: Boss, dt: number) {
  const p = g.p, arena = g.level.arena!;
  b.invuln = Math.max(0, b.invuln - dt); b.flash = Math.max(0, b.flash - dt);
  const spd = SPEED[b.phase];
  const face = () => { b.dir = p.x < b.x ? -1 : 1; };
  const minX = arena.l + b.w / 2 + 0.2, maxX = arena.r - b.w / 2 - 0.2;
  const pool = PATTERNS[b.kind][b.phase];

  if (b.state === 'dead') {
    b.dying -= dt;
    if (Math.random() < dt * 14) g.emit('boom', b.x + (Math.random() - 0.5) * b.w, b.y + Math.random() * b.h, 1);
    if (b.dying <= 0 && !g.exitOpen) { g.openExit(); }
    return;
  }
  b.t += dt;
  switch (b.state) {
    case 'intro': if (b.t > 1.4) { b.state = 'idle'; b.t = 0; g.emit('bossRoar', b.x, b.y + b.h, 0); } break;
    case 'hurt': face(); if (b.t > 0.7) { b.state = 'idle'; b.t = 0; } break;
    case 'idle':
      face();
      if (b.t > 0.55 / spd) {
        let a = pool[Math.floor(Math.random() * pool.length)];
        if (a === b.attack && pool.length > 1) a = pool[(pool.indexOf(a) + 1) % pool.length];
        b.attack = a; b.state = 'telegraph'; b.t = 0; face(); g.emit('bossTele', b.x, b.y + b.h, 0);
      }
      break;
    case 'telegraph':
      if (b.attack !== 'charge') face();
      if (b.attack === 'slam') b.targetX = p.x;
      if (b.t > TELE[b.attack] / spd) beginAttack(g, b, spd);
      break;
    case 'attack': runAttack(g, b, dt, spd, minX, maxX); break;
    case 'stunned':
      if (b.t > b.stunDur) { b.state = 'idle'; b.t = 0; }
      break;
  }
  b.x = Math.max(minX, Math.min(maxX, b.x));
  // Contact with the player is handled in Game.updateBossContact.
}

function stun(b: Boss, dur: number) { b.state = 'stunned'; b.t = 0; b.stunDur = dur * [1, 0.9, 0.8][b.phase]; b.vx = 0; }

function beginAttack(g: Game, b: Boss, spd: number) {
  b.state = 'attack'; b.t = 0;
  switch (b.attack) {
    case 'charge': b.vx = b.dir * 13 * spd; break;
    case 'slam': b.slamPhase = 0; b.vy = 18; b.targetX = g.p.x; b.vx = (b.targetX - b.x) / 1.0; g.emit('bossJump', b.x, b.y, 0); break;
    case 'shoot': b.shots = 3 + b.phase; b.shotT = 0; break;
    case 'rain': b.rainLeft = 7 + b.phase * 2; b.rainT = 0; break;
    case 'summon': {
      for (const s of [-4.5, 4.5]) {
        const x = Math.max(g.level.arena!.l + 2, Math.min(g.level.arena!.r - 2, b.x + s));
        g.spawnEnemy(b.phase === 0 ? 'coal' : Math.random() < 0.5 ? 'gremlin' : 'coal', x, 0);
      }
      g.emit('summon', b.x, b.y + 1, 0); stun(b, 1.6);
      break;
    }
  }
}

function runAttack(g: Game, b: Boss, dt: number, spd: number, minX: number, maxX: number) {
  switch (b.attack) {
    case 'charge':
      b.x += b.vx * dt;
      if ((b.vx < 0 && b.x <= minX) || (b.vx > 0 && b.x >= maxX)) {
        b.x = Math.max(minX, Math.min(maxX, b.x));
        g.shake = Math.max(g.shake, 0.8); g.emit('bossBonk', b.x + b.dir * b.w / 2, b.y + b.h / 2, 0);
        if (b.kind === 'icicle' || b.kind === 'king') for (let i = 0; i < 3; i++) g.spawnProj('icicle', b.x + (Math.random() - 0.5) * 10 + (g.p.x - b.x) * 0.3, 14, 0, -1, 0.7 + i * 0.35);
        stun(b, 2.4);
      }
      break;
    case 'slam':
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 38 * dt;
      if (b.y <= 0 && b.vy < 0) {
        b.y = 0; b.vy = 0; b.vx = 0; g.shake = Math.max(g.shake, 1.0); g.emit('bossSlam', b.x, 0, 0);
        g.spawnProj('wave', b.x + b.w / 2, 0.4, 9 * spd, 0, 0); g.spawnProj('wave', b.x - b.w / 2, 0.4, -9 * spd, 0, 0);
        stun(b, 1.8);
      }
      break;
    case 'shoot':
      b.shotT -= dt;
      if (b.shotT <= 0 && b.shots > 0) {
        b.shots--; b.shotT = 0.42 / spd; const sx = b.x + b.dir * b.w * 0.45, sy = b.y + b.h * 0.65;
        const ang = Math.atan2(g.p.y + 0.9 - sy, g.p.x - sx), sp = 9.5 * spd;
        g.spawnProj(b.kind === 'icicle' || b.kind === 'king' ? 'ice' : 'fire', sx, sy, Math.cos(ang) * sp, Math.sin(ang) * sp, 0);
        g.emit('bossShoot', sx, sy, 0);
      }
      if (b.shots <= 0 && b.shotT <= -0.2) stun(b, 1.5);
      break;
    case 'rain':
      b.rainT -= dt;
      if (b.rainT <= 0 && b.rainLeft > 0) {
        b.rainLeft--; b.rainT = 0.24 / spd;
        const a = g.level.arena!, x = Math.random() < 0.4 ? g.p.x + (Math.random() - 0.5) * 3 : a.l + 3 + Math.random() * (a.r - a.l - 6);
        g.spawnProj('icicle', x, 15, 0, 0, 0.8);
      }
      if (b.rainLeft <= 0 && b.t > 2.4) stun(b, 1.8);
      break;
  }
}
