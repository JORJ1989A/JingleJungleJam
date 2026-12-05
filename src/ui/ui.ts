import { HEROES, HERO_IDS } from '../sim/heroes';
import { LEVELS, WORLDS } from '../sim/levels';
import { ACTIONS, ACTION_LABEL, heroUnlocked, heroCost, unlockScore, levelUnlocked } from '../engine/save';
import type { Action, SaveData } from '../engine/save';
import type { HeroId } from '../sim/types';
import type { Game } from '../sim/game';

const $ = <T extends HTMLElement>(html: string): T => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const KEYS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab' };
const keyName = (c: string) => KEYS[c] ?? c.replace('Key', '').replace('Digit', '');

export interface UIHandlers {
  play(): void; heroes(): void; settings(): void; title(): void; map(): void; startLevel(i: number): void; resume(): void; restart(): void; quit(): void;
  nextLevel(): void; pickLead(h: HeroId): void; pickPartner(h: HeroId): void; previewHero(h: HeroId): void; hoverWorld(w: number): void; sfx(n: string): void;
  persist(): void; setQuality(q: 'potato' | 'low' | 'medium' | 'high' | 'ultra' | 'super'): void; setToggle(k: 'shake' | 'reduceFlash' | 'showFps' | 'autoQuality', v: boolean): void; setZoom(z: number): void; fullscreen(): void; setOpt(k: 'difficulty' | 'practice' | 'textSize' | 'fpsCap' | 'haptics' | 'unlockAll' | 'clay', v: unknown): void; exportSave(): string; importSave(code: string): boolean; setTouch(m: 'auto' | 'on' | 'off'): void; setVolume(m: number, s: number): void; rebind(a: Action, done: () => void): void; resetSave(): void; resetKeys(): void;
}

export class UI {
  root = document.getElementById('ui')!; hudEl = document.getElementById('hud')!;
  hud: { hearts: HTMLElement; candy: HTMLElement; lives: HTMLElement; letters: HTMLElement; orn: HTMLElement; time: HTMLElement; hero: HTMLElement; toast: HTMLElement; boss: HTMLElement; bossN: HTMLElement; bossF: HTMLElement; chase: HTMLElement; sp: HTMLElement; goal: HTMLElement } | null = null;
  toastT = 0; cache = ''; prevLetters: boolean[] = [false, false, false, false, false];
  constructor(public h: UIHandlers, public save: SaveData) {}

