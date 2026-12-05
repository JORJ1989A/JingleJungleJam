import type { LevelDef, ThemeId, BossKind } from './types';

export interface WorldDef { id: number; name: string; theme: ThemeId; blurb: string; boss: BossKind; bossName: string; }

export const WORLDS: WorldDef[] = [
  { id: 0, name: 'Candy Cane Forest', theme: 'forest', blurb: 'Gumdrop hills and peppermint pines.', boss: 'gumdrop', bossName: 'Big Gumdrop' },
  { id: 1, name: 'Frozen Lake Ferry', theme: 'ice', blurb: 'Slippery ice, crackling bridges and a sled run.', boss: 'icicle', bossName: 'Sir Icicle' },
  { id: 2, name: 'Gingerbread Village', theme: 'ginger', blurb: 'Cookie rooftops and hungry ovens.', boss: 'gingerbrute', bossName: 'Baron Gingerbrute' },
  { id: 3, name: 'Mall of Madness', theme: 'mall', blurb: 'Escalators, fountains and 11th-hour shoppers.', boss: 'mannequin', bossName: 'Manager Mannequin' },
  { id: 4, name: 'North Pole Workshop', theme: 'workshop', blurb: 'Gears, conveyors and the Grumble King.', boss: 'king', bossName: 'The Grumble King' },
];

