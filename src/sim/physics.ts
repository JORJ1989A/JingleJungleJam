import type { Platform } from './types';

export interface Body { x: number; y: number; w: number; h: number; vx: number; vy: number; onGround: boolean; standing: Platform | null; dropT?: number; }
export interface MoveResult { wall: number; wallPlat: Platform | null; ceiling: boolean; landed: Platform | null; wasAirborne: boolean; }

export const isSolid = (p: Platform) => !p.broken && !p.fallen;

function overlapX(b: Body, p: Platform) { return b.x + b.w / 2 > p.l + 1e-4 && b.x - b.w / 2 < p.r - 1e-4; }

/** Axis-separated AABB movement against platforms. Body origin is (center x, feet y). */
export function moveBody(body: Body, plats: Platform[], dt: number): MoveResult {
  const res: MoveResult = { wall: 0, wallPlat: null, ceiling: false, landed: null, wasAirborne: !body.onGround };
  const hw = body.w / 2;
  if (body.standing && isSolid(body.standing)) { body.x += body.standing.dx; body.y += body.standing.dy; }

  // Horizontal
  body.x += body.vx * dt;
  for (const p of plats) {
    if (p.kind === 'oneway' || !isSolid(p)) continue;
    if (body.x + hw <= p.l || body.x - hw >= p.r) continue;
    if (body.y >= p.t - 1e-3 || body.y + body.h <= p.b + 1e-3) continue;
    if (body.x < (p.l + p.r) / 2) { body.x = p.l - hw; res.wall = 1; } else { body.x = p.r + hw; res.wall = -1; }
    res.wallPlat = p;
  }

  // Vertical
  const prevY = body.y;
  body.y += body.vy * dt;
  body.standing = null; body.onGround = false;
  for (const p of plats) {
    if (!isSolid(p) || !overlapX(body, p)) continue;
    if (p.kind === 'oneway' && (body.dropT ?? 0) > 0) continue;
    const prevTop = p.t - p.dy;
    if (body.vy <= 0 && body.y <= p.t + 1e-3 && prevY >= prevTop - 0.04 && body.y > p.b - 1.5) {
      body.y = p.t; body.vy = 0; body.onGround = true; body.standing = p; res.landed = p;
    } else if (body.vy > 0 && p.kind !== 'oneway') {
      const top = body.y + body.h, prevTopB = prevY + body.h;
      if (top > p.b && prevTopB <= p.b - p.dy + 0.04 && body.y < p.t) { body.y = p.b - body.h; body.vy = 0; res.ceiling = true; }
    }
  }
  return res;
}

export function groundBelow(plats: Platform[], x: number, y: number, maxDrop = 0.6): Platform | null {
  for (const p of plats) {
    if (!isSolid(p) || x < p.l || x > p.r) continue;
    if (p.t <= y + 0.05 && p.t >= y - maxDrop) return p;
  }
  return null;
}

export function overlapBox(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  return Math.abs(ax - bx) * 2 < aw + bw && Math.abs((ay + ah / 2) - (by + bh / 2)) * 2 < ah + bh;
}
