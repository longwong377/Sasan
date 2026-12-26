// Man against man: one duel after another, each harder, wounds and all, with a gift chosen between them. How far is the only question.
import { makeRng } from '../sim/rng';
import type { Gifts } from '../sim/fighter';
import type { PartName } from '../sim/rig';
import { dressed, family, likeOf, portrait } from './likeness';
import { BOONS, boon } from './legends';
import type { Match, Plan } from './match';
import { FOES } from './people';
import type { PlaceId } from './place';
import { ARMOUR_NAMES, FIRST_HARNESS } from './saga';

export interface Offer { kind: 'dream' | 'armour' | 'rest' | 'linen'; id: string }
export interface Run {
  v: 1; seed: number; /** Set when this is the line everybody meets on that day. */ day?: string; weapon: string; shield: string; /** Men beaten so far. */ n: number;
  boons: Record<string, number>; harness: string[]; linen: number; hurt: Partial<Record<PartName, number>>; blood: number;
  stage: 'ready' | 'choose' | 'over'; offers: Offer[]; /** How it ended. */ end?: string;
}
export interface Best { n: number; weapon: string; day?: string }

/** Who may stand where in the line. The tenth is always the same man. */
const TIERS: string[][] = [
  ['levy', 'forager', 'bully'], ['bully', 'arab', 'forager'], ['daylamite', 'roman', 'arab', 'archer'], ['rebel', 'roman', 'daylamite'], ['hephthalite', 'karin', 'mubariz'],
  ['guard', 'mubariz', 'karin'], ['mihran', 'mahoe', 'scholarios'], ['hephthalite', 'guard', 'karin'], ['captain', 'tarkhan', 'chobin', 'amir'], ['hazarmard'],
];
const AFTER = ['captain', 'tarkhan', 'chobin', 'amir', 'mihran', 'scholarios', 'mahoe', 'guard', 'mubariz', 'hazarmard'];
const FIELDS: [PlaceId, Plan['sky'][]][] = [['yard', [undefined, 'dusk']], ['garden', [undefined, 'dusk']], ['temple', [undefined]], ['valley', [undefined, 'storm', 'mist', 'dusk']], ['desert', [undefined, 'dust', 'dusk']], ['passage', [undefined, 'mist']], ['shore', ['mist', 'dusk']], ['vault', [undefined]], ['plain', [undefined, 'dusk']], ['ctesiphon', [undefined, 'dusk']], ['tombs', [undefined]], ['grotto', [undefined]], ['lake', [undefined, 'dusk']], ['polis', [undefined, 'dusk']]];
const at = (r: Run, salt: number) => makeRng((r.seed * 7919 + salt * 104729) >>> 0), one = <T>(l: T[], g: () => number) => l[Math.floor(g() * l.length) % l.length];

/** The number everyone gets on the same day. */
export const daySeed = (day: string) => { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h % 1000000; };
export const newRun = (seed: number, weapon: string, shield: string, day?: string): Run => ({ v: 1, seed, day, weapon, shield: ['bow'].includes(weapon) ? '' : shield, n: 0, boons: {}, harness: [...FIRST_HARNESS], linen: 1, hurt: {}, blood: 1, stage: 'ready', offers: [] });
export function loadRun(t: string | null): Run | null { try { const r = JSON.parse(t ?? 'null') as Run | null; return r && r.v === 1 && Array.isArray(r.offers) && r.harness?.length && r.boons && Object.keys(r.boons).every((b) => BOONS.some((q) => q.id === b)) ? r : null; } catch { return null; } }

/** The n-th man, and where he waits. Never the same sort of man twice running. */
export function nth(r: Run, n = r.n): { id: string; name: string; face: number; place: PlaceId; sky: Plan['sky'] } {
  let last = '', field = ''; for (let i = 0; ; i++) {
    const g = at(r, i + 1), pool = (TIERS[i] ?? ((i + 1) % 10 === 0 ? ['hazarmard'] : AFTER.slice(0, 9))).filter((q) => q !== last), id = one(pool, g), name = one(FOES[id].names, g), f = one(FIELDS.filter((q) => q[0] !== field), g), sky = one(f[1], g);
    if (i === n) return { id, name, face: likeOf(id, name), place: i % 10 === 9 ? 'vault' : f[0], sky: i % 10 === 9 ? undefined : sky }; last = id; field = f[0];
  }
}
/** The seen dreams, added up. */
export function giftsOf(r: Run): Partial<Gifts> {
  const g: Gifts = { wind: 1, breath: 1, clot: 1, skin: 1, coat: 1, edge: 1, crush: 1, poise: 1, grip: 1, cast: 1, quick: 1, dread: 1 + Math.min(0.3, 0.02 * r.n), ward: 0, luck: 0, arrows: 24, way: { ...r.boons } };
  for (const [id, k] of Object.entries(r.boons)) if (k > 0) boon(id).give(g, k); return g;
}
export function linePlan(r: Run): Plan {
  const w = nth(r), f = FOES[w.id], past = Math.max(0, r.n - 9), tough = 1 + 0.05 * past, cast = r.boons.arash && r.weapon !== 'spear', own = r.weapon === 'sasanian-sword' ? ['mace'] : ['sasanian-sword'];
  return { mode: 'fight', place: w.place, sky: w.sky, away: true, gap: 4.4, opening: `${w.name}. The ${ORDER(r.n)} man`, sight: r.boons.jamshid || undefined, linen: r.linen, men: [
    { name: 'you', kit: '', dress: family('Burzen', 'the line', r.harness), weapon: cast ? 'spear' : r.weapon, spare: cast ? [r.weapon, ...own].slice(0, 2) : own, shield: r.shield || undefined, gifts: giftsOf(r), hurt: { ...r.hurt }, blood: r.blood, team: 0 },
    { name: w.name, kit: f.kit, dress: dressed(w.id, w.face), weapon: f.weapon, spare: f.spare, shield: f.shield, bot: past && f.bot !== 'archer' ? 'master' : f.bot, style: f.style, might: (f.might ?? 1) * (1 + 0.02 * past), gifts: { ...f.gifts, skin: (f.gifts?.skin ?? 1) * tough, poise: (f.gifts?.poise ?? 1) * tough }, team: 1 }] };
}
const SMALL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
export const ORDER = (n: number) => SMALL[n] ?? `${n + 1}${['th', 'st', 'nd', 'rd'][(n + 1) % 10 < 4 && Math.floor((n + 1) / 10) % 10 !== 1 ? (n + 1) % 10 : 0]}`;

