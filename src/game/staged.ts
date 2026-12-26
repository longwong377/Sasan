// Scenes that are walked through and not read: a place, the people in it, their words when you are near enough to hear them, and answers that are given by going up to somebody and giving them.
// The story itself is untouched by it. What is said and what comes of it is written once, with the tale; here is only where everybody stands.
import * as THREE from 'three/webgpu';
import type { Fighter, Mien } from '../sim/fighter';
import { idleIntent } from '../sim/types';
import { dressed, family } from './likeness';
import { KITS, type Kit, type Piece } from './kits';
import type { ShellLook } from './materials';
import type { Person } from './faces';
import type { Match, Man, Plan } from './match';
import type { PlaceId, Sky } from './place';
import type { Prop } from './dressing';
import type { Ground } from '../sim/grounds';
import * as G from './saga';
import type { Saga } from './saga';
import { tale, word } from './scenes';

const cloth = (tint: number, more: Partial<ShellLook> = {}): ShellLook => ({ tile: 'linen', tint, rough: 0.9, dirt: 0.3, ...more }), silk = (ground: number, main: number, second: number): ShellLook => ({ tile: 'linen', tint: ground, tint2: main, tint3: second, pattern: 't_roundel', patternScale: 0.22, rough: 0.66, trim: second, dirt: 0.15 });
/** Somebody out of armour. */
function civil(name: string, person: Partial<Person>, coat: ShellLook, legs: number, more: Piece[] = [], cloak?: ShellLook): Kit {
  return { name, folk: person.folk ?? 'iran', person, cloak, pieces: [{ id: 'trousers', look: cloth(legs) }, { id: 'boots', look: { tile: 'leather', tint: 0x4a2414, rough: 0.55, scale: 0.4 } }, { id: 'tunic', look: coat }, { id: 'belt' }, ...(more.some((p) => /turban|helm/.test(p.id)) ? [] : [{ id: 'hair' }]), { id: 'beard' }, ...more] };
}
/** People of the scenes. Where history has a name for one of them, his face is a guess all the same: see docs/SOURCES.md. */
const PEOPLE: Record<string, () => Kit> = {
  kingsman: () => civil('The King’s rider', { seed: 613, age: 0.18, whiskers: 'tache', mane: 'locks' }, silk(0x2a4a6a, 0xe6cf98, 0x7a1f1a), 0x2c2420, [], cloth(0x8a1f1c, { trim: 0xd9b060 })),
  rebelsman: () => civil('Bahram’s rider', { seed: 619, age: 0.5, whiskers: 'full', build: 0.5 }, cloth(0x2f4a34, { trim: 0xb89a50, dirt: 0.6 }), 0x2a2622, [{ id: 'scabbard' }], cloth(0x3a3630, { trim: 0x8a6a30, dirt: 0.7 })),
  steward: () => civil('Your steward', { seed: 631, age: 0.92, whiskers: 'long', build: -0.4 }, cloth(0x6a5a44, { trim: 0x3a3026 }), 0x3a3026, [{ id: 'turban', tint: 0xb8a888 }]),
  boar: () => civil('Shahrbaraz', { seed: 641, age: 0.62, whiskers: 'full', build: 1.05, genes: { neck: 1.4, noseBulb: 1.2, jawWide: 1.2 } }, cloth(0x5a3a28, { dirt: 0.7 }), 0x33302a, []),
  boarking: () => civil('Shahrbaraz', { seed: 641, age: 0.66, whiskers: 'full', build: 1.05, genes: { neck: 1.4, noseBulb: 1.2, jawWide: 1.2 } }, silk(0x5a1638, 0xf0cf80, 0x1f3a58), 0x2a1a24, [], silk(0x7a1a1c, 0xe8c870, 0x2a1a24)),
  khosrow: () => civil('Khosrow', { seed: 647, age: 0.34, whiskers: 'royal', mane: 'bunch', build: 0.75, genes: { noseHook: 1.4, cheekFull: 1.2, lipFull: 0.8 } }, silk(0x4a1a4c, 0xf2d890, 0x1c4a5a), 0x5a1a2c, [], silk(0x1f3a6a, 0xeccf84, 0x6a1a24)),
  herald: () => civil('A herald', { seed: 653, age: 0.45, whiskers: 'trim', build: 0.2 }, silk(0x7a5a1c, 0xf0e2b8, 0x5a1a1c), 0x3a2a1c, []),
  rostam: () => ({ ...civil('Rostam', { seed: 659, age: 0.48, whiskers: 'full', mane: 'locks', build: 0.3, genes: { bags: 1.6 } }, silk(0x1c2c4a, 0xd8b860, 0x6a1c1a), 0x22262e, [{ id: 'mail', look: { tile: 'mail', tint: 0xb8b0a4, scale: 0.72 } }], cloth(0x4a4238, { trim: 0x6a5a3a, dirt: 0.6 })) }),
  wife: () => dame('A woman of the town', { folk: 'roman', seed: 701, age: 0.35 }, 0x46564a, 0xa8906a, 0x7a4c3e),
  widow: () => dame('An old woman', { folk: 'roman', seed: 709, age: 0.85 }, 0x2a2628, 0x4a4040, 0x1e1a1c),
  maid: () => dame('A girl with a jar', { folk: 'roman', seed: 719, age: 0.05 }, 0x7d6242, 0x5a2a24, 0xb8ad98),
  lady: () => dame('A lady of the court', { seed: 727, age: 0.3 }, 0x6a1f3a, 0xe0c078, 0x24423a, true),
  nurse: () => dame('An old nurse', { seed: 733, age: 0.8, build: 0.6 }, 0x5a5648, 0x8a7a50, 0xe0d6c0),
  farmer: () => dame('A farmer’s wife', { seed: 739, age: 0.45 }, 0x7a3a34, 0xc8a860, 0xc8b898),
  mobed: () => civil('A priest', { seed: 673, age: 0.7, whiskers: 'long', build: -0.2 }, cloth(0xd8d2c4, { trim: 0xe8e2d4, dirt: 0.08 }), 0xcfc8b8, [{ id: 'turban', tint: 0xe6e0d2 }], cloth(0xdcd6c8, { trim: 0xe8e2d4, dirt: 0.08 })),
  monk: () => civil('A monk', { folk: 'roman', seed: 677, age: 0.55, whiskers: 'long', build: -0.5 }, cloth(0x1e1a18, { dirt: 0.4 }), 0x1a1614, [], cloth(0x181412)),
  merchant: () => civil('A merchant', { folk: 'roman', seed: 683, age: 0.5, whiskers: 'trim', build: 0.7 }, silk(0x5a1a34, 0xe0c078, 0x24423a), 0x3a2a30, [], cloth(0x2a3a5a, { trim: 0xc8a050 })),
  gardener: () => civil('A gardener', { seed: 691, age: 0.66, whiskers: 'full', build: -0.2 }, cloth(0x6a6a44, { dirt: 0.8 }), 0x4a4030, [{ id: 'turban', tint: 0x9a7a4a }]),
  engineer: () => civil('The engineer', { seed: 661, age: 0.6, whiskers: 'trim', build: -0.3 }, cloth(0x8a7a56, { dirt: 0.9 }), 0x4a3c2c, [{ id: 'turban', tint: 0x7a6a4a }]),
};
/** A woman in her long robe and head-cloth. */
const dame = (name: string, person: Partial<Person>, robe: number, trim: number, veil: number, rich = false): Kit => { const k = KITS.goodwife; return { ...k, name, folk: person.folk, person: { ...k.person, ...person }, pieces: k.pieces.map((p) => (p.id === 'tunic' ? { ...p, look: rich ? { ...p.look!, tint: robe, tint2: trim, tint3: 0x1c3a4a, pattern: 't_roundel', patternScale: 0.17, trim, rough: 0.7 } : { ...p.look!, tint: robe, trim } } : p.id === 'veil' ? { ...p, look: { ...p.look!, tint: veil } } : p)) }; };
/** Anybody who stands about in a scene: one of these, or a man of the story in his usual dress. */
export const folk = (who: string): Kit => { const [k, n] = who.split(':'); return PEOPLE[k]?.() ?? (n !== undefined ? dressed(k, +n) : KITS.plain); };
export interface Part { /** From PEOPLE, or a man of the story in his usual dress. */ who: string; as?: string; x: number; z: number; /** Turned this way until somebody comes. */ yaw?: number; /** What he does while nobody is talking to him. */ does?: Mien; /** And while he speaks. */ says?: Mien; /** How far above the ground he is: on a throne, on a step. */ up?: number; /** Near enough to be spoken to, where that is not an arm's length. */ from?: number; /** Keeps to himself: does not turn round to look at you. */ busy?: boolean }
export interface Stage { place: PlaceId; ground?: Ground; reach?: [number, number]; sky?: Sky; at: [number, number, number]; cast: Part[]; /** Who the voice in the tale belongs to. */ voice?: number; /** To whom each answer is given, by its place in the list; the way out is a point on the ground. */ give?: Record<string, (number | [number, number])[]>; /** What the hero does as he gives it. */ deed?: Record<string, (Mien | undefined)[]>; /** The later pages that are played on the same ground. */ also?: string[]; /** What stands about, and what burns. */ props?: Prop[]; fires?: [number, number, number, number][] }
/** The upper end of the throne hall: from the edge of the great carpet to the lowest step. */
const UPPER: Pick<Stage, 'place' | 'ground' | 'reach'> = { place: 'vault', ground: { x: 9, z: 26.2, blocks: [[-9, 9, -11.5, 26.2, 2.4]] }, reach: [11.6, 28.5] };
const guards = (z: number, x = 3.4): Part[] => [{ who: 'guard:0', x: -x, z, yaw: Math.PI, does: 'fold', busy: true }, { who: 'guard:1', x, z, yaw: Math.PI, does: 'fold', busy: true }];
export const STAGES: Record<string, Stage> = {
  oath: { place: 'garden', sky: 'dusk', at: [0, 5.2, 0], voice: 2, cast: [{ who: 'kingsman', x: -2.3, z: -1.6, yaw: Math.PI + 0.35, does: 'fold', says: 'offer' }, { who: 'rebelsman', x: 2.4, z: -1.7, yaw: Math.PI - 0.35, does: 'belt', says: 'offer' }, { who: 'steward', x: 1.5, z: 3.4, yaw: 0.35, does: 'fold', says: 'talk' }], give: { oath: [0, 1] }, deed: { oath: ['offer', 'offer'] }, props: [['saddles', -3.9, -2.5, 0.5], ['saddles', 4.0, -2.6, -0.7], ['bench', 2.9, 3.6, 1.2], ['jug', 2.7, 2.7], ['rug1', 0, 1.4, 0, 0.9, [1, 1, 1], 0.02]] },
  khosrow: { ...UPPER, at: [0, -14, 0], voice: 0, also: ['khosrow_b', 'khosrow_c', 'khosrow_d'], cast: [{ who: 'khosrow', as: 'Khosrow', x: 0, z: -33.42, yaw: Math.PI, does: 'sit', says: 'sit', busy: true, up: 1.27, from: 9.6 }, { who: 'herald', as: 'the herald', x: 2.3, z: -25.3, yaw: Math.PI + 0.5, does: 'fold', says: 'fold' }, ...guards(-25.7, 4.4)], deed: { khosrow: ['talk', 'kneel'] }, props: [['stool', 0, -32.98, 0, 0.62, [1.3, 0.9, 0.4], 1.02], ['rug1', 0, -23.9, 0, 1.2, [1, 1, 1], 0.02], ['lampstand', 2.0, -26.0, 0, 1.2], ['lampstand', -2.0, -26.0, 0, 1.2], ['jar2', -6.3, -25.4, 0.4], ['harp', -5.6, -24.2, 0.9], ['cushions', -6.6, -23.6, 1.2]] },
  boar1: { place: 'shore', sky: 'dusk', at: [0.5, 7, 0], voice: 0, also: ['boar1b', 'boar1c'], cast: [{ who: 'boar', as: 'Shahrbaraz', x: -0.8, z: -0.35, yaw: -2.42, does: 'squat', says: 'squat', busy: true }, { who: 'rebel:0', as: 'one of his men', x: -4.4, z: -3.2, yaw: 2.2, does: 'fold' }, { who: 'rebel:2', as: 'one of his men', x: 4.8, z: -2.4, yaw: 4.2, does: 'belt' }], give: { boar1b: [0, 0], boar1c: [0, [0.5, 8]] }, deed: { boar1c: ['squat', undefined], boar1: ['squat', 'talk', 'talk'] }, fires: [[0, 0.06, 0.5, 0.42]], props: [['campfire', 0, 0.5], ['mat2', -1.5, -1.0, 0.7], ['bowls', -1.55, 0.35, 0.4], ['sacks', -2.6, -1.9, 0.5], ['sack_open', -1.9, -0.2, 1.1], ['awning', -2.4, -2.6, 0.35], ['cushions', -2.5, -2.7, 0.4, 0.8], ['saddles', 2.3, -1.2, -0.6], ['logs', 1.5, 0.9, 0.9], ['jar', -3.6, -1.4], ['shields', 3.7, -3.2, 0.3], ['campfire', 7.5, -6.5], ['leanto', 9.5, -9, -0.4], ['armsrack', -6.2, -4.4, 0.8], ['mat1', 1.6, 2.3, 0.2]] },
  boar2: { place: 'shore', sky: 'night', at: [0, 5, 0], voice: 0, also: ['boar2b', 'boar2c'], cast: [{ who: 'boar', as: 'Shahrbaraz', x: 0, z: -1.6, yaw: Math.PI, does: 'belt', says: 'talk' }, { who: 'rebel:0', as: 'a captain', x: -2.6, z: -0.6, yaw: 4.2, does: 'fold' }, { who: 'karin:0', as: 'a captain', x: -3.4, z: 1.2, yaw: 4.7, does: 'belt' }, { who: 'rebel:2', as: 'a captain', x: 2.7, z: -0.5, yaw: 2.1, does: 'fold' }, { who: 'karin:2', as: 'a captain', x: 3.5, z: 1.3, yaw: 1.6, does: 'belt' }], give: { boar2: [0, 0], boar2c: [0, [0, 8]] }, deed: { boar2: ['offer', 'fold'] }, fires: [[-1.9, 2.24, -2.6, 0.3], [1.9, 2.24, -2.6, 0.3]], props: [['torch', -1.9, -2.6], ['torch', 1.9, -2.6], ['rug1', 0, -0.2, 0, 1, [1, 1, 1], 0.055], ['divan', 0, -3.6, 0], ['chest', -3.1, -3.2, 0.4], ['table', 2.9, -3.1, -0.3], ['awning', 0, -3.4, 0, 1.35], ['sacks', -4.6, -2.2, 0.7], ['cushions', 4.6, -2.4, -0.5], ['jar2', -4.1, 0.2]] },
  boar3: { ...UPPER, at: [0, -15, 0], voice: 0, also: ['boar3b'], cast: [{ who: 'boarking', as: 'Shahrbaraz', x: 0, z: -25.2, yaw: Math.PI, does: 'squat', says: 'squat', busy: true }, ...guards(-24.4, 4.4)], give: { boar3b: [[0, -13]] }, deed: { boar3: ['talk', 'bow', 'talk'] }, props: [['cushions', -1.5, -25.7, 0.4], ['cushions', 1.6, -25.8, -0.6], ['cushions', 0.2, -26.2, 2.9, 0.8], ['cushions', -3.1, -24.3, 1.4], ['cushions', 3.0, -24.0, -1.6], ['bowls', 0.75, -24.7, 0.2], ['table', -2.4, -23.0, 1.2], ['rug1', 0, -24.4, 0, 1.3, [1, 1, 1], 0.02]] },
  rostam: { place: 'desert', sky: 'night', at: [0, 5.4, 0], voice: 0, also: ['rostam_b'], cast: [{ who: 'rostam', as: 'Rostam', x: 0, z: 0, yaw: Math.PI, does: 'squat', says: 'squat', busy: true }, { who: 'karin:1', as: 'his orderly', x: -3.8, z: -2.5, yaw: 2.4, does: 'fold' }], give: { rostam: [0, 0, [4.5, 3.5]] }, deed: { rostam: ['talk', 'offer', undefined] }, fires: [[1.35, 2.24, -0.9, 0.3]], props: [['torch', 1.35, -0.9], ['stool', 0.35, 0.75, 0.3, 1.1], ['mat1', 0, 0.3, 0.1], ['rolls', -1.3, -0.4, 0.6], ['awning', -0.2, -2.6, 0.1, 1.2], ['mat2', -1.4, -2.6, 0.2], ['mat2', 0.2, -2.7, -0.1], ['mat2', 1.7, -2.5, 0.1], ['waterskin', -1.0, 0.7], ['jar', 2.4, -1.8], ['bucket', 2.1, -1.2], ['shields', -3.4, -1.6, 0.6]] },
};
const HOME = Object.fromEntries(Object.entries(STAGES).flatMap(([id, q]) => [id, ...(q.also ?? [])].map((k) => [k, id])));
/** The ground on which this page is played, if it is played at all. */
export const stageOf = (id: string | null): string | null => (id && HOME[id]) || null;

