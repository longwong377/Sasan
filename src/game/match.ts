// One fight from first step to last breath: runs the engine, the opponents' minds and every reaction to them.
import { DT, World } from '../sim/world';
import { Swordsman, type Mind } from '../sim/ai';
import { makeMind, type BotName } from '../sim/bout';
import { Dummy } from '../sim/dummy';
import { groundOf } from '../sim/grounds';
import { FINISH_TIME, type Fighter } from '../sim/fighter';
import { Measure } from '../sim/measure';
import { makeRng } from '../sim/rng';
import { idleIntent, type SimEvent } from '../sim/types';
import { Watch } from './deeds';
import { lessonOf, pairOf } from '../sim/schools';
import { boon, DUOS } from './legends';
import type { Eye } from './camera';
import type { Hud } from './hud';
import type { Input } from './input';
import type { Gifts, Style } from '../sim/fighter';
import type { PartName } from '../sim/rig';
import { KITS, mixed, variant, variants, type Kit } from './kits';
import type { PlaceId, Sky } from './place';
import type { Theme } from './music';
import type { Prop } from './dressing';
import type { Sound, Tongue } from './audio';
import * as THREE from 'three/webgpu';
import { type Arm, Battle, type BattlePlan, type Order, type Shout } from '../sim/battle';
import { buttonName } from './pad';
import { KINDS } from '../sim/ranks';
import type { Ground } from '../sim/grounds';
import { Game } from '../sim/game';
import { BEASTS, clean, lay, listed, total, type Bag, type HuntPlan } from './hunt';
import { Elephant } from '../sim/elephant';
import { gore, type View } from './view';
import { barOf, doneOf, partOf, taskOf } from './aimwords';
import { cap, describe, describeClash, hands } from './words';

export interface Man { name: string; /** Naphtha at his belt. */ pots?: number; mount?: { coat: number; bard: boolean }; kit: string; /** Worn instead of a named kit. */ dress?: Kit; spare?: string[]; shield?: string; gifts?: Partial<Gifts>; hurt?: Partial<Record<PartName, number>>; blood?: number; weapon: string; bot?: BotName; style?: Style; might?: number; team?: number; x?: number; z?: number; yaw?: number }
export interface Plan { mode: 'demo' | 'drill' | 'fight'; /** Bound edges, and so many touches. */ touch?: number; /** Nobody moves: a portrait. */ still?: boolean; /** Nobody fights: a scene that is walked through. */ tale?: boolean; /** What is played while he walks. */ tune?: Theme; /** What stands there for this scene only, and what burns. */ props?: { list: Prop[]; fires?: [number, number, number, number][] }; place: PlaceId; /** Other bounds than the place has for a fight, for the men and for the eye. */ ground?: Ground; sight2?: [number, number]; /** The weather. */ sky?: Sky; /** Far from the capital, whose palace does not stand on the skyline here. */ away?: boolean; men: Man[]; gap?: number; opening?: string; year?: number; /** Time slows by this much when a foe strikes at you. */  sight?: number; /** Pots of naphtha you carry. */ pots?: number; /** Dressings you carry. */ linen?: number; /** Whole ranks of men on either side. */ battle?: BattlePlan; /** Beasts, and nobody else. */ hunt?: HuntPlan }
export interface Outcome { won: boolean; /** Which man ended it: the last to fall, or your killer. */ by: number; how: string; yielded: boolean; spared: boolean; time: number; bag?: Bag }
export interface Tools { view: View; sound: Sound; hud: Hud; eye: Eye; input: Input; slow: () => boolean; /** The player's own choice of pace. */ speed?: () => number }
const POWER = { graze: 0.1, cut: 0.35, deep: 0.7, ruined: 1, fatal: 1.2 };

const tongueOf = (k: string): Tongue => (/roman|skout|legion|emperor|akrit|exc/i.test(k) ? 'roman' : /arab|amir|mubariz|bedu|camel/i.test(k) ? 'arab' : 'persian');
export class Match {
  over = 0; won = false; yielded = false; how = ''; dummy: Dummy | null = null; /** Time runs at this share while somebody is being shown the ropes. */ ease = 1; /** Nobody strikes yet: the place is being shown. */ hold = false; measure: Measure | null = null; pace = 1; tiring = false; private acc = 0; private rate = 1; private slowT = 0; private last: Fighter | null = null; private spared = false;
  simMs = 0; steps = 0; onEnd: (o: Outcome) => void = () => {};
  /** The mind behind one of them. */ mind(i: number) { const m = this.minds[i]; return m instanceof Swordsman ? m : null; }
  private constructor(readonly plan: Plan, readonly world: World, private minds: (Mind | null)[], private t: Tools) { t.sound.woman = (i) => this.name(i).startsWith('a woman'); }

