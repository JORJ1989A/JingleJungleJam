// Pure-data types shared by the simulation, level generator, renderer and UI.
export type PKind = 'ground' | 'ice' | 'oneway' | 'crumble' | 'bounce' | 'brittle' | 'belt' | 'moving';
export type ThemeId = 'forest' | 'ice' | 'ginger' | 'mall' | 'workshop';
export type EnemyKind = 'coal' | 'nut' | 'gremlin' | 'drone' | 'hog';
export type BossKind = 'gumdrop' | 'icicle' | 'gingerbrute' | 'mannequin' | 'king';
export type HeroId = 'frosty' | 'elf' | 'reindeer' | 'mallsanta' | 'realsanta' | 'fatman'
  | 'crumb' | 'nutcracker' | 'waddles' | 'bruno' | 'halo' | 'cinder' | 'tintin' | 'flurry' | 'shelfie' | 'yule'
  | 'lumi' | 'fiddle' | 'molar' | 'nugget' | 'daisy' | 'pounce' | 'jester' | 'dotty' | 'blizzo' | 'choo' | 'dusty' | 'finch' | 'dolly' | 'sinker' | 'tinsel' | 'stag'
  | 'cogsby' | 'twirl' | 'cymbo' | 'patch' | 'tubby' | 'ripple' | 'jugsy' | 'croak' | 'riffraff' | 'chainsy' | 'scrimp' | 'quill' | 'bowler' | 'goggles' | 'puff' | 'glim';
export type LevelMode = 'normal' | 'autorun' | 'chase' | 'boss';

export interface Platform {
  id: number; kind: PKind;
  l: number; r: number; t: number; b: number;
  dx: number; dy: number;
  broken: boolean; fallen: boolean;
  crumbleT: number; respawnT: number; fallV: number;
  cx: number; cy: number; ax: number; ay: number; speed: number; phase: number;
  belt: number; variant: number;
}

export function makePlat(id: number, kind: PKind, l: number, r: number, t: number, b: number): Platform {
  return { id, kind, l, r, t, b, dx: 0, dy: 0, broken: false, fallen: false, crumbleT: -1, respawnT: 0, fallV: 0,
    cx: (l + r) / 2, cy: t, ax: 0, ay: 0, speed: 0, phase: 0, belt: 0, variant: 0 };
}

export interface Enemy {
  id: number; kind: EnemyKind; x: number; y: number; w: number; h: number; vx: number; vy: number;
  dir: number; alive: boolean; deadT: number; baseX: number; baseY: number; t: number; onGround: boolean;
  standing: Platform | null; hopT: number; armored: boolean; spiky: boolean; active: boolean;
  swoop: number; tx: number; ty: number; sx: number; sy: number;
}
export interface Pickup { id: number; kind: 'candy' | 'ornament' | 'letter' | 'heart' | 'life' | 'bell'; x: number; y: number; letter: number; taken: boolean; }
export interface Crate { id: number; x: number; y: number; w: number; h: number; contents: 'candy' | 'heart' | 'life' | 'none'; broken: boolean; }
export interface Hazard { id: number; kind: 'spikes' | 'fire'; l: number; r: number; b: number; t: number; period: number; onT: number; phase: number; active: boolean; warn: boolean; }
export interface Checkpoint { id: number; x: number; y: number; active: boolean; }
export interface Cannon { id: number; x: number; y: number; a0: number; a1: number; speed: number; angle: number; occupied: boolean; cooldown: number; t: number; }
export interface Anchor { id: number; x: number; y: number; }

export interface LevelDef {
  id: string; world: number; index: number; name: string; theme: ThemeId; seed: number;
  difficulty: number; segments: number; mode: LevelMode; chaseSpeed?: number; pool: string[];
  boss?: BossKind; recipe?: string[]; music: number; blurb: string;
}

export interface Zone { id: number; kind: 'wind' | 'honey' | 'vent'; l: number; r: number; b: number; t: number; force: number }
export interface Level {
  def: LevelDef;
  platforms: Platform[]; enemies: Enemy[]; pickups: Pickup[]; crates: Crate[]; hazards: Hazard[]; zones: Zone[];
  checkpoints: Checkpoint[]; cannons: Cannon[]; anchors: Anchor[];
  spawn: { x: number; y: number }; exit: { x: number; y: number };
  width: number; deathY: number; ornamentCount: number; secretCount: number; candyCount: number;
  arena: { l: number; r: number } | null; autorun: number; chase: { x: number; speed: number } | null;
  boss: BossKind | null; bossSpawn: { x: number; y: number } | null; nextId: number;
}

export interface InputState {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jump: boolean; jumpPressed: boolean; rollPressed: boolean; specialPressed: boolean;
  swapPressed: boolean; downPressed: boolean;
}
export const emptyInput = (): InputState => ({ left: false, right: false, up: false, down: false, jump: false,
  jumpPressed: false, rollPressed: false, specialPressed: false, swapPressed: false, downPressed: false });

export interface SimEvent { t: string; x: number; y: number; n?: number; msg?: string; c?: number; }
