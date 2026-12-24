// Mouse and keyboard to Intent.
//   Hold left button + move = choose the cut; the blade travels the way the mouse moved. Push up = thrust.
//   Hold right button + move = place the guard. Otherwise the mouse turns the body.
import type { Fighter } from '../sim/fighter';
import { wrap } from '../sim/fighter';
import { idleIntent, type Intent } from '../sim/types';

const OURS = new Set(['Space', 'KeyF', 'KeyE', 'KeyQ', 'KeyG', 'KeyC', 'KeyX', 'KeyR', 'Tab', 'AltLeft', 'AltRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Digit1', 'KeyZ']);
export class Input {
  locked = false; lockOn = true; sensitivity = 1; active = false; invert = false;
  yaw = 0; pitch = 0; private offset = 0;
  private keys = new Set<string>(); private taps = new Set<string>();
  private lmb = false; private rmb = false; private mmb = false; private mx = 0; private my = 0;
  /** Gesture while a button is held, in pixels. */
  drag = { x: 0, y: 0 }; dir = { x: -0.8, y: -0.6 }; thrust = false; guard = { x: 0, y: 0 };
  /** A bow is in hand: the mouse looks freely and the left button draws. */
  bow = false;
  onPause = () => {}; onKey = (_: string) => {};

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) { this.onKey(e.code); return; }
      if (OURS.has(e.code)) e.preventDefault();
      if (e.code === 'KeyQ') this.lmb = this.mmb = false; // a called-off swing stays off until the next press
      if (!e.repeat) { this.keys.add(e.code); this.taps.add(e.code); this.onKey(e.code); }
    });
    addEventListener('keyup', (e) => { if (this.active && OURS.has(e.code)) e.preventDefault(); this.keys.delete(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = this.mmb = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => {
      if (!this.active) return; e.preventDefault(); if (!document.pointerLockElement) this.capture(); this.drag.x = this.drag.y = 0;
      if (e.button === 0) { this.lmb = true; this.thrust = false; this.dir = this.dir.x > 0 ? { x: -0.8, y: -0.6 } : { x: 0.8, y: -0.6 }; }
      if (e.button === 1) this.mmb = true; if (e.button === 2) { this.rmb = true; this.lmb = this.mmb = false; this.guard = { x: 0, y: 0 }; }
    });
    el.addEventListener('wheel', (e) => { if (!this.active) return; e.preventDefault(); if (Math.abs(e.deltaY) > 8) this.taps.add('KeyZ'); }, { passive: false });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.lmb = false; if (e.button === 1) this.mmb = false; if (e.button === 2) this.rmb = false; });
    addEventListener('mousemove', (e) => { if (this.active) { this.mx += Math.max(-250, Math.min(250, e.movementX)); this.my += Math.max(-250, Math.min(250, e.movementY)); } });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === this.el; if (!on && this.locked && this.active) this.onPause(); this.locked = on; });
  }
  /** Ask for the mouse. If the page is not allowed to capture it, play goes on with ordinary mouse movement. */
  capture() { try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* not allowed here */ } }
  free() { if (document.pointerLockElement) document.exitPointerLock(); this.lmb = this.rmb = this.mmb = false; this.keys.clear(); this.taps.clear(); }
  reset(yaw: number) { this.yaw = yaw; this.offset = this.pitch = this.mx = this.my = 0; this.lmb = this.rmb = this.mmb = false; }
  get attacking() { return this.lmb || this.mmb; }
  get guarding() { return this.rmb; }
  get leaning() { return this.keys.has('KeyX') || this.keys.has('AltLeft') || this.keys.has('AltRight'); }

  read(me: Fighter, foe: Fighter | null, dt: number): Intent {
    const s = 0.0024 * this.sensitivity; let dx = this.mx, dy = this.my; this.mx = this.my = 0;
    const bow = (this.bow = !!me.weapon?.def.bow);
    if (bow) { const k = me.phase === 'windup' ? 0.42 : 0.9; dx *= k; dy *= k; }
    else if (this.lmb && me.phase !== 'release') {
      const d = this.drag; d.x += dx; d.y -= dy; const l = Math.hypot(d.x, d.y); if (l > 90) { d.x *= 90 / l; d.y *= 90 / l; }
      if (l > 14) { this.dir = { x: d.x / l, y: d.y / l }; this.thrust = this.dir.y > 0.8; } dx *= 0.22; dy *= 0.1;
    } else if (this.rmb) {
      this.guard.x += dx / 85; this.guard.y -= dy / 85; const l = Math.hypot(this.guard.x, this.guard.y); if (l > 1) { this.guard.x /= l; this.guard.y /= l; dx *= 0.35; } else dx *= 0.08; dy *= 0.05;
    }
    const turn = -dx * s; this.pitch = Math.max(-0.6, Math.min(bow ? 0.55 : 0.42, this.pitch - dy * s * (this.invert ? -0.8 : 0.8)));
    if (this.lockOn && !bow && foe && foe.alive) {
      const b = Math.atan2(-(foe.pos.x - me.pos.x), -(foe.pos.z - me.pos.z)); this.offset += turn; if (me.phase !== 'release') this.offset *= Math.exp(-(this.lmb ? 1 : 2.6) * dt);
      this.offset = Math.max(-1.7, Math.min(1.7, this.offset)); this.pitch *= Math.exp(-0.9 * dt); const to = wrap(b + this.offset - this.yaw); this.yaw += Math.abs(to) > 0.9 ? to * (1 - Math.exp(-12 * dt)) : to; // swing round to a new man, do not snap
    } else { this.yaw += turn; this.offset = 0; }

    const i = idleIntent(this.yaw), k = (c: string) => this.keys.has(c), t = (c: string) => this.taps.has(c); i.pitch = this.pitch;
    const x = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0), z = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    if (this.leaning) { i.leanX = x; i.leanZ = -z; } else { i.moveX = x; i.moveZ = z; }
    // Shift with a forward step runs; with any other step it springs that way.
    const shift = k('ShiftLeft') || k('ShiftRight'), tap = t('ShiftLeft') || t('ShiftRight'); i.run = shift && z > 0; i.dodge = tap && (x !== 0 || z < 0) && z <= 0 && !this.leaning;
    i.attack = this.lmb; i.thrust = this.mmb || (this.lmb && this.thrust); i.dirX = this.dir.x; i.dirY = this.dir.y;
    i.guard = this.rmb; i.guardX = this.guard.x; i.guardY = this.guard.y; i.feint = t('KeyQ'); i.kick = t('KeyF'); i.jump = t('Space'); i.crouch = k('KeyC'); i.grab = t('KeyG'); i.hurl = t('KeyR') && !!me.weapon;
    i.swap = t('KeyZ') || t('Digit1');
    i.finish = t('KeyE') && !!me.prey; i.shove = t('KeyE') && !me.prey && (!!me.weapon || !!me.holding); i.pickup = k('KeyE') && !me.weapon;
    return i;
  }
  /** Key taps last until a simulation step has seen them. */
  consume() { this.taps.clear(); }
}
