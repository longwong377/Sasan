// A gamepad, read as the same keys and mouse buttons the rest of the game already understands.
//   Right trigger + right stick = choose the cut, let go to strike.  Left trigger + right stick = place the guard.
const dead = (v: number, d = 0.16) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
/** Buttons by number on a standard pad, and the key each one stands for. */
export const PAD_KEYS: Record<number, string> = { 0: 'Space', 1: 'KeyF', 2: 'KeyE', 3: 'KeyZ', 4: 'ShiftLeft', 9: 'Escape', 10: 'KeyC', 11: 'Tab', 12: 'KeyG', 13: 'KeyB', 14: 'KeyR', 15: 'KeyT' };
export const PAD_NAMES: Record<string, string> = { Space: 'A', KeyF: 'B', KeyE: 'X', KeyZ: 'Y', ShiftLeft: 'LB', KeyC: 'Left stick', Tab: 'Right stick', KeyG: 'Up', KeyB: 'Down', KeyR: 'Left', KeyT: 'Right', Escape: 'Start', Digit1: 'Back', KeyQ: 'B' };
export class Pad {
  /** In use since the last touch of a key or the mouse. */
  live = false; lx = 0; ly = 0; rx = 0; ry = 0; cut = false; thrust = false; guard = false; held = new Set<string>(); fresh: string[] = []; private was: boolean[] = []; private orders = 0; private nav = 0; rumble = true;
  get plugged() { try { return [...(navigator.getGamepads?.() ?? [])].some((p) => p); } catch { return false; } }
  poll() {
    this.fresh.length = 0; let p: Gamepad | null = null; try { for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.mapping === 'standard') { p = q; break; } } catch { /* not allowed here */ }
    if (!p) { if (this.live) this.clear(); return; } const b = p.buttons.map((q) => q.pressed || q.value > 0.4), a = p.axes; this.lx = dead(a[0] ?? 0); this.ly = dead(a[1] ?? 0); this.rx = dead(a[2] ?? 0); this.ry = dead(a[3] ?? 0);
    if (b.some((q) => q) || this.lx || this.ly || this.rx || this.ry) this.live = true; if (!this.live) return; this.cut = b[7]; this.guard = b[6]; this.thrust = b[5]; this.held.clear();
    b.forEach((on, i) => { let k = PAD_KEYS[i]; if (i === 1 && (this.cut || this.thrust)) k = 'KeyQ'; if (i === 8) k = `Digit${(this.orders % 4) + 1}`; if (!k) return; if (on) this.held.add(k); if (on && !this.was[i]) { this.fresh.push(k); if (i === 8) this.orders++; } }); this.was = b;
  }
  private clear() { this.live = this.cut = this.guard = this.thrust = false; this.lx = this.ly = this.rx = this.ry = 0; this.held.clear(); this.was = []; }
  shake(k: number, ms: number) { if (!this.live || !this.rumble) return; try { for (const q of navigator.getGamepads()) (q as unknown as { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } })?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * 0.7) })?.catch?.(() => {}); } catch { /* no motor */ } }
  /** Walk through a page of buttons with the stick or the cross. */
  menu(root: HTMLElement, back: () => void, now: number) {
    if (!this.live) return; const step = this.fresh.includes('KeyG') ? [0, -1] : this.fresh.includes('KeyB') ? [0, 1] : this.fresh.includes('KeyR') ? [-1, 0] : this.fresh.includes('KeyT') ? [1, 0] : Math.hypot(this.lx, this.ly) > 0.6 && now > this.nav ? (Math.abs(this.lx) > Math.abs(this.ly) ? [Math.sign(this.lx), 0] : [0, Math.sign(this.ly)]) : null;
    if (Math.hypot(this.lx, this.ly) < 0.3) this.nav = 0; const at = document.activeElement as HTMLElement | null, can = [...root.querySelectorAll<HTMLElement>('button:not(:disabled):not([aria-disabled=true]),input,select,summary')].filter((e) => e.offsetParent || e.getClientRects().length); if (this.ry) root.scrollTop += this.ry * 18;
    if (step) {
      this.nav = now + 230; if (!at || !root.contains(at) || !can.includes(at)) { can[0]?.focus(); return; } if (at instanceof HTMLInputElement && at.type === 'range' && step[0]) { at.value = String(+at.value + step[0] * +(at.step || 1)); at.dispatchEvent(new Event('input', { bubbles: true })); return; } if (at instanceof HTMLSelectElement && step[0]) { at.selectedIndex = Math.max(0, Math.min(at.options.length - 1, at.selectedIndex + step[0])); at.dispatchEvent(new Event('input', { bubbles: true })); return; }
      const mid = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(at); let best: HTMLElement | null = null, bd = 1e9; for (const e of can) { if (e === at) continue; const [u, v] = mid(e), f = (u - x) * step[0] + (v - y) * step[1], s = Math.abs((u - x) * step[1]) + Math.abs((v - y) * step[0]); if (f < 4) continue; const d = f + s * 2.2; if (d < bd) { bd = d; best = e; } } best?.focus(); best?.scrollIntoView({ block: 'nearest' });
    } else if (this.fresh.includes('Space')) (at && root.contains(at) ? at : can[0])?.click(); else if (this.fresh.includes('KeyF')) back();
  }
}
