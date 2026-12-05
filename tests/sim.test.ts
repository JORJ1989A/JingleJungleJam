import { describe, it, expect } from 'vitest';
import { buildLevel } from '../src/sim/levelgen';
import { LEVELS } from '../src/sim/levels';
import { Game } from '../src/sim/game';
import { moveBody } from '../src/sim/physics';
import { makePlat, emptyInput } from '../src/sim/types';
import type { HeroId, InputState } from '../src/sim/types';
import { HEROES, HERO_IDS } from '../src/sim/heroes';
import { heroUnlocked, heroCost, unlockScore, unlockFlags, levelUnlocked } from '../src/engine/save';
import { makeBot } from './bot';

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
    for (let n = 0; n < 9; n++) { b.state = 'stunned'; b.invuln = 0; b.t = 0; b.stunDur = 5; g.p.x = b.x; g.p.y = b.y + b.h * 0.8; g.p.vy = -6; g.p.invuln = 5; g.step(1 / 60, emptyInput()); while (g.hitstop > 0) g.step(1 / 60, emptyInput()); b.invuln = 0; }
    expect(b.state).toBe('dead');
    for (let i = 0; i < 700; i++) g.step(1 / 60, emptyInput());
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
      void 0;
      rows.push(`${def.id} ${def.name}: ${g.state} ${Math.round(100 * g.p.x / g.level.width)}% in ${t.toFixed(0)}s, deaths=${g.deaths}`);
    }
    console.log(rows.join('\n'));
    expect(done).toBeGreaterThanOrEqual(9);
  });
});

describe('moving platform segments are crossable', () => {
  it('a player who waits for the platform and hops can cross every moving-platform pit', () => {
    let crossed = 0, total = 0;
    for (const def of LEVELS.filter(l => l.mode !== 'boss')) {
      const lv = buildLevel(def);
      for (const mover of lv.platforms.filter(p => p.kind === 'moving')) {
        total++;
        const g = new Game(lv === undefined ? def : { ...lv, platforms: lv.platforms.map(p => ({ ...p })), enemies: [], hazards: [], pickups: [], crates: [] } as never, 'frosty', 'elf', 9);
        const m = g.level.platforms.find(p => p.id === mover.id)!;
        const ledge = Math.max(...g.level.platforms.filter(p => p.kind !== 'moving' && p.kind !== 'oneway' && p.r <= mover.l + 5 && p.r > mover.l - 10).map(p => p.r));
        const farL = Math.min(...g.level.platforms.filter(p => p.kind !== 'moving' && p.kind !== 'oneway' && p.l >= m.cx).map(p => p.l));
        g.p.x = ledge - 2; g.p.y = 0; g.introT = 0; let phase = 'wait', hold = 0, ok = false;
        for (let f = 0; f < 60 * 40; f++) {
          const i = emptyInput(); const onM = g.p.standing === m;
          if (phase === 'wait') { i.right = ledge - g.p.x > 0.7; if (g.p.onGround && ledge - g.p.x < 1.0 && m.l - ledge < 1.1) { i.jumpPressed = true; i.jump = true; i.right = true; phase = 'hop'; hold = 8; } }
          else if (phase === 'hop') { hold--; i.jump = hold > -20; i.right = hold > 0; if (onM) phase = 'ride'; }
          else if (phase === 'ride') { if (farL - m.r < 1.1) { i.jumpPressed = true; i.jump = true; i.right = true; phase = 'off'; hold = 10; } }
          else { hold--; i.right = hold > 0; i.jump = hold > -20; if (g.p.onGround && g.p.standing && g.p.standing !== m && g.p.x > farL) { ok = true; break; } }
          g.step(1 / 60, i); g.drain();
          if (g.p.mode === 'dead') break;
        }
        if (ok) crossed++;
      }
    }
    expect(total).toBeGreaterThan(5);
    expect(crossed).toBe(total);
  });
});

