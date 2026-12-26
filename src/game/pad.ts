// A gamepad, read as the same keys and mouse buttons the rest of the game already understands.
//   Right trigger + right stick = choose the cut, let go to strike.  Left trigger + right stick = place the guard.
const dead = (v: number, d: number) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
/** What a player may move to another button, and where it starts. */
export const PAD_ACTIONS: [string, string][] = [['Space', 'Jump'], ['KeyF', 'Kick, or call off a swing'], ['KeyE', 'Shove, finish, take up, mount'], ['KeyZ', 'Next weapon'], ['ShiftLeft', 'Run, or spring aside'], ['KeyC', 'Crouch'], ['Tab', 'Next foe'], ['KeyG', 'Seize a man'], ['KeyR', 'Throw your weapon'], ['KeyT', 'Throw a fire pot'], ['KeyB', 'Bind a wound'], ['cut', 'Cut'], ['thrust', 'Thrust'], ['guard', 'Guard'], ['orders', 'Orders, with the right stick'], ['Escape', 'Pause']];
export const PAD_FIRST: Record<string, number> = { Space: 0, KeyF: 1, KeyE: 2, KeyZ: 3, ShiftLeft: 4, KeyC: 10, Tab: 11, KeyG: 12, KeyR: 14, KeyT: 15, KeyB: 13, cut: 7, thrust: 5, guard: 6, orders: 8, Escape: 9 };
export const BUTTONS = ['A', 'B', 'X', 'Y', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'Back', 'Start', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Guide'];
/** The makers print different signs on the same buttons. What the browser calls the pad says whose it is; anything unknown is taken for the first kind, which most copy. */
export type Make = 'xbox' | 'sony' | 'nintendo';
export const makeOf = (id: string): Make => (/054c|sony|playstation|dualsense|dualshock|ps[345]/i.test(id) ? 'sony' : /057e|nintendo|joy-?con|switch/i.test(id) ? 'nintendo' : 'xbox');
const SAID: Record<Make, string[]> = {
  xbox: BUTTONS,
  sony: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'PS'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Home'],
};
export const buttonName = (n: number, make: Make = 'xbox') => SAID[make][n] ?? `Button ${n}`;
/** A button drawn as it looks under the thumb: round for the four on the right, a shoulder, a trigger, a stick, a cross with one arm lit. On a 24 by 24 grid, by us. */
export function buttonIcon(n: number, make: Make = 'xbox'): string {
  const word = (t: string, y = 16.3, s = 11.5) => `<text x="${t.length > 1 ? 15 : 12}" y="${y}" font-size="${s}" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">${t}</text>`, wrap = (g: string, w = 24) => `<svg class="btn" viewBox="0 0 ${w} 24" role="img" aria-label="${buttonName(n, make)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${g}</svg>`;
  if (n < 4) { const ring = '<circle cx="12" cy="12" r="10"/>'; return wrap(ring + (make === 'sony' ? ['<path d="M8 8L16 16M16 8L8 16"/>', '<circle cx="12" cy="12" r="4.6"/>', '<path d="M7.8 7.8H16.2V16.2H7.8Z"/>', '<path d="M12 6.4L17 15H7Z"/>'][n] : word(SAID[make][n]))); }
  if (n < 6) return wrap(`<path d="${n === 4 ? 'M2 19V11Q2 5 9 5H28V19Z' : 'M28 19V11Q28 5 21 5H2V19Z'}"/>` + word({ xbox: ['LB', 'RB'], sony: ['L1', 'R1'], nintendo: ['L', 'R'] }[make][n - 4]).replace('x="12"', 'x="15"'), 30);
  if (n < 8) return wrap(`<path d="${n === 6 ? 'M4 22V12Q5 2 16 2H26V22Z' : 'M26 22V12Q25 2 14 2H4V22Z'}"/>` + word({ xbox: ['LT', 'RT'], sony: ['L2', 'R2'], nintendo: ['ZL', 'ZR'] }[make][n - 6], 17), 30);
  if (n < 10) return wrap(n === 8 ? (make === 'nintendo' ? '<path d="M6 12H18"/>' : '<path d="M3 6H14V15H3ZM10 18H21V9H17"/>') : make === 'nintendo' ? '<path d="M6 12H18M12 6V18"/>' : '<path d="M4 7H20M4 12H20M4 17H20"/>');
  if (n < 12) return wrap('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/>' + word(n === 10 ? 'L' : 'R', 15.2, 9));
  if (n < 16) return wrap('<path d="M9 2H15V9H22V15H15V22H9V15H2V9H9Z"/>' + `<path fill="currentColor" d="${['M9 2H15V9H9Z', 'M9 15H15V22H9Z', 'M2 9H9V15H2Z', 'M15 9H22V15H15Z'][n - 12]}"/>`);
  return wrap('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3" fill="currentColor"/>');
}
/** The drawing for a button named in words, or nothing when the words are a key. */
export const iconFor = (said: string, make: Make) => { const n = SAID[make].indexOf(said); return n < 0 ? '' : buttonIcon(n, make); };
export class Pad {
  /** Whose pad it is, for the signs on its buttons. */ make: Make = 'xbox'; onMake = () => {};
  /** Where each thing lies now. */ at: Record<string, number> = { ...PAD_FIRST }; /** How far a stick must move before it counts. */ slack = 0.16; /** Turning speed of the stick. */ look = 1; /** Waiting for a button, for the page where they are changed. */ ask: ((n: number) => void) | null = null;
  name(k: string) { const n = this.at[k === 'KeyQ' ? 'KeyF' : /^Digit/.test(k) ? 'orders' : k]; return n === undefined ? '' : buttonName(n, this.make); }

  /** In use since the last touch of a key or the mouse. */
  live = false; lx = 0; ly = 0; rx = 0; ry = 0; cut = false; thrust = false; guard = false; held = new Set<string>(); fresh: string[] = []; private was: boolean[] = []; private pages: number[] = []; /** The button for orders is held. */ wheel = false; private bid = ''; private ident = ''; private nav = 0; rumble = true;
  get plugged() { try { return [...(navigator.getGamepads?.() ?? [])].some((p) => p); } catch { return false; } }
  poll() {
    this.fresh.length = 0; this.pages = []; let p: Gamepad | null = null; try { for (const q of navigator.getGamepads?.() ?? []) if (q?.connected && q.mapping === 'standard') { p = q; break; } } catch { /* not allowed here */ }
    if (!p) { if (this.live) this.clear(); return; } if (p.id !== this.ident) { this.ident = p.id; const m = makeOf(p.id); if (m !== this.make) { this.make = m; this.onMake(); } } const b = p.buttons.map((q) => q.pressed || q.value > 0.4), a = p.axes, at = this.at, down = (k: string) => !!b[at[k]]; this.lx = dead(a[0] ?? 0, this.slack); this.ly = dead(a[1] ?? 0, this.slack); this.rx = dead(a[2] ?? 0, this.slack); this.ry = dead(a[3] ?? 0, this.slack);
    if (b.some((q) => q) || this.lx || this.ly || this.rx || this.ry) this.live = true; if (!this.live) return; this.held.clear();
    if (this.ask) { const n = b.findIndex((on, i) => on && !this.was[i]); this.was = b; if (n >= 0) { const f = this.ask; this.ask = null; f(n); } return; }
    this.cut = down('cut'); this.guard = down('guard'); this.thrust = down('thrust');
    for (const k of Object.keys(at)) { const i = at[k], on = !!b[i], now = on && !this.was[i]; if (k === 'cut' || k === 'thrust' || k === 'guard') continue; const q = k === 'KeyF' && (this.cut || this.thrust) ? 'KeyQ' : k; if (k === 'orders' || ((i === 0 || i === 2 || (i > 11 && i < 16)) && i !== at.orders && b[at.orders])) continue; if (on) this.held.add(q); if (now) this.fresh.push(q); }
    // The same button held turns the cross and the left stick to other uses: up looks out of the helmet, down frees the camera, the stick leans.
    const more = down('orders'); if (more) { for (const [i, k] of [[12, 'KeyH'], [13, 'KeyV'], [0, 'Digit5'], [2, 'Digit6'], [15, 'Digit7'], [14, 'Digit8']] as const) if (b[i] && !this.was[i]) this.fresh.push(k); if (this.lx || this.ly) this.held.add('KeyX'); }
    // Orders: hold the button, push the right stick, and he has it at once. The stick turns nobody meanwhile.
    this.wheel = down('orders'); if (this.wheel) { const l = Math.hypot(this.rx, this.ry), w = l < 0.55 ? '' : Math.abs(this.rx) > Math.abs(this.ry) ? (this.rx < 0 ? 'Digit1' : 'Digit3') : this.ry > 0 ? 'Digit2' : 'Digit4'; if (w && w !== this.bid) this.fresh.push(w); if (l < 0.3) this.bid = ''; else if (w) this.bid = w; this.rx = this.ry = 0; } else this.bid = '';
    // Pages are walked with the cross, A and B, wherever the fight keeps its buttons.
    this.pages = [0, 1, 4, 5, 12, 13, 14, 15].filter((i) => b[i] && !this.was[i]); this.was = b;
  }
  /** Has this button just gone down? Only for those that walk pages. */ tapped(n: number) { return this.pages.includes(n); }
  private clear() { this.live = this.cut = this.guard = this.thrust = false; this.lx = this.ly = this.rx = this.ry = 0; this.held.clear(); this.was = []; }
  shake(k: number, ms: number) { if (!this.live || !this.rumble) return; try { for (const q of navigator.getGamepads()) (q as unknown as { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } })?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * 0.7) })?.catch?.(() => {}); } catch { /* no motor */ } }
  /** Walk through a page of buttons with the stick or the cross. */
  menu(root: HTMLElement, back: () => void, now: number) {
    if (!this.live) return; const hit = (n: number) => this.pages.includes(n), step = hit(12) ? [0, -1] : hit(13) ? [0, 1] : hit(14) ? [-1, 0] : hit(15) ? [1, 0] : Math.hypot(this.lx, this.ly) > 0.6 && now > this.nav ? (Math.abs(this.lx) > Math.abs(this.ly) ? [Math.sign(this.lx), 0] : [0, Math.sign(this.ly)]) : null;
    if (Math.hypot(this.lx, this.ly) < 0.3) this.nav = 0; const at = document.activeElement as HTMLElement | null, can = [...root.querySelectorAll<HTMLElement>('button:not(:disabled):not([aria-disabled=true]),input,select,summary,[role=slider],[role=switch]')].filter((e) => e.offsetParent || e.getClientRects().length); if (this.ry) root.scrollTop += this.ry * 18 * this.look;
    if (hit(4) || hit(5)) { const t = [...root.querySelectorAll<HTMLElement>('[role=tab]')], i = t.findIndex((e) => e.getAttribute('aria-selected') === 'true'); if (t.length) t[(i + (hit(5) ? 1 : t.length - 1)) % t.length].click(); return; }
    if (step) {
      this.nav = now + 230; if (!at || !root.contains(at) || !can.includes(at)) { can[0]?.focus(); return; } if (at instanceof HTMLInputElement && at.type === 'range' && step[0]) { at.value = String(+at.value + step[0] * +(at.step || 1)); at.dispatchEvent(new Event('input', { bubbles: true })); return; } if (at instanceof HTMLSelectElement && step[0]) { at.selectedIndex = Math.max(0, Math.min(at.options.length - 1, at.selectedIndex + step[0])); at.dispatchEvent(new Event('input', { bubbles: true })); return; }
      if (at.dataset.id && step[0]) { at.dispatchEvent(new KeyboardEvent('keydown', { key: step[0] < 0 ? 'ArrowLeft' : 'ArrowRight', bubbles: true })); return; }
      const mid = (e: HTMLElement) => { const r = (e.closest('label') ?? e).getBoundingClientRect(); if (e.closest('label')) return [r.x + 40, r.y + r.height / 2]; return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(at); let best: HTMLElement | null = null, bd = 1e9; for (const e of can) { if (e === at) continue; const [u, v] = mid(e), f = (u - x) * step[0] + (v - y) * step[1], s = Math.abs((u - x) * step[1]) + Math.abs((v - y) * step[0]); if (f < 4) continue; const d = f + s * 2.2; if (d < bd) { bd = d; best = e; } } best?.focus(); best?.scrollIntoView({ block: 'nearest' });
    } else if (hit(0)) (at && root.contains(at) ? at : can[0])?.click(); else if (hit(1)) back();
  }
}
