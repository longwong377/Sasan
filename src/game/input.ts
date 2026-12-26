// Mouse and keyboard to Intent.
//   Hold left button + move = choose the cut; the blade travels the way the mouse moved. Push up = thrust.
//   Hold right button + move = place the guard. Otherwise the mouse turns the body.
import { meeting } from '../sim/ai';
import type { Fighter } from '../sim/fighter';
import { wrap } from '../sim/fighter';
import { idleIntent, type Intent } from '../sim/types';
import { Pad } from './pad';

/** What each key does, for the page where they can be changed. The names on the left never change; the keys behind them may. */
export const ACTIONS: [string, string][] = [['cut', 'Cut, or draw the bow'], ['guard', 'Guard'], ['thrust', 'Thrust'], ['KeyW', 'Step forward'], ['KeyS', 'Step back'], ['KeyA', 'Step left'], ['KeyD', 'Step right'], ['ShiftLeft', 'Run, or spring aside'], ['Space', 'Jump'], ['KeyC', 'Crouch'], ['KeyX', 'Lean'], ['KeyQ', 'Call off a swing'], ['KeyF', 'Kick'], ['KeyE', 'Shove, finish, take up, mount'], ['KeyG', 'Seize a man'], ['KeyR', 'Throw your weapon'], ['KeyZ', 'Next weapon'], ['KeyT', 'Throw a fire pot'], ['KeyB', 'Bind a wound'], ['Tab', 'Next foe'], ['KeyV', 'Free the camera'], ['KeyH', 'Look through the helmet'], ['Digit1', 'Order: follow'], ['Digit2', 'Order: hold'], ['Digit3', 'Order: advance'], ['Digit4', 'Order: charge'], ['Digit5', 'Order: stand where I look'], ['Digit6', 'Order: lock shields'], ['Digit7', 'Order: bring in the reserve'], ['Digit8', 'Choose who is to obey']];
export const keyName = (c: string) => c.replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Left Shift').replace('ShiftRight', 'Right Shift').replace(/^Arrow/, '').replace('ControlLeft', 'Left Ctrl').replace('AltLeft', 'Left Alt').replace(/^Numpad/, 'Num ').replace('Backquote', '`').replace('CapsLock', 'Caps Lock').replace('Mouse0', 'Left mouse').replace('Mouse2', 'Right mouse').replace('Mouse3', 'Mouse back').replace('Mouse4', 'Mouse forward').replace('Mouse1', 'Middle mouse');
/** Where the three things a hand does lie at first. */
const HANDS: Record<string, string> = { cut: 'Mouse0', guard: 'Mouse2', thrust: 'Mouse1' };
export const firstKey = (k: string) => HANDS[k] ?? k;
const OURS = new Set(['Space', 'KeyF', 'KeyE', 'KeyQ', 'KeyG', 'KeyC', 'KeyX', 'KeyR', 'Tab', 'AltLeft', 'AltRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Digit1', 'KeyZ']);
export class Input {
  locked = false; lockOn = true; sensitivity = 1; /** Left and right buttons change places. */ swapped = false; active = false; invert = false;
  yaw = 0; pitch = 0; private offset = 0;
  private keys = new Set<string>(); private taps = new Set<string>();
  private lmb = false; private rmb = false; private mmb = false; private mx = 0; private my = 0;
  /** Gesture while a button is held, in pixels. */
  drag = { x: 0, y: 0 }; dir = { x: -0.8, y: -0.6 }; thrust = false; guard = { x: 0, y: 0 };
  /** A bow is in hand: the mouse looks freely and the left button draws. */
  bow = false;
  /** An empty saddle stands within reach. */
  steed = false; /** The number keys give orders instead. */ orders = false;
  onPause = () => {}; onKey = (_: string) => {};

  readonly pad = new Pad(); /** Keys the player has moved: ours to theirs. */ private binds: Record<string, string> = {}; private theirs: Record<string, string> = {}; /** Presses stay down until pressed again. */ sticky = false; /** The guard finds the side by itself. */ helped = false;
  rebind(b: Record<string, string>) { this.binds = { ...b }; this.theirs = {}; for (const [k] of ACTIONS) this.theirs[b[k] ?? firstKey(k)] = k; }
  /** What to press for one of our keys, in the words of whatever is in the player's hands. */
  label(k: string) { return (this.pad.live && this.pad.name(k)) || keyName(this.swapped && !this.binds[k] && (k === 'cut' || k === 'guard') ? HANDS[k === 'cut' ? 'guard' : 'cut'] : this.binds[k] ?? firstKey(k)); }
  /** The key as the game knows it. A key that was given away does nothing any more. */
  private ours(c: string) { return this.theirs[c] ?? (ACTIONS.some(([k]) => firstKey(k) === c) ? '' : c); }
  /** Cut, guard or thrust goes down, whatever it lies on. */
  private press(k: string) {
    this.drag.x = this.drag.y = 0; if (this.sticky && ((k === 'cut' && this.lmb) || (k === 'guard' && this.rmb))) { this.lmb = this.rmb = false; return; }
    if (k === 'cut') { if (this.sticky) this.rmb = false; this.lmb = true; this.thrust = false; this.dir = this.dir.x > 0 ? { x: -0.8, y: -0.6 } : { x: 0.8, y: -0.6 }; } else if (k === 'thrust') this.mmb = true; else { this.rmb = true; this.lmb = this.mmb = false; this.guard = { x: 0, y: 0 }; }
  }
  private lift(k: string) { if (this.sticky && k !== 'thrust') return; if (k === 'cut') this.lmb = false; else if (k === 'thrust') this.mmb = false; else this.rmb = false; }
  /** The trigger's swing was called off; it counts again once let go. */ private off = false; private get L() { return this.lmb || (this.sticky && this.pad.live ? this.padL : this.pad.cut && !this.off); } private get R() { return this.rmb || (this.sticky && this.pad.live ? this.padR : this.pad.guard); } /** Triggers that stay down until pulled again. */ private padL = false; private padR = false; private get M() { return this.mmb || this.pad.thrust; }
  /** Look at the pad once a frame, whatever is on the screen. */
  poll() { const p = this.pad, cut = p.cut, g = p.guard; p.poll(); if (!p.live) return; if (this.sticky) { if (p.cut && !cut) { this.padL = !this.padL; this.padR = false; } if (p.guard && !g) { this.padR = !this.padR; this.padL = false; } } if (!p.cut) this.off = false; if (this.active) for (const k of p.fresh) { if (k === 'KeyQ') { this.off = true; this.padL = false; } this.taps.add(k); this.onKey(k); } if (p.cut && !cut) { this.drag.x = this.drag.y = 0; this.thrust = false; this.dir = this.dir.x > 0 ? { x: -0.8, y: -0.6 } : { x: 0.8, y: -0.6 }; } if (p.guard && !g) this.guard = { x: 0, y: 0 }; }

  constructor(private el: HTMLElement) {
    for (const t of ['keydown', 'mousedown']) addEventListener(t, () => (this.pad.live = false), true);
    addEventListener('keydown', (e0) => {
      const e = { code: this.ours(e0.code), repeat: e0.repeat, preventDefault: () => e0.preventDefault() };
      if (!this.active) { this.onKey(e.code); return; }
      if (OURS.has(e.code) || HANDS[e.code]) e.preventDefault(); if (HANDS[e.code]) { if (!e.repeat) this.press(e.code); return; }
      if (e.code === 'KeyQ') this.lmb = this.mmb = false; // a called-off swing stays off until the next press
      if (!e.repeat) { this.keys.add(e.code); this.taps.add(e.code); this.onKey(e.code); }
    });
    addEventListener('keyup', (e0) => { const e = { code: this.ours(e0.code), preventDefault: () => e0.preventDefault() }; if (this.active && OURS.has(e.code)) e.preventDefault(); if (HANDS[e.code]) this.lift(e.code); this.keys.delete(e.code); });
    // Mouse buttons are keys like any other. Only a press on the picture counts, or menus would swing swords.
    const button = (e: MouseEvent) => this.ours(`Mouse${this.swapped && (e.button === 0 || e.button === 2) ? 2 - e.button : e.button}`);
    addEventListener('mouseup', (e) => { const k = button(e); if (HANDS[k]) this.lift(k); else this.keys.delete(k); if (e.button > 2 && this.active) e.preventDefault(); });
    addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = this.mmb = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => {
      if (!this.active) return; e.preventDefault(); if (!document.pointerLockElement) this.capture(); const k = button(e); if (!k) return; if (HANDS[k]) { this.press(k); return; } this.keys.add(k); this.taps.add(k); this.onKey(k);
    });
    el.addEventListener('wheel', (e) => { if (!this.active) return; e.preventDefault(); if (Math.abs(e.deltaY) > 8) this.taps.add('KeyZ'); }, { passive: false });
    addEventListener('mousemove', (e) => { if (this.active) { this.mx += Math.max(-250, Math.min(250, e.movementX)); this.my += Math.max(-250, Math.min(250, e.movementY)); } });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === this.el; if (!on && this.locked && this.active) this.onPause(); this.locked = on; });
  }
  /** Ask for the mouse. If the page is not allowed to capture it, play goes on with ordinary mouse movement. */
  capture() { try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* not allowed here */ } }
  free() { if (document.pointerLockElement) document.exitPointerLock(); this.lmb = this.rmb = this.mmb = false; this.keys.clear(); this.taps.clear(); }
  reset(yaw: number) { this.padL = this.padR = false; this.yaw = yaw; this.offset = this.pitch = this.mx = this.my = 0; this.lmb = this.rmb = this.mmb = false; }
  get attacking() { return this.L || this.M; }
  get guarding() { return this.R; }
  get leaning() { return this.keys.has('KeyX') || this.keys.has('AltLeft') || this.keys.has('AltRight') || (this.pad.live && this.pad.held.has('KeyX')); }

  read(me: Fighter, foe: Fighter | null, dt: number): Intent {
    const s = 0.0024 * this.sensitivity; let dx = this.mx, dy = this.my; this.mx = this.my = 0; const p = this.pad;
    if (p.live) {
      // The right stick looks about; with a trigger held it chooses the cut or places the guard instead.
      const l = Math.hypot(p.rx, p.ry), busy = !me.weapon?.def.bow && (this.L || this.R), n = (950 * p.look * dt) / Math.max(0.3, this.sensitivity); if (busy) { if (this.R && !this.L) this.guard = { x: p.rx, y: -p.ry }; else if (l > 0.35 && me.phase !== 'release') { this.dir = { x: p.rx / l, y: -p.ry / l }; this.thrust = this.dir.y > 0.8; } dx += p.rx * n * 0.25; } else { dx += p.rx * Math.abs(p.rx) * n; dy += p.ry * Math.abs(p.ry) * n * 0.7; }
    }
    const bow = (this.bow = !!me.weapon?.def.bow), rides = !!me.mount;
    if (bow) { const k = me.phase === 'windup' ? 0.42 : 0.9; dx *= k; dy *= k; }
    else if (this.L && me.phase !== 'release') {
      const d = this.drag; d.x += dx; d.y -= dy; const l = Math.hypot(d.x, d.y); if (l > 90) { d.x *= 90 / l; d.y *= 90 / l; }
      if (l > 14) { this.dir = { x: d.x / l, y: d.y / l }; this.thrust = this.dir.y > 0.8; } dx *= 0.22; dy *= 0.1;
    } else if (this.R) {
      this.guard.x += dx / 85; this.guard.y -= dy / 85; const l = Math.hypot(this.guard.x, this.guard.y); if (l > 1) { this.guard.x /= l; this.guard.y /= l; dx *= 0.35; } else dx *= 0.08; dy *= 0.05;
    }
    const turn = -dx * s; this.pitch = Math.max(rides ? -1 : -0.6, Math.min(bow ? 0.55 : 0.42, this.pitch - dy * s * (this.invert ? -0.8 : 0.8)));
    if (this.lockOn && !bow && !rides && foe && foe.alive) {
      const b = Math.atan2(-(foe.pos.x - me.pos.x), -(foe.pos.z - me.pos.z)); this.offset += turn; if (me.phase !== 'release') this.offset *= Math.exp(-(this.L ? 1 : 2.6) * dt);
      this.offset = Math.max(-1.7, Math.min(1.7, this.offset)); this.pitch *= Math.exp(-0.9 * dt); const to = wrap(b + this.offset - this.yaw); this.yaw += Math.abs(to) > 0.9 ? to * (1 - Math.exp(-12 * dt)) : to; // swing round to a new man, do not snap
    } else { this.yaw += turn; this.offset = 0; }

    if (this.helped && this.R && foe && foe.able && (foe.phase === 'windup' || foe.phase === 'release')) { const e = 1 - Math.exp(-9 * dt), gx = foe.thrust ? 0 : foe.dir.x, gy = foe.thrust ? 0 : -foe.dir.y; this.guard.x += (gx - this.guard.x) * e; this.guard.y += (gy - this.guard.y) * e; }
    const i = idleIntent(this.yaw), k = (c: string) => this.keys.has(c) || (p.live && p.held.has(c)), t = (c: string) => this.taps.has(c); i.pitch = this.pitch;
    let x = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0), z = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    if (p.live && !x && !z && (p.lx || p.ly)) { x = p.lx; z = -p.ly; }
    if (this.leaning) { i.leanX = x; i.leanZ = -z; } else { i.moveX = x; i.moveZ = z; }
    // Shift with a forward step runs; with any other step it springs that way.
    const shift = k('ShiftLeft') || k('ShiftRight'), tap = t('ShiftLeft') || t('ShiftRight'); i.run = shift && z > 0.3; i.dodge = tap && (Math.abs(x) > 0.3 || z < 0) && z <= 0.3 && !this.leaning;
    i.attack = this.L; i.thrust = this.M || (this.L && this.thrust); i.dirX = this.dir.x; i.dirY = this.dir.y;
    i.guard = this.R; i.guardX = this.guard.x; i.guardY = this.guard.y; i.feint = t('KeyQ'); i.kick = t('KeyF'); i.jump = t('Space'); i.crouch = k('KeyC'); i.grab = t('KeyG'); i.hurl = t('KeyR') && !!me.weapon;
    i.swap = t('KeyZ') || (!this.orders && t('Digit1')); i.pot = t('KeyT'); i.tend = k('KeyB');
    i.ride = t('KeyE') && !me.prey && (rides || (this.steed && !me.holding));
    if (rides) this.assist(me, i, x);
    i.finish = t('KeyE') && !!me.prey; i.shove = t('KeyE') && (me.pinned > 0 || !me.prey) && !i.ride && (!!me.weapon || !!me.holding); i.pickup = k('KeyE') && !me.weapon && !i.ride;
    return i;
  }
  /** From the saddle: a blow finds the height of the man it is meant for, and a couched lance is steadied a little toward him. */
  private assist(me: Fighter, i: Intent, turn: number) {
    const h = me.mount!; if (!turn && !this.R) { /* the horse goes where it is pointed; only the keys turn it */ } let best: Fighter | null = null, bd = this.near; const lance = !!me.weapon?.def.couch, far = lance ? 24 : 3.4;
    for (const f of this.others()) { if (f === me || f.team === me.team || !f.alive || !f.able) continue; const d = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z), a = Math.abs(wrap(Math.atan2(-(f.pos.x - me.pos.x), -(f.pos.z - me.pos.z)) - this.yaw)); if (d > far || a > (lance ? 0.28 : 1.3)) continue; const s = d * (1 + a); if (s < bd) { bd = s; best = f; } }
    if (!best || me.weapon?.def.bow || !(this.L || this.M || me.phase === 'release' || me.phase === 'windup')) return; const c = best.rig.parts.chest.p, sh = me.rig.parts.chest.p, d = Math.max(0.6, Math.hypot(c.x - sh.x, c.z - sh.z) - 0.2), to = Math.atan2(c.y + 0.05 - sh.y, d); i.pitch = i.pitch * 0.25 + to * 0.75;
    // A schooled horse takes the line by itself when it is given its head: past him, an arm's length off, on the side of the lance.
    if (lance && h.speed > 3 && !turn && best.mount) { const dx = best.pos.x - me.pos.x, dz = best.pos.z - me.pos.z, l = Math.hypot(dx, dz) || 1, off = me.side * 1.05, w = wrap(Math.atan2(-(dx + (dz / l) * off), -(dz - (dx / l) * off)) - h.heading); if (l > 3 && Math.abs(w) < 0.4) i.moveX = Math.max(-0.55, Math.min(0.55, -w * 1.8)); }
    const mt = lance ? meeting(me, best) : null; if (mt && h.speed > 3) i.yaw += Math.max(-0.3, Math.min(0.3, wrap(Math.atan2(-mt.x, -mt.z) + me.side * 0.05 - i.yaw))) * 0.75;
  }
  private readonly near = 99; others: () => Fighter[] = () => [];
  /** Key taps last until a simulation step has seen them. */
  consume() { this.taps.clear(); }
}
