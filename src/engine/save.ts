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
  settings: { quality: 'potato' | 'low' | 'medium' | 'high' | 'ultra' | 'super'; gfx?: number; touch?: 'auto' | 'on' | 'off'; mobileInit?: boolean; music: number; sfx: number; keys: Record<Action, string[]>; shake: boolean; reduceFlash: boolean; showFps: boolean; zoom: number; autoQuality: boolean };
  heroesSeen: boolean;
}

const KEY = 'jingle-jungle-jam-save-v1';
export function defaultSave(): SaveData {
  return { version: 1, unlocked: 0, results: {}, lead: 'frosty', partner: 'elf', heroesSeen: false,
    settings: { quality: 'ultra', gfx: 2, music: 0.6, sfx: 0.8, keys: JSON.parse(JSON.stringify(DEFAULT_KEYS)), shake: true, reduceFlash: false, showFps: false, zoom: 1, autoQuality: true } };
}
export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return defaultSave();
    const d = JSON.parse(raw) as SaveData; const base = defaultSave();
    const out = { ...base, ...d, settings: { ...base.settings, ...d.settings, keys: { ...base.settings.keys, ...(d.settings?.keys ?? {}) } } };
    if (!out.settings.gfx) { out.settings.quality = 'ultra'; out.settings.gfx = 2; } // one-time move to the new graphics modes, default Ultra
    return out;
  } catch { return defaultSave(); }
}
export function writeSave(s: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }
