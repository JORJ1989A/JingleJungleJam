import { GameRenderer, QUALITY_ORDER } from './render/renderer';
import { Input } from './engine/input';
import { AudioEngine } from './engine/audio';
import { unlockFlags, heroUnlocked, heroCost, unlockScore, loadSave, writeSave, defaultSave, DEFAULT_KEYS, encodeSave, decodeSave } from './engine/save';
import type { SaveData, Action } from './engine/save';
import { UI } from './ui/ui';
import { TouchControls, isTouchDevice } from './ui/touch';
import { Game } from './sim/game';
import { LEVELS, WORLDS } from './sim/levels';
import { HEROES, HERO_IDS } from './sim/heroes';
import { emptyInput } from './sim/types';
import type { HeroId, InputState, ThemeId } from './sim/types';

type State = 'title' | 'heroes' | 'map' | 'play' | 'pause' | 'results' | 'gameover' | 'settings' | 'ending';

class App {
  save: SaveData = loadSave(); input = new Input(); audio = new AudioEngine(); renderer: GameRenderer; ui: UI;
  state: State = 'title'; game: Game | null = null; levelIdx = 0; acc = 0; last = performance.now(); pending: InputState = emptyInput(); endTimer = 0; settingsBack: () => void = () => this.toTitle();
  touchUI: TouchControls; isTouch = isTouchDevice();
  hoverWorld = 0; hintN = 0; overTimer = 0; fpsAcc = 0; fpsN = 0; fps = 60; lastDraw = 0; baseIntensity = 0.4; lowT = 0; stepT = 0; hbT = 0; overlay = document.getElementById('overlay'); muted = false; toastT = 0;

