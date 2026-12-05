import { GameRenderer } from './render/renderer';
import { Input } from './engine/input';
import { AudioEngine } from './engine/audio';
import { loadSave, writeSave, defaultSave, DEFAULT_KEYS } from './engine/save';
import type { SaveData, Action } from './engine/save';
import { UI } from './ui/ui';
import { Game } from './sim/game';
import { LEVELS, WORLDS } from './sim/levels';
import { HEROES } from './sim/heroes';
import { emptyInput } from './sim/types';
import type { HeroId, InputState, ThemeId } from './sim/types';

type State = 'title' | 'heroes' | 'map' | 'play' | 'pause' | 'results' | 'gameover' | 'settings' | 'ending';

class App {
  save: SaveData = loadSave(); input = new Input(); audio = new AudioEngine(); renderer: GameRenderer; ui: UI;
  state: State = 'title'; game: Game | null = null; levelIdx = 0; acc = 0; last = performance.now(); pending: InputState = emptyInput(); endTimer = 0; settingsBack: () => void = () => this.toTitle();
  hoverWorld = 0; overTimer = 0;

  constructor() {
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    this.renderer = new GameRenderer(canvas); this.renderer.setQuality(this.save.settings.quality);
    this.input.keys = this.save.settings.keys; this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
    this.ui = new UI({
      play: () => this.toMap(), heroes: () => this.toHeroes(), settings: () => this.toSettings(), title: () => this.toTitle(), map: () => this.toMap(),
      startLevel: i => this.startLevel(i), resume: () => this.resume(), restart: () => this.startLevel(this.levelIdx), quit: () => this.toMap(),
      nextLevel: () => this.startLevel(Math.min(LEVELS.length - 1, this.levelIdx + 1)),
      pickLead: h => { this.save.lead = h; writeSave(this.save); this.renderer.setBackdropHero(h); }, pickPartner: h => { this.save.partner = h; writeSave(this.save); },
      previewHero: h => this.renderer.setBackdropHero(h), hoverWorld: w => { if (w !== this.hoverWorld && this.state === 'map') { this.hoverWorld = w; this.renderer.showBackdrop(WORLDS[w].theme, this.save.lead); } },
      sfx: n => { this.audio.init(); this.audio.sfx(n); },
      setQuality: q => { this.save.settings.quality = q; this.renderer.setQuality(q); writeSave(this.save); },
      setVolume: (m, s) => { this.save.settings.music = m; this.save.settings.sfx = s; this.audio.setVolumes(m, s); writeSave(this.save); },
      rebind: (a: Action, done) => { this.input.rebinding = code => { this.save.settings.keys[a] = [code, ...this.save.settings.keys[a].filter(c => c !== code).slice(0, 1)]; this.input.keys = this.save.settings.keys; writeSave(this.save); done(); }; },
      resetSave: () => { this.save = defaultSave(); this.input.keys = this.save.settings.keys; this.ui.save = this.save; writeSave(this.save); this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx); this.renderer.setQuality(this.save.settings.quality); },
      resetKeys: () => { this.save.settings.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); this.input.keys = this.save.settings.keys; writeSave(this.save); },
    }, this.save);
    const unlock = () => { this.audio.init(); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
    this.toTitle(); document.getElementById('loading')?.classList.add('done'); setTimeout(() => document.getElementById('loading')?.remove(), 900);
    requestAnimationFrame(t => this.loop(t));
  }

  private toTitle() { this.state = 'title'; this.game = null; this.ui.hideHud(); this.renderer.showBackdrop('forest', this.save.lead); this.renderer.heroFocus = false; this.ui.title(); this.audio.playTheme(0); this.audio.setIntensity(0.1); }
  private toHeroes() { this.state = 'heroes'; this.game = null; this.ui.hideHud(); this.renderer.showBackdrop('forest', this.save.lead); this.renderer.heroFocus = true; this.ui.heroes(); }
  private toMap() {
    this.state = 'map'; this.game = null; this.ui.hideHud(); this.hoverWorld = LEVELS[Math.min(this.save.unlocked, LEVELS.length - 1)].world;
    this.renderer.showBackdrop(WORLDS[this.hoverWorld].theme as ThemeId, this.save.lead); this.ui.map(Math.min(this.save.unlocked, LEVELS.length - 1)); this.audio.playTheme(WORLDS[this.hoverWorld].id % 5); this.audio.setIntensity(0.2);
  }
  private toSettings() {
    const prev = this.state; this.state = 'settings';
    const back = prev === 'pause' ? () => this.pause() : prev === 'map' ? () => this.toMap() : () => this.toTitle();
    this.ui.settings(back);
  }
  private startLevel(i: number) {
    this.audio.init(); this.levelIdx = i; const def = LEVELS[i]; this.game = new Game(def, this.save.lead, this.save.partner, 5);
    this.renderer.loadLevel(this.game.level, this.save.lead, this.save.partner); this.state = 'play'; this.acc = 0; this.last = performance.now(); this.pending = emptyInput(); this.endTimer = 0;
    this.ui.clear(); this.ui.buildHud(); this.ui.cache = ''; this.ui.banner(`World ${def.world + 1} · ${WORLDS[def.world].name}`, def.name);
    this.audio.playTheme(def.music); this.audio.setIntensity(def.mode === 'boss' ? 1 : def.mode === 'normal' ? 0.35 + def.difficulty * 0.4 : 0.8);
  }
  private pause() { if (this.state !== 'play' && this.state !== 'settings') return; this.state = 'pause'; this.ui.pause(); this.audio.setIntensity(0); }
  private resume() { this.state = 'play'; this.ui.clear(); this.last = performance.now(); this.audio.setIntensity(this.game?.level.boss ? 1 : 0.5); }

  private finishLevel() {
    const g = this.game!, r = g.result(), def = LEVELS[this.levelIdx]; const prev = this.save.results[def.id];
    const entry = { ornaments: r.ornaments, letters: r.letters, time: r.time, candy: r.candy, secrets: r.secrets, perfect: r.perfect };
    const better = !prev || entry.ornaments + entry.letters > prev.ornaments + prev.letters || (entry.ornaments + entry.letters === prev.ornaments + prev.letters && entry.time < prev.time);
    if (better) this.save.results[def.id] = { ...entry, ornaments: Math.max(entry.ornaments, prev?.ornaments ?? 0), letters: Math.max(entry.letters, prev?.letters ?? 0), perfect: entry.perfect || !!prev?.perfect };
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(LEVELS.length - 1, this.levelIdx + 1)); writeSave(this.save);
    const last = this.levelIdx === LEVELS.length - 1;
    if (last) { this.state = 'ending'; this.ui.hideHud(); this.ui.ending(); this.audio.setIntensity(0.3); return; }
    this.state = 'results'; this.ui.hideHud(); this.ui.results(g, this.levelIdx, { newBest: better && !!prev }, last); this.audio.setIntensity(0.1);
  }

  private mergeInput(i: InputState) {
    const p = this.pending; p.left = i.left; p.right = i.right; p.up = i.up; p.down = i.down; p.jump = i.jump;
    p.jumpPressed ||= i.jumpPressed; p.rollPressed ||= i.rollPressed; p.specialPressed ||= i.specialPressed; p.swapPressed ||= i.swapPressed; p.downPressed ||= i.downPressed;
  }
  private clearEdges() { const p = this.pending; p.jumpPressed = p.rollPressed = p.specialPressed = p.swapPressed = p.downPressed = false; }

  loop(now: number) {
    requestAnimationFrame(t => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const inp = this.input.frame();
    if (this.input.pausePressed) { if (this.state === 'play') this.pause(); else if (this.state === 'pause') this.resume(); }
    if (this.state === 'play' && this.game) {
      this.mergeInput(inp); this.acc += dt; const g = this.game; let steps = 0;
      while (this.acc >= 1 / 60 && steps < 5) { g.step(1 / 60, this.pending); this.clearEdges(); this.acc -= 1 / 60; steps++; this.consume(g); }
      if (steps === 5) this.acc = 0;
      this.ui.updateHud(g);
      if (g.state === 'complete') { this.endTimer += dt; if (this.endTimer > 1.8) this.finishLevel(); }
      else if (g.state === 'gameover') { this.endTimer += dt; if (this.endTimer > 1.2) { this.state = 'gameover'; this.ui.hideHud(); this.ui.gameOver(); } }
      this.renderer.render(g, dt);
    } else if ((this.state === 'pause' || this.state === 'settings') && this.game) { this.renderer.render(this.game, 0); }
    else if ((this.state === 'results' || this.state === 'gameover' || this.state === 'ending') && this.game) { this.renderer.render(this.game, dt); }
    else this.renderer.render(null, dt);
  }

  private consume(g: Game) {
    const ev = g.drain(); if (!ev.length) return; this.renderer.handleEvents(ev, g);
    for (const e of ev) {
      switch (e.t) {
        case 'jump': this.audio.sfx(e.n ? 'doublejump' : 'jump'); break;
        case 'toast': case 'snowtrail': case 'secret': case 'bonk': case 'respawn': if (e.t === 'respawn') this.audio.sfx('respawn'); break;
        case 'gameover': this.audio.sfx('gameover'); break;
        default: this.audio.sfx(e.t, e.n ?? 0);
      }
    }
  }
}

const app = new App();
(window as unknown as { __jjj: unknown }).__jjj = { app, HEROES };
