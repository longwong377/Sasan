// The practice panel: which drill is running, and the last swing on each side in numbers.
import type { Dummy, Drill } from '../sim/dummy';
import type { SwingReport } from '../sim/measure';
import { LESSONS, pairsOf, schoolOf, SCHOOLS, suits } from '../sim/schools';
import type { WeaponDef } from '../sim/weapons';
import { PART_WORDS } from './words';

const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
export const PACES = [1, 0.5, 0.25];
const MODES: [string, Drill, string][] = [['1', 'stand', 'Stands still, sword down'], ['2', 'guard', 'Holds a guard'], ['3', 'attack', 'Attacks one line'], ['4', 'mixed', 'Attacks from anywhere']];
export const MODE_KEYS = Object.fromEntries(MODES.map(([k, d]) => ['Digit' + k, d])) as Record<string, Drill>;

export function drawDrills(box: HTMLElement, d: Dummy, pace: number, tiring: boolean, book: string[] = [], done: ReadonlyMap<string, number> = new Map(), def?: WeaponDef) {
  const line = (k: string, t: string, cls = '') => { const p = el('p', '', cls); p.append(el('b', k), el('span', t)); return p; };
  box.replaceChildren(
    ...MODES.map(([k, id, t]) => line(k, d.drill === id && d.label ? `${t}: ${d.label}. Press again to change` : t, d.drill === id ? 'on' : '')),
    line('T', `Speed ${Math.round(pace * 100)}%`, 'keys2'), line('B', tiring ? 'You tire as in a real fight' : 'You never tire'), line('\u232b', 'Backspace: start over, clean slate'), ...taught(book, done, def),
  );
}

/** What the family has written down, as far as it goes with the weapon in your hand, and how often it has worked since you came out here. */
function taught(book: string[], done: ReadonlyMap<string, number>, def?: WeaponDef): HTMLElement[] {
  const s = schoolOf(def), all = LESSONS.filter((l) => book.includes(l.id) && l.school !== 'saddle' && suits(l, s)); if (!book.length) return [el('p', 'Lessons that your family learns in the story can be tried here.', 'plainly')];
  const box = el('div', '', 'book'); box.append(el('h3', s ? `${SCHOOLS[s].name}, and the hands` : 'The hands'));
  if (!all.length) box.append(el('p', 'Nothing in the family book goes with this weapon yet.', 'plainly'));
  for (const l of all) { const n = done.get(l.id) ?? 0, d = el('div', '', n ? 'did' : ''); d.append(el('b', l.name), el('i', n ? (n === 1 ? 'once' : `${n} times`) : ''), el('span', l.how)); box.append(d); }
  const met = pairsOf(all.map((l) => l.id)); if (met.length) box.append(el('h3', 'Two at once')); for (const p of met) { const n = done.get(p.id) ?? 0, d = el('div', '', n ? 'did' : ''); d.append(el('b', p.name), el('i', n ? (n === 1 ? 'once' : `${n} times`) : ''), el('span', p.way)); box.append(d); }
  return [box];
}

/** Where a cut comes from, as the person facing it or making it would say. */
function route(r: SwingReport) {
  if (r.thrust) return 'thrust';
  const mine = r.who === 0, h = r.dir.x < -0.35 ? (mine ? 'right' : 'left') : r.dir.x > 0.35 ? (mine ? 'left' : 'right') : '', v = r.dir.y < -0.35 ? 'high' : r.dir.y > 0.35 ? 'low' : '';
  return `cut from your ${[v, h].filter(Boolean).join(' ') || 'front'}`.replace('your high', h ? 'your high' : 'above').replace('your low', h ? 'your low' : 'below');
}
function outcome(r: SwingReport): [string, string] {
  const mine = r.who === 0, best = [...r.hits].sort((a, b) => b.harm - a.harm)[0];
  if (best) {
    const vital = best.part === 'head' || best.part === 'chest' || best.part === 'pelvis', n = Math.ceil(1 / Math.max(0.01, best.harm));
    const cost = n > 9 ? 'barely a scratch' : n === 1 ? (vital ? 'one of these kills' : 'one of these ruins it') : `${n} of these would ${vital ? 'kill' : 'ruin it'}`;
    return [`Hit the ${PART_WORDS[best.part]}: ${cost}`, mine ? 'good' : 'bad'];
  }
  if (r.clash === 'perfect') return ['Parried at the last moment', mine ? 'bad' : 'good'];
  if (r.clash === 'parry') return ['Parried', mine ? 'bad' : 'good'];
  if (r.clash === 'weak') return ['Beat the guard aside', mine ? 'good' : 'bad'];
  if (r.clash === 'glance') return ['Glanced off the blade', 'none'];
  if (r.clash === 'counter') return ['Both blows met', 'none'];
  return [r.done ? 'Touched nothing' : '', 'none'];
}
export function drawNumbers(box: HTMLElement, last: (SwingReport | null)[]) {
  box.replaceChildren(...last.map((r, who) => {
    const s = el('div'), rows: [string, string][] = []; s.append(el('h3', who ? 'Its last swing' : 'Your last swing'));
    if (!r) { s.append(el('p', who ? 'It has not swung yet' : 'Swing at it to see the numbers', 'none')); return s; }
    const best = [...r.hits].sort((a, b) => b.harm - a.harm)[0];
    rows.push(['Swing', route(r)]);
    if (r.top >= 2) rows.push(['Top speed', `${r.top.toFixed(0)} m/s`]);
    rows.push(['Distance', `${r.distance.toFixed(2)} m`]);
    if (!who) {
      if (!r.thrust) rows.push(['Body turn', Math.abs(r.turn) < 0.03 ? 'no effect' : `${r.turn > 0 ? '+' : '\u2212'}${Math.abs(Math.round(r.turn * 100))}% speed`]);
      if (best && (best.kind === 'cut' || best.kind === 'flat')) rows.push(['Edge', `${Math.round(best.edgeAngle * 57.3)}\u00b0 off straight`]);
      if (best) rows.push(['Force', `${best.energy.toFixed(0)} J`]);
    } else {
      const g = r.guard;
      rows.push(['Your guard', !g ? 'not up' : r.thrust ? (g.covers ? 'centred, correct' : 'should be centred') : g.off === null ? 'centred, pick a side' : g.off < 40 ? 'correct side' : `${Math.round(g.off)}\u00b0 off`]);
      if (g) rows.push(['Raised', `${g.up.toFixed(2)} s before`]);
    }
    const dl = el('dl'); for (const [k, v] of rows) dl.append(el('dt', k), el('dd', v)); s.append(dl);
    const [t, c] = outcome(r); if (t) s.append(el('p', t, c)); return s;
  }));
}
