/** Fully procedural audio: layered per-world music and synthesized sound effects (no asset files). */
type Wave = OscillatorType;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Theme { tempo: number; root: number; scale: number[]; bass: number[]; lead: number[]; wave: Wave; swing: number; }
const THEMES: Theme[] = [
  { tempo: 118, root: 60, scale: [0, 2, 4, 7, 9], bass: [0, -1, 0, 3, 0, -1, 2, -1], lead: [4, -1, 2, 4, 7, -1, 4, 2, 0, -1, 2, 4, 2, -1, 0, -1], wave: 'triangle', swing: 0.1 },
  { tempo: 104, root: 57, scale: [0, 2, 3, 7, 8], bass: [0, -1, -1, 0, 3, -1, 2, -1], lead: [7, -1, 4, -1, 3, -1, 4, 7, 8, -1, 7, -1, 3, 2, 0, -1], wave: 'sine', swing: 0 },
  { tempo: 126, root: 62, scale: [0, 2, 4, 5, 7, 9], bass: [0, 0, 2, 0, 4, 4, 2, 0], lead: [0, 2, 4, 5, 7, 5, 4, 2, 0, 4, 7, 9, 7, 4, 2, 0], wave: 'square', swing: 0.15 },
  { tempo: 132, root: 55, scale: [0, 2, 4, 7, 9], bass: [0, -1, 0, 0, 5, -1, 5, 3], lead: [9, 7, 4, 7, 9, 7, 4, 2, 0, 2, 4, 7, 4, 2, 0, -1], wave: 'sawtooth', swing: 0.05 },
  { tempo: 138, root: 52, scale: [0, 3, 5, 7, 10], bass: [0, 0, -1, 0, 3, 3, -1, 5], lead: [0, 3, 5, 7, 10, 7, 5, 3, 0, -1, 3, 5, 7, -1, 5, 3], wave: 'square', swing: 0 },
  { tempo: 150, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], bass: [0, 0, 0, 3, 0, 0, 5, 3], lead: [7, 7, 5, 3, 7, 10, 8, 7, 5, 3, 5, 7, 3, 2, 0, -1], wave: 'sawtooth', swing: 0 },
];

export class AudioEngine {
  ctx: AudioContext | null = null; master!: GainNode; musicGain!: GainNode; sfxGain!: GainNode; noiseBuf!: AudioBuffer;
  musicVol = 0.6; sfxVol = 0.8; pan = 0; muted = false; ducked = false; candyStreak = 0; lastCandy = 0; ambSrc: AudioBufferSourceNode | null = null; ambGain: GainNode | null = null; theme = -1; step = 0; nextTime = 0; timer: number | null = null; intensity = 0; playing = false;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC(); const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.musicGain = c.createGain(); this.musicGain.gain.value = this.musicVol * 0.5; this.musicGain.connect(this.master);
    this.sfxGain = c.createGain(); this.sfxGain.gain.value = this.sfxVol; this.sfxGain.connect(this.master);
    const len = c.sampleRate; this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setVolumes(music: number, sfx: number) {
    this.musicVol = music; this.sfxVol = sfx;
    if (this.ctx) { this.musicGain.gain.value = music * 0.5 * (this.ducked ? 0.25 : 1); this.sfxGain.gain.value = sfx; }
  }
  toggleMute(): boolean { this.muted = !this.muted; if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.8; return this.muted; }
  setDuck(on: boolean) { this.ducked = on; this.setVolumes(this.musicVol, this.sfxVol); }
  /** Quiet looping ambience per theme (wind on the ice, a hum in the workshop...). */
  setAmbient(theme: string | null) {
    const c = this.ctx; if (!c) return;
    if (this.ambSrc) { try { this.ambSrc.stop(); } catch { /* already stopped */ } this.ambSrc = null; }
    if (!theme) return;
    const cfg: Record<string, [number, number, BiquadFilterType, number]> = { ice: [0.09, 500, 'bandpass', 0.7], forest: [0.03, 1800, 'bandpass', 0.5], ginger: [0.04, 300, 'lowpass', 0.6], mall: [0.035, 700, 'lowpass', 0.5], workshop: [0.07, 160, 'lowpass', 1.2] };
    const k = cfg[theme]; if (!k) return;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = this.noiseBuf; src.loop = true; f.type = k[2]; f.frequency.value = k[1]; f.Q.value = k[3]; g.gain.value = k[0];
    src.connect(f); f.connect(g); g.connect(this.sfxGain); src.start(); this.ambSrc = src; this.ambGain = g;
  }

