import { emptyInput } from '../sim/types';
import type { InputState } from '../sim/types';
import { DEFAULT_KEYS } from './save';
import type { Action } from './save';

/** Keyboard + gamepad input with remappable keys. Call frame() once per rendered frame. */
export class Input {
  keys: Record<Action, string[]> = JSON.parse(JSON.stringify(DEFAULT_KEYS));
  private held = new Set<string>();
  private pressedKeys = new Set<string>();
  private padPrev: Record<string, boolean> = {};
  private padNow: Record<string, boolean> = {};
  onAnyKey: ((code: string) => void) | null = null;
  rebinding: ((code: string) => void) | null = null;

  constructor() {
    window.addEventListener('keydown', e => {
      if (this.rebinding) { e.preventDefault(); const f = this.rebinding; this.rebinding = null; f(e.code); return; }
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedKeys.add(e.code);
      this.held.add(e.code); this.onAnyKey?.(e.code);
    });
    window.addEventListener('keyup', e => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  private k(a: Action) { return this.keys[a].some(c => this.held.has(c)); }
  private kp(a: Action) { return this.keys[a].some(c => this.pressedKeys.has(c)); }
  private pad(name: string) { return !!this.padNow[name]; }
  private padp(name: string) { return !!this.padNow[name] && !this.padPrev[name]; }

  private pollPad() {
    this.padPrev = this.padNow; this.padNow = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of pads) {
      if (!g) continue;
      const ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0, b = (i: number) => !!g.buttons[i]?.pressed;
      if (ax < -0.35 || b(14)) this.padNow.left = true; if (ax > 0.35 || b(15)) this.padNow.right = true;
      if (ay > 0.6 || b(13)) this.padNow.down = true; if (ay < -0.6 || b(12)) this.padNow.up = true;
      if (b(0)) this.padNow.jump = true; if (b(2) || b(5)) this.padNow.roll = true; if (b(1) || b(7)) this.padNow.special = true;
      if (b(3) || b(4)) this.padNow.swap = true; if (b(9)) this.padNow.pause = true;
    }
  }

  /** Snapshot the state for one game frame, then clear edge triggers. */
  frame(): InputState {
    this.pollPad();
    const s = emptyInput();
    s.left = this.k('left') || this.pad('left'); s.right = this.k('right') || this.pad('right');
    s.up = this.k('up') || this.pad('up'); s.down = this.k('down') || this.pad('down');
    s.jump = this.k('jump') || this.pad('jump'); s.jumpPressed = this.kp('jump') || this.padp('jump');
    s.rollPressed = this.kp('roll') || this.padp('roll'); s.specialPressed = this.kp('special') || this.padp('special');
    s.swapPressed = this.kp('swap') || this.padp('swap'); s.downPressed = this.kp('down') || this.padp('down');
    this.pausePressed = this.kp('pause') || this.padp('pause');
    this.pressedKeys.clear();
    return s;
  }
  pausePressed = false;
}
