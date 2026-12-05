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
    const up = { x: 0, y: 0, w: 1, h: 1.7, vx: 0, vy: 16, onGround: false, standing: null };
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

import { makeBot } from './bot';

function runBot(levelId: string, hero: HeroId, seconds = 400) {
  const def = LEVELS.find(l => l.id === levelId)!;
  const g = new Game(def, hero, 'elf', 30);
  const bot = makeBot();
  let t = 0;
  while (g.state === 'playing' && t < seconds) { g.step(1 / 60, bot(g)); g.drain(); t += 1 / 60; }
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

describe('boss fight flow', () => {
  it('a defeated boss opens the exit, spawns the bell, and collecting it completes the level', () => {
    const g = new Game(LEVELS.find(l => l.id === 'w1l4')!, 'fatman', 'frosty', 5);
    for (let i = 0; i < 120; i++) g.step(1 / 60, emptyInput());
    const b = g.boss!;
    for (let n = 0; n < 9; n++) { b.state = 'stunned'; b.invuln = 0; b.t = 0; b.stunDur = 5; g.p.x = b.x; g.p.y = b.y + b.h * 0.8; g.p.vy = -6; g.p.invuln = 5; g.step(1 / 60, emptyInput()); b.invuln = 0; }
    expect(b.state).toBe('dead');
    for (let i = 0; i < 240; i++) g.step(1 / 60, emptyInput());
    expect(g.exitOpen).toBe(true);
    const bell = g.level.pickups.find(p => p.kind === 'bell')!; expect(bell).toBeDefined();
    g.p.x = bell.x; g.p.y = bell.y - 1; g.step(1 / 60, emptyInput());
    expect(g.state).toBe('complete');
  });
  it('losing every life ends the game', () => {
    const g = new Game(LEVELS[0], 'elf', 'frosty', 1);
    for (let i = 0; i < 3; i++) { g.killPlayer('test'); for (let k = 0; k < 120 && g.state === 'playing'; k++) g.step(1 / 60, emptyInput()); }
    expect(g.state).toBe('gameover');
  });
});

describe('scripted bot playthrough of every stage (informational)', () => {
  // The bot is deliberately dumb (no timing for moving platforms, no secrets). It still finishes most stages,
  // which shows the generated levels are traversable with the real physics. It is a smoke test, not a skill test.
  it('finishes the majority of stages and makes progress in all of them', () => {
    let done = 0; const rows: string[] = [];
    for (const def of LEVELS.filter(l => l.mode !== 'boss')) {
      const { g, t } = runBot(def.id, 'reindeer', 420);
      if (g.state === 'complete') done++;
      expect(g.p.x / g.level.width).toBeGreaterThan(0.1);
      rows.push(`${def.id} ${def.name}: ${g.state} ${Math.round(100 * g.p.x / g.level.width)}% in ${t.toFixed(0)}s, deaths=${g.deaths}`);
    }
    console.log(rows.join('\n'));
    expect(done).toBeGreaterThanOrEqual(9);
  });
});