  static async start(plan: Plan, seed: number, t: Tools): Promise<Match> {
    const kits = plan.men.map((m) => m.dress ?? KITS[m.kit]);
    const world = await World.create(plan.men.map((m, i) => ({ name: m.name, weapon: m.weapon, armour: kits[i].pieces.map((p) => p.id), spare: m.spare, shield: m.shield, gifts: m.gifts, hurt: m.hurt, blood: m.blood, team: m.team, might: m.might, style: m.style, x: m.x, z: m.z, yaw: m.yaw, mount: m.mount })), plan.gap ?? 4.4, plan.ground ?? plan.place), battle = plan.battle ? new Battle(world, plan.battle, (k, kind, seed) => mixed(KITS[k], kind, variant(kind, seed)).pieces.map((p) => p.id), seed) : null, ranks = plan.battle?.squads.map((q) => KINDS[q.kind]) ?? [];
    await Promise.all([t.view.enter(plan.place, plan.sky, plan.away, plan.props), t.view.prepare([...kits, ...ranks.flatMap((k) => Array.from({ length: variants(k.id) }, (_, i) => mixed(KITS[k.kit], k.id, i))), ...(plan.battle?.squads.flatMap((q) => (q.chief?.kit ? [KITS[q.chief.kit]] : [])) ?? [])], [...ranks.flatMap((k) => [k.weapon, ...(k.spare ?? []), ...(k.shield ? [k.shield] : [])]), ...(plan.battle?.squads.flatMap((q) => [q.chief?.weapon, q.chief?.shield].filter((x) => x) as string[]) ?? []), ...world.weapons.map((w) => w.def.id), ...plan.men.flatMap((m) => [...(m.spare ?? []), ...(m.shield ? [m.shield] : [])])], plan.men.some((m) => m.mount) || ranks.some((k) => k.mount), !!plan.battle?.beasts?.length, plan.hunt ? [...plan.hunt.let.map((q) => q[0]), 'hound'] : [])]); if (plan.hunt) { for (const b of lay(plan.hunt, makeRng(seed + 5), { x: plan.men[0].x ?? 0, z: plan.men[0].z ?? 0 })) world.wild(b.kind, b.x, b.z, b.yaw); world.calm = true; } world.mild = !gore.on;
    const minds = plan.men.map((m, i) => (plan.still || plan.tale || (i === 0 && plan.mode !== 'demo') ? null : makeMind(m.bot ?? 'swordsman', seed * 7 + i + 1))), m = new Match(plan, world, minds, t);
    if (plan.mode === 'drill') { m.dummy = new Dummy(makeRng(seed)); minds[1] = m.dummy; m.measure = new Measure(world); for (const f of world.fighters) f.safe = f.tireless = true; }
    if (plan.mode !== 'demo') world.fighters[0].auto = false; m.battle = battle; if (plan.tale) for (const f of world.fighters) { if (f.weapon) { world.scrap(f.weapon); f.weapon = null; } f.safe = f.tireless = true; } else if (plan.touch) for (const f of world.fighters) f.safe = true; else if (plan.mode === 'fight' && !plan.hunt) m.watch = new Watch(world.fighters); t.input.orders = !!battle; plan.men.forEach((q, i) => { world.fighters[i].linen = i ? 0 : plan.linen ?? 1; world.fighters[i].pots = q.pots ?? (i ? 0 : plan.pots ?? 0); }); t.view.burns = !!(plan.pots || plan.battle?.engines?.length || [plan.battle?.goal, ...(plan.battle?.then ?? []).map((q) => q.goal)].some((g) => g?.kind === 'burn') || plan.men.some((m) => m.pots)); await t.view.populate(world, kits); if (plan.hunt) { const g = groundOf(plan.ground ?? plan.place); t.view.fence(g.x, g.z); } if (battle) { const lay = await t.view.muster(battle, KITS); await t.view.populate2(lay); } if (plan.touch) { const g = groundOf(plan.ground ?? plan.place); await t.view.watch(world.fighters[0], { x: g.x, z: g.z, ridden: !!plan.men[0].mount }); await t.view.populate2(() => {}); } { const r = plan.sight2 ?? t.view.place.look.reach; t.eye.reach = typeof r === 'number' ? [r, r] : r; } t.input.reset(plan.men[0].yaw ?? 0); t.eye.reset(plan.men[0].yaw ?? 0); t.eye.battle = battle; t.hud.clear(); if (plan.touch) t.hud.field(0, 0, 0, 'Touches'); else t.hud.field(1, plan.battle || plan.hunt ? 1 : -1, 0, plan.hunt ? 'Still running' : undefined); if (plan.hunt) m.bag = { down: {}, need: plan.hunt.need, shots: 0, far: 0 }; t.input.others = () => world.here; return m;
  }
  /** Touches, yours and his, in a bout with bound edges. */ readonly score: [number, number] = [0, 0]; private rung = -1;
  private touch(e: Extract<SimEvent, { type: 'hit' }>) {
    const to = this.plan.touch, { hud, sound } = this.t; if (!to || this.over || e.severity === 'graze' || this.world.time < this.rung + 0.7) return; const his = e.attacker === 0 ? 0 : 1; if ((e.victim === 0) !== !!his) return;
    this.rung = this.world.time; const n = e.severity === 'fatal' || e.severity === 'ruined' ? 2 : 1, s = this.score; s[his] = Math.min(to, s[his] + n); sound.horn(!his); if (this.t.view.crowd) this.t.view.crowd.stir = n > 1 ? 1 : 0.72; sound.roar([{ x: 7, y: 1.6, z: -5 }, { x: -7, y: 1.6, z: 4 }, { x: 2, y: 1.6, z: 8 }].slice(0, n + 1)); hud.call(`${s[0]} : ${s[1]}`, 1500, his ? (n > 1 ? 'Two to him. That would have killed you' : 'A touch to him') : n > 1 ? 'Two to you. That would have killed him' : 'A touch to you');
    hud.field(s[0] / to, s[1] / to, 0, 'Touches'); if (s[his] >= to) { this.end(!his, `${to} touches`, false, this.world.fighters[1]); hud.call(his ? 'The bout is his' : 'The bout is yours', 3600, `${s[0]} : ${s[1]}`); sound.roar([{ x: 9, y: 1.5, z: 3 }, { x: -9, y: 1.5, z: -2 }]); }
  }
  /** What has been brought down so far, in a hunt. */ bag: Bag | null = null; private light = 0; private shot = new Map<number, number>();
  private hunt(dt: number) {
    const b = this.bag!, h = this.plan.hunt!, w = this.world, me = this.me, { hud, sound } = this.t; if (this.hold) { w.calm = true; return; } w.calm = false; if (this.over) { hud.mark(null, this.t.view.camera); return; } const was = this.light; this.light += dt; const left = h.secs - this.light, n = total(b);
    hud.task(h.task); hud.field(Math.max(0, left / h.secs), Math.max(0, 1 - n / h.need), n, 'Still running'); if (was < h.secs - 30 && left <= 30) { hud.call('The light is going', 2600); sound.horn(false); }
    const near = w.beasts.filter((g) => !g.dead && g.kind !== 'hound').map((g) => ({ g, d: Math.hypot(g.p.x - me.pos.x, g.p.z - me.pos.z) })).sort((p, q) => p.d - q.d)[0]; hud.mark(near && near.d > 12 ? { x: near.g.p.x, y: near.g.p.y + near.g.k.at[0].y * 0.9, z: near.g.p.z, far: near.d } : null, this.t.view.camera);
    if (n >= h.need || left <= 0 || !near) { const all = n >= h.need; this.end(true, listed(b), false, me); hud.task(''); sound.horn(all); hud.call(all ? 'That is all of them' : 'It is too dark to see', 4200, all && clean(b) ? `${b.shots} ${b.shots === 1 ? 'arrow' : 'arrows'}. They will not believe it` : ''); }
  }
  private struckBeast(g: Game, e: Extract<SimEvent, { type: 'beast' }>) {
    const { hud, eye, sound } = this.t, d = Math.hypot(g.p.x - this.me.pos.x, g.p.z - this.me.pos.z), it = BEASTS[g.kind].one; if (!e.dead) { sound.flesh(e.pos, Math.min(1, 0.3 + e.harm), 'stab'); if (e.by === 0) { this.shot.set(g.id, d); eye.jolt(0.25); if (e.harm > 0.12) sound.wild(g.kind, e.pos, 'struck'); hud.say({ tone: 'good', text: e.harm > 0.45 ? `The ${it} has it behind the shoulder` : g.last === 'head' ? `You hit the ${it} in the head` : typeof g.last === 'number' ? `You hit the ${it} in the leg` : `You hit the ${it}`, detail: e.harm > 0.45 ? 'It is running on what it has left.' : g.kind === 'boar' ? 'He knows who it was.' : g.kind === 'lion' ? 'It has made up its mind.' : 'Behind the shoulder, if you can.' }); } return; }
    sound.wild(g.kind, e.pos, 'struck'); setTimeout(() => sound.thud(e.pos, 0.9), 450); const b = this.bag; if (g.kind === 'hound') { hud.say({ tone: 'bad', text: 'One of the hounds is dead', detail: '' }); return; } if (!b || this.over) return; b.down[g.kind] = (b.down[g.kind] ?? 0) + 1; const far = this.shot.get(g.id) ?? 0; if (g.hits) b.far = Math.max(b.far, far); if (d < 16) this.slowly(0.3, 0.4, 0.1); hud.call(`${cap(it)} down`, 1800, !g.hits ? 'The hounds had it' : g.hits === 1 ? `One blow${far > 12 ? `, at ${Math.round(far)} metres` : ''}` : far > 20 ? `${Math.round(far)} metres` : '');
  }
  /** Who directs a scene that is not a fight. */ staged: { minds(): void } | null = null;
  battle: Battle | null = null; private beat = 0; private stage = 0; /** Someone else who wants to know. */ heard: ((e: SimEvent) => void) | null = null;
  /** An order to the men who follow you. */
  /** A horse coming at you is the one thing on a field you must not meet standing still. */
  private warned = -9;
  private riders() {
    const me = this.me, w = this.world; if (me.mount || !me.able || w.time < this.warned + 3.5) return;
    const due = (x: number, z: number, h: number, v: number) => { const dx = me.pos.x - x, dz = me.pos.z - z, d = Math.hypot(dx, dz); return v > 3.8 && d > 3 && d < v * 1.9 && (-Math.sin(h) * dx - Math.cos(h) * dz) / d > 0.94; };
    if (w.horses.some((h) => !h.dead && h.rider > 0 && w.fighters[h.rider]?.team === 1 && due(h.p.x, h.p.z, h.heading, h.speed)) || this.battle!.men.some((s) => s.team === 1 && s.k.mount && !s.f && s.st !== 'down' && s.st !== 'gone' && s.st !== 'flee' && due(s.x, s.z, s.yaw, s.v))) {
      this.warned = w.time; if (!this.demo) { this.t.hud.call('A rider! Spring aside', 1100); this.t.sound.effort(me.pos, 1, 1); }
    }
  }
  /** At whom he is shouting. */ private who: Arm = 'all';
  whom() { const b = this.battle; if (!b || this.over) return; const l: Arm[] = ['all', ...b.arms()], n = l.length < 3 ? 'all' : l[(l.indexOf(this.who) + 1) % l.length]; this.who = n; this.t.sound.shout(this.me.pos, 0, 'persian', 1.1); this.t.hud.call({ all: 'Everybody', foot: 'The foot', bows: 'The bowmen', horse: 'The horse' }[n], 1400); }
  /** The spot of ground in the middle of the picture, if it is near enough to point at. */
  private spot() { const c = this.t.view.camera, d = c.getWorldDirection(new THREE.Vector3()), me = this.me.pos, t = d.y < -0.02 ? c.position.y / -d.y : 40; let x = c.position.x + d.x * t - me.x, z = c.position.z + d.z * t - me.z; const l = Math.hypot(x, z) || 1, k = Math.max(5, Math.min(42, l)) / l; x = me.x + x * k; z = me.z + z * k; return { x, z }; }
  order(say: Shout) { const b = this.battle; if (!b || this.over) return; if (this.who !== 'all' && !b.arms().includes(this.who)) this.who = 'all'; const at = say === 'there' ? this.spot() : undefined; if (!b.command(say, this.who, at)) { if (say === 'lock') this.t.hud.call('They have no shields to lock', 1400); return; } if (at) this.t.view.mark(at.x, at.z); const o: Order = say === 'there' || say === 'lock' ? 'hold' : say === 'reserve' ? 'charge' : say; if (say !== o) { this.t.sound.horn(say === 'reserve'); this.t.sound.shout(this.me.pos, 0, 'persian', 1.4); this.t.hud.call({ there: 'Stand there', lock: 'Lock shields', reserve: 'Bring them in' }[say as 'there'], 1400); return; } this.t.sound.horn(o === 'charge'); this.t.sound.shout(this.me.pos, 0, 'persian', 1.4); if (o === 'charge') this.t.sound.roar(this.battle!.men.filter((s) => s.team === 0 && s.st !== 'down' && s.st !== 'gone').map((s) => ({ x: s.x, y: 1.6, z: s.z }))); this.t.hud.call({ hold: 'Hold here', advance: 'Forward', charge: 'Charge', follow: 'With me' }[o], 1400); }
  dispose() { this.world.dispose(); }
  get me() { return this.world.fighters[0]; }
  /** Counts what is worth counting, in fights that matter. */ watch: Watch | null = null;
  /** When each dream last showed itself. */ private lent = new Map<string, number>(); /** How often each lesson has counted, this fight. */ readonly done = new Map<string, number>();
  get demo() { return this.plan.mode === 'demo'; }
  name = (i: number) => this.plan.men[i]?.name ?? this.battle?.name(i) ?? 'him';

