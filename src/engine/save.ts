import { HERO_IDS } from '../sim/heroes';
import type { HeroId } from '../sim/types';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'roll' | 'special' | 'swap' | 'pause';
export const ACTIONS: Action[] = ['left', 'right', 'down', 'jump', 'roll', 'special', 'swap', 'pause'];
export const ACTION_LABEL: Record<Action, string> = { left: 'Move left', right: 'Move right', up: 'Up', down: 'Down / ground pound', jump: 'Jump', roll: 'Roll', special: 'Special', swap: 'Swap hero', pause: 'Pause' };
export const DEFAULT_KEYS: Record<Action, string[]> = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyZ'], roll: ['ShiftLeft', 'ShiftRight', 'KeyX'], special: ['KeyC', 'KeyE'], swap: ['Tab', 'KeyQ'], pause: ['Escape', 'KeyP'],
};

export interface LevelResult { ornaments: number; letters: number; time: number; candy: number; secrets: number; perfect: boolean; rank?: string; }
export interface SaveData {
  version: 1; unlocked: number; results: Record<string, LevelResult>; lead: HeroId; partner: HeroId;
  settings: { quality: 'potato' | 'low' | 'medium' | 'high' | 'ultra' | 'super'; gfx?: number; touch?: 'auto' | 'on' | 'off'; mobileInit?: boolean; music: number; sfx: number; keys: Record<Action, string[]>; shake: boolean; reduceFlash: boolean; showFps: boolean; zoom: number; autoQuality: boolean; difficulty?: 'relaxed' | 'normal' | 'hard'; practice?: boolean; textSize?: number; fpsCap?: 0 | 30; haptics?: boolean; unlockAll?: boolean; clay?: boolean };
  stats?: Record<string, { plays: number; clears: number }>;
  heroesSeen: boolean;
  /** Tutorial tips already shown (never repeated). */ seenHints?: string[];
  /** Where the player died per level (rounded x), newest last, capped. */ deathLog?: Record<string, number[]>;
  welcomed?: boolean;
}

const KEY = 'jingle-jungle-jam-save-v1';
export function defaultSave(): SaveData {
  return { version: 1, unlocked: 0, results: {}, lead: 'frosty', partner: 'elf', heroesSeen: false,
    settings: { quality: 'high', gfx: 4, music: 0.6, sfx: 0.8, keys: JSON.parse(JSON.stringify(DEFAULT_KEYS)), shake: true, reduceFlash: false, showFps: false, zoom: 1, autoQuality: true, difficulty: 'normal', practice: false, textSize: 1, fpsCap: 0, haptics: true, clay: true }, stats: {} };
}
export function loadSave(): SaveData {
  const sv = loadSaveRaw(); unlockFlags.all = !!sv.settings.unlockAll; return sv;
}
function loadSaveRaw(): SaveData {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return defaultSave();
    const d = JSON.parse(raw) as SaveData; const base = defaultSave();
    const out = { ...base, ...d, settings: { ...base.settings, ...d.settings, keys: { ...base.settings.keys, ...(d.settings?.keys ?? {}) } } };
    if ((d.settings?.gfx ?? 0) < 4) { if (!d.settings?.mobileInit) out.settings.quality = 'high'; out.settings.gfx = 4; } // one-time move: default graphics is now High
    return out;
  } catch { return defaultSave(); }
}
export function writeSave(s: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

/** Portable save code: paste it on another device to carry progress over (no account needed). */
export function encodeSave(s: SaveData): string { return btoa(unescape(encodeURIComponent(JSON.stringify({ ...s, settings: { ...s.settings, keys: undefined } })))); }
export function decodeSave(code: string, current: SaveData): SaveData | null {
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(code.trim())))) as SaveData; if (d.version !== 1 || typeof d.unlocked !== 'number' || typeof d.results !== 'object') return null;
    const base = defaultSave(); return { ...base, ...d, settings: { ...base.settings, ...d.settings, keys: current.settings.keys }, stats: d.stats ?? {} };
  } catch { return null; }
}

/** Hero unlocks: the first FREE_HEROES are open; the rest unlock with points (2 per cleared level, +1 per ornament, +1 for a full MERRY). */
export const FREE_HEROES = 8;
export const heroCost = (index: number) => (index < FREE_HEROES ? 0 : Math.ceil((index - FREE_HEROES + 1) * 2.2));
export function unlockScore(results: Record<string, LevelResult>): number { let sc = 0; for (const r of Object.values(results)) sc += 2 + r.ornaments + (r.letters >= 5 ? 1 : 0); return sc; }
/** Set from settings: lets a player try every hero without earning them. */
export const unlockFlags = { all: false };
export const heroUnlocked = (id: HeroId, results: Record<string, LevelResult>) => unlockFlags.all || unlockScore(results) >= heroCost(HERO_IDS.indexOf(id));

/** A level can be played if it is the next one, an earlier one, or Unlock Everything is on. */
export const levelUnlocked = (index: number, unlocked: number) => unlockFlags.all || index <= unlocked;
