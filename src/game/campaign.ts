// Between the story and the fight: turns the chosen place on the map into men on the ground, and what happened there back into the story.
import { rankOf } from './conquest';
import { standsFor } from './aimwords';
import { groundOf } from '../sim/grounds';
import type { World } from '../sim/world';
import type { Battle } from '../sim/battle';
import { apart, dressed, family, likeOf } from './likeness';
import type { Man, Outcome, Plan } from './match';
import { FOES } from './people';
import type { Gifts } from '../sim/fighter';
import * as G from './saga';
import { word, type Scene } from './scenes';
import type { Opponent, Report, Saga } from './saga';
import { huntOf, rideOut } from './hunt';
import { WEAPONS } from '../sim/weapons';

/** Weapons a man may keep at his belt on the day, the first he will reach for in front. */
function kitOut(s: Saga, ride: boolean) {
  const a = G.arms(s), all = [a.weapon, ...a.spare]; if (!ride || WEAPONS[a.weapon].bow) return { weapon: a.weapon, spare: a.spare, shield: s.hero.shield ?? undefined };
  // In the saddle a lance comes first; both hands are on it, so the shield stays with the baggage.
  return { weapon: 'lance', spare: all.filter((w) => w !== 'lance').slice(0, 2), shield: undefined };
}
/** Everybody in the scene the story has come to, where they stand and what they carry. */
/** The weather a day may have where the story does not say. No two houses ride out under the same sky. */
const DAYS_LIKE: Partial<Record<Scene['place'], (Scene['sky'])[]>> = {
  valley: [undefined, 'storm', 'mist', 'dusk', 'storm'], plain: [undefined, 'storm', 'dusk', 'dust', 'mist'], desert: [undefined, 'dust', 'dusk'], dara: ['storm', 'dusk'], gate: [undefined, 'dusk'], rampart: [undefined, 'dusk'], bridge: [undefined, 'storm', 'dusk', 'mist'], passage: [undefined, 'storm', 'dusk', 'mist'], shore: ['mist', 'storm', undefined, 'dusk'], garden: [undefined, 'storm', 'dusk'], yard: [undefined, 'dusk', 'storm'],
};
/** Where the words on the page already promise something else. */
const SAID: Record<string, Scene['sky']> = { ferryman: 'night', sappers: undefined, bowman: undefined, chains: undefined, boar: 'storm', runaways: undefined };
export function skyOf(q: Scene, s: Saga): Scene['sky'] {
  if (q.sky) return q.sky; if (q.id in SAID) return SAID[q.id]; const l = DAYS_LIKE[q.place]; if (!l) return undefined; let h = 7; for (const c of q.id + s.house + s.seed) h = (h * 33 + c.charCodeAt(0)) >>> 0; return l[(h >>> 7) % l.length];
}
export function planFor(s: Saga, ride: boolean): Plan {
  const q = G.sceneOf(s), h = s.hero, w = G.warOf(s), foes = G.opponents(s), mates = G.company(s), up = q.ride || ride, horse = h.horse ?? { coat: 0, bard: false }, many = foes.length > 1 || mates.length > 0;
  const armed = kitOut(s, up); if (q.hunt) { const own = [armed.weapon, ...armed.spare].filter((k) => k !== 'bow' && k !== 'lance' && k !== 'spear'); armed.weapon = 'bow'; armed.spare = ['spear', ...own.slice(0, 1)]; armed.shield = s.hero.shield ?? undefined; }
  const men: Man[] = [{ name: 'you', kit: '', dress: family(h.name, s.house, h.harness, s.livery), ...armed, gifts: G.gifts(s), hurt: h.hurt, blood: h.blood, team: 0, mount: up ? { coat: horse.coat, bard: horse.bard } : undefined }];
  const plain = new Set(['levy', 'bully', 'captain', 'arab', 'rebel']);
  const faces = apart(foes);
  foes.forEach((f, i) => men.push({ dress: dressed(f.id, faces[i]), name: foes.length === 1 && plain.has(f.id) ? `the ${f.title.split(' ')[0]}` : f.name, kit: f.kit, weapon: f.weapon, spare: f.spare, shield: f.shield, gifts: f.gifts, might: f.might, hurt: f.hurt, bot: f.bot, style: f.style, pots: f.pots, team: 1, mount: f.mount && { ...f.mount }, ...(many ? { x: (i - (foes.length - 1) / 2) * 2.3, z: -2.6 - 0.5 * (i % 2), yaw: Math.PI } : {}) }));
  mates.forEach((m, k) => { const f = FOES[m.foe]; men.push({ dress: dressed(m.foe, likeOf(m.foe, m.name)), name: m.name, kit: f.kit, weapon: f.weapon === 'lance' ? 'sasanian-sword' : f.weapon, spare: f.spare, shield: f.shield, bot: f.bot === 'knight' || f.bot === 'horsebow' ? 'swordsman' : f.bot, might: f.might, style: f.style, team: 0, x: k ? -1.7 : 1.7, z: 3.2, yaw: 0 }); });
  if (w) { const me = men[0], n = w.from.wide ?? 99; me.x = w.from.x; me.z = w.from.z; me.yaw = 0; mates.forEach((_, k) => { const m = men[1 + foes.length + k]; m.x = w.from.x + (k ? -1 : 1) * (n < 9 ? 1.5 : 2.2); m.z = w.from.z + 1.2; }); }
  else if (up) { const z = Math.min(26, groundOf(q.place).z - 6); men[0].x = 0; men[0].z = z; men[0].yaw = 0; for (let i = 1; i <= foes.length; i++) { men[i].x = 2 + (i - 1) * 3; men[i].z = -z; men[i].yaw = Math.PI; } }
  else if (many) { men[0].x = mates.length ? -0.2 : 0; men[0].z = 2.4; men[0].yaw = 0; }
  const said = q.says && !w ? `“${word(q.says, s)}”` : w || q.hunt ? q.title : undefined;
  return { mode: 'fight', hunt: q.hunt, touch: q.touch, ...(q.touch ? { ground: up ? { x: 9, z: 40 } : { x: 6.6, z: 6.6 }, sight2: (up ? [9.2, 42] : [6.7, 6.7]) as [number, number] } : {}), place: q.place, sky: q.touch ? q.sky : skyOf(q, s), year: w ? G.fought(q) : G.yearOf(s), away: q.id !== 'queens' || undefined, gap: 4.4, men, opening: said, sight: h.boons.jamshid || undefined, props: w && standsFor(w) ? { list: standsFor(w)! } : undefined, pots: s.pots + ([w?.goal, ...(w?.then ?? []).map((q) => q.goal)].some((g) => g?.kind === 'burn') ? 2 : 0), linen: G.dressings(s), battle: w ? { leads: rankOf(s) >= G.LEADS || undefined, goal: w.goal, squads: w.squads, beasts: w.beasts, engines: w.engines, perches: w.perches, near: w.near, then: w.then } : undefined };
}
/** What there is to tell when the dust has settled. */
export function reportOf(s: Saga, plan: Plan, world: World, battle: Battle | null, o: Outcome & { bag?: Report['hunt'] }, toll: Pick<Report, 'wounds' | 'blood' | 'maimed'>, name: (i: number) => string): Report {
  const foes = G.opponents(s).length, mates = G.company(s), w = G.warOf(s), me = world.fighters[0], man = (k: number) => world.fighters[1 + foes + k], down = (i: number) => !world.fighters[i].alive;
  const felled = (battle?.felled ?? 0) + (battle ? 0 : Array.from({ length: foes }, (_, i) => i + 1).filter(down).length), ride = !!plan.men[0].mount, horse = ride ? world.horses[0] : null;
  return {
    hunt: o.bag, won: o.won, yielded: o.yielded && o.won && foes > 0, spared: o.spared, how: o.how, by: o.by >= 1 && o.by <= foes ? o.by - 1 : foes ? 0 : -1, byName: o.won || o.bag ? undefined : name(o.by), byKind: o.won ? undefined : battle?.kind(o.by) ?? undefined, ...toll, felled, theirs: foes ? { ...world.fighters[Math.max(1, Math.min(foes, o.by))]?.wounds } : undefined,
    dead: mates.filter((_, k) => !man(k).alive).map((m) => m.id), sore: mates.filter((_, k) => man(k).alive && !man(k).able).map((m) => m.id), left: w && battle ? w.own.map((q) => battle.left(q.i)) : undefined,
    folk: battle && w?.squads.some((q) => q.kind === 'townsman') ? battle.folk : undefined, lostHorse: ride && !!s.hero.horse && !!horse?.dead, pots: me.pots, linen: me.linen,
  };
}
/** A hunt by itself. */
export function chase(id: string, seed: number): Plan { const s = G.newSaga(seed, 'none'), h = huntOf(id)!; G.roam.setOut(s, 603); s.roam!.at = s.roam!.from = h.towns[0]; s.roam!.hosts = []; s.stage = 'town'; s.hero.shield = 'shield'; s.hero.harness = [...G.FIRST_HARNESS]; s.hero.horse = { coat: 0, bard: false, name: 'Shabdiz' }; rideOut(s); return planFor(s, true); }
/** A fight from the story by itself, for anyone who wants only that. */
export function single(id: string, hard: number, seed: number, weapon: string, shield: string): { s: Saga; foes: Opponent[] } {
  const s = G.newSaga(seed, 'burzen', 0, undefined, weapon), q = G.sceneById(id); s.oath = q.when && !q.when({ ...s, oath: 'king' }) ? 'rebel' : 'king'; s.act = q.acts[0] ?? (G.fought(q) < 602 ? 0 : G.fought(q) < 629 ? 1 : G.fought(q) < 633 ? 2 : 3); s.scene = id; s.stage = 'ready'; s.men = {}; s.hero.shield = shield || null; s.hero.harness = [...G.FIRST_HARNESS, 'cuirass', 'vambraces', 'greaves']; if (q.war) s.hero.harness.push('shoulders', 'aventail'); s.hero.spare = weapon === 'sasanian-sword' ? ['mace'] : ['sasanian-sword']; s.pots = s.act ? 2 : 0; s.linen = 3 - hard; s.hero.horse = { coat: 0, bard: true, name: 'Shabdiz' }; return { s, foes: G.opponents(s) };
}

/** A knight has trained since he was seven and the men on the road have not. How much that is worth, by how hard the player wants it: 0 gentle, 1 fair, 2 merciless. Against many he is also allowed some luck. */
export function seasoned<P extends { men: { gifts?: Partial<Gifts>; team?: number }[]; battle?: unknown }>(p: P, level: number): P {
  const many = !!p.battle || p.men.filter((m, i) => i && m.team !== 0).length > 1, k = (many ? [1.8, 1.5, 1.08] : [1.6, 1.28, 1])[level], g = p.men[0].gifts ?? {}, up = (v = 1, by = k) => v * by, luck = [many ? 3 : 1, many ? 2 : 0, 0][level];
  return { ...p, men: [{ ...p.men[0], gifts: { ...g, skin: up(g.skin), coat: up(g.coat), clot: up(g.clot), poise: up(g.poise, 1 + (k - 1) * 0.6), breath: up(g.breath, 1 + (k - 1) * 0.5), luck } }, ...p.men.slice(1)] };
}