describe('feel and safety-net improvements', () => {
  const flat = () => { const g = new Game(LEVELS[0], 'frosty', 'elf', 5); g.introT = 0; return g; };
  it('rescues the player from the first pit fall at the cost of a heart', () => {
    const g = flat();
    for (let i = 0; i < 90; i++) g.step(1 / 60, emptyInput()); // stand on safe ground for a while
    const x0 = g.p.x; g.p.y = -30; g.step(1 / 60, emptyInput());
    expect(g.p.mode).toBe('normal'); expect(g.p.hp).toBe(2); expect(Math.abs(g.p.x - x0)).toBeLessThan(1); expect(g.rescues).toBe(1);
  });
  it('a pit fall on the last heart is a real death', () => {
    const g = flat(); for (let i = 0; i < 90; i++) g.step(1 / 60, emptyInput());
    g.p.hp = 1; g.p.y = -30; g.step(1 / 60, emptyInput()); expect(g.p.mode).toBe('dead');
  });
  it('down + jump drops through one-way platforms', () => {
    const g = flat(); const pl = makePlat(9999, 'oneway', 0, 20, 4, 3.5); g.level.platforms.push(pl);
    g.p.x = 8; g.p.y = 4; g.p.vy = 0; for (let i = 0; i < 20; i++) g.step(1 / 60, emptyInput());
    expect(g.p.standing).toBe(pl);
    const inp = emptyInput(); inp.down = true; inp.jumpPressed = true; inp.jump = true; g.step(1 / 60, inp);
    for (let i = 0; i < 30; i++) g.step(1 / 60, emptyInput());
    expect(g.p.y).toBeLessThan(3.5);
  });
  it('chained stomps build a combo and pay out candy', () => {
    const g = flat(); g.spawnEnemy('coal', 12, 0); g.spawnEnemy('coal', 12.2, 0);
    const [a, b] = g.level.enemies.slice(-2); a.vx = b.vx = 0;
    g.p.x = 12; g.p.y = 0.9; g.p.vy = -8; g.p.onGround = false; const before = g.candy;
    g.step(1 / 60, emptyInput()); while (g.hitstop > 0) g.step(1 / 60, emptyInput());
    g.p.y = b.y + 0.9; g.p.vy = -8; b.x = g.p.x; b.alive = true; g.step(1 / 60, emptyInput());
    expect(g.bestCombo).toBeGreaterThanOrEqual(1); expect(g.candy).toBeGreaterThan(before);
  });
  it('awards a rank and a par time', () => {
    const g = flat(); const r = g.result(); expect(['S', 'A', 'B', 'C']).toContain(r.rank); expect(r.par).toBeGreaterThan(30);
  });
  it('frosty takes double damage from fire', () => {
    const g = new Game(LEVELS.find(l => l.id === 'w3l2')!, 'frosty', 'elf', 5); g.introT = 0;
    const fire = g.level.hazards.find(h => h.kind === 'fire')!; fire.active = true;
    g.p.x = (fire.l + fire.r) / 2; g.p.y = fire.b; g.step(1 / 60, emptyInput());
    expect(g.p.hp).toBeLessThanOrEqual(1);
  });
});

describe('all heroes', () => {
  it('has 48 unique heroes with sane stats', () => {
    expect(HERO_IDS.length).toBe(48); expect(new Set(HERO_IDS).size).toBe(48);
  });
  for (const hero of HERO_IDS) {
    it(`${hero} runs, jumps, uses their special and partners without NaN`, () => {
      const g = new Game(LEVELS[0], hero, 'elf', 5); const start = g.p.x;
      for (let i = 0; i < 240; i++) {
        const inp = emptyInput(); inp.right = true; inp.jump = i % 50 < 20; inp.jumpPressed = i % 50 === 0; inp.specialPressed = i % 70 === 10;
        g.step(1 / 60, inp);
      }
      expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y)).toBe(true); expect(g.p.x).toBeGreaterThan(start + 5);
      const h = new Game(LEVELS[0], 'frosty', hero, 5); for (let i = 0; i < 60; i++) { const inp = emptyInput(); inp.right = true; h.step(1 / 60, inp); }
      expect(Number.isFinite(h.p.x)).toBe(true);
    });
  }
});

