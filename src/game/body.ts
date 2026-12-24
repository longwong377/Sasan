// The state of a body, drawn as a body: which parts are hurt, how badly and what is gone; beside it how much stands between him and the end, and how much breath he has.
import type { Fighter } from '../sim/fighter';
import type { PartName } from '../sim/rig';

const NS = 'http://www.w3.org/2000/svg';
const make = (tag: string, at: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v)); return e; };
/** Drawn from behind, so that his right is on the right. Units: a man is 100 high. */
const SHAPE: Record<PartName, string> = {
  head: 'M22 9C22 4.5 26 2 30 2S38 4.5 38 9C38 14 35 18.5 30 18.5S22 14 22 9Z', chest: 'M20 23C24 20.5 36 20.5 40 23L41.5 26L39 43H21L18.5 26Z', pelvis: 'M21 45H39L40.5 56L30.8 58H29.2L19.5 56Z',
  upperArmL: 'M16.5 25L18.4 28L16.2 41.5L11 40L12.5 28Z', upperArmR: 'M43.5 25L41.6 28L43.8 41.5L49 40L47.5 28Z', foreArmL: 'M10.7 42L15.9 43.4L13 57C12 60.5 7.5 60 7.8 56Z', foreArmR: 'M49.3 42L44.1 43.4L47 57C48 60.5 52.5 60 52.2 56Z',
  thighL: 'M19.3 58L29.2 60L28 76.5H20.8Z', thighR: 'M40.7 58L30.8 60L32 76.5H39.2Z', shinL: 'M20.9 78.5H27.9L26.6 93H22Z', shinR: 'M39.1 78.5H32.1L33.4 93H38Z', footL: 'M21.6 95H26.7L26.5 99H18.5Z', footR: 'M38.4 95H33.3L33.5 99H41.5Z',
};
const SOUND = [244, 239, 230], SORE = [240, 196, 92], BAD = [226, 84, 50], RUIN = [150, 22, 20], mix = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i] - x) * Math.min(1, Math.max(0, k))));
const tint = (w: number) => (w < 0.04 ? SOUND : w < 0.3 ? mix(SORE, BAD, (w - 0.04) / 0.26) : mix(BAD, RUIN, (w - 0.3) / 0.6));
export class BodyMark {
  private parts = new Map<PartName, SVGElement>(); private level: SVGElement; private drip: SVGElement; private wind: SVGElement; private key = ''; private last = new Map<PartName, number>(); private lit = new Map<PartName, number>(); private armed = false;
  constructor(private box: HTMLElement, flip: boolean) {
    const s = make('svg', { viewBox: '0 0 82 102', 'aria-hidden': 'true' }), g = make('g', flip ? { transform: 'translate(82 0) scale(-1 1)' } : {}); for (const [k, d] of Object.entries(SHAPE) as [PartName, string][]) { const p = make('path', { d }); this.parts.set(k, p); g.append(p); }
    g.append(make('rect', { x: 61, y: 4, width: 6, height: 95, rx: 1.5, class: 'tube' })); this.level = make('rect', { x: 61, y: 4, width: 6, height: 95, rx: 1.5, class: 'blood' }); g.append(make('rect', { x: 72, y: 4, width: 4.5, height: 95, rx: 1.5, class: 'tube' })); this.wind = make('rect', { x: 72, y: 4, width: 4.5, height: 95, rx: 1.5, class: 'wind' }); g.append(this.wind); this.drip = make('path', { d: 'M64 -1C66 2 67 3.5 67 5A3 3 0 0 1 61 5C61 3.5 62 2 64 -1Z', class: 'drip' }); g.append(this.level, make('path', { d: 'M59.5 75.25H68.5', class: 'line' }), this.drip); s.append(g); box.prepend(s);
  }
  /** A new man: forget what the last one had. */
  fresh() { this.armed = false; this.key = ''; this.last.clear(); this.lit.clear(); }
  show(f: Fighter, now: number) {
    const left = f.stands, b = left > 0 ? 0.25 + 0.75 * left : 0.24 * Math.min(1, f.blood / 0.6), st0 = Math.max(0, Math.min(1, f.stamina)); this.wind.setAttribute('y', String(4 + 95 * (1 - st0))); this.wind.setAttribute('height', String(95 * st0)); this.box.classList.toggle('winded', st0 < 0.3);
    let key = `${(b * 60) | 0}|${f.vit.flow > 0.006}|`; const st: [PartName, number, boolean, boolean][] = [];
    for (const k of this.parts.keys()) { const w = f.wounds[k] ?? 0, gone = !f.rig.has(k), was = this.last.get(k) ?? 0; if (w > was + 0.02 && this.armed) this.lit.set(k, now + 0.7); this.last.set(k, w); const on = (this.lit.get(k) ?? 0) > now; st.push([k, w, gone, on]); key += `${Math.round(w * 20)}${gone ? 'x' : ''}${on ? '!' : ''},`; }
    this.armed = true; if (key === this.key) return; this.key = key;
    for (const [k, w, gone, on] of st) { const p = this.parts.get(k)!, c = tint(w); p.setAttribute('fill', gone ? 'none' : `rgb(${on ? '255,255,255' : c.join(',')})`); p.setAttribute('class', gone ? 'gone' : w < 0.04 && !on ? 'whole' : 'hurt'); }
    this.level.setAttribute('y', String(4 + 95 * (1 - b))); this.level.setAttribute('height', String(95 * b)); this.drip.setAttribute('opacity', f.vit.flow > 0.006 ? '1' : '0'); this.box.classList.toggle('grave', left <= 0);
  }
}
