import type { HeroId } from './types';

export interface HeroDef {
  id: HeroId; name: string; title: string; blurb: string; special: string; passive: string;
  speed: number; jumpV: number; gravity: number; rollSpeed: number; rollTime: number;
  doubleJump: boolean; glide: boolean; floaty: boolean; bounceMul: number; knockResist: boolean;
  poundRadius: number; w: number; h: number; partnerPerk: string;
}

export const HERO_IDS: HeroId[] = ['frosty', 'elf', 'reindeer', 'mallsanta', 'realsanta', 'fatman'];

export const HEROES: Record<HeroId, HeroDef> = {
  frosty: { id: 'frosty', name: 'Frosty', title: 'The Snowman', blurb: 'Round, rolling and unstoppable. Becomes a giant snowball.',
    special: 'Snowball: a long, invincible roll you can steer', passive: 'Melts in hot zones', partnerPerk: 'Rolls last 35% longer',
    speed: 8, jumpV: 15, gravity: 38, rollSpeed: 14, rollTime: 0.55, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.4, w: 1.1, h: 1.7 },
  elf: { id: 'elf', name: 'Pip the Elf', title: 'Workshop Acrobat', blurb: 'Tiny and nimble with a double jump and a candy-cane hook.',
    special: 'Candy Hook: swing to a hook anchor, or air-dash', passive: 'Double jump', partnerPerk: 'Jumps 8% higher',
    speed: 8.4, jumpV: 15, gravity: 38, rollSpeed: 14, rollTime: 0.5, doubleJump: true, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.2, w: 0.8, h: 1.45 },
  reindeer: { id: 'reindeer', name: 'Rudy', title: 'The Reindeer', blurb: 'Fastest on the team. Antler charge and a glide.',
    special: 'Antler Charge: a smashing dash', passive: 'Hold jump to glide', partnerPerk: '10% faster running',
    speed: 9.4, jumpV: 15, gravity: 38, rollSpeed: 15, rollTime: 0.5, doubleJump: false, glide: true, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.4, w: 1.0, h: 1.8 },
  mallsanta: { id: 'mallsanta', name: 'Mall Santa', title: 'Seasonal Employee', blurb: 'Tired, tinselled, and bouncy. Throws gift boxes.',
    special: 'Gift Toss: throw a gift that breaks crates and foes', passive: 'Bounces 25% higher off foes', partnerPerk: 'Candy magnet',
    speed: 7.8, jumpV: 15, gravity: 38, rollSpeed: 13.5, rollTime: 0.5, doubleJump: false, glide: false, floaty: false, bounceMul: 1.25, knockResist: false, poundRadius: 2.4, w: 1.1, h: 1.7 },
  realsanta: { id: 'realsanta', name: 'Santa Claus', title: 'The Real Deal', blurb: 'Majestic and a little floaty. Sack-swing bell spin.',
    special: 'Bell Spin: a hovering spin attack', passive: 'Floaty fall', partnerPerk: '+50% safety time after a hit',
    speed: 8.2, jumpV: 15.2, gravity: 33, rollSpeed: 14, rollTime: 0.55, doubleJump: false, glide: false, floaty: true, bounceMul: 1, knockResist: false, poundRadius: 2.6, w: 1.2, h: 1.9 },
  fatman: { id: 'fatman', name: 'Big Jolly', title: 'The Fat Man', blurb: 'The heaviest hitter. Belly quake breaks floors.',
    special: 'Belly Quake: a huge shockwave', passive: 'Cannot be knocked back', partnerPerk: 'Bigger ground pound',
    speed: 7.4, jumpV: 14.6, gravity: 42, rollSpeed: 13, rollTime: 0.6, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: true, poundRadius: 4.0, w: 1.5, h: 1.8 },
};

export interface Mods { speed: number; jump: number; roll: number; invuln: number; magnet: number; poundMul: number; bounce: number; }
export function partnerMods(partner: HeroId | null): Mods {
  const m: Mods = { speed: 1, jump: 1, roll: 1, invuln: 1, magnet: 0, poundMul: 1, bounce: 1 };
  switch (partner) {
    case 'frosty': m.roll = 1.35; break;
    case 'elf': m.jump = 1.08; break;
    case 'reindeer': m.speed = 1.1; break;
    case 'mallsanta': m.magnet = 4; break;
    case 'realsanta': m.invuln = 1.5; break;
    case 'fatman': m.poundMul = 1.4; break;
  }
  return m;
}
