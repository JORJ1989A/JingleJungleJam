import type { Input } from '../engine/input';

/** True on phones and tablets (coarse primary pointer or touch-capable iPad). */
export function isTouchDevice(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return window.matchMedia?.('(pointer: coarse)').matches || /iPhone|iPad|iPod|Android/i.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

/** On-screen controller: a sliding D-pad on the left, action buttons on the right. Multi-touch safe. */
export class TouchControls {
  root: HTMLElement; private pad: HTMLElement; private knob: HTMLElement; private padId = -1;
  constructor(private input: Input, host: HTMLElement) {
    this.root = document.createElement('div'); this.root.id = 'touch'; this.root.className = 'hidden';
    this.root.innerHTML = `<div class="tpad"><div class="tknob"></div><span class="tl-l">◀</span><span class="tl-r">▶</span><span class="tl-d">▼</span></div>
      <button class="tb tb-jump" data-a="jump">JUMP</button><button class="tb tb-roll" data-a="roll">ROLL</button><button class="tb tb-spec" data-a="special">SPECIAL</button>
      <button class="tb tb-swap" data-a="swap">SWAP</button><button class="tb tb-pause" data-a="pause">❚❚</button>`;
    host.appendChild(this.root);
    this.pad = this.root.querySelector('.tpad')!; this.knob = this.root.querySelector('.tknob')!;
    this.pad.addEventListener('pointerdown', e => { if (this.padId !== -1) return; this.padId = e.pointerId; try { this.pad.setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ } this.moveKnob(e); e.preventDefault(); });
    this.pad.addEventListener('pointermove', e => { if (e.pointerId === this.padId) { this.moveKnob(e); e.preventDefault(); } });
    const up = (e: PointerEvent) => { if (e.pointerId !== this.padId) return; this.padId = -1; const t = this.input.touch; t.left = t.right = t.down = t.up = false; this.knob.style.transform = 'translate(-50%,-50%)'; };
    this.pad.addEventListener('pointerup', up); this.pad.addEventListener('pointercancel', up); this.pad.addEventListener('lostpointercapture', up);
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('.tb')) {
      const a = b.dataset.a!; let id = -1;
      b.addEventListener('pointerdown', e => { id = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ } b.classList.add('on'); this.input.touchPress(a); if (a === 'jump') this.input.touch.jump = true; if (navigator.vibrate) navigator.vibrate(8); e.preventDefault(); });
      const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; b.classList.remove('on'); if (a === 'jump') this.input.touch.jump = false; };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
    }
    // iOS: stop the page from scrolling, bouncing or zooming under the controls
    this.root.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    this.root.addEventListener('contextmenu', e => e.preventDefault());
  }
  private moveKnob(e: PointerEvent) {
    const r = this.pad.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const t = this.input.touch; t.left = dx < -0.22; t.right = dx > 0.22; t.down = dy > 0.55; t.up = dy < -0.55;
    const k = Math.max(-1, Math.min(1, dx)) * 34, v = Math.max(-1, Math.min(1, dy)) * 20;
    this.knob.style.transform = `translate(calc(-50% + ${k}px), calc(-50% + ${v}px))`;
  }
  setVisible(v: boolean) { this.root.classList.toggle('hidden', !v); if (!v) { const t = this.input.touch; t.left = t.right = t.down = t.up = t.jump = false; this.padId = -1; } }
}
