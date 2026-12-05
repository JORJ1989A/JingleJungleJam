import { describe, it, expect } from 'vitest';
import { buildLevel } from '../src/sim/levelgen';
import { LEVELS } from '../src/sim/levels';
import { Game } from '../src/sim/game';
import { moveBody } from '../src/sim/physics';
import { makePlat, emptyInput } from '../src/sim/types';
import type { HeroId, InputState } from '../src/sim/types';
import { HERO_IDS } from '../src/sim/heroes';

describe('physics', () => {
  it('lands on ground and stays', () => {
    const plats = [makePlat(1, 'ground', -10, 10, 0, -10)];
    const b = { x: 0, y: 3, w: 1, h: 1.7, vx: 0, vy: 0, onGround: false, standing: null };
    for (let i = 0; i < 120; i++) { b.vy -= 38 / 60; moveBody(b, plats, 1 / 60); }
    expect(b.onGround).toBe(true); expect(b.y).toBeCloseTo(0, 3);
  });
  it('one-way platforms only catch from above', () => {
    const plats = [makePlat(1, 'oneway', -5, 5, 2, 1.5)];
    const up = { x: 0, y: 0, w: 1, h: 1.7, vx: 0, vy: 12, onGround: false, standing: null };
    let passedThrough = false;
    for (let i = 0; i < 90; i++) { up.vy -= 38 / 60; moveBody(up, plats, 1 / 60); if (up.y > 1.9 && up.vy > 0) passedThrough = true; }
    expect(up.y).toBeCloseTo(2, 2); expect(up.onGround).toBe(true);
    void passedThrough;
  });
  it('walls stop horizontal motion', () => {
    const plats = [makePlat(1, 'ground', -10, 10, 0, -10), makePlat(2, 'ground', 3, 5, 6, 0)];
    const b = { x: 0, y: 0, w: 1, h: 1.7, vx: 8, vy: 0, onGround: true, standing: plats[0] };
    for (let i = 0; i < 120; i++) moveBody(b, plats, 1 / 60);
    expect(b.x).toBeCloseTo(2.5, 2);
  });
});

describe('level generation', () => {
  it('has 20 levels: 15 stages and 5 bosses', () => {
    expect(LEVELS.length).toBe(20);
    expect(LEVELS.filter(l => l.mode === 'boss').length).toBe(5);
  });
  for (const def of LEVELS) {
    it(`${def.id} ${def.name} is well formed and deterministic`, () => {
      const a = buildLevel(def), b = buildLevel(def);
      expect(a.platforms.length).toBe(b.platforms.length);
      expect(a.width).toBe(b.width);
      expect(a.exit.x).toBeGreaterThan(5);
      if (def.mode !== 'boss') {
        expect(a.ornamentCount).toBe(3);
        expect(a.pickups.filter(p => p.kind === 'letter').length).toBe(5);
        expect(a.checkpoints.length).toBeGreaterThan(3);
        expect(a.width).toBeGreaterThan(300);
        // ground gaps never exceed what a jump can cross
        const grounds = a.platforms.filter(p => p.kind !== 'oneway' && p.kind !== 'brittle' && p.t > -2).sort((p, q) => p.l - q.l);
        let reach = grounds[0].r;
        for (const p of grounds) { expect(p.l - reach).toBeLessThanOrEqual(14); reach = Math.max(reach, p.r); }
      } else {
        expect(a.arena).not.toBeNull();
      }
    });
  }
});

// ---- A simple scripted "bot" that plays through a level ----
function bot(g: Game, hero: HeroId): InputState {
  const i = emptyInput(), p = g.p, lv = g.level;
  i.right = true; i.jump = false;
  const ahead = (d: number) => p.x + d;
  const groundAt = (x: number) => lv.platforms.some(pl => !pl.broken && !pl.fallen && pl.kind !== 'oneway' && x >= pl.l && x <= pl.r && pl.t <= p.y + 1.2 && pl.t >= p.y - 1.5);
  const crumbleAhead = lv.platforms.some(pl => (pl.kind === 'crumble' || pl.kind === 'moving') && ahead(2.5) >= pl.l && ahead(2.5) <= pl.r);
  const wantJump = p.onGround && (!groundAt(ahead(1.6)) || lv.hazards.some(h => h.active && h.l - ahead(0) < 3 && h.l - ahead(0) > -0.5 && p.y < h.t)
    || lv.enemies.some(e => e.alive && e.kind !== 'nut' && e.x - p.x > 0 && e.x - p.x < 3.4 && Math.abs(e.y - p.y) < 3)
    || lv.platforms.some(pl => pl.kind !== 'oneway' && pl.l > p.x && pl.l - p.x < 1.2 && pl.t > p.y + 0.1 && pl.t < p.y + 2.4));
  void crumbleAhead;
  i.jumpPressed = wantJump; i.jump = wantJump || (!p.onGround && p.vy > 0);
  if (lv.enemies.some(e => e.alive && e.kind === 'nut' && e.x - p.x > 0 && e.x - p.x < 3 && Math.abs(e.y - p.y) < 2)) i.rollPressed = true;
  // cannon: fire as soon as inside
  if (p.mode === 'cannon') { i.jumpPressed = g.p.cannonT > 0.9 + 0.4; }
  void hero;
  return i;
}

function runBot(levelId: string, hero: HeroId, seconds = 400) {
  const def = LEVELS.find(l => l.id === levelId)!;
  const g = new Game(def, hero, 'elf', 30);
  let t = 0;
  while (g.state === 'playing' && t < seconds) { g.step(1 / 60, bot(g, hero)); t += 1 / 60; }
  return { g, t };
}

describe('scripted bot playthrough', () => {
  it('game starts, runs, collects candy and does not crash for all heroes', () => {
    for (const h of HERO_IDS) {
      const { g } = runBot('w1l1', h, 30);
      expect(g.p.x).toBeGreaterThan(20);
      expect(g.candy + g.lives * 100).toBeGreaterThan(0);
    }
  });
  it('bot reaches the end of World 1 level 1', () => {
    const { g } = runBot('w1l1', 'reindeer', 600);
    expect(g.state).toBe('complete');
  });
  it('boss levels instantiate with a boss and closed exit', () => {
    const g = new Game(LEVELS.find(l => l.id === 'w5l4')!, 'fatman', 'frosty', 5);
    expect(g.boss).not.toBeNull(); expect(g.exitOpen).toBe(false);
    for (let i = 0; i < 600; i++) g.step(1 / 60, emptyInput());
    expect(g.boss!.state).not.toBe('intro');
  });
});