  /** Turn to the next man. */
  next() { const me = this.me, all = this.world.enemies(me).filter((o) => o.alive); if (all.length < 2) return false; const g = (o: Fighter) => { const a = Math.atan2(-(o.pos.x - me.pos.x), -(o.pos.z - me.pos.z)) - me.heading; return (a + 12.566) % 6.283; }, now = me.foe ? g(me.foe) : 0; me.foe = all.filter((o) => o !== me.foe).sort((a, b) => ((g(a) - now + 6.283) % 6.283) - ((g(b) - now + 6.283) % 6.283))[0]; return true; }

  frame(dt: number) {
    const { input, view } = this.t, w = this.world; this.slowT -= dt; if (this.lateIn > 0 && this.stopT <= 0 && (this.lateIn -= dt) <= 0) this.slow(...this.late); if (this.slowT <= 0) this.rate += (1 - this.rate) * Math.min(1, dt * 7);
    this.stopT -= dt; const speed = (this.stopT > 0 ? 0.04 : this.rate) * (this.dummy ? this.pace : 1) * this.ease * (this.hold && this.battle ? 0.45 : 1) * (this.demo ? 1 : this.t.speed?.() ?? 1); this.acc = Math.min(this.acc + dt * speed, DT * 16); const t0 = performance.now(); let n = 0;
    if (!this.demo) { input.steed = !!w.steed(this.me); const i = input.read(this.me, this.me.foe, dt); if (input.bow) i.aim = this.t.eye.target(w); if (this.acc >= DT) this.me.intent = i; }
    while (this.acc >= DT) {
      if (this.battle && this.beat++ % 4 === 0) this.field(1 / 60); this.battle?.think();
      this.minds.forEach((m, i) => { const f = w.fighters[i]; if (this.hold && !f.mount) { f.intent = idleIntent(f.heading); return; } if (m) f.intent = f.foe ? m.think(f, f.foe, w.weapons, w.here) : this.battle ? this.battle.stray(f) : idleIntent(f.heading); if (m && !i && this.battle && !f.mount && w.steed(f)) f.intent.ride = true; });
      this.staged?.minds(); this.measure?.before(); w.step(); this.acc -= DT; n++;
      if (n === 1 && !this.demo) { input.consume(); const i = this.me.intent; i.feint = i.kick = i.shove = i.dodge = i.jump = i.grab = i.hurl = i.finish = i.swap = i.ride = i.pot = false; }
      const events = w.drain(); this.measure?.after(events); for (const e of events) { this.watch?.see(e, w.time); this.hear(e); this.heard?.(e); }
    }
    if (this.bag) this.hunt(dt * speed); if (this.falling.size) this.landings(dt * speed); if (this.battle?.lapsed && !this.over && (this.nag -= dt) < 0) { this.nag = 7; this.t.hud.call('There is no line any more', 3200, 'Hold it yourself, or the day is lost'); this.t.sound.horn(false); }
    this.simMs += (performance.now() - t0 - this.simMs) * 0.05; this.steps = n; if (this.over) this.over += dt; view.part = this.battle ? (((this.beat - 1) % 4) + this.acc / DT) / 4 : 1; view.sync(this.acc / DT, dt * speed); this.t.sound.rain(view.weather.raining);
  }
  private nag = 1; private falling = new Map<number, { t: number; v: number }>();
  /** A body makes its noise when it gets to the ground, and as hard as it got there. */
  private landings(dt: number) {
    for (const [id, q] of this.falling) { const f = this.world.fighters[id], c = f.rig.parts.chest, p = f.rig.parts.pelvis; q.t += dt; q.v = Math.max(q.v, -c.v.y, -p.v.y); const low = c.p.y < p.p.y ? c : p; if (low.p.y > f.pos.y + 0.3 && q.t < 2.5) { if (q.t > 0.6 && f.phase === 'ready') this.falling.delete(id); continue; } this.falling.delete(id); if (q.t >= 2.5) continue; const k = Math.min(1.3, 0.35 + q.v * 0.2); this.t.sound.thud(low.p, k); this.t.view.landed(low.p, k); }
  }
  private din = 0; private said = 2.5;
  /** Which tongue a man shouts in, by what he wears. */
  private tongue(i: number): Tongue { const k = this.plan.men[i]?.kit ?? ''; return tongueOf(k || (this.battle?.soldier(this.world.fighters[i])?.k.id ?? '')); }
  /** The noise of the whole field, a few times a second, and somebody in it with something to say. */
  private noise(dt: number) {
    if ((this.din -= dt) > 0) return; this.din = 0.25; const b = this.battle!, me = this.me.pos; let fury = 0, march = 0, close = 0; const voices: { x: number; z: number; id: number; k: string; d: number }[] = [];
    for (const s of b.men) { if (s.st === 'down' || s.st === 'gone') continue; const d = Math.hypot(s.x - me.x, s.z - me.z), n = 1 / (1 + (d / 14) ** 2); if (s.st === 'fight' || s.st === 'swing' || s.st === 'hit' || s.st === 'real') { fury += n; close = Math.max(close, n); if (d < 20) voices.push({ x: s.x, z: s.z, id: s.id, k: s.k.id, d }); } else if (s.v > 0.5) march += n; }
    this.t.sound.field(Math.min(1, fury / 11), Math.min(1, march / 9), close); if ((this.said -= 0.25) < 0 && voices.length) { this.said = 1.2 + Math.random() * 2.2; const v = voices[Math.floor(Math.random() * voices.length)]; this.t.sound.shout({ x: v.x, y: 1.6, z: v.z }, 100 + v.id, tongueOf(v.k), 1.1); }
  }
  /** The battle around you moves on, and is heard. */
  private field(dt: number) {
    const b = this.battle!, { sound, view, hud, eye } = this.t, me = this.me; b.step(dt); this.riders(); this.noise(dt); const at = (x: number, z: number) => Math.hypot(x - me.pos.x, z - me.pos.z);
    for (const c of b.cries.splice(0)) {
      if (c.type === 'clang') { if (Math.random() < 0.5) sound.clash({ x: c.x, y: 1.2, z: c.z }, 0.25 + Math.random() * 0.3, false, false, Math.random() < 0.5); view.clang(c.x, c.z); } else if (c.type === 'fall') { if (at(c.x, c.z) < 26) sound.cry({ x: c.x, y: 1.4, z: c.z }, 0.8, 100 + Math.floor(Math.random() * 40)); } else if (c.type === 'engine') sound.whistle({ x: c.x, y: 6, z: c.z }, 2.7); else if (c.type === 'blow') { sound.ram({ x: c.x, y: 1.3, z: c.z }); view.struck(c.x, c.z); eye.jolt(0.25); } else if (c.type === 'gate') { sound.crash({ x: c.x, y: 2, z: c.z }); setTimeout(() => sound.creak({ x: c.x, y: 2, z: c.z }), 350); view.breach(); eye.jolt(0.8); } else if (c.type === 'topple') { sound.creak({ x: c.x, y: 1, z: c.z }); setTimeout(() => sound.crash({ x: c.x, y: -8, z: c.z }), 1300); view.pushed(c.x, c.z); } else if (c.type === 'horse') sound.neigh({ x: c.x, y: 1.5, z: c.z }, 0.7);
      else if (c.type === 'volley') { for (let k = 0; k < 5; k++) setTimeout(() => sound.twang({ x: c.x, y: 1.4, z: c.z }), 1300 + Math.random() * 500); } else if (c.type === 'fresh') { sound.horn(true); if (!this.over) hud.call(c.team ? 'More of them' : 'Our own are coming up', 2200); } else if (c.type === 'remount') { sound.neigh({ x: c.x, y: 1.6, z: c.z }, 0.3); hud.call('Your groom is bringing a horse', 2600); } else if (c.type === 'sent' || c.type === 'reserve' || c.type === 'rally') { sound.horn(false); if (!this.over) hud.call(c.type === 'sent' ? 'They have seen you. Some of them are coming' : c.type === 'reserve' ? 'Their line shakes. He is sending in the last of them' : `${cap(c.squad!.plan.chief!.name)} is steadying them`, 2600); } else if (c.type === 'wall' || c.type === 'opened') { sound.thud({ x: c.x, y: 1, z: c.z }, 1); if (!this.over) { if (c.type === 'wall') hud.call('They lock their shields', 3200, 'Little gets through from in front. Go round the end of them, or throw fire'); else hud.call('Their wall opens', 2400); } } else if (c.type === 'shirk') { if (!this.over) { sound.horn(false); hud.call('Your men are looking for you', 2600); } } else if (c.type === 'rout') { sound.horn(c.team === 0); if (!this.over) hud.call(c.team ? (b.count(1) ? 'They break' : 'They run') : c.squad?.plan.yours ? 'Your men are running' : 'Our line is breaking', 2400); }
    }
    for (const h of b.hews.splice(0)) { view.hew(h); sound.flesh({ x: h.x, y: h.y, z: h.z }, 0.7, h.blunt); if (h.by === 0) { eye.jolt(0.35); this.slow(0.35, 0.05); } }
    if (!this.demo) hud.mark(this.over ? null : b.mark, view.camera); hud.field(b.strength(0), b.goal.kind === 'break' || b.goal.kind === 'chief' ? b.strength(1) : 1 - b.done, b.felled, barOf(b.goal)); { const mine = b.squads.find((q) => q.come && b.obeys(q, this.who) && q.men.some((m) => m.st !== 'down' && m.st !== 'gone')) ?? b.squads.find((q) => q.come && b.obeys(q)); hud.orders(this.over || this.demo || !mine ? null : mine.order === 'hold' && mine.plan.wall ? 'lock' : mine.order, hands.key, this.t.input.pad.wheel, { who: this.who, arms: b.arms().length, reserve: b.reserve, pad: (n) => buttonName(n, this.t.input.pad.make) }); } if (!this.over) hud.task(taskOf(b)); for (const n of b.aim?.news.splice(0) ?? []) { sound.horn(true); const t = partOf(n.what, n.left); if (t && !this.over) hud.call(t, 2400); }
    if (b.stage !== this.stage && !this.over) { this.stage = b.stage; sound.horn(b.goal.kind === 'break' || b.goal.kind === 'reach'); hud.call(b.plan.then![b.stage - 1].say, 4600); }
    if (b.over && !this.over) { hud.task(''); const said = doneOf(b.goal); this.end(true, `${b.felled ? `${b.felled} fell by your hand` : 'you came through it'}`, false, me.foe ?? me); hud.call(said, 4200); sound.horn(false); }
  }
  still() { this.t.view.sync(this.acc / DT, 0); }