/** He has left his helmet with the horses. */
export const atHome = (k: Kit): Kit => ({ ...k, pieces: [...k.pieces.filter((p) => !/helm|neckmail|aventail/.test(p.id)), ...(k.pieces.some((p) => p.id === 'beard') ? [] : [{ id: 'beard' }]), { id: 'hair' }] });
/** The ground and the people, for the engine. */
export function stagePlan(s: Saga, id: string): Plan {
  const q = STAGES[id], h = s.hero, men: Man[] = [{ name: 'you', kit: '', dress: atHome(family(h.name, s.house, h.harness.filter((p) => !/helm|aventail|shoulders|cuirass/.test(p)), s.livery)), weapon: 'dagger', team: 0, x: q.at[0], z: q.at[1], yaw: q.at[2], hurt: {}, blood: 1 }];
  for (const p of q.cast) { const [k, n] = p.who.split(':'); men.push({ name: p.as ?? '', kit: '', dress: PEOPLE[k]?.() ?? (n !== undefined ? dressed(k, +n) : KITS.plain), weapon: 'dagger', team: 0, x: p.x, z: p.z, yaw: p.yaw ?? Math.PI }); }
  return { mode: 'fight', tale: true, place: q.place, ground: q.ground, sight2: q.reach, sky: q.sky, away: q.place !== 'vault' || undefined, year: G.yearOf(s), men, props: q.props && { list: q.props, fires: q.fires }, opening: tale(id).title };
}
/** A page of prose, in breaths short enough to be read while looking at somebody. */
export function breaths(text: string, most = 170): string[] {
  const out: string[] = []; for (const par of text.split('\n')) { let now = '', open = false; for (const q of par.match(/[^.!?]+(?:[.!?]+[”’)]*|$)\s*/g) ?? []) { if (now && !open && (now + q).length > most) { out.push(now.trim()); now = ''; } now += q; open = (now.match(/“/g)?.length ?? 0) > (now.match(/”/g)?.length ?? 0); if (open && now.length > most * 1.25) { out.push(now.trim()); now = ''; } } if (now.trim()) out.push(now.trim()); } return out;
}
type Give = { say: string; note: string; k: number; ok: boolean; at: number | [number, number] };
const v3 = new THREE.Vector3();
export class Staged {
  over = false; private lines: { t: string; talk: boolean }[] = []; private n = -1; private left = 0; private gives: Give[] = []; private shown = ''; private act: { k: number; t: number } | null = null; private open = false; private quoted = false; private after = false; 
  readonly q: Stage; private box: HTMLElement; private spots: HTMLElement[] = [];
  constructor(private m: Match, private s: Saga, readonly id: string, host: HTMLElement, private cam: THREE.Camera, private keys: (code: string) => string, private on: { changed(): void; done(): void; page(): void }) {
    this.q = STAGES[id]; this.box = document.createElement('div'); this.box.id = 'tale'; this.box.innerHTML = '<p aria-live="polite"></p><ol></ol><small></small>'; host.append(this.box); document.body.classList.add('staged'); m.world.fighters.forEach((f, i) => f.as(i ? this.q.cast[i - 1].does ?? 'stand' : 'stand')); m.staged = this; this.page(true);
  }
  close() { if (this.over) return; this.over = true; this.box.remove(); for (const e of this.spots) e.remove(); document.body.classList.remove('staged'); this.m.staged = null; }
  /** A new page of the tale, in the same place. */
  private page(first: boolean) {
    const s = this.s, t = tale(s.scene!); this.after = false; this.say(word(t.text, s)); void first; const to = this.q.give?.[t.id];
    this.gives = t.picks.map((p, k) => ({ say: word(p.say, s), note: [p.because, p.note, p.need?.silver ? `${p.need.silver} silver; you have ${s.silver}` : '', p.risk !== undefined ? `It works ${p.risk > 0.45 ? 'about half the time' : 'more often than not'}` : ''].filter(Boolean).join('. '), k, ok: G.can(s, p), at: to?.[k] ?? this.q.voice ?? 0 })).filter((_, k) => G.fits(s, t.picks[k]));
    for (const e of this.spots) e.remove(); this.spots = this.places().map(() => { const e = document.createElement('i'); e.className = 'spot'; e.hidden = true; this.box.parentElement!.append(e); return e; });
  }
  private say(text: string) { this.lines = breaths(text).map((t) => { const talk = this.quoted || t.includes('“'); this.quoted = t.lastIndexOf('“') > t.lastIndexOf('”'); return { t, talk }; }); this.quoted = false; this.n = -1; this.next(); }
  private next() { this.n++; const l = this.lines[this.n], p = this.box.querySelector('p')!; if (!l) { this.left = 0; return; } p.textContent = l.t; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); this.left = 1.6 + l.t.length * 0.062; }
  /** Everything has been said that there is to say before an answer. */
  private get quiet() { return this.n >= this.lines.length - 1; }
  private places() { const seen = new Set<string>(); return this.gives.filter((g) => { const k = String(g.at); if (seen.has(k)) return false; seen.add(k); return true; }).map((g) => g.at); }
  private where(a: number | [number, number]): { x: number; z: number } { return typeof a === 'number' ? this.m.world.fighters[a + 1].pos : { x: a[0], z: a[1] }; }
  /** A key, while he is standing there. */
  key(code: string): boolean {
    if (this.over || this.act) return true; if (['KeyE', 'Enter', 'Space', 'cut'].includes(code)) { if (!this.quiet || this.after) { this.on.page(); this.skip(); } return true; }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (n) { const g = this.near()[+n[1] - 1]; if (g?.ok && this.open) { this.on.page(); this.give(g); } return true; } return false;
  }
  private skip() { if (!this.quiet) this.next(); else if (this.after) this.turn(); }
  private near(): Give[] { const me = this.m.me.pos, far = (g: Give) => { const p = this.where(g.at); return Math.hypot(p.x - me.x, p.z - me.z) - (typeof g.at === 'number' ? this.q.cast[g.at].from ?? 2.5 : 1.9); }; const l = this.gives.map((g) => ({ g, d: far(g) })).filter((q) => q.d < 0).sort((a, b) => a.d - b.d); return l.length ? this.gives.filter((g) => String(g.at) === String(l[0].g.at)) : []; }
  private give(g: Give) { this.last = typeof g.at === 'number' ? g.at : null; const d = this.q.deed?.[this.s.scene!]?.[g.k]; if (d) this.m.me.as(d); this.act = { k: g.k, t: d ? 1.6 : 0.35 }; }
  /** The answer has been heard, and this is what comes of it. */
  private turn() {
    const s = this.s; if (s.stage === 'tale' && stageOf(s.scene) === this.id) { this.m.me.as('stand'); this.page(false); return; } this.close(); this.on.done();
  }
  /** Whom the eye should look at, if he is near enough to be talked to: the one who may be answered, or the one who is speaking. */
  get facing(): Fighter | null { const w = this.m.world, me = this.m.me.pos, l = this.lines[this.n], near = (i: number, r: number) => { const f = w.fighters[i + 1]; return f && Math.hypot(f.pos.x - me.x, f.pos.z - me.z) < Math.max(r, (this.q.cast[i].from ?? 0) + 1.5) ? f : null; }; if (this.last !== null && (this.act || this.after)) return near(this.last, 4.5); const g = this.near()[0]; return typeof g?.at === 'number' ? near(g.at, 4) : l?.talk || this.quiet ? near(this.q.voice ?? 0, 3.6) : null; }
  /** Something is being done between them, or told about them both. */
  get both() { return !!this.act || (this.after && !this.lines[this.n]?.talk); }
  /** How far above the ground he sits. */
  get raised() { const f = this.facing; return f ? this.q.cast[this.m.world.fighters.indexOf(f) - 1]?.up ?? 0 : 0; }
  private last: number | null = null;
  /** What each of them does with himself, before the engine moves. */
  minds() {
    const w = this.m.world, me = w.fighters[0], l = this.lines[this.n], voice = this.q.voice ?? 0; w.fighters.forEach((f, i) => {
      if (!i) return; const p = this.q.cast[i - 1], d = Math.hypot(me.pos.x - f.pos.x, me.pos.z - f.pos.z), talks = !!l?.talk && i - 1 === voice && this.left > 0, faced = this.gives.some((g) => g.at === i - 1) && d < 4.5, look = !p.busy && (talks || faced || d < 2.6), yaw = look ? Math.atan2(-(me.pos.x - f.pos.x), -(me.pos.z - f.pos.z)) : p.yaw ?? 0;
      f.intent = idleIntent(yaw); f.as(talks ? p.says ?? 'talk' : faced && this.q.deed?.[this.s.scene!]?.[0] === 'offer' && this.quiet ? p.says ?? 'offer' : p.does ?? 'stand');
    }); const i = me.intent; i.attack = i.guard = i.thrust = i.kick = i.shove = i.grab = i.hurl = i.pot = i.swap = i.ride = i.finish = i.dodge = i.jump = i.feint = i.tend = i.pickup = false; if (this.act && this.act.t > 0) { i.moveX = i.moveZ = 0; }
    if ((i.moveX || i.moveZ) && me.mien?.act !== 'stand' && !this.act) me.as('stand');
  }
  frame(dt: number) {
    if (this.over) return; const near = this.near(), small = this.box.querySelector('small')!, ol = this.box.querySelector('ol')!;
    if (this.act) { if ((this.act.t -= dt) <= 0) { const k = this.act.k; this.act = null; G.answer(this.s, k); this.on.changed(); this.after = true; this.gives = []; for (const e of this.spots) e.hidden = true; this.say(this.s.stage === 'told' || this.s.told ? this.s.told : ''); if (!this.lines.length) this.turn(); } }
    else if (this.left > 0) { const l = this.lines[this.n]; /* Nobody speaks up for somebody who is still at the door. */ const v = this.where(this.q.voice ?? 0), far = Math.hypot(v.x - this.m.me.pos.x, v.z - this.m.me.pos.z) > Math.max(7.5, (this.q.cast[this.q.voice ?? 0].from ?? 0) + 3) && l?.talk; if (!far) this.left -= dt; if (this.left <= 0) { if (!this.quiet) this.next(); else if (this.after) { this.turn(); return; } } }
    this.open = this.quiet && !this.after && !this.act && near.length > 0; const key = this.open ? near.map((g) => g.k).join() + this.s.scene : ''; if (key !== this.shown) { this.shown = key; ol.replaceChildren(...(this.open ? near.map((g, i) => { const li = document.createElement('li'), b = document.createElement('b'), t = document.createElement('span'); b.textContent = this.keys(`Digit${i + 1}`); t.textContent = g.say; li.className = g.ok ? '' : 'no'; li.append(b, t); if (g.note) { const e = document.createElement('em'); e.textContent = g.note; li.append(e); } return li; }) : [])); }
    small.textContent = this.act || this.open ? '' : !this.quiet || this.after ? `${this.keys('KeyE')}: go on` : 'Go to somebody, and answer'; this.box.classList.toggle('asks', this.open);
    if (this.quiet && !this.after && !this.act) this.places().forEach((a, i) => { const e = this.spots[i], p = this.where(a); if (!e) return; const here = near.some((g) => String(g.at) === String(a)); v3.set(p.x, typeof a === 'number' ? (this.m.world.fighters[a + 1].rig.parts.head?.p.y ?? 1.6) + (this.q.cast[a].up ?? 0) + 0.36 : 0.9, p.z).project(this.cam); e.hidden = here || v3.z > 1 || Math.abs(v3.x) > 1.05; e.style.transform = `translate(${((0.5 + v3.x / 2) * innerWidth).toFixed(1)}px,${((0.5 - v3.y / 2) * innerHeight).toFixed(1)}px)`; }); else for (const e of this.spots) e.hidden = true;
  }
}
/** Which of them is speaking, for the ear. */
export const speaker = (st: Staged, m: Match): Fighter | null => m.world.fighters[(st.q.voice ?? 0) + 1] ?? null;