  constructor() {
    if (this.isTouch && !this.save.settings.mobileInit) { this.save.settings.quality = 'medium'; this.save.settings.mobileInit = true; writeSave(this.save); } // phones start on Medium for a steady frame rate
    document.body.classList.toggle('touch', this.isTouch);
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    this.renderer = new GameRenderer(canvas); this.renderer.setQuality(this.save.settings.quality); this.applySettings();
    this.input.keys = this.save.settings.keys; this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
    this.ui = new UI({
      play: () => this.toMap(), heroes: () => this.toHeroes(), settings: () => this.toSettings(), title: () => this.toTitle(), map: () => this.toMap(),
      startLevel: i => this.startLevel(i), resume: () => this.resume(), restart: () => this.startLevel(this.levelIdx), quit: () => this.toMap(),
      nextLevel: () => this.startLevel(Math.min(LEVELS.length - 1, this.levelIdx + 1)),
      pickLead: h => { if (!heroUnlocked(h, this.save.results)) return; this.save.lead = h; writeSave(this.save); this.renderer.setBackdropHero(h); }, pickPartner: h => { if (!heroUnlocked(h, this.save.results)) return; this.save.partner = h; writeSave(this.save); },
      previewHero: h => this.renderer.setBackdropHero(h), hoverWorld: w => { if (w !== this.hoverWorld && this.state === 'map') { this.hoverWorld = w; this.renderer.showBackdrop(WORLDS[w].theme, this.save.lead); } },
      sfx: n => { this.audio.init(); this.audio.sfx(n); },
      persist: () => writeSave(this.save), setToggle: (k, v) => { this.save.settings[k] = v; writeSave(this.save); this.applySettings(); },
      setZoom: z => { this.save.settings.zoom = z; writeSave(this.save); this.applySettings(); },
      fullscreen: () => this.toggleFullscreen(),
      setOpt: (k, v) => { (this.save.settings as unknown as Record<string, unknown>)[k] = v; writeSave(this.save); this.applySettings(); },
      exportSave: () => encodeSave(this.save),
      importSave: code => { const d = decodeSave(code, this.save); if (!d) return false; this.save = d; this.ui.save = d; writeSave(d); this.applySettings(); this.renderer.setQuality(d.settings.quality); return true; },
      setTouch: m => { this.save.settings.touch = m; writeSave(this.save); },
      setQuality: q => { this.save.settings.quality = q; this.renderer.setQuality(q); writeSave(this.save); },
      setVolume: (m, s) => { this.save.settings.music = m; this.save.settings.sfx = s; this.audio.setVolumes(m, s); writeSave(this.save); },
      rebind: (a: Action, done) => { this.input.rebinding = code => { this.save.settings.keys[a] = [code, ...this.save.settings.keys[a].filter(c => c !== code).slice(0, 1)]; this.input.keys = this.save.settings.keys; writeSave(this.save); done(); }; },
      resetSave: () => { this.save = defaultSave(); this.input.keys = this.save.settings.keys; this.ui.save = this.save; writeSave(this.save); this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx); this.renderer.setQuality(this.save.settings.quality); this.applySettings(); },
      resetKeys: () => { this.save.settings.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); this.input.keys = this.save.settings.keys; writeSave(this.save); },
    }, this.save);
    this.touchUI = new TouchControls(this.input, document.body);
    const unlock = () => { this.audio.init(); };
    window.addEventListener('blur', () => { if (this.state === 'play') this.pause(); });
    window.addEventListener('keydown', e => this.hotkey(e));
    window.addEventListener('pointerdown', unlock); window.addEventListener('touchend', unlock); window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
    this.toTitle(); document.getElementById('loading')?.classList.add('done'); setTimeout(() => document.getElementById('loading')?.remove(), 900);
    requestAnimationFrame(t => this.loop(t));
  }

  private applySettings() {
    unlockFlags.all = !!this.save.settings.unlockAll;
    { const was = this.renderer.clay, on = !!this.save.settings.clay; this.renderer.setClay(on); if (was !== on && this.game && (this.state === 'play' || this.state === 'pause' || this.state === 'settings')) this.renderer.loadLevel(this.game.level, this.save.lead, this.save.partner); }
    const s = this.save.settings; this.renderer.reduceFlash = s.reduceFlash; this.renderer.shakeScale = s.shake ? 1 : 0; this.renderer.zoom = s.zoom;
    const z = String(s.textSize ?? 1); for (const id of ['ui', 'hud']) { const e = document.getElementById(id); if (e) (e.style as CSSStyleDeclaration & { zoom: string }).zoom = z; }
    if (this.overlay) this.overlay.style.display = s.showFps || this.muted ? 'block' : 'none';
  }
  private toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  private hotkey(e: KeyboardEvent) {
    if (this.input.rebinding || e.repeat) return;
    if (e.code === 'KeyM') { this.audio.init(); this.muted = this.audio.toggleMute(); this.applySettings(); }
    else if (e.code === 'KeyF') this.toggleFullscreen();
    else if (e.code === 'KeyK' && ['title', 'map', 'pause', 'play'].includes(this.state)) { this.save.settings.clay = !this.save.settings.clay; writeSave(this.save); this.applySettings(); if (this.state === 'title') this.ui.title(); else if (this.state === 'map') this.ui.map(Math.min(this.save.unlocked, LEVELS.length - 1)); else if (this.state === 'pause') this.ui.pause(); else this.game?.toast(this.save.settings.clay ? 'Claymation on' : 'Claymation off'); }
    else if (e.code === 'F3') { e.preventDefault(); this.save.settings.showFps = !this.save.settings.showFps; writeSave(this.save); this.applySettings(); }
    else if (e.code === 'KeyR' && this.state === 'pause') this.startLevel(this.levelIdx);
    else if ((e.code === 'Enter' || e.code === 'Space') && this.state === 'results' && this.levelIdx < LEVELS.length - 1) { e.preventDefault(); this.startLevel(this.levelIdx + 1); }
  }
  private updateOverlay() {
    if (!this.overlay) return;
    this.overlay.textContent = [this.save.settings.showFps ? `${Math.round(this.fps)} FPS` : '', this.muted ? '🔇 muted (M)' : ''].filter(Boolean).join('  ');
  }
  private toTitle() { this.state = 'title'; this.game = null; this.ui.hideHud(); this.renderer.showBackdrop('forest', this.save.lead); this.renderer.heroFocus = false; this.renderer.cycle = true; this.ui.title(); this.audio.playTheme(0); this.audio.setIntensity(0.1); this.audio.setAmbient(null); }
  private toHeroes() { this.state = 'heroes'; this.game = null; this.ui.hideHud(); this.renderer.showBackdrop('forest', this.save.lead); this.renderer.heroFocus = true; this.ui.heroes(); }
  private toMap() {
    this.state = 'map'; this.game = null; this.ui.hideHud(); this.hoverWorld = LEVELS[Math.min(this.save.unlocked, LEVELS.length - 1)].world;
    this.renderer.showBackdrop(WORLDS[this.hoverWorld].theme as ThemeId, this.save.lead); this.ui.map(Math.min(this.save.unlocked, LEVELS.length - 1)); this.audio.playTheme(WORLDS[this.hoverWorld].id % 5); this.audio.setIntensity(0.2); this.audio.setAmbient(null);
  }
  private toSettings() {
    const prev = this.state; this.state = 'settings';
    const back = prev === 'pause' ? () => this.pause() : prev === 'map' ? () => this.toMap() : () => this.toTitle();
    this.ui.settings(back);
  }
  private startLevel(i: number) {
    if (!heroUnlocked(this.save.lead, this.save.results)) this.save.lead = 'frosty'; if (!heroUnlocked(this.save.partner, this.save.results)) this.save.partner = this.save.lead === 'elf' ? 'frosty' : 'elf';
    this.audio.init(); this.levelIdx = i; const def = LEVELS[i]; const dif = this.save.settings.difficulty ?? 'normal'; const firstTimer = dif === 'normal' && Object.keys(this.save.results).length === 0 && def.world < 2, cleared = !!this.save.results[def.id];
    const assist = dif !== 'relaxed' && !cleared && (this.save.deathLog?.[def.id]?.length ?? 0) >= 6;
    this.game = new Game(def, this.save.lead, this.save.partner, (dif === 'relaxed' ? 9 : dif === 'hard' ? 3 : 5) + (firstTimer ? 2 : 0), { maxHp: (dif === 'relaxed' ? 5 : dif === 'hard' ? 2 : 3) + (firstTimer ? 1 : 0) + (assist ? 1 : 0), infinite: !!this.save.settings.practice });
    this.game.seenHints = new Set(this.save.seenHints ?? []); this.hintN = this.game.seenHints.size;
    if (assist) this.game.toast('Assist: +1 heart on this level, since it has been tough.'); else if (firstTimer) this.game.toast('Welcome! You get an extra heart in the first two worlds.');
    const st = (this.save.stats ??= {}); for (const h of [this.save.lead]) (st[h] ??= { plays: 0, clears: 0 }).plays++;
    this.renderer.loadLevel(this.game.level, this.save.lead, this.save.partner); this.state = 'play'; this.acc = 0; this.last = performance.now(); this.pending = emptyInput(); this.endTimer = 0;
    this.ui.clear(); this.ui.buildHud(); this.ui.cache = ''; this.ui.banner(`World ${def.world + 1} · ${WORLDS[def.world].name}`, def.name, def.mode === 'boss' ? 'Dodge its attacks. Hit it when it is dizzy!' : def.mode === 'chase' ? 'Outrun it!' : 'Find 3 golden ornaments · spell MERRY');
    this.audio.setAmbient(def.theme); this.audio.setDuck(false); this.audio.sfx('start');
    this.audio.playTheme(def.music); this.baseIntensity = def.mode === 'boss' ? 1 : def.mode === 'normal' ? 0.35 + def.difficulty * 0.4 : 0.8; this.audio.setIntensity(this.baseIntensity);
  }
  private pause() { if (this.state !== 'play' && this.state !== 'settings') return; this.state = 'pause'; this.ui.pause(); this.audio.setIntensity(0); this.audio.setDuck(true); }
  private resume() { this.state = 'play'; this.ui.clear(); this.audio.setDuck(false); this.last = performance.now(); this.audio.setIntensity(this.game?.level.boss ? 1 : 0.5); }

  private finishLevel() {
    const g = this.game!, r = g.result(), def = LEVELS[this.levelIdx]; const prev = this.save.results[def.id]; const scoreBefore = unlockScore(this.save.results);
    const entry = { ornaments: r.ornaments, letters: r.letters, time: r.time, candy: r.candy, secrets: r.secrets, perfect: r.perfect, rank: r.rank };
    const practice = !!this.save.settings.practice; const hs = (this.save.stats ??= {}); (hs[this.save.lead] ??= { plays: 0, clears: 0 }).clears++;
    const better = !practice && (!prev || entry.ornaments + entry.letters > prev.ornaments + prev.letters || (entry.ornaments + entry.letters === prev.ornaments + prev.letters && entry.time < prev.time));
    if (better) this.save.results[def.id] = { ...entry, ornaments: Math.max(entry.ornaments, prev?.ornaments ?? 0), letters: Math.max(entry.letters, prev?.letters ?? 0), perfect: entry.perfect || !!prev?.perfect, rank: [entry.rank, prev?.rank].filter(Boolean).sort()[0] };
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(LEVELS.length - 1, this.levelIdx + 1)); writeSave(this.save);
    const last = this.levelIdx === LEVELS.length - 1;
    if (last) { this.state = 'ending'; this.ui.hideHud(); this.ui.ending(); this.audio.setIntensity(0.3); return; }
    this.state = 'results'; this.ui.hideHud(); const scoreAfter = unlockScore(this.save.results), fresh = HERO_IDS.filter(id => { const c = heroCost(HERO_IDS.indexOf(id)); return c > scoreBefore && c <= scoreAfter; }).map(id => HEROES[id].name); this.ui.results(g, this.levelIdx, { newBest: better && !!prev }, last, fresh); this.audio.setIntensity(0.1);
  }

  private mergeInput(i: InputState) {
    const p = this.pending; p.left = i.left; p.right = i.right; p.up = i.up; p.down = i.down; p.jump = i.jump;
    p.jumpPressed ||= i.jumpPressed; p.rollPressed ||= i.rollPressed; p.specialPressed ||= i.specialPressed; p.swapPressed ||= i.swapPressed; p.downPressed ||= i.downPressed;
  }
  private clearEdges() { const p = this.pending; p.jumpPressed = p.rollPressed = p.specialPressed = p.swapPressed = p.downPressed = false; }

  loop(now: number) {
    requestAnimationFrame(t => this.loop(t));
    const cap = this.save.settings.fpsCap ?? 0; if (cap && now - this.lastDraw < 1000 / cap - 3) return; this.lastDraw = now;
    const raw = (now - this.last) / 1000; const dt = Math.min(0.05, raw); this.last = now;
    this.fpsAcc += raw; this.fpsN++;
    if (this.fpsAcc >= 0.5) {
      this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; this.updateOverlay();
      if (this.state === 'play' && this.save.settings.autoQuality) { const target = (this.save.settings.fpsCap || 60) - 8; if (this.fps < target) this.renderer.setResScale(this.renderer.resScale - 0.1); else if (this.fps > target + 6) this.renderer.setResScale(this.renderer.resScale + 0.05); }
      if (this.state === 'play' && this.save.settings.autoQuality && this.save.settings.quality !== 'potato') {
        this.lowT = this.fps < 32 ? this.lowT + 0.5 : 0;
        if (this.lowT >= 4) { this.lowT = 0; const q = QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(this.save.settings.quality) - 1)]; this.save.settings.quality = q; this.renderer.setQuality(q); writeSave(this.save); if (this.ui.hud) { this.ui.hud.toast.textContent = `Lowered graphics to ${q} for smoother play`; this.ui.hud.toast.classList.add('show'); setTimeout(() => this.ui.hud?.toast.classList.remove('show'), 2500); } }
      }
    }
    const tm = this.save.settings.touch ?? 'auto'; this.touchUI.setVisible(this.state === 'play' && (tm === 'on' || (tm === 'auto' && this.isTouch)));
    const inp = this.input.frame();
    if (this.input.pausePressed) { if (this.state === 'play') this.pause(); else if (this.state === 'pause') this.resume(); }
    if (this.state === 'play' && this.game) {
      this.mergeInput(inp); this.acc += dt; const g = this.game; let steps = 0;
      while (this.acc >= 1 / 60 && steps < 5) { g.step(1 / 60, this.pending); this.clearEdges(); this.acc -= 1 / 60; steps++; this.consume(g); }
      if (steps === 5) this.acc = 0;
      if (g.seenHints.size !== this.hintN) { this.hintN = g.seenHints.size; this.save.seenHints = [...g.seenHints]; writeSave(this.save); }
      this.ui.updateHud(g); this.ambientLoops(g, dt);
      if (g.state === 'complete') { this.endTimer += dt; if (this.endTimer > 1.1 || (this.endTimer > 0.4 && (this.pending.jumpPressed || this.pending.specialPressed))) this.finishLevel(); }
      else if (g.state === 'gameover') { this.endTimer += dt; if (this.endTimer > 1.2) { this.state = 'gameover'; this.ui.hideHud(); this.ui.gameOver(); } }
      this.renderer.render(g, dt);
    } else if ((this.state === 'pause' || this.state === 'settings') && this.game) { this.renderer.render(this.game, 0); }
    else if ((this.state === 'results' || this.state === 'gameover' || this.state === 'ending') && this.game) { this.renderer.render(this.game, dt); }
    else this.renderer.render(null, dt);
  }

  private rumble() {
    for (const gp of navigator.getGamepads?.() ?? []) { const a = (gp as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | null)?.vibrationActuator; void a?.playEffect?.('dual-rumble', { duration: 160, strongMagnitude: 0.8, weakMagnitude: 0.4 }); }
    navigator.vibrate?.(60);
  }
  private ambientLoops(g: Game, dt: number) {
    const p = g.p;
    if (p.mode !== 'dead' && p.onGround && Math.abs(p.vx) > 3) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = Math.max(0.16, 0.36 - Math.abs(p.vx) * 0.02); this.audio.sfx('step', 0, this.pan(p.x)); } }
    if (p.hp === 1 && g.state === 'playing') { this.hbT -= dt; if (this.hbT <= 0) { this.hbT = 0.9; this.audio.sfx('beat'); } }
    if (LEVELS[this.levelIdx].mode === 'chase' && g.chaseGap < 8 && g.state === 'playing') { this.toastT -= dt; if (this.toastT <= 0) { this.toastT = 0.7; this.audio.sfx('rumble'); } }
    if (g.boss) this.audio.setIntensity(0.8 + 0.08 * g.boss.phase);
    else this.audio.setIntensity(Math.min(1, this.baseIntensity + (p.hp === 1 ? 0.2 : 0) + Math.min(0.2, p.combo * 0.04))); // music reacts to danger and combos
  }
  private pan(x: number) { return Math.max(-0.8, Math.min(0.8, (x - this.renderer.cam.x) / 18)); }
  private consume(g: Game) {
    const ev = g.drain(); if (!ev.length) return; this.renderer.handleEvents(ev, g);
    for (const e of ev) {
      if (e.t === 'hurt' && this.save.settings.haptics !== false) this.rumble();
      if (e.t === 'die') { const id = LEVELS[this.levelIdx].id, log = ((this.save.deathLog ??= {})[id] ??= []); log.push(Math.round(e.x)); if (log.length > 40) log.shift(); writeSave(this.save); }
      switch (e.t) {
        case 'jump': this.audio.sfx(e.n ? 'doublejump' : 'jump'); break;
        case 'toast': case 'snowtrail': case 'secret': case 'bonk': case 'respawn': if (e.t === 'respawn') this.audio.sfx('respawn'); break;
        case 'gameover': this.audio.sfx('gameover'); break;
        default: this.audio.sfx(e.t, e.n ?? 0, this.pan(e.x));
      }
    }
  }
}

function showCrash(msg: string) {
  if (document.getElementById('crash')) return;
  const d = document.createElement('div'); d.id = 'crash';
  d.innerHTML = `<div><h2>Something broke</h2><pre></pre><button id="cc">Copy details</button> <button id="cr">Reload</button></div>`; d.querySelector('pre')!.textContent = msg; document.body.appendChild(d);
  d.querySelector('#cc')!.addEventListener('click', () => void navigator.clipboard?.writeText(msg)); d.querySelector('#cr')!.addEventListener('click', () => location.reload());
}
window.addEventListener('error', e => showCrash(`${e.message}\n${e.filename}:${e.lineno}`));
window.addEventListener('unhandledrejection', e => showCrash(String((e.reason as Error)?.stack ?? e.reason)));
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => {}); });
const app = new App();
(window as unknown as { __jjj: unknown }).__jjj = { app, HEROES };