  private hear(e: SimEvent) {
    const { view, sound, hud, eye } = this.t, w = this.world, line = (l: ReturnType<typeof describe>) => { if (!this.demo) hud.say(l); }; view.on(e);
    switch (e.type) {
      case 'clash': {
        if (e.result === 'bind') { line(describeClash(e, 0, this.name)); break; }
        const p = Math.min(1, e.energy / 30 + e.speed / 60); { const id = (k: number) => w.fighters[k]?.weapon?.def.id ?? 'sword', atk = e.defender === e.a ? e.b : e.a; sound.clash(e.pos, p, e.heavy, e.result === 'glance', e.wood, id(atk), id(atk === e.a ? e.b : e.a)); } line(describeClash(e, 0, this.name)); if (e.a === 0 || e.b === 0) { eye.jolt(p * 0.35); if (e.result === 'perfect') { this.stop(0.055); this.slow(0.3, 0.12); } else if (e.result === 'weak' || p > 0.75) this.stop(0.03); const o = w.fighters[e.a === 0 ? e.b : e.a].pos; eye.push({ x: this.me.pos.x - o.x, z: this.me.pos.z - o.z }, p * (e.result === 'weak' ? 0.8 : 0.4)); } break;
      }
      case 'hit': {
        this.touch(e); if (e.victim === 0 && e.attacker > 0) this.killer = e.attacker;
        const pw = POWER[e.severity], mine = e.victim === 0 || e.attacker === 0, metal = e.met.some((m) => !['cloth', 'leather'].includes(m.word)); if (metal) sound.armour(e.pos, Math.min(1, e.energy / 160), e.met.some((m) => m.word === 'helmet'), e.met.some((m) => m.word === 'mail')); if (!metal || (e.gash?.depth ?? 0) > 0.004 || e.kind === 'blunt') sound.flesh(e.pos, pw, e.kind === 'thrust' ? 'stab' : e.kind === 'blunt' || e.kind === 'flat', e.part);
        if (pw > 0.5 && !e.safe && w.fighters[e.victim].alive) sound.cry(e.pos, pw, e.victim); line(describe(e, 0, this.name)); if (e.victim === 0 && !this.demo) { const a = w.fighters[e.attacker]?.pos ?? { x: w.fighters[0].pos.x - e.dir.x, z: w.fighters[0].pos.z - e.dir.z }; hud.struck(w.fighters[0], a.x, a.z); } if (mine) {
          // The blade meets something: for a moment nothing moves, and then everything does.
          eye.jolt(pw * (e.victim === 0 ? 0.9 : 0.5)); eye.push(e.dir, e.victim === 0 ? 0.35 + pw * 0.9 : pw * 0.45); const blunt = e.kind === 'blunt' ? 1.4 : 1; if (pw > 0.25 || e.energy > 60) this.stop((0.025 + 0.05 * pw) * blunt);
          if (e.severity === 'deep') this.slowly(0.35, 0.12, 0.09); if (e.severity === 'ruined' || e.severity === 'fatal') this.slowly(0.22, 0.26);
        } break;
      }
      case 'splinter': sound.chop(e.pos); sound.chop(e.pos); line(describe(e, 0, this.name)); if (e.who === 0) eye.jolt(0.8); break;
      case 'split': sound.chop(e.pos); line(describe(e, 0, this.name)); if (e.who === 0) eye.jolt(0.6); break;
      case 'sever': sound.chop(w.fighters[e.who].pos); line(describe(e, 0, this.name)); if (e.who === 0 || e.by === 0) this.slow(0.16, 0.3); break;
      case 'strip': sound.armour(e.pos, 1, true); line(describe(e, 0, this.name)); break;
      case 'turn': if (!this.demo) { hud.call(e.say, 3200); sound.horn(false); } break;
      case 'ward': { const f = w.fighters[e.who]; if (e.lucky) { sound.thud(f.pos, 1); eye.jolt(1.2); if (!this.demo) { this.slow(0.25, 0.6); hud.call('Not yet', 1800); hud.say({ tone: 'bad', text: 'That should have been the end', detail: `Nearly: ${e.cause}. Nobody is that lucky twice.` }); } break; } sound.blaze(f.pos); eye.jolt(1); this.slow(0.2, 0.5); if (!this.demo) { hud.call(e.who ? 'He will not die' : 'The fire does not burn you', 2200); hud.say({ tone: e.who ? 'bad' : 'good', text: e.who ? `${cap(this.name(e.who))} stands up again` : 'Siyavash’s fire', detail: `That should have been the end: ${e.cause}` }); } break; }
      case 'boon': { if (this.demo) break; const his = e.who !== 0, key = his ? 'his ' + e.id : e.id;
        if (his) { /* What beat you had a name. One man against one, it is said aloud, and how it is done. */ const p = pairOf(e.id), k = p ? { name: p.name, how: p.way } : lessonOf(e.id); if (this.battle || !k || (this.lent.get(key) ?? -99) > w.time - 20 || w.fighters[e.who]?.foe !== this.me) break; this.lent.set(key, w.time); hud.say({ tone: 'bad', text: `He knows ${k.name}`, detail: k.how }); break; }
        this.done.set(e.id, (this.done.get(e.id) ?? 0) + 1); if ((this.lent.get(e.id) ?? -99) > w.time - (this.dummy ? 3 : lessonOf(e.id) || pairOf(e.id) ? 16 : 5)) break; this.lent.set(e.id, w.time); const p = pairOf(e.id); if (p) { /* One name at a time: the two halves of it hold their tongues. */ for (const k of p.of) this.lent.set(k, w.time); hud.say({ tone: 'good', text: p.name, detail: p.way }); break; } const l = lessonOf(e.id); if (l) { hud.say({ tone: 'good', text: l.name, detail: l.gives }); break; } const two = DUOS.find((d) => d.id === e.id); if (two) { hud.say({ tone: 'good', text: two.name, detail: two.way }); break; } const b = boon(e.id); hud.say({ tone: 'good', text: b.name, detail: b.way ?? '' }); break; }
      case 'swing': { const f = w.fighters[e.who]; if (this.plan.sight && f.foe === this.me && this.me.able && Math.hypot(f.pos.x - this.me.pos.x, f.pos.z - this.me.pos.z) < 2.6) this.slow(0.5 - 0.15 * (this.plan.sight - 1), 0.12, true); if (e.who !== 0 && !this.demo && Math.random() < 0.10 + 0.2 * f.charge) sound.shout(f.pos, e.who, this.tongue(e.who), 0.9); else if (Math.random() < 0.35 + 0.4 * f.charge) sound.effort(f.pos, e.who, 0.7 + 0.5 * f.charge); break; }
      case 'escape': { hud.call(e.who === 0 ? 'You throw him off' : 'He throws you off', 1100); sound.effort(w.fighters[e.who].pos, e.who); sound.thud(w.fighters[e.foe].pos, 0.7); eye.drop(); break; }
      case 'finish': { const a = w.fighters[e.who], b = w.fighters[e.foe]; if (!this.demo && (e.who === 0 || e.foe === 0)) eye.watch(a, b, Math.max(1.9, FINISH_TIME[e.kind] + 0.6)); break; }
      case 'art': { const f = w.fighters[e.who]; if (e.who === 0 || this.demo) break; if (e.art !== 'lie' && e.art !== 'stone') sound.shout(f.pos, e.who, this.tongue(e.who), 1.3); if (f.foe === this.me) hud.art(e.art); break; }
      case 'kick': if (e.landed) { sound.thud((w.fighters[e.who].foe ?? w.fighters[e.who]).pos, 0.7); if (e.who === 0) eye.jolt(0.4); } line(describe(e, 0, this.name)); break;
      case 'draw': sound.creak(w.fighters[e.who].pos); break;
      case 'loose': sound.twang(e.pos); if (e.who === 0) { eye.jolt(0.18); if (this.bag && !this.over) this.bag.shots++; } break;
      case 'wild': { const g = w.horses[e.horse] as Game, d = Math.hypot(e.pos.x - this.me.pos.x, e.pos.z - this.me.pos.z); if (e.what === 'maul') { sound.wild(g.kind, e.pos, 'struck'); sound.flesh(e.pos, 0.8, 'stab'); if (e.who === 0) { eye.jolt(1.3); this.stop(0.06); hud.say({ tone: 'bad', ...({ boar: { text: 'The boar has caught you', detail: 'Spring aside late, or hold a spear still in front of him.' }, lion: { text: 'The lion is on you', detail: 'Keep moving, and keep the shield between you.' }, stag: { text: 'The antlers caught you', detail: 'Do not stand in front of one that has stopped running.' }, gur: { text: 'It kicked you', detail: '' }, hound: { text: 'Bitten', detail: '' } } as Record<string, { text: string; detail: string }>)[g.kind] }); } } else if (e.what === 'set') { eye.jolt(1); this.slowly(0.25, 0.5); hud.call('He has run on to the spear', 2200); } else if (e.what === 'come') { if (g.kind !== 'hound') { sound.wild(g.kind, e.pos, g.kind === 'lion' ? 'afraid' : 'angry'); if (!this.over && e.who === 0 && d < 30) hud.call(g.kind === 'lion' ? 'The lion is coming' : `The ${BEASTS[g.kind].one} is coming`, 1300); } else if (Math.random() < 0.5) sound.wild('hound', e.pos, 'angry'); } else if (e.what === 'roar') { sound.wild(g.kind, e.pos, 'angry'); if (d < 25) eye.jolt(0.25); } else if (e.what === 'bay') sound.wild(g.kind, e.pos, 'angry'); else if (e.what === 'bite') { if (Math.random() < 0.6) sound.wild('hound', e.pos, 'angry'); } else sound.wild(g.kind, e.pos, 'afraid'); break; }
      case 'stick': sound.stick(e.pos); break;
      case 'step': sound.step(e.pos); break;
      case 'hoof': { const h = w.horses[e.horse]; if (h instanceof Elephant) { const d = Math.hypot(e.pos.x - this.me.pos.x, e.pos.z - this.me.pos.z); if (d < 14) { eye.jolt((0.35 + 0.4 * e.hard) * (1 - d / 14)); sound.thud(e.pos, 0.35 + 0.5 * e.hard); } break; } sound.hoof(e.pos, e.hard); if (h.rider === 0 && e.hard > 0.5 && !this.demo) eye.jolt(0.06 * e.hard); break; }
      case 'bound': sound.cloth(w.fighters[e.who].pos); if (e.who === 0) hud.say({ tone: 'good', text: 'Bound', detail: 'The worst of the bleeding is stopped.' }); break;
      case 'blaze': {
        if (e.what === 'burst') { sound.blaze(e.pos); if (Math.hypot(e.pos.x - this.me.pos.x, e.pos.z - this.me.pos.z) < 7) eye.jolt(0.7); } else if (e.what === 'toss') sound.effort(e.pos, e.who, 0.8);
        else if (e.what === 'alight') { sound.cry(e.pos, 1, e.who); if (e.who === 0) hud.say({ tone: 'bad', text: 'You are on fire', detail: 'Spring aside to put it out, or crouch and roll in the dust.' }); else if (e.who > 0 && w.fighters[e.who].team !== this.me.team) hud.say({ tone: 'good', text: `${cap(this.name(e.who))} is on fire`, detail: '' }); } break;
      }
      case 'tusker': {
        if (e.what === 'trumpet') sound.trumpet(e.pos, 0.6); else if (e.what === 'mad') { sound.trumpet(e.pos, 1); if (!this.over) hud.call('The elephant has gone mad', 2600); }
        else if (e.what === 'quake') { setTimeout(() => { sound.crash(e.pos); eye.jolt(1.6 / (1 + Math.hypot(e.pos.x - this.me.pos.x, e.pos.z - this.me.pos.z) / 9)); }, 520); hud.call('The elephant is down', 2600); } else if (e.what === 'tower') setTimeout(() => sound.crash(e.pos), 750); else if (e.what === 'swat') { sound.thud(e.pos, 1.4); if (e.who === 0) { eye.jolt(1.5); hud.say({ tone: 'bad', text: 'The trunk caught you', detail: 'When it draws back to one side, crouch or get behind the leg.' }); } }
        if (e.who === 0 && e.what !== 'swat') hud.say({ tone: 'good', ...({ trunk: { text: 'You cut through the trunk', detail: 'It will run mad now. Stay out of its way.' }, blind: { text: 'You put out an eye', detail: 'It cannot see you on that side.' }, tower: { text: 'You cut the ropes', detail: 'The tower is down with everyone in it.' }, crew: { text: 'You brought a man off its back', detail: '' } } as Record<string, { text: string; detail: string }>)[e.what] }); break;
      }
      case 'beast': if (w.horses[e.horse] instanceof Game) { this.struckBeast(w.horses[e.horse] as Game, e); break; } if (w.horses[e.horse] instanceof Elephant) { if (!e.dead) { sound.flesh(e.pos, Math.min(1, e.harm * 1.5), false); if (e.by === 0) eye.jolt(0.4); } break; } if (e.dead) { sound.neigh(e.pos, 1); setTimeout(() => sound.thud(e.pos, 1.4), 500); } else { if (e.stopped) sound.armour(e.pos, 0.8, false); else sound.flesh(e.pos, Math.min(1, e.harm * 1.5), false); if (e.harm > 0.05) sound.neigh(e.pos, 0.6); if (e.by === 0) eye.jolt(0.4); } line(describe(e, 0, this.name, w.horses[e.horse]?.rider)); break;
      case 'mount': sound.cloth(w.fighters[e.who].pos); if (e.thrown) { sound.neigh(w.fighters[e.who].pos, 0.5); if (e.who === 0) eye.jolt(1); } line(describe(e, 0, this.name)); break;
      case 'trample': sound.thud(e.pos, 0.8 + 0.6 * e.hard); if (e.by === 0 || e.who === 0) eye.jolt(0.5); line(describe(e, 0, this.name)); break;
      case 'splash': if (e.hard) { sound.thud(e.pos, 1.2); sound.flesh(e.pos, 1, true); if (e.who !== 0) hud.call('Off the wall', 1500); } else sound.splash(e.pos); break;
      case 'land': sound.thud(w.fighters[e.who].pos, 0.25 + 0.5 * e.hard); break;
      case 'grab': case 'drop': if (!this.over && w.fighters[e.who].able) line(describe(e, 0, this.name)); break;
      case 'fall': this.falling.set(e.who, { t: 0, v: 0 }); break;
      case 'collapse': this.down(e.who, e.cause); break;
      case 'yield': this.down(e.who, e.who ? 'too badly hurt to go on' : 'your body could carry you no further', true); break;
      case 'death': this.down(e.who, e.cause); break;
    }
  }
  /** Whoever hurt you last. */
  private killer = 1;
  /** Someone is out of the fight. */
  private down(who: number, cause: string, begs = false) {
    const { hud } = this.t, w = this.world; if (this.dummy) return;
    if (cause.includes('throat') || cause.includes('drowned')) this.t.sound.gurgle(w.fighters[who].pos); else if (!/beheaded|skull|spine|neck/.test(cause)) this.t.sound.groan(w.fighters[who].pos, who);
    if (this.over) { if (this.yielded && this.last?.id === who && !w.fighters[who].alive) { this.yielded = false; this.over = Math.max(this.over, 0.5); this.how = who ? 'you killed him as he begged' : 'cut down as you begged'; if (!this.demo) hud.call(who ? 'He is dead' : 'No mercy', 2600); } else if (this.won && who > 0 && w.fighters[who].team !== this.me.team) this.last = w.fighters[who]; return; }
    if (who === 0) { this.end(false, cause, begs, w.fighters[0]); if (!this.demo) hud.call(begs ? 'You can fight no more' : 'You are dead', 4200, begs ? '' : this.death(cause)); return; }
    if (this.battle && who >= this.plan.men.length) { const s = this.battle.soldier(w.fighters[who]); if (s?.chief) hud.call(`${cap(this.name(who))} is down`, 2600); if (this.me.foe?.id === who) this.me.foe = null; return; }
    if (w.fighters[who].team === this.me.team && !this.demo) { hud.call(`${cap(this.name(who))} is down`, 1800); return; }
    const left = w.enemies(w.fighters[0]).filter((o) => o.able && !o.dying); if (this.demo ? true : !left.length) { this.end(true, cause, begs, w.fighters[who]); if (!this.demo) { if (begs) hud.call('He begs for mercy', 9000, `Strike to end him, or press ${this.t.input.pad.live ? 'A' : 'Enter'} to let him live. Dead, he leaves you his purse and his armour, and people talk. Alive, he keeps his coat, and shows you what he was doing`); else { hud.call(`${cap(this.name(who))} is dead`, 3800, cap(cause)); this.slowly(0.2, 0.75, 0.16); } } }
    else if (!this.demo) { hud.call(left.length === 1 ? 'One left' : `${left.length} left`, 1500); if (this.me.foe?.id === who) this.me.foe = left[0]; }
  }
  /** What this fight adds to the deeds. */
  feats() { const n = this.watch; this.watch = null; return n?.close(this.outcome(), !!this.battle, (this.plan.battle?.beasts ?? []).some((b) => b.team === 1)) ?? {}; }
  /** How you died, and at whose hand. */
  private death(cause: string) { const by = this.world.fighters[this.killer], own = !by || this.killer === 0; return `${cap(cause)}${own ? '' : `. It was ${this.name(this.killer)}, with ${by.weapon ? `the ${by.weapon.def.name.toLowerCase()}` : 'his hands'}`}`; }
  /** What the hero carries away: wounds, blood, and anything he has lost for good. */
  toll() { const f = this.me, lost = (['foreArmR', 'foreArmL', 'shinR', 'shinL'] as const).filter((p) => !f.rig.has(p) || (p.startsWith('fore') && !f.rig.hasHand(p.endsWith('R')))); const w = lost[0]; return { wounds: Object.fromEntries(Object.entries(f.wounds).filter(([, v]) => v > 0.05)) as Partial<Record<PartName, number>>, blood: f.blood, maimed: w ? `${w.endsWith('R') ? 'his right' : 'his left'} ${w.startsWith('fore') ? 'hand' : 'leg'}` : null }; }
  private end(won: boolean, how: string, begs: boolean, last: Fighter) { this.over = 0.001; this.won = won; this.how = how; this.yielded = begs; this.last = last; }
  get fallen() { return this.last ?? this.me; }
  /** Who the camera rests on when it is over: you if you fell, the man you beat if he is near, or you standing in the field. */
  get scene(): [Fighter, Fighter | null] { const m = this.me, l = this.last; if (!this.won || !l || l === m) return [m, null]; return l.able || Math.hypot(l.pos.x - m.pos.x, l.pos.z - m.pos.z) > 4 ? [m, null] : [l, m]; }
  /** When the dust has settled and the result can be shown. */
  get settled() { return this.over > (this.yielded && this.won ? 9 : this.demo ? 6 : 4.6); }
  spare() { if (this.over && this.won && this.yielded) { this.spared = true; if (!this.demo) this.t.hud.call('He lives', 1800); } }
  outcome(): Outcome { return { bag: this.bag ?? undefined, won: this.won, by: this.won ? (this.last?.id ?? 1) : this.killer, how: this.how, yielded: this.yielded, spared: this.spared || (this.won && this.yielded), time: this.world.time }; }
  /** The blow bites: a few hundredths of a second in which nothing moves. */ private stopT = 0; private stop(t: number) { if (this.t.slow() && !this.dummy && !this.demo) this.stopT = Math.max(this.stopT, t); }
  /** Time slows only once the body has begun to give: slowed from the first instant, a man run through just stands there. */ private lateIn = 0; private late: [number, number] = [1, 0]; private slowly(rate: number, t: number, wait = 0.12) { if (this.lateIn <= 0 || rate < this.late[0]) this.late = [rate, t]; if (this.lateIn <= 0) this.lateIn = wait; }
  private slow(rate: number, t: number, always = false) { if ((always || this.t.slow()) && !this.dummy && (rate < this.rate || this.slowT <= 0)) { this.rate = rate; this.slowT = t; } }
}