  private tone(freq: number, dur: number, type: Wave, vol: number, when = 0, slide = 0, dest?: AudioNode) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this.out(g, dest); o.start(t); o.stop(t + dur + 0.02);
  }
  private out(node: AudioNode, dest?: AudioNode) {
    const c = this.ctx!;
    if (this.pan !== 0 && !dest && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = this.pan; node.connect(p); p.connect(this.sfxGain); }
    else node.connect(dest ?? this.sfxGain);
  }
  private noise(dur: number, vol: number, when = 0, hp = 800, dest?: AudioNode) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); this.out(g, dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  sfx(name: string, n = 0, pan = 0) {
    if (!this.ctx) return;
    this.pan = pan;
    try { this.play(name, n); } finally { this.pan = 0; }
  }
  private play(name: string, n: number) {
    switch (name) {
      case 'jump': this.tone(330, 0.16, 'square', 0.18, 0, 330); break;
      case 'doublejump': this.tone(520, 0.14, 'square', 0.16, 0, 400); break;
      case 'land': this.noise(0.08, 0.15, 0, 300); break;
      case 'candy': { const now = this.ctx!.currentTime; this.candyStreak = now - this.lastCandy < 0.55 ? Math.min(9, this.candyStreak + 1) : 0; this.lastCandy = now; const m = 1 + this.candyStreak * 0.07; this.tone(1200 * m, 0.09, 'triangle', 0.16); this.tone(1800 * m, 0.12, 'sine', 0.1, 0.05); break; }
      case 'step': this.noise(0.04, 0.05, 0, 900 + Math.random() * 500); break;
      case 'beat': this.tone(70, 0.12, 'sine', 0.35); this.tone(60, 0.14, 'sine', 0.3, 0.16); break;
      case 'rumble': this.noise(0.5, 0.1 + n * 0.25, 0, 60); this.tone(48, 0.5, 'sawtooth', 0.05 + n * 0.12); break;
      case 'start': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, i * 0.09)); break;
      case 'swoop': this.tone(600, 0.35, 'sawtooth', 0.1, 0, -450); break;
      case 'rolljump': this.tone(400, 0.2, 'square', 0.12, 0, 500); break;
      case 'rescue': [392, 523, 659].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.2, i * 0.08)); break;
      case 'drop': this.tone(300, 0.1, 'triangle', 0.1, 0, -150); break;
      case 'ornament': [660, 880, 1320, 1760].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.22, i * 0.08)); break;
      case 'letter': [784, 988, 1175].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, i * 0.06)); break;
      case 'heart': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.2, i * 0.07)); break;
      case 'life': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.2, 'square', 0.15, i * 0.07)); break;
      case 'stomp': { const m = 1 + Math.min(8, n) * 0.09; this.tone(220 * m, 0.12, 'square', 0.22, 0, -140); this.noise(0.08, 0.15); if (n >= 2) this.tone(660 * m, 0.15, 'triangle', 0.15, 0.05); break; }
      case 'kill': this.tone(300, 0.15, 'sawtooth', 0.14, 0, -200); break;
      case 'clink': this.tone(1400, 0.08, 'square', 0.12); this.tone(900, 0.1, 'square', 0.1, 0.03); break;
      case 'hurt': this.tone(300, 0.3, 'sawtooth', 0.22, 0, -220); break;
      case 'die': [440, 330, 247, 165].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.25, i * 0.14)); break;
      case 'roll': this.noise(0.25, 0.12, 0, 500); this.tone(160, 0.25, 'sawtooth', 0.08, 0, 140); break;
      case 'special': this.tone(500, 0.3, 'sawtooth', 0.14, 0, 600); this.noise(0.2, 0.1, 0, 1500); break;
      case 'bounce': this.tone(200, 0.35, 'sine', 0.3, 0, 700); break;
      case 'poundStart': this.tone(500, 0.2, 'sawtooth', 0.1, 0, -380); break;
      case 'pound': this.tone(90, 0.35, 'sine', 0.4, 0, -50); this.noise(0.3, 0.25, 0, 200); break;
      case 'crate': this.noise(0.18, 0.25, 0, 400); this.tone(180, 0.12, 'square', 0.12); break;
      case 'break': case 'secret': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.2, i * 0.07)); this.noise(0.3, 0.2, 0, 300); break;
      case 'check': [659, 784, 988].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.2, i * 0.1)); break;
      case 'cannon': this.tone(80, 0.4, 'sine', 0.5, 0, -40); this.noise(0.35, 0.3, 0, 200); break;
      case 'cannonEnter': this.tone(180, 0.15, 'square', 0.12, 0, 120); break;
      case 'throw': this.tone(420, 0.12, 'square', 0.12, 0, 300); break;
      case 'spin': [880, 1100, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'sine', 0.16, i * 0.07)); break;
      case 'hook': this.tone(700, 0.2, 'triangle', 0.15, 0, 500); break;
      case 'swap': this.tone(600, 0.1, 'triangle', 0.15); this.tone(900, 0.12, 'triangle', 0.15, 0.07); break;
      case 'quake': this.tone(60, 0.5, 'sine', 0.5, 0, -20); this.noise(0.4, 0.3, 0, 120); break;
      case 'crumble': this.noise(0.3, 0.2, 0, 250); break;
      case 'bossHit': this.tone(140, 0.4, 'sawtooth', 0.3, 0, -90); this.noise(0.3, 0.3, 0, 300); break;
      case 'bossRoar': this.tone(90, 0.8, 'sawtooth', 0.35, 0, -40); this.tone(70, 0.8, 'square', 0.2); this.noise(0.6, 0.2, 0, 150); break;
      case 'bossTele': this.tone(300, 0.2, 'square', 0.12); this.tone(300, 0.2, 'square', 0.12, 0.25); break;
      case 'bossSlam': this.tone(60, 0.6, 'sine', 0.6, 0, -30); this.noise(0.5, 0.35, 0, 100); break;
      case 'bossBonk': this.tone(100, 0.4, 'square', 0.3, 0, -60); this.noise(0.3, 0.3, 0, 200); break;
      case 'bossShoot': this.tone(700, 0.2, 'sawtooth', 0.12, 0, -450); break;
      case 'shatter': this.noise(0.25, 0.2, 0, 3000); this.tone(1800, 0.12, 'triangle', 0.1, 0, -900); break;
      case 'boom': this.noise(0.5, 0.35, 0, 100); this.tone(80, 0.5, 'sine', 0.4, 0, -40); break;
      case 'summon': this.tone(200, 0.4, 'triangle', 0.18, 0, 400); break;
      case 'bellAppear': case 'win': [784, 988, 1175, 1568, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.25, i * 0.12)); break;
      case 'ui': this.tone(660, 0.07, 'triangle', 0.15); break;
      case 'uiOk': this.tone(660, 0.07, 'triangle', 0.15); this.tone(990, 0.1, 'triangle', 0.15, 0.06); break;
      case 'gameover': [330, 311, 294, 262].forEach((f, i) => this.tone(f, 0.4, 'sawtooth', 0.2, i * 0.25)); break;
      case 'respawn': this.tone(400, 0.2, 'sine', 0.15, 0, 400); break;
    }
  }

  // ---- music: a small look-ahead step sequencer, layered by intensity ----
  playTheme(i: number) {
    if (!this.ctx) return; if (this.theme === i && this.playing) return;
    this.theme = i; this.step = 0; this.nextTime = this.ctx.currentTime + 0.1; this.playing = true;
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 60);
  }
  stopMusic() { this.playing = false; this.theme = -1; if (this.timer !== null) { clearInterval(this.timer); this.timer = null; } }
  setIntensity(v: number) { this.intensity = v; }
  private schedule() {
    const c = this.ctx; if (!c || !this.playing) return;
    const th = THEMES[this.theme] ?? THEMES[0], stepDur = 60 / th.tempo / 2;
    while (this.nextTime < c.currentTime + 0.3) {
      const s = this.step, when = this.nextTime - c.currentTime + ((s % 2) ? th.swing * stepDur : 0), bar = Math.floor(s / 16) % 4;
      const b = th.bass[Math.floor(s / 2) % th.bass.length];
      if (s % 2 === 0 && b >= 0) this.tone(mtof(th.root - 24 + th.scale[b % th.scale.length] + 12 * Math.floor(b / th.scale.length)), stepDur * 1.8, 'triangle', 0.32, when, 0, this.musicGain);
      const l = th.lead[s % th.lead.length];
      if (l >= 0 && (bar % 2 === 0 || this.intensity > 0.3)) {
        const note = th.root + 12 + th.scale[l % th.scale.length] + 12 * Math.floor(l / th.scale.length);
        this.tone(mtof(note), stepDur * 0.9, th.wave, 0.1, when, 0, this.musicGain);
        if (s % 4 === 0) this.tone(mtof(note + 12), stepDur * 1.5, 'sine', 0.07, when + 0.01, 0, this.musicGain); // jingle bell layer
      }
      if (s % 8 === 0) this.tone(120, 0.18, 'sine', 0.35, when, -80, this.musicGain); // kick
      if (this.intensity > 0.2 && s % 2 === 1) this.noise(0.05, 0.05, when, 6000, this.musicGain); // hat
      if (this.intensity > 0.6 && s % 8 === 4) this.noise(0.12, 0.1, when, 1500, this.musicGain); // snare
      if (this.intensity > 0.5 && s % 4 === 2) this.tone(mtof(th.root + th.scale[(s >> 2) % th.scale.length]), stepDur, 'square', 0.04, when, 0, this.musicGain);
      this.step++; this.nextTime += stepDur;
    }
  }
}
