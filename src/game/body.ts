// The state of a body, drawn as a body: which parts are hurt, how badly and what is gone; beside it how much stands between him and the end, and how much breath he has.
import type { Fighter } from '../sim/fighter';
import type { PartName } from '../sim/rig';

const NS = 'http://www.w3.org/2000/svg';
const make = (tag: string, at: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v)); return e; };
/** Drawn from behind, so that his right is on the right. Units: a man is 100 high. */
const SHAPE: Record<PartName, string> = {
  head: 'M24.4 20.5L23.6 13.5C22.9 7.6 26.2 4.6 29.2 2.9L30 0.6L30.8 2.9C33.8 4.6 37.1 7.6 36.4 13.5L35.6 20.5Q30 23 24.4 20.5Z',
  chest: 'M19.6 26.2C22.6 23.4 26.4 23.8 30 23.8S37.4 23.4 40.4 26.2L41 30.5L38.4 43.6Q30 45.8 21.6 43.6L19 30.5Z', pelvis: 'M21.4 46Q30 48.2 38.6 46L43.4 66.6Q36.6 69.6 30 69.6T16.6 66.6Z',
  upperArmL: 'M18 27.4L17.4 31.4L14.8 41.6L9.6 39.4L12 31.4C13 28.8 15.4 27.4 18 27.4Z', upperArmR: 'M42 27.4L42.6 31.4L45.2 41.6L50.4 39.4L48 31.4C47 28.8 44.6 27.4 42 27.4Z', foreArmL: 'M9 41.4L14.2 43.6L11.8 54.4L12.2 58.2Q9.4 61.2 6.8 58.4L7.2 53.6Z', foreArmR: 'M51 41.4L45.8 43.6L48.2 54.4L47.8 58.2Q50.6 61.2 53.2 58.4L52.8 53.6Z',
  thighL: 'M18.8 69.4Q23.8 71.6 28.8 71.8L27.4 79.6H20.6Z', thighR: 'M41.2 69.4Q36.2 71.6 31.2 71.8L32.6 79.6H39.4Z', shinL: 'M20.7 81.6H27.3L26.2 93.4H21.8Z', shinR: 'M39.3 81.6H32.7L33.8 93.4H38.2Z', footL: 'M21.4 95.2H26.3L26.6 99.4H17.2C17.6 97 19.4 96 21.4 95.2Z', footR: 'M38.6 95.2H33.7L33.4 99.4H42.8C42.4 97 40.6 96 38.6 95.2Z',
};
/** Lines the engraver would add: the brim and rib of the helmet, the belt, the coat's opening. */
const LINES = 'M23.7 14.4Q30 16.8 36.3 14.4M30 3V15.4M21.5 44.8Q30 47 38.5 44.8M30 49V69M26 48.4L24.2 68M34 48.4L35.8 68M22 31Q30 34 38 31M21.6 36.6Q30 39.4 38.4 36.6';
const SOUND = [46, 34, 25], SORE = [240, 196, 92], BAD = [226, 84, 50], RUIN = [150, 22, 20], mix = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i] - x) * Math.min(1, Math.max(0, k))));
const tint = (w: number) => (w < 0.04 ? SOUND : w < 0.3 ? mix(SORE, BAD, (w - 0.04) / 0.26) : mix(BAD, RUIN, (w - 0.3) / 0.6));
export class BodyMark {
  private parts = new Map<PartName, SVGElement>(); private level: SVGElement; private drip: SVGElement; private wind: SVGElement; private key = ''; private last = new Map<PartName, number>(); private lit = new Map<PartName, number>(); private armed = false;
  constructor(private box: HTMLElement, flip: boolean) {
    const s = make('svg', { viewBox: '0 0 82 114', 'aria-hidden': 'true' }), g = make('g', flip ? { transform: 'translate(82 0) scale(-1 1)' } : {}); for (const [k, d] of Object.entries(SHAPE) as [PartName, string][]) { const p = make('path', { d }); this.parts.set(k, p); g.append(p); } g.append(make('path', { d: LINES, class: 'etch' }));
    g.append(make('rect', { x: 61, y: 4, width: 6, height: 95, rx: 1.5, class: 'tube' })); this.level = make('rect', { x: 61, y: 4, width: 6, height: 95, rx: 1.5, class: 'blood' }); g.append(make('rect', { x: 72, y: 4, width: 4.5, height: 95, rx: 1.5, class: 'tube' })); this.wind = make('rect', { x: 72, y: 4, width: 4.5, height: 95, rx: 1.5, class: 'wind' }); g.append(this.wind); this.drip = make('path', { d: 'M64 -1C66 2 67 3.5 67 5A3 3 0 0 1 61 5C61 3.5 62 2 64 -1Z', class: 'drip' }); g.append(this.level, make('path', { d: 'M59.5 75.25H68.5', class: 'line' }), this.drip);
    // What the two bars are: a drop of blood, a pair of lungs; and whose body this is.
    g.append(make('path', { d: 'M64 102C66.6 105.6 67.8 107.4 67.8 109.2A3.8 3.8 0 0 1 60.2 109.2C60.2 107.4 61.4 105.6 64 102Z', class: 'sign red' }), make('path', { d: 'M74.2 102V106M73.4 105.2C70.6 105 69.4 109 69.8 112.6C71.8 113 73.4 112 73.4 110ZM75 105.2C77.8 105 79 109 78.6 112.6C76.6 113 75 112 75 110Z', class: 'sign' })); s.append(g);
    const t = make('text', { x: flip ? 52 : 30, y: 111, class: 'whose' }); t.textContent = flip ? 'Foe' : 'You'; s.append(t); box.prepend(s);
  }
  /** A new man: forget what the last one had. */
  fresh() { this.armed = false; this.key = ''; this.last.clear(); this.lit.clear(); }
  show(f: Fighter, now: number) {
    const left = f.stands, b = left > 0 ? 0.25 + 0.75 * left : 0.24 * Math.min(1, f.blood / 0.6), st0 = Math.max(0, Math.min(1, f.stamina)); this.wind.setAttribute('y', String(4 + 95 * (1 - st0))); this.wind.setAttribute('height', String(95 * st0)); this.box.classList.toggle('winded', st0 < 0.3);
    let key = `${(b * 60) | 0}|${f.vit.flow > 0.006}|`; const st: [PartName, number, boolean, boolean][] = [];
    for (const k of this.parts.keys()) { const w = f.wounds[k] ?? 0, gone = !f.rig.has(k), was = this.last.get(k) ?? 0; if (w > was + 0.02 && this.armed) this.lit.set(k, now + 0.7); this.last.set(k, w); const on = (this.lit.get(k) ?? 0) > now; st.push([k, w, gone, on]); key += `${Math.round(w * 20)}${gone ? 'x' : ''}${on ? '!' : ''},`; }
    this.armed = true; if (key === this.key) return; this.key = key;
    for (const [k, w, gone, on] of st) { const p = this.parts.get(k)!, c = tint(w); p.setAttribute('fill', gone ? 'none' : `rgb(${on ? '255,240,214' : c.join(',')})`); p.setAttribute('class', gone ? 'gone' : w < 0.04 && !on ? 'whole' : 'hurt'); }
    this.level.setAttribute('y', String(4 + 95 * (1 - b))); this.level.setAttribute('height', String(95 * b)); this.drip.setAttribute('opacity', f.vit.flow > 0.006 ? '1' : '0'); this.box.classList.toggle('grave', left <= 0);
  }
}
