import type { HeroId } from './types';

export type SpecialKind = 'roll' | 'dash' | 'hook' | 'throw' | 'spin' | 'quake' | 'blast';

export interface HeroDef {
  id: HeroId; name: string; title: string; blurb: string; special: string; passive: string;
  speed: number; jumpV: number; gravity: number; rollSpeed: number; rollTime: number;
  doubleJump: boolean; glide: boolean; floaty: boolean; bounceMul: number; knockResist: boolean;
  poundRadius: number; w: number; h: number; partnerPerk: string;
  kind: SpecialKind; spT: number; spS: number; spCd: number; perk: Partial<Mods>;
}

export const HERO_IDS: HeroId[] = ['frosty', 'elf', 'reindeer', 'mallsanta', 'realsanta', 'fatman', 'crumb', 'nutcracker', 'waddles', 'bruno', 'halo', 'cinder', 'tintin', 'flurry', 'shelfie', 'yule'];

export const HEROES: Record<HeroId, HeroDef> = {
  frosty: { id: 'frosty', name: 'Frosty', title: 'The Snowman', blurb: 'Round, rolling and unstoppable. Becomes a giant snowball.',
    special: 'Snowball: a long, invincible roll you can steer', passive: 'Melts in hot zones', partnerPerk: 'Rolls last 35% longer',
    speed: 8, jumpV: 15, gravity: 38, rollSpeed: 14, rollTime: 0.55, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.4, w: 1.1, h: 1.7, kind: 'roll', spT: 1.3, spS: 16, spCd: 2.2, perk: { roll: 1.35 } },
  elf: { id: 'elf', name: 'Pip the Elf', title: 'Workshop Acrobat', blurb: 'Tiny and nimble with a double jump and a candy-cane hook.',
    special: 'Candy Hook: swing to a hook anchor, or air-dash', passive: 'Double jump', partnerPerk: 'Jumps 8% higher',
    speed: 8.4, jumpV: 15, gravity: 38, rollSpeed: 14, rollTime: 0.5, doubleJump: true, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.2, w: 0.8, h: 1.45, kind: 'hook', spT: 0.28, spS: 17, spCd: 0.9, perk: { jump: 1.08 } },
  reindeer: { id: 'reindeer', name: 'Rudy', title: 'The Reindeer', blurb: 'Fastest on the team. Antler charge and a glide.',
    special: 'Antler Charge: a smashing dash', passive: 'Hold jump to glide', partnerPerk: '10% faster running',
    speed: 9.4, jumpV: 15, gravity: 38, rollSpeed: 15, rollTime: 0.5, doubleJump: false, glide: true, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.4, w: 1.0, h: 1.8, kind: 'dash', spT: 0.5, spS: 19, spCd: 1.1, perk: { speed: 1.1 } },
  mallsanta: { id: 'mallsanta', name: 'Mall Santa', title: 'Seasonal Employee', blurb: 'Tired, tinselled, and bouncy. Throws gift boxes.',
    special: 'Gift Toss: throw a gift that breaks crates and foes', passive: 'Bounces 25% higher off foes', partnerPerk: 'Candy magnet',
    speed: 7.8, jumpV: 15, gravity: 38, rollSpeed: 13.5, rollTime: 0.5, doubleJump: false, glide: false, floaty: false, bounceMul: 1.25, knockResist: false, poundRadius: 2.4, w: 1.1, h: 1.7, kind: 'throw', spT: 0, spS: 14, spCd: 0.5, perk: { magnet: 4 } },
  realsanta: { id: 'realsanta', name: 'Santa Claus', title: 'The Real Deal', blurb: 'Majestic and a little floaty. Sack-swing bell spin.',
    special: 'Bell Spin: a hovering spin attack', passive: 'Floaty fall', partnerPerk: '+50% safety time after a hit',
    speed: 8.2, jumpV: 15.2, gravity: 33, rollSpeed: 14, rollTime: 0.55, doubleJump: false, glide: false, floaty: true, bounceMul: 1, knockResist: false, poundRadius: 2.6, w: 1.2, h: 1.9, kind: 'spin', spT: 0.5, spS: 0, spCd: 1.0, perk: { invuln: 1.5 } },
  fatman: { id: 'fatman', name: 'Big Jolly', title: 'The Fat Man', blurb: 'The heaviest hitter. Belly quake breaks floors.',
    special: 'Belly Quake: a huge shockwave', passive: 'Cannot be knocked back', partnerPerk: 'Bigger ground pound',
    speed: 7.4, jumpV: 14.6, gravity: 42, rollSpeed: 13, rollTime: 0.6, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: true, poundRadius: 4.0, w: 1.5, h: 1.8, kind: 'quake', spT: 0, spS: 4.6, spCd: 1.3, perk: { poundMul: 1.4 } },

  crumb: { id: 'crumb', name: 'Crumb', title: 'Gingerbread Runner', blurb: 'A cookie on the run. Fastest feet, crunchiest dash.',
    special: 'Sugar Sprint: a short, quick dash', passive: 'Extra fast', partnerPerk: '6% faster running',
    speed: 10.2, jumpV: 14.4, gravity: 38, rollSpeed: 15.5, rollTime: 0.45, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.2, w: 0.9, h: 1.6,
    kind: 'dash', spT: 0.3, spS: 20, spCd: 0.7, perk: { speed: 1.06 } },
  nutcracker: { id: 'nutcracker', name: 'Colonel Crack', title: 'The Nutcracker', blurb: 'Stiff, proud and tough as oak. Cracks foes with a jaw-snap shockwave.',
    special: 'Crack Shot: a hard shockwave in front of you', passive: 'Cannot be knocked back', partnerPerk: 'Bigger ground pound',
    speed: 7.6, jumpV: 14.8, gravity: 40, rollSpeed: 13, rollTime: 0.5, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: true, poundRadius: 3.0, w: 1.0, h: 1.9,
    kind: 'blast', spT: 0, spS: 3.4, spCd: 0.9, perk: { poundMul: 1.25 } },
  waddles: { id: 'waddles', name: 'Waddles', title: 'The Penguin', blurb: 'Belly-slides across the ice and flaps to glide.',
    special: 'Belly Slide: a long, invincible slide', passive: 'Hold jump to flap and glide', partnerPerk: 'Rolls last 20% longer',
    speed: 8.6, jumpV: 14.8, gravity: 38, rollSpeed: 15, rollTime: 0.5, doubleJump: false, glide: true, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.2, w: 1.0, h: 1.5,
    kind: 'roll', spT: 1.0, spS: 17, spCd: 1.8, perk: { roll: 1.2 } },
  bruno: { id: 'bruno', name: 'Bruno', title: 'The Polar Bear', blurb: 'A friendly mountain of fluff. Heavy landings flatten foes.',
    special: 'Paw Slam: a huge shockwave', passive: 'Cannot be knocked back', partnerPerk: 'Bigger ground pound',
    speed: 7.2, jumpV: 14.4, gravity: 43, rollSpeed: 12.5, rollTime: 0.6, doubleJump: false, glide: false, floaty: false, bounceMul: 1, knockResist: true, poundRadius: 3.8, w: 1.5, h: 1.9,
    kind: 'quake', spT: 0, spS: 5.0, spCd: 1.4, perk: { poundMul: 1.35 } },
  halo: { id: 'halo', name: 'Halo', title: 'The Little Angel', blurb: 'Floats gently and double-jumps on tiny wings.',
    special: 'Halo Spin: a hovering spin attack', passive: 'Double jump and floaty fall', partnerPerk: 'Jumps 6% higher and 25% longer safety after a hit',
    speed: 8.0, jumpV: 15, gravity: 31, rollSpeed: 13.5, rollTime: 0.5, doubleJump: true, glide: false, floaty: true, bounceMul: 1, knockResist: false, poundRadius: 2.2, w: 0.9, h: 1.6,
    kind: 'spin', spT: 0.55, spS: 0, spCd: 0.9, perk: { jump: 1.06, invuln: 1.25 } },
  cinder: { id: 'cinder', name: 'Cinder', title: 'The Mischief Imp', blurb: 'Quick, sneaky and hot-tempered. Double jump and a fiery dash.',
    special: 'Ember Dash: a fast dash that smashes foes', passive: 'Double jump', partnerPerk: '8% faster running',
    speed: 9.0, jumpV: 14.2, gravity: 39, rollSpeed: 15, rollTime: 0.45, doubleJump: true, glide: false, floaty: false, bounceMul: 1.1, knockResist: false, poundRadius: 2.2, w: 0.85, h: 1.55,
    kind: 'dash', spT: 0.4, spS: 21, spCd: 1.0, perk: { speed: 1.08 } },
  tintin: { id: 'tintin', name: 'Private Tin', title: 'The Toy Soldier', blurb: 'Marches straight and fires toy drums rapidly.',
    special: 'Drum Roll: throw a bouncing toy drum, quick recharge', passive: 'Bounces 15% higher off foes', partnerPerk: 'Candy magnet',
    speed: 8.0, jumpV: 15, gravity: 38, rollSpeed: 13.5, rollTime: 0.5, doubleJump: false, glide: false, floaty: false, bounceMul: 1.15, knockResist: false, poundRadius: 2.4, w: 1.0, h: 1.8,
    kind: 'throw', spT: 0, spS: 16, spCd: 0.3, perk: { magnet: 3 } },
  flurry: { id: 'flurry', name: 'Flurry', title: 'The Snow Fairy', blurb: 'Light as a snowflake. Glides, floats and blinks forward.',
    special: 'Snow Blink: a very quick forward dash', passive: 'Hold jump to glide, floaty fall', partnerPerk: 'Jumps 10% higher',
    speed: 8.4, jumpV: 15.6, gravity: 32, rollSpeed: 14, rollTime: 0.45, doubleJump: false, glide: true, floaty: true, bounceMul: 1, knockResist: false, poundRadius: 2.0, w: 0.8, h: 1.5,
    kind: 'dash', spT: 0.2, spS: 24, spCd: 0.6, perk: { jump: 1.1 } },
  shelfie: { id: 'shelfie', name: 'Shelfie', title: 'The Elf on the Shelf', blurb: 'Watches everything. Tiny, springy and great with hooks.',
    special: 'Spy Hook: swing to a hook anchor, or air-dash', passive: 'Double jump', partnerPerk: 'Jumps 8% higher',
    speed: 8.8, jumpV: 15.4, gravity: 38, rollSpeed: 14, rollTime: 0.5, doubleJump: true, glide: false, floaty: false, bounceMul: 1, knockResist: false, poundRadius: 2.0, w: 0.75, h: 1.35,
    kind: 'hook', spT: 0.3, spS: 18, spCd: 0.85, perk: { jump: 1.08 } },
  yule: { id: 'yule', name: 'Yule', title: 'The Straw Goat', blurb: 'A festive straw goat with a very hard head. Charges through anything.',
    special: 'Horn Charge: a long smashing dash', passive: 'Bounces 20% higher off foes', partnerPerk: '10% faster running and a stronger pound',
    speed: 8.8, jumpV: 15, gravity: 38, rollSpeed: 15, rollTime: 0.5, doubleJump: false, glide: false, floaty: false, bounceMul: 1.2, knockResist: false, poundRadius: 2.6, w: 1.1, h: 1.7,
    kind: 'dash', spT: 0.6, spS: 20, spCd: 1.3, perk: { speed: 1.1, poundMul: 1.15 } },
};

export interface Mods { speed: number; jump: number; roll: number; invuln: number; magnet: number; poundMul: number; bounce: number; }
export function partnerMods(partner: HeroId | null): Mods {
  const m: Mods = { speed: 1, jump: 1, roll: 1, invuln: 1, magnet: 0, poundMul: 1, bounce: 1 };
  if (!partner) return m;
  const k = HEROES[partner].perk;
  m.speed *= k.speed ?? 1; m.jump *= k.jump ?? 1; m.roll *= k.roll ?? 1; m.invuln *= k.invuln ?? 1; m.poundMul *= k.poundMul ?? 1; m.bounce *= k.bounce ?? 1; m.magnet += k.magnet ?? 0;
  return m;
}