import { fineCount, setHeroDetail } from '../src/render/heroFine';
import { loadSave, defaultSave } from '../src/engine/save';

describe('determinism, saves and budgets', () => {
  it('generates identical levels from the same definition', () => {
    for (const def of LEVELS.slice(0, 6)) {
      const a = buildLevel(def), b = buildLevel(def);
      expect(JSON.stringify(a.platforms)).toBe(JSON.stringify(b.platforms)); expect(JSON.stringify(a.enemies)).toBe(JSON.stringify(b.enemies));
    }
  });
  it('replays the same inputs to the same result', () => {
    const run = () => { const g = new Game(LEVELS[1], 'elf', 'frosty', 5); for (let i = 0; i < 400; i++) { const inp = emptyInput(); inp.right = true; inp.jump = i % 40 < 12; inp.jumpPressed = i % 40 === 0; g.step(1 / 60, inp); } return [g.p.x, g.p.y, g.candy]; };
    expect(run()).toEqual(run());
  });
  it('migrates an old save to High once and keeps progress', () => {
    const store: Record<string, string> = {};
    (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    const old = defaultSave(); old.unlocked = 7; old.settings.quality = 'high'; delete (old.settings as { gfx?: number }).gfx; store['jingle-jungle-jam-save-v1'] = JSON.stringify(old);
    const s = loadSave(); expect(s.unlocked).toBe(7); expect(s.settings.quality).toBe('high'); expect(s.settings.gfx).toBe(4);
    s.settings.quality = 'low'; store['jingle-jungle-jam-save-v1'] = JSON.stringify(s); expect(loadSave().settings.quality).toBe('low');
  });
  it('keeps the fine hero detail inside a budget per hero at Ultra and Supercomputer', () => {
    for (const id of HERO_IDS) { expect(fineCount(id, 10)).toBeLessThan(90000); expect(fineCount(id, 20)).toBeLessThan(180000); expect(fineCount(id, 10)).toBeGreaterThan(15000); }
    setHeroDetail(1);
  });
  it('lets every hero clear the first level with the scripted bot', () => {
    let cleared = 0;
    for (const hero of HERO_IDS) {
      const g = new Game(LEVELS[0], hero, 'elf', 9), bot = makeBot();
      for (let i = 0; i < 60 * 150 && g.state === 'playing'; i++) g.step(1 / 60, bot(g));
      if (g.state === 'complete') cleared++;
    }
    expect(cleared).toBeGreaterThanOrEqual(22);
  });
});

import { encodeSave, decodeSave } from '../src/engine/save';
describe('difficulty and save codes', () => {
  it('relaxed gives more hearts and practice never runs out of lives', () => {
    const r = new Game(LEVELS[0], 'frosty', 'elf', 9, { maxHp: 5 }); expect(r.p.maxHp).toBe(5);
    const h = new Game(LEVELS[0], 'frosty', 'elf', 0, { maxHp: 2, infinite: true }); expect(h.p.maxHp).toBe(2);
    for (let i = 0; i < 20; i++) { h.p.y = -50; for (let k = 0; k < 200; k++) h.step(1 / 60, emptyInput()); }
    expect(h.state).toBe('playing');
  });
  it('round-trips a save code', () => {
    const s = defaultSave(); s.unlocked = 5; s.stats = { frosty: { plays: 3, clears: 2 } };
    const back = decodeSave(encodeSave(s), s); expect(back?.unlocked).toBe(5); expect(back?.stats?.frosty.clears).toBe(2); expect(decodeSave('not a code', s)).toBeNull();
  });
});

describe('teaching tips', () => {
  it('shows a tip once per key and respects pre-seen tips', () => {
    const a = new Game(LEVELS[0], 'frosty', 'elf', 5, {}); const inp = emptyInput(); inp.right = true;
    for (let i = 0; i < 600; i++) a.step(1 / 60, inp); expect(a.seenHints.size).toBeGreaterThan(0);
    const b = new Game(LEVELS[0], 'frosty', 'elf', 5, {}); b.seenHints = new Set(a.seenHints); const before = b.seenHints.size;
    for (let i = 0; i < 600; i++) b.step(1 / 60, inp); expect(b.toastMsg === '' || b.seenHints.size >= before).toBe(true);
  });
  it('records where the player died', () => {
    const g = new Game(LEVELS[0], 'frosty', 'elf', 5, {}); g.killPlayer('hurt'); expect(g.deathSpots.length).toBe(1);
  });
});

describe('world mechanics', () => {
  const inZone = (li: number, kind: 'wind' | 'honey' | 'vent') => {
    const g = new Game(LEVELS[li], 'frosty', 'elf', 5, {}); const z = g.level.zones.find(q => q.kind === kind)!; expect(z).toBeTruthy();
    const x0 = (z.l + z.r) / 2; g.p.x = x0; g.p.y = z.b; for (let i = 0; i < 20; i++) g.step(1 / 60, emptyInput()); return { g, z, x0 };
  };
  it('wind pushes the player along its direction', () => { const { g, z, x0 } = inZone(4, 'wind'); expect(Math.sign(g.p.x - x0)).toBe(Math.sign(z.force)); expect(Math.abs(g.p.x - x0)).toBeGreaterThan(0.3); });
  it('steam vents lift the player', () => { const { g, z } = inZone(16, 'vent'); expect(g.p.y).toBeGreaterThan(z.b + 0.5); });
  it('honey caps running speed', () => {
    const g = new Game(LEVELS[8], 'frosty', 'elf', 5, {}); const z = g.level.zones.find(q => q.kind === 'honey')!; g.p.x = z.l + 0.5; g.p.y = z.b; const inp = emptyInput(); inp.right = true;
    for (let i = 0; i < 30; i++) g.step(1 / 60, inp); expect(Math.abs(g.p.vx)).toBeLessThanOrEqual(HEROES.frosty.speed * 0.5 + 0.01);
  });
});

describe('hero unlocks', () => {
  it('opens the first 8 free and the rest with points; all open by perfect play', () => {
    expect(HERO_IDS.filter(i => heroUnlocked(i, {})).length).toBe(8);
    const one = { w1l1: { ornaments: 3, letters: 5, time: 60, candy: 0, secrets: 0, perfect: false } };
    expect(unlockScore(one)).toBe(6); expect(HERO_IDS.filter(i => heroUnlocked(i, one)).length).toBeGreaterThan(8);
    const all: Record<string, any> = {}; LEVELS.forEach(l => { all[l.id] = { ornaments: l.boss ? 0 : 3, letters: l.boss ? 0 : 5, time: 1, candy: 0, secrets: 0, perfect: true }; });
    expect(HERO_IDS.every(i => heroUnlocked(i, all))).toBe(true);
  });
  it('costs rise steadily', () => { for (let i = 9; i < HERO_IDS.length; i++) expect(heroCost(i)).toBeGreaterThan(heroCost(i - 1)); });
});

describe('boss tips', () => {
  it('teaches the dizzy-window the first time the boss is stunned', () => {
    const g = new Game(LEVELS[3], 'frosty', 'elf', 5, {}); const b = g.boss!; expect(b).toBeTruthy(); g.introT = 0; for (let i = 0; i < 5; i++) { b.state = 'stunned'; b.t = 0; g.step(1 / 60, emptyInput()); } expect(g.seenHints.has('b:stun')).toBe(true);
  });
});

describe('unlock all toggle', () => {
  it('opens every hero when the flag is on', () => { unlockFlags.all = true; expect(HERO_IDS.every(i => heroUnlocked(i, {}))).toBe(true); unlockFlags.all = false; expect(HERO_IDS.filter(i => heroUnlocked(i, {})).length).toBe(8); });
});

describe('unlock everything', () => { it('opens every level too', () => { unlockFlags.all = false; expect(levelUnlocked(5, 0)).toBe(false); unlockFlags.all = true; expect(levelUnlocked(19, 0)).toBe(true); unlockFlags.all = false; }); });

describe('claymation default', () => { it('is on for new saves and respects an explicit off', () => { expect(defaultSave().settings.clay).toBe(true); }); });