type L = Omit<LevelDef, 'id' | 'seed'> & { n: number };
const rows: L[] = [
  // World 1
  { n: 1, world: 0, index: 0, name: 'Sugarplum Trail', theme: 'forest', difficulty: 0.08, segments: 40, mode: 'normal', music: 0,
    pool: ['run', 'run', 'walker', 'hop', 'crates', 'hill', 'gap', 'gap'], blurb: 'A gentle stroll. Mind the coal.' },
  { n: 2, world: 0, index: 1, name: 'Gumdrop Hollow', theme: 'forest', difficulty: 0.2, segments: 44, mode: 'normal', music: 0,
    pool: ['run', 'walker', 'hop', 'crates', 'hill', 'gap', 'gap', 'crumble', 'nut'], blurb: 'Bouncy gumdrops and crumbly bridges.' },
  { n: 3, world: 0, index: 2, name: 'Peppermint Pass', theme: 'forest', difficulty: 0.3, segments: 48, mode: 'normal', music: 0,
    pool: ['walker', 'hop', 'fly', 'nut', 'spikes', 'hill', 'gap', 'crates', 'crumble'], blurb: 'Spikes, drones and tricky gaps.' },
  { n: 4, world: 0, index: 3, name: 'Big Gumdrop', theme: 'forest', difficulty: 0.3, segments: 0, mode: 'boss', boss: 'gumdrop', music: 5, pool: [], blurb: 'Boss: a very large, very angry sweet.' },
  // World 2
  { n: 5, world: 1, index: 0, name: 'Slippery Shore', theme: 'ice', difficulty: 0.32, segments: 46, mode: 'normal', music: 1,
    pool: ['ice', 'ice', 'walker', 'gap', 'hop', 'spikes', 'hill', 'crates'], blurb: 'Brake early. There is no brake.' },
  { n: 6, world: 1, index: 1, name: 'Crackle Bridge', theme: 'ice', difficulty: 0.42, segments: 50, mode: 'normal', music: 1,
    pool: ['ice', 'crumble', 'crumble', 'moving', 'gap', 'nut', 'fly', 'spikes', 'hill'], blurb: 'Keep moving. The ice is thinking about it.' },
  { n: 7, world: 1, index: 2, name: 'Sled Dash', theme: 'ice', difficulty: 0.4, segments: 64, mode: 'autorun', music: 1,
    pool: ['run', 'gap', 'gap', 'spikes', 'walker', 'hill', 'crates', 'fly'], blurb: 'Hang on! The sled never stops.' },
  { n: 8, world: 1, index: 3, name: 'Sir Icicle', theme: 'ice', difficulty: 0.45, segments: 0, mode: 'boss', boss: 'icicle', music: 5, pool: [], blurb: 'Boss: a frosty knight with a sharp temper.' },
  // World 3
  { n: 9, world: 2, index: 0, name: 'Cookie Rooftops', theme: 'ginger', difficulty: 0.5, segments: 50, mode: 'normal', music: 2,
    pool: ['walker', 'hill', 'hill', 'crumble', 'nut', 'crates', 'gap', 'hog', 'hop'], blurb: 'Rooftops made of questionable cookies.' },
  { n: 10, world: 2, index: 1, name: 'Oven Alley', theme: 'ginger', difficulty: 0.58, segments: 52, mode: 'normal', music: 2,
    pool: ['fire', 'fire', 'walker', 'hog', 'nut', 'gap', 'spikes', 'crumble', 'fly'], blurb: 'Time your dashes between the flame jets.' },
  { n: 11, world: 2, index: 2, name: 'Runaway Oven', theme: 'ginger', difficulty: 0.55, segments: 40, mode: 'chase', chaseSpeed: 4.6, music: 2,
    pool: ['run', 'gap', 'hill', 'spikes', 'crumble', 'crates', 'run'], blurb: 'Outrun the oven. It is rolling.' },
  { n: 12, world: 2, index: 3, name: 'Baron Gingerbrute', theme: 'ginger', difficulty: 0.6, segments: 0, mode: 'boss', boss: 'gingerbrute', music: 5, pool: [], blurb: 'Boss: crumbs, fire and frosting.' },
  // World 4
  { n: 13, world: 3, index: 0, name: 'Atrium Rush', theme: 'mall', difficulty: 0.62, segments: 52, mode: 'normal', music: 3,
    pool: ['belt', 'cannon', 'hill', 'gap', 'nut', 'fly', 'crates', 'hop', 'spikes'], blurb: 'Gift cannons and a very long escalator.' },
  { n: 14, world: 3, index: 1, name: 'Escalator Panic', theme: 'mall', difficulty: 0.7, segments: 54, mode: 'normal', music: 3,
    pool: ['belt', 'belt', 'hog', 'moving', 'nut', 'gap', 'hill', 'fly', 'cannon'], blurb: 'Everything is moving. Including you.' },
  { n: 15, world: 3, index: 2, name: 'Cart Chaos', theme: 'mall', difficulty: 0.66, segments: 64, mode: 'autorun', music: 3,
    pool: ['run', 'gap', 'gap', 'spikes', 'hog', 'hill', 'crates', 'fly', 'walker'], blurb: 'A shopping cart with no brakes.' },
  { n: 16, world: 3, index: 3, name: 'Manager Mannequin', theme: 'mall', difficulty: 0.72, segments: 0, mode: 'boss', boss: 'mannequin', music: 5, pool: [], blurb: 'Boss: the customer is always wrong.' },
  // World 5
  { n: 17, world: 4, index: 0, name: 'Gear Grinder', theme: 'workshop', difficulty: 0.74, segments: 56, mode: 'normal', music: 4,
    pool: ['belt', 'moving', 'fire', 'hog', 'nut', 'fly', 'crumble', 'gap', 'cannon', 'spikes'], blurb: 'Cogs, steam and tiny hammers.' },
  { n: 18, world: 4, index: 1, name: 'Conveyor Crunch', theme: 'workshop', difficulty: 0.78, segments: 44, mode: 'chase', chaseSpeed: 4.8, music: 4,
    pool: ['run', 'gap', 'hill', 'spikes', 'crumble', 'fire', 'crates', 'run'], blurb: 'The giant press is right behind you.' },
  { n: 19, world: 4, index: 2, name: 'Toy Factory Floor', theme: 'workshop', difficulty: 0.85, segments: 60, mode: 'normal', music: 4,
    pool: ['belt', 'moving', 'fire', 'hog', 'nut', 'fly', 'hop', 'crumble', 'cannon', 'spikes', 'hill', 'gap'], blurb: 'Everything you have learned, at once.' },
  { n: 20, world: 4, index: 3, name: 'The Grumble King', theme: 'workshop', difficulty: 0.9, segments: 0, mode: 'boss', boss: 'king', music: 5, pool: [], blurb: 'Final boss: reclaim the Golden Sleigh Bell.' },
];

export const LEVELS: LevelDef[] = rows.map(({ n, ...r }) => ({ ...r, id: `w${r.world + 1}l${r.index + 1}`, seed: 1000 + n * 7919 }));
export const levelIndex = (id: string) => LEVELS.findIndex(l => l.id === id);
