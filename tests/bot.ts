import { emptyInput } from '../src/sim/types';
import type { InputState } from '../src/sim/types';
import type { Game } from '../src/sim/game';

/** A simple scripted bot used to check that levels are traversable. */
export function makeBot() {
  let hold = 0;
  return function bot(g: Game): InputState {
    const i = emptyInput(), p = g.p, lv = g.level;
    i.right = true;
    const solidAt = (x: number) => lv.platforms.some(pl => !pl.broken && !pl.fallen && x >= pl.l && x <= pl.r && pl.t <= p.y + 1.2 && pl.t >= p.y - 1.5);
    const groundOnly = (x: number) => lv.platforms.some(pl => pl.kind !== 'moving' && pl.kind !== 'oneway' && !pl.broken && !pl.fallen && x >= pl.l && x <= pl.r && Math.abs(pl.t - p.y) < 1.2);
    const mover = lv.platforms.find(pl => pl.kind === 'moving' && pl.l > p.x - 3 && pl.l < p.x + 10 && !groundOnly(pl.l - 2) && !groundOnly(p.x + 3));
    const onMover = p.standing?.kind === 'moving';
    const cannonAhead = lv.cannons.some(c => c.x - p.x > -1 && c.x - p.x < 7);
    let wantJump = false, short = false;
    const gapAhead = p.onGround && !solidAt(p.x + 1.4);
    if (p.mode !== 'normal') { /* in cannon / flight: nothing to do */ }
    else if (onMover) { // ride until solid ground is within hop distance, then hop off
      const st = p.standing!; const far = lv.platforms.find(pl => pl.kind !== 'moving' && pl.kind !== 'oneway' && pl.l >= st.r - 0.5 && Math.abs(pl.t - p.y) < 1);
      i.right = false; if (far && far.l - st.r < 1.4) { i.right = true; wantJump = true; }
    } else if (gapAhead && mover) { // wait at the ledge until the moving platform is close, then hop on
      const ledge = p.standing ? p.standing.r : p.x + 1.4; i.right = ledge - p.x > 0.9;
      if (mover.l - ledge < 1.4 && ledge - p.x < 1.4) { i.right = true; wantJump = true; }
    } else if (p.onGround) {
      wantJump = gapAhead
        || lv.hazards.some(h => h.active && h.l - p.x < 3 && h.l - p.x > -0.5 && p.y < h.t)
        || lv.platforms.some(pl => pl.kind !== 'oneway' && pl.l > p.x && pl.l - p.x < 1.2 && pl.t > p.y + 0.1 && pl.t < p.y + 2.4);
      const foe = lv.enemies.some(e => e.alive && e.kind !== 'nut' && e.x - p.x > 0 && e.x - p.x < (lv.autorun ? 5 : 3.4) && Math.abs(e.y - p.y) < 3);
      if (foe && !wantJump && !cannonAhead) { wantJump = true; short = !!lv.autorun; }
    }
    // in the air above a moving platform: stop pushing forward so we land on it
    const under = lv.platforms.find(pl => pl.kind === 'moving' && !p.onGround && p.x > pl.l - 0.2 && p.x < pl.r + 0.2 && p.y > pl.t - 0.5);
    if (under) i.right = false;
    const comingToMover = lv.platforms.find(pl => pl.kind === 'moving' && !p.onGround && p.vx > 0 && pl.l - p.x < 1.8 && pl.l - p.x > -3.5 && p.y > pl.t - 3);
    if (comingToMover && p.x > comingToMover.l - 1.2) i.right = false;
    if (wantJump) hold = short ? 7 : 40;
    i.jumpPressed = wantJump; i.jump = wantJump || (hold > 0 && !p.onGround && p.vy > 0);
    if (hold > 0) hold--;
    if (lv.enemies.some(e => e.alive && e.kind === 'nut' && e.x - p.x > 0 && e.x - p.x < 3 && Math.abs(e.y - p.y) < 2)) i.rollPressed = true;
    if (p.mode === 'cannon') i.jumpPressed = g.p.cannonT > 1.3;
    return i;
  };
}