  clear() { this.root.innerHTML = ''; }
  show(el: HTMLElement) { this.clear(); if (el.classList.contains('overlay')) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); } this.root.appendChild(el); const f = el.querySelector<HTMLElement>('.btn.gold, .btn'); if (f && el.classList.contains('overlay') && !el.querySelector('input,select,textarea')) f.focus({ preventScroll: true }); }
  private clayBtn(redo: () => void) { const on = !!this.save.settings.clay; return this.btn(`🧱 Claymation: ${on ? 'On' : 'Off'}`, on ? 'gold' : 'ghost', () => { this.h.setOpt('clay', !on); redo(); }); }
  private btn(label: string, cls: string, fn: () => void) { const b = $<HTMLButtonElement>(`<button class="btn ${cls}">${label}</button>`); b.onmouseenter = () => this.h.sfx('ui'); b.onclick = () => { this.h.sfx('uiOk'); if (this.save.settings.haptics !== false) try { navigator.vibrate?.(8); } catch { /* ignore */ } fn(); }; return b; }

  title() {
    const s = $(`<div class="screen center"><div class="title-logo">Jingle<br><span>Jungle</span> Jam</div><div class="tag">A snowman, an elf, a reindeer and three very different Santas race to rescue the Golden Sleigh Bell.</div></div>`);
    const row = $('<div></div>'); const started = this.save.unlocked > 0 || Object.keys(this.save.results).length > 0; const go = () => this.h.startLevel(Math.min(this.save.unlocked, LEVELS.length - 1)); row.append(this.btn(started ? '▶ Continue' : '▶ Play', 'gold', () => { if (!this.save.welcomed) { this.save.welcomed = true; this.h.persist(); this.help(go); } else go(); }), this.btn('Levels', 'green', () => this.h.map()), this.btn('Heroes', 'ghost', () => this.h.heroes()), this.clayBtn(() => this.title()), this.btn('How to play', 'ghost', () => this.help(() => this.h.title())), this.btn('Settings', 'ghost', () => this.h.settings()));
    s.appendChild(row); s.appendChild($('<div class="help" style="position:static;margin-top:3vh">Arrows/WASD move · Space jump · Shift roll · C special · ↓ in air = ground pound · Tab swap partner · Esc pause · Gamepad supported</div>'));
    this.show(s);
  }

  heroes() {
    const s = $('<div class="screen"></div>'); { const hd = $('<div class="row" style="align-items:center;justify-content:space-between;flex-wrap:nowrap;margin-bottom:.8vh"><h2 style="margin:0">Choose your team</h2></div>'); const bk = this.btn('◀ Back', 'ghost', () => this.h.title()), st = this.btn('▶ Start', 'green', () => { this.h.sfx('uiOk'); this.h.startLevel(Math.min(this.save.unlocked, LEVELS.length - 1)); }); for (const b of [bk, st]) { b.style.minWidth = '0'; b.style.margin = '0'; b.style.fontSize = '16px'; b.style.padding = '.45em 1.2em'; } hd.prepend(bk); hd.append(st); s.appendChild(hd); } const row = $('<div class="row" style="align-items:flex-start;flex:1"></div>');
    const left = $('<div></div>'); const search = $<HTMLInputElement>(`<input class="searchbox" type="search" placeholder="Search ${HERO_IDS.length} heroes" aria-label="Search heroes">`); search.onkeydown = e => e.stopPropagation(); search.onkeyup = e => e.stopPropagation(); let q = ''; search.oninput = () => { q = search.value.trim().toLowerCase(); render(sel); }; const grid = $('<div class="hero-grid"></div>'); const info = $('<div class="panel info"></div>');
    let sel = this.save.lead; const render = (focus: HeroId) => {
      grid.innerHTML = '';
      let shown = 0;
      const GROUPS: [string, string][] = [['dash', 'Sprinters (dash)'], ['roll', 'Rollers'], ['throw', 'Throwers'], ['quake', 'Pounders (quake)'], ['spin', 'Spinners'], ['hook', 'Swingers (hook)'], ['blast', 'Blasters'], ['leap', 'Leapers']];
      const score = unlockScore(this.save.results);
      grid.appendChild($(`<div class="sect" style="grid-column:1/-1;margin:2px 4px">${HERO_IDS.filter(i => heroUnlocked(i, this.save.results)).length} of ${HERO_IDS.length} heroes unlocked · ${score} points (clear levels, collect ornaments and full MERRY)</div>`));
      let lastGroup = '';
      for (const id of [...HERO_IDS].sort((a, b) => GROUPS.findIndex(g => g[0] === HEROES[a].kind) - GROUPS.findIndex(g => g[0] === HEROES[b].kind))) {
        if (q && !(HEROES[id].name + ' ' + HEROES[id].title).toLowerCase().includes(q)) continue; shown++;
        const gk = HEROES[id].kind; if (gk !== lastGroup) { lastGroup = gk; grid.appendChild($(`<div class="sect" style="grid-column:1/-1;margin:8px 4px 2px">${GROUPS.find(g => g[0] === gk)![1]}</div>`)); }
        const open = heroUnlocked(id, this.save.results), need = heroCost(HERO_IDS.indexOf(id)) - score;
        const d = HEROES[id], c = $(`<div class="card ${id === this.save.lead ? 'lead' : id === this.save.partner ? 'partner' : ''}"><div class="n">${d.name}${id === this.save.lead ? '<span class="badge">LEAD</span>' : ''}${id === this.save.partner ? '<span class="badge p">PARTNER</span>' : ''}</div><div class="t">${d.title}</div></div>`);
        c.onpointerenter = () => { if (sel === id) return; sel = id; this.h.previewHero(id); render(id); };
        c.onclick = () => { this.h.sfx('ui'); if (!open) { sel = id; this.h.previewHero(id); render(id); return; } if (id === this.save.partner) { this.h.pickPartner(this.save.lead); } this.h.pickLead(id); render(id); };
        c.oncontextmenu = e => { e.preventDefault(); if (!open) return; if (id === this.save.lead) this.h.pickLead(this.save.partner); this.h.pickPartner(id); render(id); };
        c.tabIndex = 0; c.setAttribute('role', 'button'); c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } };
        if (!open) { c.classList.add('locked'); c.insertAdjacentHTML('beforeend', `<div class="d" style="font-size:11px">🔒 ${need} more points</div>`); }
        grid.appendChild(c);
      }
      if (!shown) grid.appendChild($('<div class="empty">No heroes match that search</div>'));
      const d = HEROES[focus]; const bar = (label: string, v: number) => `<div style="display:flex;align-items:center;gap:8px;font-size:12px"><span style="width:60px;opacity:.8">${label}</span><span style="flex:1;height:8px;border-radius:0;background:rgba(255,255,255,.15);overflow:hidden"><span style="display:block;height:100%;width:${Math.round(Math.max(0.08, Math.min(1, v)) * 100)}%;background:linear-gradient(90deg,#ffd23f,#ff7a1a)"></span></span></div>`;
      const stats = bar('Speed', (d.speed - 6.5) / 3.5) + bar('Jump', (d.jumpV - 13) / 3) + bar('Power', (d.poundRadius - 1.8) / 2.6 + (d.knockResist ? 0.15 : 0)) + bar('Float', (d.glide ? 0.7 : 0) + (d.floaty ? 0.6 : 0) + (d.doubleJump ? 0.8 : 0.1));
      info.innerHTML = `<h2 style="font-size:clamp(20px,2.4vw,32px)">${d.name}</h2><div style="opacity:.8;margin-bottom:.8vh">${d.title}</div><p>${d.blurb}</p><div style="margin:.6vh 0 1vh">${stats}</div><p><b>Special:</b> ${d.special}</p><p><b>Trait:</b> ${d.passive}</p><p><b>As partner:</b> ${d.partnerPerk}</p><p style="opacity:.75;font-size:.9em">Played ${this.save.stats?.[focus]?.plays ?? 0} times · cleared ${this.save.stats?.[focus]?.clears ?? 0} levels</p><div class="row" style="margin-top:1vh" data-k="hb"></div><p style="opacity:.7;font-size:.85em">Tap or click a hero to make them lead. Use the buttons here to pick your partner. Tab (or SWAP) in a level switches heroes.</p>`;
      const hb = info.querySelector('[data-k="hb"]')!; const mk = (label: string, fn: () => void) => { const b = $<HTMLButtonElement>(`<button class="btn ghost" style="font-size:14px;padding:.4em 1em;min-width:0">${label}</button>`); b.onclick = () => { this.h.sfx('uiOk'); fn(); render(focus); }; hb.appendChild(b); };
      mk('Make lead', () => { if (focus === this.save.partner) this.h.pickPartner(this.save.lead); this.h.pickLead(focus); }); mk('Make partner', () => { if (focus === this.save.lead) this.h.pickLead(this.save.partner); this.h.pickPartner(focus); });
      if (!heroUnlocked(focus, this.save.results)) { hb.querySelectorAll('button').forEach(b => { b.disabled = true; }); hb.insertAdjacentHTML('beforebegin', `<p style="color:var(--ios-yellow)">🔒 Locked: ${heroCost(HERO_IDS.indexOf(focus)) - unlockScore(this.save.results)} more points. Clearing a level gives 2, each golden ornament 1, and a full MERRY 1. Or turn on <b>Unlock everything</b> in Settings.</p>`); }
    };
    render(sel); left.append(search, grid);
    row.style.gap = '1.5vw'; left.style.flex = '1'; info.style.maxWidth = 'min(34vw,440px)'; info.style.maxHeight = '72vh'; info.style.overflowY = 'auto'; row.append(left, info); s.appendChild(row);
    const foot = $('<div></div>'); foot.append(this.btn('◀ Back', 'ghost', () => this.h.title()), this.btn('▶ Start', 'green', () => { this.h.sfx('uiOk'); this.h.startLevel(Math.min(this.save.unlocked, LEVELS.length - 1)); }), this.btn('Choose a level', 'gold', () => this.h.map())); s.appendChild(foot); this.show(s);
  }

  map(nextIdx: number) {
    let orn = 0, lets = 0, stars = 0; for (const r of Object.values(this.save.results)) { orn += r.ornaments; lets += r.letters; if (r.perfect) stars++; }
    const s = $('<div class="screen"></div>'); const top = $(`<div class="row" style="justify-content:space-between;align-items:center"><h2>World map <small style="font-size:.5em;opacity:.8;margin-left:1em">✦ ${orn}/45 · letters ${lets}/75 · ⭐ ${stars}/15</small></h2><div style="opacity:.85">Team: <b style="color:var(--gold)">${HEROES[this.save.lead].name}</b> + ${HEROES[this.save.partner].name}</div></div>`); s.appendChild(top);
    const worlds = $('<div class="worlds"></div>');
    for (const w of WORLDS) {
      const ids = LEVELS.filter(l => l.world === w.id); const cleared = ids.filter(l => this.save.results[l.id]).length; const accent = ['#30d158', '#64d2ff', '#ff9f0a', '#ff375f', '#bf5af2'][w.id % 5];
      const col = $(`<div class="panel world" style="--acc:${accent}"><div class="wicon">${['🌲', '🧊', '🍪', '🛍️', '⚙️'][w.id % 5]}</div><h3>${w.id + 1}. ${w.name}</h3><p>${w.blurb}</p><div class="wprog"><i style="width:${Math.round(cleared / ids.length * 100)}%"></i></div><div class="wcount">${cleared}/${ids.length} cleared</div></div>`); col.onpointerenter = () => this.h.hoverWorld(w.id);
      LEVELS.forEach((l, i) => { if (l.world !== w.id) return; const r = this.save.results[l.id]; const locked = !levelUnlocked(i, this.save.unlocked);
        const b = $<HTMLButtonElement>(`<button class="lvl ${l.mode === 'boss' ? 'boss' : ''} ${r ? 'done' : ''} ${i === nextIdx ? 'next' : ''}" ${locked ? 'disabled' : ''}><div class="ln">${l.mode === 'boss' ? '👑 ' : ''}${l.name}</div><div class="ls">${locked ? '🔒 Locked' : r ? (l.mode === 'boss' ? `Defeated · ${fmt(r.time)}` : `${'●'.repeat(r.ornaments)}${'○'.repeat(Math.max(0, 3 - r.ornaments))} · ${r.letters}/5 · ${fmt(r.time)}`) + (r.perfect ? ' ⭐' : '') + (r.rank ? ` · <b style="color:var(--gold)">${r.rank}</b>` : '') : l.mode === 'autorun' ? 'Auto-run!' : l.mode === 'chase' ? 'Chase!' : l.mode === 'boss' ? 'Boss fight' : 'New'}</div></button>`);
        b.title = l.blurb; b.onmouseenter = () => this.h.sfx('ui'); b.onclick = () => { this.h.sfx('uiOk'); this.h.startLevel(i); }; col.appendChild(b); });
      worlds.appendChild(col);
    }
    s.appendChild(worlds); const foot = $('<div></div>'); foot.append(this.btn('◀ Title', 'ghost', () => this.h.title()), this.btn('Heroes', 'green', () => this.h.heroes()), this.clayBtn(() => this.map(nextIdx)), this.btn('Settings', 'ghost', () => this.h.settings())); s.appendChild(foot); this.show(s);
  }

  buildHud() {
    this.hudEl.classList.remove('hidden'); this.hudEl.innerHTML = `<div class="hud"><div class="tl"><div class="pill"><span class="heart" data-k="hearts"></span></div><div class="pill">🍬 <span data-k="candy">0</span> &nbsp;♥ ×<span data-k="lives">5</span></div><div class="pill letters" data-k="letters"></div><div class="pill orn" data-k="orn"></div></div>
      <div class="tr"><div class="pill" data-k="goal"></div><div class="pill" data-k="time">0:00</div><div class="pill" data-k="hero"></div></div><div class="toast" data-k="toast"></div><div class="chase hidden" data-k="chase">⚠ RUN! ⚠</div>
      <div class="bossbar hidden" data-k="boss"><div class="bn" data-k="bossN"></div><div class="bb"><div class="bf" data-k="bossF" style="width:100%"></div></div></div><div class="help" data-k="sp"></div></div>`;
    const q = (k: string) => this.hudEl.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    this.hud = { hearts: q('hearts'), candy: q('candy'), lives: q('lives'), letters: q('letters'), orn: q('orn'), time: q('time'), hero: q('hero'), toast: q('toast'), boss: q('boss'), bossN: q('bossN'), bossF: q('bossF'), chase: q('chase'), sp: q('sp'), goal: q('goal') };
  }
  banner(world: string, name: string, goal = '') { const b = $(`<div class="banner"><div class="b1">${world}</div><div class="b2">${name}</div>${goal ? `<div style="margin-top:.6em;font-size:clamp(13px,1.5vw,20px);opacity:.9">${goal}</div>` : ''}</div>`); this.hudEl.firstElementChild?.appendChild(b); setTimeout(() => b.remove(), 3200); }
  hideHud() { this.hudEl.classList.add('hidden'); this.hudEl.innerHTML = ''; this.hud = null; }
  updateHud(g: Game) {
    const h = this.hud; if (!h) return; const p = g.p;
    const hearts = '♥'.repeat(Math.max(0, p.hp)) + `<span class="off">${'♥'.repeat(Math.max(0, p.maxHp - p.hp))}</span>`; const key = `${hearts}|${Math.round(g.chaseGap)}|${g.candy}|${g.lives}|${g.letters.join('')}|${g.ornaments.size}|${p.hero}|${p.partner}|${Math.floor(g.levelTime)}|${g.boss?.hp}|${Math.round((g.level.exit.x - p.x) / 2)}|${g.toastMsg}${g.toastT > 0}`;
    if (key === this.cache) return; this.cache = key;
    h.hearts.innerHTML = hearts; h.hearts.classList.toggle('low', p.hp === 1); h.candy.textContent = String(g.candy); h.lives.textContent = String(Math.max(0, g.lives));
    h.letters.innerHTML = 'MERRY'.split('').map((c, i) => `<span class="${g.letters[i] ? 'on' : ''} ${g.letters[i] && !this.prevLetters[i] ? 'pop' : ''}">${c}</span>`).join(''); this.prevLetters = [...g.letters];
    h.orn.innerHTML = g.level.ornamentCount ? Array.from({ length: g.level.ornamentCount }, (_, i) => `<i class="${i < g.ornaments.size ? 'on' : ''}"></i>`).join('') + ' ornaments' : '';
    h.orn.style.display = g.level.ornamentCount ? '' : 'none'; h.letters.style.display = g.level.boss ? 'none' : '';
    { const d = g.level.exit.x - p.x, show = !g.level.boss && !g.level.chase && g.state === 'playing'; h.goal.style.display = show ? '' : 'none'; h.goal.textContent = d > 6 ? `Goal ▶ ${Math.round(d)} m` : d < -6 ? `◀ Goal ${Math.round(-d)} m` : 'Goal is here!'; }
    h.time.textContent = fmt(g.levelTime); h.hero.innerHTML = `${HEROES[p.hero].name}${p.partner !== p.hero ? ` <small style="opacity:.7">⇄ ${HEROES[p.partner].name} [Tab]</small>` : ''}`;
    h.toast.textContent = document.body.classList.contains('touch') ? g.toastMsg.replace('Press Space to jump', 'Tap JUMP').replace(/Hold [→←] to run\./, 'Hold the pad to run.') : g.toastMsg; h.toast.classList.toggle('on', g.toastT > 0);
    h.chase.classList.toggle('hidden', !g.level.chase || g.chaseDelay > 0 || p.mode === 'dead'); if (g.level.chase) h.chase.textContent = `⚠ RUN! ${Math.max(0, Math.round(g.chaseGap))} m behind ⚠`;
    if (g.boss) { h.boss.classList.remove('hidden'); h.bossN.textContent = g.boss.name; h.bossF.style.width = `${Math.max(0, g.boss.hp / g.boss.maxHp) * 100}%`; if (g.boss.state === 'stunned') h.bossN.textContent = `${g.boss.name} — DIZZY! Hit it!`; } else h.boss.classList.add('hidden');
    h.sp.textContent = `Special [C]: ${HEROES[p.hero].special}`;
  }


  help(done: () => void) {
    const touch = document.body.classList.contains('touch'); const keys = this.save.settings.keys; const kn = (a: Action) => keys[a].map(keyName).filter((v, i, a) => a.indexOf(v) === i).join(' or ');
    const rows: [string, string][] = touch
      ? [['Move', 'Hold the left or right side of the pad'], ['Jump', 'JUMP button (hold for higher)'], ['Roll', 'ROLL button: breaks crates and bashes foes'], ['Special', 'SPECIAL button: every hero has a different one'], ['Pound', 'Down on the pad while in the air'], ['Swap hero', 'SWAP button']]
      : [['Move', `${kn('left')} and ${kn('right')}`], ['Jump', `${kn('jump')} (hold for higher)`], ['Roll', `${kn('roll')}: breaks crates and bashes foes`], ['Special', `${kn('special')}: every hero has a different one`], ['Ground pound', `${kn('down')} while in the air`], ['Swap hero', `${kn('swap')}: your partner adds a perk`], ['Pause', kn('pause')]];
    const s = $(`<div class="screen center overlay"><div class="panel scroll" style="min-width:min(92vw,520px)"><h2>How to play</h2><p><b>Goal:</b> reach the exit at the end of each level. Collect golden ornaments, spell M-E-R-R-Y, stomp the Coal Crew, and beat the boss at the end of each world.</p></div></div>`); const p = s.firstElementChild as HTMLElement;
    p.appendChild($('<div class="sect">Controls</div>')); for (const [a, b] of rows) p.appendChild($(`<div class="keyrow"><span>${a}</span><b>${b}</b></div>`));
    p.appendChild($('<div class="sect">Tips</div>')); for (const t of ['Pick a lead and a partner on the Heroes screen. Swap between them any time.', 'Hurt? Hearts refill at checkpoints. Out of lives sends you back to the map.', 'Cracked floors hide secret rooms: ground-pound them.', 'Stuck on a level? Settings has Relaxed difficulty and Practice mode.']) p.appendChild($(`<div class="keyrow"><span>${t}</span></div>`));
    p.appendChild($('<div style="margin-top:1.2vh"></div>')).appendChild(this.btn('Got it', 'gold', done)); this.show(s);
  }

  pause() {
    const s = $('<div class="screen center overlay"><div class="panel" style="min-width:min(90vw,420px)"><h2>Paused</h2></div></div>'); const p = s.firstElementChild as HTMLElement;
    const keys = this.save.settings.keys; const kn = (a: Action) => keys[a].map(keyName).filter((v, i, a) => a.indexOf(v) === i).join(' or ');
    p.appendChild($(`<div style="text-align:left;font-size:13px;opacity:.85;margin:0 0 1.2vh;line-height:1.6">Move <b>${kn('left')}</b> · <b>${kn('right')}</b> · Jump <b>${kn('jump')}</b> · Roll <b>${kn('roll')}</b> · Special <b>${kn('special')}</b><br>Pound <b>${kn('down')}</b> in air · Drop through platforms <b>${kn('down')}+${kn('jump')}</b> · Swap <b>${kn('swap')}</b><br>Hotkeys: <b>R</b> restart · <b>M</b> mute · <b>F</b> fullscreen · <b>F3</b> FPS</div>`));
    for (const [l, c, f] of [['▶ Resume', 'gold', this.h.resume], ['↻ Restart level', 'green', this.h.restart], ['? How to play', 'ghost', () => this.help(() => this.pause())], ['⚙ Settings', 'ghost', this.h.settings], [`🧱 Claymation: ${this.save.settings.clay ? 'On' : 'Off'}`, this.save.settings.clay ? 'gold' : 'ghost', () => { this.h.setOpt('clay', !this.save.settings.clay); this.pause(); }], ['⌂ Quit to map', 'ghost', this.h.quit]] as [string, string, () => void][]) { const d = $('<div></div>'); d.appendChild(this.btn(l, c, f)); p.appendChild(d); }
    this.show(s);
  }
  gameOver() { const s = $('<div class="screen center overlay"><div class="panel"><h2>Out of lives!</h2><p>The Coal Crew cackles. Try again?</p></div></div>'); const p = s.firstElementChild!; p.append(this.btn('↻ Try again', 'gold', this.h.restart), this.btn('⌂ Map', 'ghost', this.h.quit)); this.show(s); }

  results(g: Game, idx: number, best: { newBest: boolean }, last: boolean, fresh: string[] = []) {
    const r = g.result(), l = LEVELS[idx], boss = l.mode === 'boss';
    const s = $(`<div class="screen center overlay"><div class="panel" style="min-width:min(92vw,520px)"><h2>${boss ? '👑 Boss defeated!' : 'Level complete!'}</h2><div style="opacity:.8;margin-bottom:1vh">${l.name}${best.newBest ? ' · <b style="color:var(--gold)">New best!</b>' : ''}</div>
      ${fresh.length ? `<div class="stat"><span>New hero${fresh.length > 1 ? 'es' : ''} unlocked!</span><b style="color:var(--ios-green)">${fresh.join(', ')}</b></div>` : ''}<div class="stat"><span>Time</span><b>${fmt(r.time)}</b></div>${boss ? '' : `<div class="stat"><span>Golden ornaments</span><b>${r.ornaments} / ${r.ornamentTotal}</b></div><div class="stat"><span>M-E-R-R-Y letters</span><b>${r.letters} / 5</b></div><div class="stat"><span>Secret rooms</span><b>${r.secrets} / ${r.secretTotal}</b></div>`}
      <div class="stat"><span>Enemies defeated</span><b>${r.kills}</b></div><div class="stat"><span>Lives lost</span><b>${r.deaths}</b></div><div class="stat"><span>Par time</span><b>${fmt(r.par)}</b></div>${r.bestCombo >= 2 ? `<div class="stat"><span>Best stomp combo</span><b>x${r.bestCombo}</b></div>` : ''}${r.rescues ? `<div class="stat"><span>Pit rescues used</span><b>${r.rescues}</b></div>` : ''}<div class="rank r${r.rank}">${r.rank}</div>${r.perfect ? '<div style="margin-top:1vh;font-size:22px">⭐ PERFECT! ⭐</div>' : ''}</div></div>`);
    const p = s.firstElementChild!; const row = $('<div style="margin-top:1.5vh"></div>'); if (!last) row.append(this.btn('Next level ▶', 'gold', this.h.nextLevel)); row.append(this.btn('↻ Replay', 'green', this.h.restart), this.btn('⌂ Map', 'ghost', this.h.quit)); p.appendChild(row);
    const conf = $('<div class="confetti"></div>'); for (let i = 0; i < 50; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = ['#ff3b5c', '#ffd23f', '#69db7c', '#4dabf7'][i % 4]; c.style.animationDuration = 2.5 + Math.random() * 3 + 's'; c.style.animationDelay = Math.random() * 2 + 's'; conf.appendChild(c); } s.appendChild(conf);
    this.show(s);
  }

  ending() {
    let orn = 0, let_ = 0, perfect = 0; for (const l of LEVELS) { const r = this.save.results[l.id]; if (r) { orn += r.ornaments; let_ += r.letters; if (r.perfect) perfect++; } }
    const s = $(`<div class="screen center overlay"><div class="title-logo" style="font-size:clamp(34px,7vw,90px)">The Golden Sleigh Bell<br><span>is home!</span></div><div class="panel"><p>The Grumble King is defeated and the North Pole rings again.</p><div class="stat"><span>Golden ornaments</span><b>${orn} / 45</b></div><div class="stat"><span>Letters collected</span><b>${let_} / 75</b></div><div class="stat"><span>Perfect levels</span><b>${perfect} / 15</b></div></div></div>`);
    s.firstElementChild!.after(); s.appendChild(this.btn('⌂ Back to the map', 'gold', this.h.quit)); this.show(s);
  }

  settings(back: () => void) {
    const st = this.save.settings; const s = $('<div class="screen center overlay"><div class="panel scroll" style="min-width:min(92vw,560px)"><h2>Settings</h2></div></div>'); const p = s.firstElementChild as HTMLElement;
    const q = $(`<div class="range"><span>Graphics quality</span><select><option value="potato">Potato (bare minimum)</option><option value="low">Low (no post-processing)</option><option value="medium">Medium</option><option value="high">High (3x map detail)</option><option value="ultra">Ultra (10x map detail)</option><option value="super">Supercomputer (20x map detail)</option></select></div>`); const sel = q.querySelector('select')!; sel.value = st.quality; sel.onchange = () => this.h.setQuality(sel.value as 'potato' | 'low' | 'medium' | 'high' | 'ultra' | 'super'); p.appendChild(q);
    { const sel2 = (label: string, opts: [string, string][], cur: string, fn: (v: string) => void) => { const d = $(`<div class="range"><span>${label}</span><select>${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`); const e = d.querySelector('select')!; e.value = cur; e.onchange = () => fn(e.value); p.appendChild(d); };
      sel2('Difficulty', [['relaxed', 'Relaxed (5 hearts, 9 lives)'], ['normal', 'Normal (3 hearts, 5 lives)'], ['hard', 'Hard (2 hearts, 3 lives)']], st.difficulty ?? 'normal', v => this.h.setOpt('difficulty', v));
      sel2('Text and menu size', [['0.9', 'Small'], ['1', 'Normal'], ['1.2', 'Large'], ['1.4', 'Extra large']], String(st.textSize ?? 1), v => this.h.setOpt('textSize', Number(v)));
      sel2('Frame rate cap', [['0', 'Off (match display)'], ['30', '30 FPS (saves battery)']], String(st.fpsCap ?? 0), v => this.h.setOpt('fpsCap', Number(v))); }
    { const d = $(`<div class="range"><span>Touch controls</span><select><option value="auto">Auto (phones and tablets)</option><option value="on">Always on</option><option value="off">Off</option></select></div>`); const ts = d.querySelector('select')!; ts.value = st.touch ?? 'auto'; ts.onchange = () => this.h.setTouch(ts.value as 'auto' | 'on' | 'off'); p.appendChild(d); }
    const sl = (label: string, val: number, fn: (v: number) => void) => { const d = $(`<div class="range"><span>${label}</span><input type="range" min="0" max="1" step="0.05" value="${val}"></div>`); d.querySelector('input')!.oninput = e => fn(Number((e.target as HTMLInputElement).value)); p.appendChild(d); };
    const tg = (label: string, val: boolean, fn: (v: boolean) => void) => { const d = $(`<div class="range"><span>${label}</span><input type="checkbox" ${val ? 'checked' : ''} style="width:22px;height:22px;accent-color:#ffd23f"></div>`); d.querySelector('input')!.onchange = e => fn((e.target as HTMLInputElement).checked); p.appendChild(d); };
    tg('Screen shake', st.shake, v => this.h.setToggle('shake', v)); tg('Reduce flashing effects', st.reduceFlash, v => this.h.setToggle('reduceFlash', v)); tg('Show FPS counter (F3)', st.showFps, v => this.h.setToggle('showFps', v)); tg('Auto-lower graphics if slow', st.autoQuality, v => this.h.setToggle('autoQuality', v));
    tg('Claymation mode (clay look, stop-motion)', !!st.clay, v => this.h.setOpt('clay', v)); tg('Unlock everything (all heroes and all levels)', !!st.unlockAll, v => this.h.setOpt('unlockAll', v)); tg('Practice mode (infinite lives, results not saved)', !!st.practice, v => this.h.setOpt('practice', v)); tg('Vibration (gamepad and phone)', st.haptics !== false, v => this.h.setOpt('haptics', v));
    { const d = $(`<div class="range" style="flex-direction:column;align-items:stretch"><span>Save code (move progress to another device)</span><textarea rows="2" style="width:100%;background:rgba(120,120,128,.3);color:#fff;border:0;font:11px monospace;padding:6px"></textarea><div class="row"><button class="btn ghost" data-k="ex" style="font-size:13px;min-width:0">Show my code</button><button class="btn ghost" data-k="im" style="font-size:13px;min-width:0">Load this code</button></div></div>`); const ta = d.querySelector('textarea')!; (d.querySelector('[data-k=ex]') as HTMLElement).onclick = () => { ta.value = this.h.exportSave(); ta.select(); void navigator.clipboard?.writeText(ta.value); }; (d.querySelector('[data-k=im]') as HTMLElement).onclick = () => { ta.value = this.h.importSave(ta.value) ? 'Loaded! Progress restored.' : 'That code did not work.'; }; p.appendChild(d); }
    { const d = $(`<div class="range"><span>Camera distance</span><input type="range" min="0.8" max="1.4" step="0.05" value="${st.zoom}"></div>`); d.querySelector('input')!.oninput = e => this.h.setZoom(Number((e.target as HTMLInputElement).value)); p.appendChild(d); }
    sl('Music', st.music, v => this.h.setVolume(v, st.sfx)); sl('Sound effects', st.sfx, v => this.h.setVolume(st.music, v));
    p.appendChild($('<h3 style="margin:1.5vh 0 .5vh">Controls (click to remap)</h3>'));
    for (const a of ACTIONS) { const d = $(`<div class="keyrow"><span>${ACTION_LABEL[a]}</span></div>`); const b = $<HTMLButtonElement>(`<button class="btn ghost" style="font-size:13px;padding:.3em .8em;margin:0">${st.keys[a].map(keyName).filter((v, i, a) => a.indexOf(v) === i).join(' or ')}</button>`);
      b.onclick = () => { b.textContent = 'Press a key…'; this.h.rebind(a, () => { b.textContent = st.keys[a].map(keyName).filter((v, i, a) => a.indexOf(v) === i).join(' or '); }); }; d.appendChild(b); p.appendChild(d); }
    const row = $('<div style="margin-top:1.5vh"></div>'); row.append(this.btn('Fullscreen', 'green', () => this.h.fullscreen()), this.btn('Reset keys', 'ghost', () => { this.h.resetKeys(); this.settings(back); }), this.btn('Erase progress', 'ghost', () => { if (confirm('Erase all saved progress?')) { this.h.resetSave(); this.settings(back); } }), this.btn('Done', 'gold', back)); p.appendChild(row);
    // iOS-style grouped list: section headers, nav bar with Done, destructive button styling
    const groups: [string, string][] = [['Graphics quality', 'Graphics'], ['Difficulty', 'Gameplay'], ['Music', 'Audio'], ['Save code', 'Data']];
    for (const [first, title] of groups) { const el = [...p.querySelectorAll<HTMLElement>('.range')].find(r => r.firstElementChild?.textContent?.startsWith(first)); if (el) el.before($(`<div class="sect">${title}</div>`)); }
    { const log = this.save.deathLog ?? {}, top = Object.entries(log).sort((a, b) => b[1].length - a[1].length).slice(0, 3).filter(e => e[1].length > 0); const name = (id: string) => LEVELS.find(l => l.id === id)?.name ?? id;
      const el = [...p.querySelectorAll<HTMLElement>('.range')].find(r => r.firstElementChild?.textContent?.startsWith('Save code')); if (el) el.after($(`<div class="range"><span>Hardest levels for you</span><b style="text-align:right">${top.length ? top.map(e => `${name(e[0])}: ${e[1].length} falls`).join('<br>') : 'None yet'}</b></div>`)); }
    const ctl = [...p.querySelectorAll('h3')].find(h => h.textContent?.startsWith('Controls')); if (ctl) { ctl.className = 'sect'; ctl.removeAttribute('style'); ctl.textContent = 'Controls (tap to remap)'; }
    p.querySelectorAll<HTMLElement>('.btn').forEach(b => { if (b.textContent === 'Erase progress') b.classList.add('danger'); });
    const h2 = p.querySelector('h2')!; const nav = $('<div class="navbar"><span style="width:72px"></span></div>'); h2.removeAttribute('style'); h2.style.flex = '1'; h2.style.textAlign = 'center'; nav.appendChild(h2); const dn = this.btn('Done', 'ghost', back); dn.style.fontWeight = '600'; dn.style.width = '72px'; nav.appendChild(dn); p.prepend(nav);
    this.show(s);
  }
}