/** A man is down. What you bring away, and what you may choose. */
export function beat(r: Run, toll: ReturnType<Match['toll']>, linen: number): Run {
  const s: Run = { ...r, n: r.n + 1, hurt: { ...toll.wounds }, blood: toll.blood, linen, offers: [], stage: 'choose' };
  if (toll.maimed) return { ...s, stage: 'over', end: `You won, and it cost you ${toll.maimed.replace(/^his /, 'your ')}. Nobody is asked to stand in the line after that.` };
  mend(s, 0.7, 0.3); const g = at(r, 500 + s.n), open = BOONS.filter((b) => (s.boons[b.id] ?? 0) < b.max), known = open.filter((b) => s.boons[b.id]), had = new Set<string>();
  for (let i = 0; i < 2; i++) { const from = (g() < 0.35 ? known : open).filter((b) => !had.has(b.id)), b = one(from.length ? from : open.filter((q) => !had.has(q.id)), g); if (b) { had.add(b.id); s.offers.push({ kind: 'dream', id: b.id }); } }
  const pain = Object.values(s.hurt).reduce<number>((a, b) => a + (b ?? 0), 0), wear = Object.keys(ARMOUR_NAMES).filter((p) => !s.harness.includes(p)), piece = one(wear, g);
  s.offers.push(pain > 0.45 || s.blood < 0.8 ? { kind: 'rest', id: 'rest' } : piece ? { kind: 'armour', id: piece } : { kind: 'linen', id: 'linen' }); return s;
}
function mend(r: Run, keep: number, blood: number) { for (const [p, w] of Object.entries(r.hurt) as [PartName, number][]) { const v = Math.min(0.9, w) * keep; if (v < 0.05) delete r.hurt[p]; else r.hurt[p] = v; } r.blood = Math.min(1, r.blood + blood); }
export function take(r: Run, k: number): Run {
  const o = r.offers[k]; if (r.stage !== 'choose' || !o) return r; const s: Run = { ...r, boons: { ...r.boons }, harness: [...r.harness], hurt: { ...r.hurt }, offers: [], stage: 'ready' };
  if (o.kind === 'dream') s.boons[o.id] = (s.boons[o.id] ?? 0) + 1; else if (o.kind === 'armour') s.harness.push(o.id); else if (o.kind === 'rest') { mend(s, 0.15, 1); s.linen++; } else s.linen += 2; return s;
}
/** What an offer is called, what it does, and its picture. */
export function tell(r: Run, o: Offer): { name: string; text: string; way?: string; art: string } {
  if (o.kind === 'dream') { const b = boon(o.id), k = (r.boons[o.id] ?? 0) + 1; return { name: b.name + (k > 1 ? ', again' : ''), text: b.effect(k), way: k === 1 ? b.way : undefined, art: `d_${o.id}` }; }
  if (o.kind === 'armour') return { name: ARMOUR_NAMES[o.id][0], text: ARMOUR_NAMES[o.id][1], art: 'd_e_smith' };
  return o.kind === 'rest' ? { name: 'A night’s rest', text: 'Your wounds close, and there is a dressing over for tomorrow.', art: 'd_e_physician' } : { name: 'Clean linen', text: 'Two dressings for your belt.', art: 'd_e_physician' };
}
/** Keeps the ten best, longest first. */
export const record = (l: Best[], r: Run): Best[] => (r.n ? [...l, { n: r.n, weapon: r.weapon, day: r.day }].sort((a, b) => b.n - a.n).slice(0, 10) : l);
export const faceOf = (r: Run) => { const w = nth(r); return { ...w, title: FOES[w.id].title, about: FOES[w.id].about, art: `d_${portrait(w.id, w.face)}` }; };
