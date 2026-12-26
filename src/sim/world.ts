// The fight: owns physics, steps fighters, and turns contacts into parries, wounds and severed limbs.
import { Quaternion, Vector3 } from 'three';
import { J, loadJolt } from './jolt';
import { loadAnatomy } from './anatomy';
import { BEATS, FINISH_TIME, limbOf, Fighter, PLAIN, type Gifts, type Style } from './fighter';
import { groundOf, type Ground } from './grounds';
import { Horse } from './horse';
import { Fires } from './fire';
import { Elephant, type Quarry } from './elephant';
import { Game, type Kind as Beast, type Near } from './game';
import { Shafts, lob, type Shaft, type Struck } from './shafts';
import { Layer, NUM_LAYERS, PARTS, Weapon, initScratch, setMover, jr, makeFilters, type PartName, type PhysCtx, PART_NAMES, Rigid, type Split } from './rig';
import { crush, drive, under, type Crush, type Slice } from './strike';
import type { FinishKind, HitKind, SimEvent, Vec } from './types';
import { makeRng } from './rng';
import { FULL } from './vitals';
import { WEAPONS, zoneAt } from './weapons';
import { bruise, wound, type Outcome } from './wound';
import type JoltNS from 'jolt-physics/wasm-compat';

export const HZ = 240;
export const DT = 1 / HZ;
export const YARD = 9;

interface Ref { horse?: Horse; rigid: Rigid; fighter?: Fighter; part?: PartName; weapon?: Weapon }
interface Touch { a: Ref; b: Ref; pos: Vector3; normal: Vector3; vel: Vector3; fresh: boolean }
/** A blade inside a body. Until it is drawn out, or has gone right through, the two pass through each other. */
interface Bite { w: Weapon; r: Rigid; vic: Fighter; point: boolean; yc: number; at: Vector3; u: Vector3; d: Vector3; stop: number; thick: number; through: boolean; t: number }
interface Blow {
  att: Fighter; vic: Fighter; part: PartName; r: Rigid; name: string; kind: HitKind; slice: Slice | null; crush: Crush | null; local: Vector3;
  speed: number; energy: number; edge: number; pos: Vector3; dir: Vector3; thrown: boolean; bite: Bite | null; why: string; sure: boolean; w: Weapon | null;
}

export interface FighterSpec {
  name: string; weapon: string; armour?: string[]; team?: number; x?: number; z?: number; yaw?: number; might?: number; grit?: number; style?: Style;
  /** More weapons at the belt. */ spare?: string[]; shield?: string;
  gifts?: Partial<Gifts>;
  /** He comes on horseback. */ mount?: { coat: number; bard: boolean };
  /** Wounds carried in from an earlier fight, and how much blood he has (0..1). */ hurt?: Partial<Record<PartName, number>>; blood?: number;
}

export class World {
  /** Everyone who has ever come in, by number; `here` leaves out those taken away since. */
  readonly fighters: Fighter[] = []; here: Fighter[] = [];
  readonly weapons: Weapon[] = [];
  events: SimEvent[] = [];
  time = 0;
  /** Gore-down: wounds count the same, but nothing comes off and nothing spills. */
  mild = false;
  private jolt: JoltNS.JoltInterface;
  private listener: JoltNS.ContactListenerJS;
  private refs = new Map<number, Ref>();
  private touches: Touch[] = [];
  private blows: Blow[] = [];
  private bites: Bite[] = [];
  private flown = new Map<Weapon, Set<string>>();
  private ties = new Map<Fighter, JoltNS.Constraint>();
  private clashCd = 0;
  private bindT = 0; private bindGap = 1;
  private clashThisSwing = new Set<string>();
  private tick = 0; private made = 0;
  readonly shafts = new Shafts();
  /** Consecutive steps where the two blades swapped sides without touching (a physics miss). */
  tunnels = 0;
  private lastSide = 0;
  ctx: PhysCtx;

  fires!: Fires;
  readonly horses: Horse[] = []; stable: Horse[] = [];

  static async create(specs: FighterSpec[], gap = 3.4, bound: number | string | Ground = YARD) { await Promise.all([loadJolt(), loadAnatomy()]); return new World(specs, gap, groundOf(bound)); }

  private constructor(specs: FighterSpec[], gap: number, readonly bound: Ground) {
    initScratch();
    const s = new J.JoltSettings();
    s.mMaxBodies = 1024; s.mMaxBodyPairs = 8192; s.mMaxContactConstraints = 8192; s.mMaxWorkerThreads = 0;
    const pair = new J.ObjectLayerPairFilterTable(NUM_LAYERS);
    const on = (a: number, b: number) => pair.EnableCollision(a, b);
    const L = Layer;
    on(L.STATIC, L.TORSO); on(L.STATIC, L.WEAPON); on(L.STATIC, L.RAGDOLL); on(L.STATIC, L.DEBRIS);
    on(L.TORSO, L.TORSO); on(L.TORSO, L.LIMB); on(L.TORSO, L.WEAPON); on(L.TORSO, L.RAGDOLL); on(L.TORSO, L.LEG);
    on(L.LIMB, L.WEAPON); on(L.LEG, L.WEAPON); on(L.WEAPON, L.WEAPON); on(L.WEAPON, L.RAGDOLL);
    on(L.RAGDOLL, L.RAGDOLL); on(L.DEBRIS, L.DEBRIS); on(L.DEBRIS, L.RAGDOLL);
    const bp = new J.BroadPhaseLayerInterfaceTable(NUM_LAYERS, 2);
    const b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1);
    for (let i = 0; i < NUM_LAYERS; i++) bp.MapObjectToBroadPhaseLayer(i, i === L.STATIC ? b0 : b1);
    s.mObjectLayerPairFilter = pair; s.mBroadPhaseLayerInterface = bp;
    s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, NUM_LAYERS);
    this.jolt = new J.JoltInterface(s); J.destroy(s); J.destroy(b0); J.destroy(b1);
    const system = this.jolt.GetPhysicsSystem();
    const ps = system.GetPhysicsSettings();
    ps.mNumVelocitySteps = 8; ps.mNumPositionSteps = 2; ps.mSpeculativeContactDistance = 0.03; ps.mPointVelocitySleepThreshold = 0.09; ps.mTimeBeforeSleep = 0.4;
    system.SetPhysicsSettings(ps);
    const f = makeFilters();
    this.ctx = { system, bi: system.GetBodyInterface(), aliveFilter: f.alive, limpFilter: f.limp, nextGroup: 1000 };

    setMover(this.ctx.bi); this.shafts.walls = bound; this.fires = new Fires((e) => this.events.push(e), bound); const { x: X, z: Z } = bound;
    // Ground and four walls, or a drop to either side.
    this.box(0, -0.5, 0, X + (bound.drop ? 0.45 : 2), 0.5, Z + 2);
    if (!bound.drop) { this.box(X + 0.5, 2, 0, 0.5, 2.5, Z + 1); this.box(-X - 0.5, 2, 0, 0.5, 2.5, Z + 1); }
    this.box(0, 2, Z + 0.5, X + 1, 2.5, 0.5); this.box(0, 2, -Z - 0.5, X + 1, 2.5, 0.5);
    for (const [x0, x1, z0, z1, h] of bound.blocks ?? []) this.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, (x1 - x0) / 2, h / 2, (z1 - z0) / 2);

    this.listener = new J.ContactListenerJS();
    this.listener.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
    this.listener.OnContactAdded = (a, b, m, k) => this.touch(a, b, m, k, true);
    this.listener.OnContactPersisted = (a, b, m, k) => this.touch(a, b, m, k, false);
    this.listener.OnContactRemoved = () => {};
    system.SetContactListener(this.listener);
    specs.forEach((sp, i) => this.join(sp, sp.x ?? 0, sp.z ?? (i === 0 ? gap / 2 : -gap / 2), sp.yaw ?? (i === 0 ? 0 : Math.PI)));
    this.aim(true);
    this.jolt.GetPhysicsSystem().OptimizeBroadPhase();
  }
  /** Bring a fighter in, at the start or halfway through. */
  join(sp: FighterSpec, x: number, z: number, yaw: number): Fighter {
    const i = this.fighters.length, fighter = new Fighter(this.ctx, i, sp.name, x, z, yaw, (e) => this.events.push(e), sp.armour ?? [], sp.team ?? i);
    fighter.might = sp.might ?? 1; fighter.grit = sp.grit ?? 1; fighter.style = sp.style ?? {}; Object.assign(fighter.gifts, sp.gifts); fighter.quiver = fighter.gifts.arrows; Object.assign(fighter.wounds, sp.hurt); fighter.spare.push(...(sp.spare ?? []));
    fighter.armour.temper = fighter.gifts.coat; fighter.vit.clotting = fighter.gifts.clot; if (sp.blood !== undefined) fighter.vit.litres = FULL * (0.55 + 0.45 * sp.blood);
    fighter.blaze = () => { // everyone near is thrown back
      for (const o of this.enemies(fighter)) { const d = o.pos.clone().sub(fighter.pos).setY(0), l = d.length(); if (!o.able || l > 2.8) continue; d.divideScalar(l || 1); o.rig.parts.chest.impulse(d.multiplyScalar(120).setY(20)); o.stun(0.9); o.shake(0.55); }
    };
    fighter.forge = (id) => this.forge(id, fighter.pos.clone()); fighter.stow = (w) => this.scrap(w);
    for (const p of PART_NAMES) this.refs.set(fighter.rig.parts[p].ptr, { rigid: fighter.rig.parts[p], fighter, part: p });
    this.fighters.push(fighter); this.here.push(fighter);
    fighter.arm(this.forge(sp.weapon, new Vector3(x + 3, 1, z))); if (sp.shield) fighter.bear(this.forge(sp.shield, new Vector3(x - 3, 1, z)));
    fighter.field = this.bound; fighter.unhorse = (thrown) => this.dismount(fighter, thrown); if (sp.mount) { const h = this.foal(x, z, yaw, { ...sp.mount, tack: true }); h.team = fighter.team; this.saddle(fighter, h, true); }
    return fighter;
  }
  /** Put a weapon into the world. */
  forge(id: string, p: Vector3, q = new Quaternion()): Weapon {
    const w = new Weapon(this.ctx, WEAPONS[id], 100000 + this.made++, p, q);
    this.refs.set(w.ptr, { rigid: w, weapon: w }); this.weapons.push(w); return w;
  }

  /** Take a man out of the world, with all he carries and the horse under him. */
  leave(f: Fighter) {
    f.letGo(); for (const [o, c] of [...this.ties]) if (o === f || o.holding === f) { this.ctx.system.RemoveConstraint(c); this.ties.delete(o); if (o !== f) o.letGo(); } const h = f.mount; if (h) { h.rider = -1; f.mount = null; this.lead(h); }
    for (const w of [f.weapon, f.shield]) if (w) this.scrap(w); f.weapon = f.shield = null;
    for (let k = this.bites.length - 1; k >= 0; k--) if (this.bites[k].vic === f) this.bites.splice(k, 1); for (const w of this.weapons) { if (w.stuckIn && f.rig.list.includes(w.stuckIn)) w.free(); /* a severed hand may still hold it */ if (w.hand && f.rig.list.includes(w.hand)) w.release(); }
    for (const s of this.shafts.list) if (s.in && f.rig.list.includes(s.in)) { s.state = 'rest'; s.in = null; s.p.y = -5; }
    for (const o of this.here) { if (o.foe === f) o.foe = null; if (o.threat === f) o.threat = null; if (o.prey?.foe === f) o.prey = null; if (o.fin?.foe === f) o.setPhase('ready'); }
    for (const r of f.rig.list) this.refs.delete(r.ptr); f.rig.remove(); f.gone = true; this.here.splice(this.here.indexOf(f), 1);
  }
  /** Take a horse out of the world. */
  lead(h: Horse) { if (h.away) return; const m = this.herdMarks.get(h); if (m) this.shafts.marks.splice(this.shafts.marks.indexOf(m), 1); this.refs.delete(h.body.ptr); for (const s of this.shafts.list) if (s.in && h.owns(s.in)) { s.state = 'rest'; s.in = null; s.p.y = -5; } this.untied.delete(h); for (const w of this.weapons) if (w.stuckIn && h.owns(w.stuckIn)) w.free(); for (const r of h.limp) this.refs.delete(r.ptr); h.remove(); this.stable.splice(this.stable.indexOf(h), 1); }
  private herdMarks = new Map<Horse, { shot: (s: Shaft, step: number) => number }>();
  /** Bring a horse in. */
  foal(x: number, z: number, yaw: number, look: Horse['look']): Horse {
    let h: Horse; return this.stall(new Horse(this.ctx, this.horses.length, x, z, yaw, look, this.neigh(() => h)), (q) => (h = q));
  }
  /** Bring an elephant in, with its driver and two bowmen. */
  tusker(x: number, z: number, yaw: number, team: number): Elephant { let h: Horse; const e = new Elephant(this.ctx, this.horses.length, x, z, yaw, this.neigh(() => h)); this.stall(e, (q) => (h = q)); e.team = team; return e; }
  /** Let a wild animal in, or a hound. */
  wild(kind: Beast, x: number, z: number, yaw: number): Game { let h: Horse; const g = new Game(this.ctx, this.horses.length, kind, x, z, yaw, this.neigh(() => h)); this.stall(g, (q) => (h = q)); g.team = kind === 'hound' ? 0 : 9; this.beasts.push(g); return g; }
  /** Nothing wild moves yet. */ calm = false;
  readonly beasts: Game[] = []; private luck = makeRng(77);
  private ranger(g: Game) {
    const G = this.shafts.walls, was = g.mood; g.live(DT, () => { const out: Near[] = []; for (const f of this.here) if (f.alive && !(f.safe && g.kind === 'hound')) out.push({ x: f.pos.x, z: f.pos.z, d: Math.hypot(f.pos.x - g.p.x, f.pos.z - g.p.z), f }); for (const o of this.beasts) if (o !== g && !o.dead && !o.away && (g.kind === 'hound' ? o.kind !== 'hound' : o.kind === 'hound')) out.push({ x: o.p.x, z: o.p.z, d: Math.hypot(o.p.x - g.p.x, o.p.z - g.p.z), g: o }); return out.sort((a, b) => a.d - b.d); }, G.x, G.z, this.luck, (n) => this.later.push(() => this.maul(g, n)));
    if (was !== 'run' && g.mood === 'run' && g.kind !== 'hound') for (const o of this.beasts) if (o !== g && o.kind === g.kind && Math.hypot(o.p.x - g.p.x, o.p.z - g.p.z) < 16) o.alarm();
  }
  /** Tusks, antlers, claws and teeth. They open a man in the same way that iron does. */
  private maul(g: Game, n: Near) {
    const dir = new Vector3(-Math.sin(g.heading), 0, -Math.cos(g.heading)), power = 0.55 + 0.45 * Math.min(1, g.speed / 7), nose = g.kind === 'lion' ? 1 : 0.55;
    if (n.g) { const o = n.g; o.hit('body', (g.kind === 'hound' ? 17 : 42) * power, 1, -1, tA.set(o.p.x, o.p.y, o.p.z).clone()); this.events.push({ type: 'wild', horse: g.id, what: 'bite', pos: vec(o.p) }); if (g.kind !== 'hound' && !o.dead) { o.nudge.x += dir.x * 5; o.nudge.z += dir.z * 5; } return; }
    const f = n.f!; if (f.safe || !f.alive) return; const E = { boar: 105, stag: 75, gur: 60, lion: 64, hound: 20 }[g.kind] * power;
    if (f.mount && (g.kind !== 'lion' || this.luck() < 0.6)) { const h = f.mount, leg = g.kind === 'boar' && this.luck() < 0.35, at = tA.copy(h.p).addScaledVector(dir, -0.35).clone(); h.hit(leg ? Math.floor(this.luck() * 4) : 'body', E * (leg ? 0.5 : 1.15), 0.9, -1, at); if (!h.dead) h.startle(0.45); this.events.push({ type: 'wild', horse: g.id, what: 'maul', pos: vec(at), who: f.id }); return; }
    const facing = -(Math.sin(f.heading) * -dir.x + Math.cos(f.heading) * -dir.z), boards = !!f.shield && f.guarding && facing > 0.2, low = !f.able, arm = f.weapon?.def, L = this.luck() < 0.5 ? 'L' : 'R';
    /* A spear held still in front of it, for it to run on to. Its own weight does the work. */
    if (!low && g.kind !== 'hound' && f.guarding && arm?.canThrust && (arm.thrusty ?? 0) > 0.8 && facing > 0.8 && g.speed > 2.5) { const at = tA.copy(g.p).addScaledVector(dir, g.k.at[0].y * 0.6).clone(), e = 0.05 * g.k.mass * g.speed ** 2; g.hit('front', e, 1, f.id, at); this.events.push({ type: 'wild', horse: g.id, what: 'set', pos: vec(at), who: f.id }); f.shake(0.45); g.speed *= 0.2; f.weapon!.impulse(tB.copy(dir).multiplyScalar(14)); if (g.dead || this.luck() < 0.7) return; }
    const parts: PartName[] = g.kind === 'lion' ? (low ? ['chest', `upperArm${L}`] : f.mount ? [`thigh${L}`, `shin${L}`] : [`upperArm${L}`, 'chest', `thigh${L}`]) : g.kind === 'stag' ? ['pelvis', 'chest'] : low ? ['pelvis', `upperArm${L}`] : [`thigh${L}`, `shin${L}`];
    this.events.push({ type: 'wild', horse: g.id, what: 'maul', pos: vec(f.rig.parts.chest.p), who: f.id }); if (boards) { f.shake(g.kind === 'lion' ? 0.75 : 0.55); f.shield!.impulse(tB.copy(dir).multiplyScalar(26)); this.events.push({ type: 'trample', who: f.id, by: -1, pos: vec(f.shield!.p), hard: 0.4 }); if (this.luck() < 0.65) return; }
    for (const part of parts.slice(0, g.kind === 'lion' ? 3 : 1 + +(this.luck() < 0.4))) {
      const r = f.rig.parts[part]; if (!r || !f.rig.has(part)) continue; const rake = g.kind === 'lion', d = dir.clone().add(tB.set((this.luck() - 0.5) * 0.7, rake ? -0.35 : 0.55, (this.luck() - 0.5) * 0.7)).normalize(), c = r.com.clone().addScaledVector(d, -0.16).add(tC.set(0, (this.luck() - 0.5) * 0.12, 0)), inv = r.q.clone().conjugate(), dl = d.clone().applyQuaternion(inv), local = r.toLocal(c, new Vector3()), u = new Vector3(dl.y, dl.z, dl.x).cross(dl).normalize(), e = E * (0.8 + 0.4 * this.luck()) * (boards ? 0.4 : 1);
      const slice = drive({ part, keep: r.keep, armour: f.armour, c: local, u, d: dl, lo: rake ? -0.07 : -0.018, hi: rake ? 0.07 : 0.018, joules: e * (rake ? 0.7 : 1), point: !rake, tough: f.gifts.skin }); if (!slice.thick && !slice.met.length) continue;
      this.blows.push({ att: NOBODY as Fighter, vic: f, part, r, name: { boar: 'Tusks', stag: 'Antlers', gur: 'Hooves', lion: 'Claws', hound: 'Teeth' }[g.kind], kind: rake ? 'cut' : 'thrust', slice, crush: null, local, speed: 9, energy: e, edge: 0, pos: c, dir: d, thrown: false, bite: null, why: { boar: 'in the way of a boar', stag: 'too near the antlers', gur: 'behind a wild ass', lion: 'under a lion', hound: 'bitten' }[g.kind], sure: true, w: null });
    }
    if (!low) { f.shake((g.kind === 'lion' ? 1.35 : g.kind === 'boar' ? 1.05 : 0.8) * (0.6 + 0.5 * power)); for (const r of f.rig.main) r.impulse(tB.copy(dir).multiplyScalar(r.mass * 2.6 * power).setY(r.mass * 0.9 * nose)); }
  }
  /** Men the elephant may also go for, who have no bodies yet. */ quarry: ((x: number, z: number, team: number) => Quarry | null) | null = null;
  private neigh(of: () => Horse) { return (e: SimEvent) => { const h = of(); this.events.push(e); if (e.type === 'hoof' && e.hard > 0.2) this.stamp(h, e); if (e.type === 'beast' && e.dead) { const r = this.fighters[h.rider]; if (r) { r.shake(0.4); if (r.mount) r.fall(); } } }; }
  private stall(h: Horse, set: (h: Horse) => void): Horse { set(h);
    this.refs.set(h.body.ptr, { rigid: h.body, horse: h }); this.horses.push(h); this.stable.push(h);
    const mark = { shot: (s: Shaft, step: number) => { const k = h.shot(s.p, s.d, step); if (!k || (h.rider >= 0 && s.by === h.rider) || (h instanceof Elephant && s.team === h.team)) return -1; if (h instanceof Elephant && String(k.where).startsWith('crew')) { h.slay(+String(k.where)[4], s.by); s.state = 'rest'; s.p.y = -5; return k.t; } const at = tA.copy(s.p).addScaledVector(s.d, k.t), harm = h.hit(k.where, 0.36 * 0.052 * s.v.lengthSq(), 1, s.by, at); if (harm > 0.02 && !h.dead) this.shafts.stick(s, h.body, at.addScaledVector(s.d, 0.16)); else this.shafts.drop(s, tB.copy(s.d).multiplyScalar(-2).setY(1)); return k.t; } }; this.herdMarks.set(h, mark); this.shafts.marks.push(mark);
    return h;
  }
  saddle(f: Fighter, h: Horse, now = false) { if (h.rider >= 0 || h.dead || !f.able) return; h.rider = f.id; h.tie(f.rig.group); f.sit(h, now); this.untied.delete(h); this.events.push({ type: 'mount', who: f.id, up: true, thrown: false }); }
  /** What must wait until the physics step is over: bodies cannot be changed in the middle of it. */
  private later: (() => void)[] = [];
  private untied = new Map<Horse, number>();
  dismount(f: Fighter, thrown: boolean) { const h = f.mount; if (!h) return; f.alight(thrown); h.rider = -1; h.reins.go = h.reins.turn = 0; this.untied.set(h, 0.55); if (thrown) h.startle(0.5); this.events.push({ type: 'mount', who: f.id, up: false, thrown }); }
  /** The nearest empty saddle within reach. */
  steed(f: Fighter, reach = 1.9) { let best: Horse | null = null, bd = reach; for (const h of this.stable) { if (h.dead || h.rider >= 0 || h.harnessed || h instanceof Elephant) continue; const d = Math.hypot(h.p.x - f.pos.x, h.p.z - f.pos.z); if (d < bd) { bd = d; best = h; } } return best; }
  private herd() {
    for (const [h, t] of this.untied) { if (t - DT > 0) this.untied.set(h, t - DT); else { h.tie(null); this.untied.delete(h); } }
    for (const f of this.here) if (f.intent.ride && f.able) { f.intent.ride = false; if (f.mount) { if (Math.abs(f.mount.speed) < 3) this.dismount(f, false); } else if (f.phase === 'ready' && f.air <= 0) { const h = this.steed(f); if (h) this.saddle(f, h); } }
    for (let i = 0; i < this.stable.length; i++) { const h = this.stable[i]; if (!h.dead) for (let j = i + 1; j < this.stable.length; j++) if (!this.stable[j].dead) h.crowd(this.stable[j], DT); }
    for (const h of this.stable) { if (h instanceof Elephant) this.herdsman(h); else if (h instanceof Game && !this.calm) this.ranger(h); h.step(DT); }
    if (this.tick % 24 === 0) for (const f of this.here) { f.mess.length = 0; if (f.able) for (const o of this.here) if (o !== f && (o.phase === 'down' || o.phase === 'dead') && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 1.8) for (const n of ['pelvis', 'chest', 'head'] as const) if (o.rig.parts[n].p.y < 0.6) f.mess.push(o.rig.parts[n].p); }
  }
  /** An elephant looks for someone to hurt, and its trunk finds them. */
  private herdsman(h: Elephant) {
    h.live(DT, (mad) => { let best: Quarry | null = this.quarry?.(h.p.x, h.p.z, mad ? -1 : h.team) ?? null, bk = best?.d ?? 1e9; for (const f of this.here) { if (!f.alive || f.safe || (f.team === h.team && !mad)) continue; const d = Math.hypot(f.pos.x - h.p.x, f.pos.z - h.p.z) * (f.able ? 1 : 2), k = !this.quarry || f.id ? d : d < 22 && Math.floor(h.time / 6 + h.id) % 5 < 2 ? 0 : d * 0.5; if (k < bk) { bk = k; best = { x: f.pos.x, z: f.pos.z, d }; } } /* it comes for the man in the bright coat, through whoever is between, and now and then loses sight of him */ return best; },
      (from) => { const m = this.here.filter((f) => f.able && f.team !== h.team && Math.hypot(f.pos.x - h.p.x, f.pos.z - h.p.z) > 4), t = m[Math.floor((h.time * 13.7) % 1 * m.length)] ?? null, q = t ? { x: t.pos.x, z: t.pos.z } : h.mark; if (!q) return false; const d = Math.hypot(q.x - from.x, q.z - from.z); if (d < 4 || d > 60) return false; const v = 34 + d * 0.3, T = d / v, w = ((h.time * 31.7) % 1 - 0.5) * (0.5 + d * 0.05); this.shafts.loose(from.clone(), tA.set((q.x - from.x) / T + w, (1.15 - from.y) / T + 4.9 * T, (q.z - from.z) / T - w).clone(), -1, h.team, 0.75); this.events.push({ type: 'loose', who: -1, pos: vec(from), pull: 0.7 }); return true; });
    if (!h.lashing) return; const B = h.pose(1), n = h.k.id.T3, dir = h.swat!.side; for (const f of this.here) { if (h.swat!.met.has(f.id) || (f.team === h.team && h.mad <= 0) || f.air > 0.6) continue; for (let i = 0; i < 3; i++) { const p = B[n + i].p, c = f.rig.parts.chest; if (Math.hypot(p.x - c.p.x, p.z - c.p.z) > 0.62 || Math.abs(p.y - c.p.y) > 0.75 + (f.crouch > 0.6 ? -0.45 : 0)) continue;
      h.swat!.met.add(f.id); const out = new Vector3(Math.cos(h.heading) * dir - Math.sin(h.heading) * 0.35, 0.35, -Math.sin(h.heading) * dir - Math.cos(h.heading) * 0.35).normalize(); this.events.push({ type: 'tusker', horse: h.id, what: 'swat', pos: vec(c.p), who: f.id }); this.pound(f, 'chest', c, c.p, out, 210, 'Trunk', 'in reach of the trunk'); f.shake(1.3); for (const r of f.rig.main) r.impulse(tB.copy(out).multiplyScalar(r.mass * 5.2)); break; } }
  }
  private pound(f: Fighter, part: PartName, r: Rigid, pos: Vector3, dir: Vector3, energy: number, name: string, why: string) { const local = r.toLocal(pos, new Vector3()); this.blows.push({ att: NOBODY as Fighter, vic: f, part, r, name, kind: 'blunt', slice: null, crush: crush(part, f.armour, local, dir.clone().applyQuaternion(r.q.clone().conjugate()), energy / f.gifts.skin), local, speed: 8, energy, edge: 0, pos: pos.clone(), dir: dir.clone(), thrown: false, bite: null, why, sure: true, w: null }); }
  private trod = new Map<string, number>();
  /** A horse running into or over a man. */
  private trample(h: Horse, f: Fighter, part: PartName, pos: Vector3, speed: number) {
    if (f.mount && !(h instanceof Elephant)) return; // knee against knee is no more than that
    const big = h instanceof Elephant; if (h.dead || speed < (big ? 1.2 : 3) || f.id === h.rider) return; const key = `${h.id}:${f.id}`; if (this.time - (this.trod.get(key) ?? -9) < 0.7) return; this.trod.set(key, this.time);
    if (h instanceof Game) { if (h.kind !== 'hound' && f.able) f.shake(0.2 + speed * 0.03); return; } const rider = this.fighters[h.rider], same = h.team === f.team; const energy = big ? (same && h.mad <= 0 ? 0 : 45 + 32 * speed) : Math.min(400, 3.3 * speed * speed) * (same ? 0.15 : 1); if (big && same && h.mad <= 0) { f.shake(0.1); return; } this.events.push({ type: 'trample', who: f.id, by: h.rider, pos: vec(pos), hard: Math.min(1, speed / 10) });
    if (!f.able) return; const r = f.rig.parts[part], dir = new Vector3(-Math.sin(h.heading), 0.1, -Math.cos(h.heading)), local = r.toLocal(pos, new Vector3());
    this.blows.push({ att: rider ?? (NOBODY as Fighter), vic: f, part, r, name: big ? 'Elephant' : 'Horse', kind: 'blunt', slice: null, crush: crush(part, f.armour, local, dir.clone().applyQuaternion(r.q.clone().conjugate()), energy / f.gifts.skin), local, speed, energy, edge: 0, pos: pos.clone(), dir, thrown: false, bite: null, why: big ? 'in the way of an elephant' : 'in the way of a horse', sure: true, w: null });
    f.shake(big ? 1.2 : same ? 0.25 : 0.28 + speed * 0.09); f.stun(0.4);
  }
  /** An iron-hard hoof coming down on someone who is lying there. */
  private stamp(h: Horse, e: Extract<SimEvent, { type: 'hoof' }>) {
    for (const f of this.here) { if (f.id === h.rider || f.able || Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) > 1.3) continue; for (const r of f.rig.main) if (r.p.y < 0.4 && Math.hypot(r.com.x - e.pos.x, r.com.z - e.pos.z) < (h instanceof Elephant ? 0.34 : 0.17)) { const local = new Vector3(0, 0, 0), energy = h instanceof Elephant ? 420 : 60 + 160 * e.hard; this.blows.push({ att: this.fighters[h.rider] ?? (NOBODY as Fighter), vic: f, part: r.part!, r, name: 'Hoof', kind: 'blunt', slice: null, crush: crush(r.part!, f.armour, local, new Vector3(0, -1, 0).applyQuaternion(r.q.clone().conjugate()), energy), local, speed: 6, energy, edge: 0, pos: r.com.clone(), dir: new Vector3(0, -1, 0), thrown: false, bite: null, why: 'under the hooves', sure: true, w: null }); r.impulse(tA.set(0, -30, 0)); return; } }
  }
  /** Steel against a horse. */
  private gore(w: Weapon, h: Horse, pos: Vector3, vel: Vector3) {
    if (h.dead || w.def.shield || w.def.bow) return; const held = w.holder >= 0, att = this.fighters[held ? w.holder : w.thrower]; if (!att || att.id === h.rider || att.mount === h || h.team === att.team) return;  if (!(held && (att.phase === 'release' || att.lancing)) && w.flying <= 0) return;
    const key = 'B' + h.id; let done = att.struck; if (!held) { done = this.flown.get(w) ?? new Set(); this.flown.set(w, done); } if (done.has(key)) return; const speed = vel.length(); if (speed < 2.5) return; done.add(key);
    const lance = held && att.lancing, dir = tC.copy(vel).normalize(), tip = Math.abs(dir.dot(tD.set(0, 1, 0).applyQuaternion(w.q))) > 0.7, e = 0.5 * (w.effMass(pos, dir) + (tip ? (lance ? 8 : 2.2) : 0)) * speed * speed * att.might + (tip ? 0 : 14 * att.strength), l = h.body.toLocal(pos, tE), where = h.where(l);
    h.hit(where, e * (w.def.sharp ? (tip ? 1.7 : 1) : 0.8), w.def.sharp ? 1 : 0.1, att.id, pos); if (held) { if (!att.landed) { att.landed = true; att.landedAt = att.phaseT; } if (lance) { att.recover(0.6); att.jar(); } }
  }
  /** Blades swept low can reach a horse's legs, which have no bodies of their own while it stands. */
  private hamstring() {
    for (const f of this.here) { const w = f.weapon; if (!w || f.phase !== 'release' || f.mount) continue; const sp = f.tipVel.length(); if (sp < 5) continue; for (const h of this.stable) { if (h instanceof Elephant) { this.lop(f, w, h, sp); continue; } if (h.dead || h.team === f.team || f.struck.has('B' + h.id) || Math.hypot(h.p.x - f.pos.x, h.p.z - f.pos.z) > 2.6) continue; const B = h.pose(1), at = f.weapon!.toWorld(tA.set(0, w.def.length * 0.72, 0), tA);
      for (let k = 0; k < 4; k++) { const n = [9, 21, 9, 21]; void n; const base = ([20, 12, 16, 8] as const)[k], a = B[base].p, b = B[base + 2].p, ab = tB.copy(b).sub(a), t = Math.max(0, Math.min(1, tC.copy(at).sub(a).dot(ab) / ab.lengthSq())), d = tC.copy(a).addScaledVector(ab, t).distanceTo(at); if (d < 0.13) { f.struck.add('B' + h.id); h.hit(k, 0.5 * w.mass * 0.35 * sp * sp + 16 * f.strength, w.def.sharp ? 1 : 0.1, f.id, tC.clone()); break; } } } }
  }

  /** A cut or thrust that finds the trunk. */
  private lop(f: Fighter, w: Weapon, h: Elephant, sp: number) {
    if (h.dead || h.trunk >= 1 || f.struck.has('T' + h.id) || Math.hypot(h.p.x - f.pos.x, h.p.z - f.pos.z) > 4.6) return; const B = h.pose(1), n = h.k.id.T1;
    for (const u of [0.6, 0.8, 0.97]) { const at = w.toWorld(tA.set(0, w.def.length * u, 0), tA); for (let i = 0; i < 4; i++) { const a = B[n + i].p, ab = tB.copy(B[n + i + 1].p).sub(a), t = Math.max(0, Math.min(1, tC.copy(at).sub(a).dot(ab) / ab.lengthSq())); if (tC.copy(a).addScaledVector(ab, t).distanceTo(at) > 0.2 - i * 0.025) continue; f.struck.add('T' + h.id); f.landed = true; f.landedAt = f.phaseT; h.hit('trunk', 0.5 * w.mass * 0.35 * sp * sp + 16 * f.strength, w.def.sharp ? 1 : 0.1, f.id, tC.clone()); return; } }
  }
  /** Take a weapon out of the world: hung up, or cleared away. */
  scrap(w: Weapon) { for (const o of this.weapons) if (o.stuckIn === w) o.free(); for (let k = this.bites.length - 1; k >= 0; k--) if (this.bites[k].w === w) this.bites.splice(k, 1); this.flown.delete(w); this.refs.delete(w.ptr); w.remove(); const i = this.weapons.indexOf(w); if (i >= 0) this.weapons.splice(i, 1); for (const s of this.shafts.list) if (s.in === w) { s.state = 'rest'; s.p.y = -5; } }

  private box(x: number, y: number, z: number, hx: number, hy: number, hz: number) {
    const q = new J.Quat(0, 0, 0, 1);
    const shape = new J.BoxShape(new J.Vec3(hx, hy, hz), 0.02);
    const s = new J.BodyCreationSettings(shape, new J.RVec3(x, y, z), q, J.EMotionType_Static, Layer.STATIC);
    s.mFriction = 0.7;
    const b = this.ctx.bi.CreateBody(s);
    this.ctx.bi.AddBody(b.GetID(), J.EActivation_DontActivate);
    J.destroy(s); J.destroy(q);
  }

  dispose() {
    J.destroy(this.jolt); J.destroy(this.listener);
    this.ctx.aliveFilter.Release(); this.ctx.limpFilter.Release();
  }

  step() {
    this.time += DT; this.tick++;
    this.clashCd -= DT; this.bindGap += DT;
    for (const f of this.here) f.save();
    for (const w of this.weapons) w.save(); for (const h of this.stable) h.save();
    if (this.tick % 12 === 0) this.aim(false);
    if (this.tick % 6 === 0) for (const f of this.here) { f.settle(DT * 6); if (!f.counted && (f.dying || !f.alive)) { f.counted = true; const by = this.fighters[f.lastBy]; if (by && by !== f && by.team !== f.team && by.able) by.reap(); } }
    this.watch();
    for (const f of this.here) f.think(DT, this.weapons);
    this.herd(); for (const f of this.here) f.drive(DT);
    this.strikes(); if (this.horses.length) this.hamstring(); this.fly(); this.grip(); this.naphtha();
    this.touches.length = 0; this.blows.length = 0;
    this.jolt.Step(DT, 1);
    for (const f of this.here) f.read();
    for (const w of this.weapons) w.read(); for (const h of this.stable) h.read();
    for (const f of this.later.splice(0)) f(); this.volley(); const met = this.resolve();
    if (this.fighters.length === 2) this.watchTunnel(met);
  }

  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }

  // ------------------------------------------------------------------ who faces whom
  enemies(f: Fighter) { return this.here.filter((o) => o !== f && o.team !== f.team); }
  private aim(first: boolean) {
    for (const f of this.here) {
      const all = this.enemies(f).filter((o) => o.alive); if (!all.length) { f.foe = null; continue; }
      const d = (o: Fighter) => Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) + (o.able ? 0 : 20), best = all.reduce((a, b) => (d(b) < d(a) ? b : a));
      if (first || !f.foe || !f.foe.able || (f.auto && d(best) < d(f.foe) - 0.8)) if (!f.foe?.able || f.auto || first) f.foe = f.foe && f.foe.alive && !best.able ? f.foe : best;
    }
  }
  /** Threats to guard against, and beaten men who could be finished. */
  private watch() {
    for (const f of this.here) {
      if (!f.able) { f.prey = null; f.threat = null; continue; }
      let threat: Fighter | null = null, near = 3, prey: Fighter['prey'] = null, pd = 1.75;
      const fx = -Math.sin(f.heading), fz = -Math.cos(f.heading);
      for (const o of this.here) {
        if (o === f || o.team === f.team) continue;
        const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
        if ((o.phase === 'windup' || o.phase === 'release') && d < near && (-Math.sin(o.heading) * -dx + -Math.cos(o.heading) * -dz) / d > 0.5) { near = d; threat = o; }
        if (f.weapon && d < pd && (dx * fx + dz * fz) / d > 0.35) { const ks = this.mercy(f, o); if (ks) { pd = d; prey = { foe: o, kind: this.manner(f, o, ks), ways: ks }; } }
      }
      f.threat = threat; f.prey = prey;
    }
  }
  /** Which of the ways it will be: a side step held picks the second, a step back the third, a step forward the last. With nothing held, never the same twice running. */
  private manner(f: Fighter, o: Fighter, ks: FinishKind[]): FinishKind {
    const i = f.intent, n = ks.length; if (f.auto) return ks[(o.id * 7 + f.id * 3) % n];
    return Math.abs(i.moveX) > 0.4 ? ks[1 % n] : i.moveZ < -0.4 ? ks[2 % n] : i.moveZ > 0.4 ? ks[n - 1] : ks[f.done % n];
  }
  /** The ways in which this man could be ended here and now, by what is in the hand and by what has already been done to him. */
  private mercy(f: Fighter, o: Fighter): FinishKind[] | null {
    if (!o.alive || o.safe || o.pinned > 0 || !o.rig.has('head')) return null;
    const def = f.weapon!.def, sharp = def.sharp, stab = sharp && def.canThrust, pole = stab && def.edge[0] > 0.5, short = def.length < 0.5; if (def.bow) return null;
    const worn = o.worn, back = Math.cos(o.heading - f.heading) > 0.45; // behind him, and he has not turned
    const arm = o.rig.has('upperArmR') || o.rig.has('upperArmL'), leg = o.rig.has('shinR') || o.rig.has('shinL');
    const some = (...q: (FinishKind | false)[]) => q.filter((k): k is FinishKind => !!k);
    if (o.heldBy === f) return worn > 0.7 || back ? (sharp ? some('throat', stab && 'face') : ['crush']) : null;
    if (o.phase === 'yield' || (o.lameLegs > 0 && o.phase === 'stunned')) return !sharp ? ['crush', 'pulp'] : pole ? ['face', 'behead'] : short ? ['throat', 'face'] : some('behead', 'split', stab && 'face');
    if (o.phase === 'down' && ((!o.auto && o.phaseT < 0.8 && !o.dying) || (!o.dying && worn < 0.42))) return null; if (o.phase === 'down') return stab ? (pole || short ? ['impale'] : ['impale', 'cleave']) : sharp ? ['cleave'] : ['cleave', 'pulp'];
    if (o.phase === 'stunned' && (o.blood < 0.55 || o.vit.shock > 0.6 || worn > 0.8 || (worn > 0.45 && (o.balance < 0.3 || o.stamina < 0.12)))) {
      if (!sharp) return some('crush', leg && 'stave'); if (back) return some(stab && 'back', !pole && !short && 'behead', !pole && !short && leg && 'hew');
      return pole ? ['spit', 'open', 'face'] : short ? ['open', 'face'] : some(stab ? 'open' : 'behead', arm && 'quarter', leg && 'hew', stab ? 'spit' : 'split');
    }
    return null;
  }

  // ------------------------------------------------------------------ contacts
  private touch(pa: number, pb: number, pm: number, ps: number, fresh: boolean) {
    let a = this.refs.get(pa), b = this.refs.get(pb);
    if (!a || !b) return;
    if (!a.weapon) { const t = a; a = b; b = t; }
    if (!a.weapon) { const h = a.horse ?? b.horse, f = a.fighter ?? b.fighter; if (!h || !f) return; const c = J.wrapPointer(pm, J.ContactManifold).GetWorldSpaceContactPointOn1(0), at = new Vector3(c.GetX(), c.GetY(), c.GetZ()); h.body.readVel(); const fx = -Math.sin(h.heading), fz = -Math.cos(h.heading), rel = h.body.v.x * fx + h.body.v.z * fz - (f.rig.parts.pelvis.v.x * fx + f.rig.parts.pelvis.v.z * fz); if (rel >= (h instanceof Elephant ? 1.2 : 3)) { const part = (a.fighter ? a.part : b.part)!; this.later.push(() => this.trample(h, f, part, at, rel)); } return; }
    const m = J.wrapPointer(pm, J.ContactManifold);
    const c = m.GetWorldSpaceContactPointOn1(0);
    const pos = new Vector3(c.GetX(), c.GetY(), c.GetZ());
    // Speeds before the engine resolves the collision: this is what the blow carried.
    a.rigid.readVel(); b.rigid.readVel();
    const vel = a.rigid.velAt(pos, new Vector3()).sub(b.rigid.velAt(pos, new Vector3()));
    if (b.horse) { const w = a.weapon, h = b.horse; this.later.push(() => this.gore(w, h, pos, vel)); return; }
    if (b.fighter) { if (this.enter(a.weapon, b, pos, vel)) J.wrapPointer(ps, J.ContactSettings).mIsSensor = true; return; }
    const n = m.mWorldSpaceNormal;
    this.touches.push({ a, b, pos, normal: new Vector3(n.GetX(), n.GetY(), n.GetZ()), vel, fresh });
  }

  /** A weapon has reached a body. Works out at once how far it gets; true means it goes in rather than bouncing. */
  private enter(w: Weapon, ref: Ref, pos: Vector3, vel: Vector3): boolean {
    const vic = ref.fighter!, r = ref.rigid, part = ref.part!, held = w.holder >= 0; if (w.def.shield) return false;
    if (w.flying > 0 && w.thrower === vic.id && w.flying < 0.3) return true;
    const att = this.fighters[held ? w.holder : w.thrower]; if (!att || att === vic) return false;
    if (att.fin?.foe === vic && held) return true; // finishing blows keep their own time
    if (att.team === vic.team && att.auto) return true; // men who have drilled together do not run each other through
    const inside = this.bites.find((b) => b.w === w && b.vic === vic);
    if (inside?.r === r) return true;
    const thrown = !held && w.flying > 0; if (w.def.bow) return false; const lance = held && att.lancing; if (!(held && att.phase === 'release') && !lance && !thrown) return !!inside;
    let done = att.struck; if (thrown) { done = this.flown.get(w) ?? new Set(); this.flown.set(w, done); }
    const key = `${vic.id}${part}`; if (done.has(key) || done.size >= 3) return !!inside;
    // In a chase the horses close slowly, and it is the arm that sends the lance home.
    if (lance && vel.length() < 6) vel = vel.clone().addScaledVector(tA.set(0, 1, 0).applyQuaternion(w.q), 3.6);
    const speed = vel.length(); if (speed < 2.5) return !!inside;
    // One swing has one purse: what the first wound cost is not there for the second.
    const purse = done.size && [...done].some((q) => q.startsWith(`${vic.id}`)) ? 0.42 : 1;

    const inv = tq.copy(w.q).conjugate(), lp = tA.copy(pos).sub(w.p).applyQuaternion(inv), lv = tB.copy(vel).applyQuaternion(inv), def = w.def;
    const zone = zoneAt(def, lp.y, lp.x), along = lv.y / speed, dir = vel.clone().normalize(), m = w.effMass(pos, dir), arm = held ? att.strength * (1 + 0.5 * att.charge) : 0, taught = held ? att.lessons('bite', att.sees(vic, part)).reduce((a, l) => a * l.bite!, 1) : 1, might = taught * (held ? att.might * att.rage : att.gifts.cast) * (def.sharp ? att.gifts.edge : 1), blunt = taught * (held ? att.might * att.rage : att.gifts.cast) * att.gifts.crush, tough = vic.gifts.skin * (vic.guarding ? 1 + 0.3 * vic.way('esfandiyar') : 1) * (/* Nobody misses a man who only stands there: he can take aim, and put his weight in. */ vic.idle > 2.5 && !vic.safe ? 0.4 : 1);
    const toR = r.q.clone().conjugate(), blade = new Vector3(0, 1, 0).applyQuaternion(w.q), local = r.toLocal(pos, new Vector3());
    let kind: HitKind, energy: number, slice: Slice | null = null, hit: Crush | null = null, edge = 0, c = new Vector3(), yc = def.length;
    if (zone === 'tip' && def.sharp && along > 0.6) {
      kind = 'thrust';
      // Arm and shoulder follow a thrust in, so more than the blade's own weight is behind it.
      energy = 0.5 * (w.mass + (lance ? 7 : held ? def.press ?? 1.9 : 0)) * lv.y ** 2 * might * purse; if (lance) energy = Math.min(energy, 150 * taught); // ash bends and splinters before it can carry more than that
      w.toWorld(c.set(0, def.length, 0), c); const back = Math.max(0, -0.0 + c.clone().sub(pos).dot(blade)); c.addScaledVector(blade, -back);
      slice = drive({ part, keep: r.keep, armour: r.chunk === 0 || !vic.rig.has(part) ? vic.armour : vic.armour, c: r.toLocal(c, new Vector3()), u: new Vector3(1, 0, 0).applyQuaternion(w.q).applyQuaternion(toR), d: blade.clone().applyQuaternion(toR), lo: -0.02, hi: 0.02, joules: energy, point: true, tough });
    } else if ((zone === 'blade' || zone === 'tip') && def.sharp && !(def.single && lv.x < 0)) {
      const flat = Math.hypot(lv.x, lv.z); edge = Math.acos(Math.min(1, Math.abs(lv.x) / Math.max(flat, 1e-3)));
      energy = (0.5 * m * flat * flat + 16 * arm * Math.min(1, flat / 9)) * might * (def.bite ?? 1) * purse;
      // A blow that slides off a guard in the right place has spent most of itself on the way.
      if (held && !lance && vic.guarding && vic.guardT >= 0.12 && vic.able && vic.weapon && covers(att, vic)) energy *= part.startsWith('fore') ? 0.28 : 0.7;
      if (edge > 1.0) { kind = 'flat'; hit = crush(part, vic.armour, local, dir.clone().applyQuaternion(toR), (energy * 0.35) / tough); }
      else {
        kind = 'cut'; yc = Math.min(def.length, Math.max(def.edge[0], lp.y));
        const draw = Math.min(1, Math.abs(lv.y) / Math.max(flat, 1)), d = dir.clone().addScaledVector(blade, -dir.dot(blade)).normalize();
        w.toWorld(c.set(def.edgeX ?? 0, yc, 0), c);
        slice = drive({ part, keep: r.keep, armour: vic.armour, c: r.toLocal(c, new Vector3()), u: blade.clone().applyQuaternion(toR), d: d.applyQuaternion(toR), lo: def.edge[0] - yc, /* The arm goes on reaching as the blade goes through. */ hi: def.edge[1] - yc + (held ? 0.05 : 0), joules: energy * (1 + 0.25 * draw), drag: 1 + 3.2 * Math.sin(edge) ** 2, tough });
      }
    } else {
      kind = 'blunt'; energy = (0.5 * m * speed * speed + 9 * arm) * (zone === 'head' ? 1.15 * (def.sharp ? 1 : def.bite ?? 1) : 0.35) * blunt * purse;
      hit = crush(part, vic.armour, local, dir.clone().applyQuaternion(toR), energy / tough);
    }
    if (energy < 5) return !!inside;
    if (slice && !slice.thick && !slice.met.length) return !!inside; // passed close by
    done.add(key);
    const goesIn = !!slice && slice.depth > 0.004 && !vic.safe;
    let bite: Bite | null = null;
    if (goesIn && slice) {
      const s = slice, d = s.d.clone().applyQuaternion(r.q), entry = r.toLocal(c, new Vector3()).addScaledVector(s.d, s.sIn), thrust = kind === 'thrust';
      bite = { w, r, vic, point: thrust, yc: thrust ? def.length : yc, at: entry, u: s.u, d: s.d, stop: s.depth, thick: s.thick, through: s.through && !thrust, t: 0 };
      this.bites.push(bite);
      // Take the energy out of the blade now; the remaining distance is allowed for step by step.
      const v = w.velAt(c, tC).sub(r.velAt(c, tD)).dot(d); if (v > 0) {
        const keep = Math.sqrt(Math.max(0, 1 - s.spent / Math.max(energy, 1))), to = bite.through ? v * Math.max(0.3, keep) : Math.min(v, Math.max(0, s.sStop / DT));
        const mw = w.effMass(c, d), mr = r.effMass(c, d), j = ((mw * mr) / (mw + mr)) * (v - to); w.impulse(tC.copy(d).multiplyScalar(-j), c); r.impulse(tC.copy(d).multiplyScalar(j), c);
      }
    }
    this.blows.push({ att, vic, part, r, name: def.name, kind, slice, crush: hit, local, speed, energy, edge, pos, dir, thrown, bite, why: lance ? 'ridden down' : explain(att, vic, pos), sure: thrown || lance, w });
    return goesIn || !!inside;
  }

  /** Blades that are in: stop them where their energy ran out, and let them only slide back the way they came. */
  private grip() {
    for (let k = this.bites.length - 1; k >= 0; k--) {
      const b = this.bites[k], { w, r } = b; b.t += DT;
      const p = w.toWorld(tA.set(b.point ? 0 : w.def.edgeX ?? 0, b.yc, 0), tA), d = tB.copy(b.d).applyQuaternion(r.q), e = r.toWorld(b.at, tC), s = tD.copy(p).sub(e).dot(d);
      const y = tD.copy(e).sub(w.p).dot(tE.set(0, 1, 0).applyQuaternion(w.q));
      const out = b.through ? s > b.thick + 0.06 || b.t > 0.3 : s < -0.02 || b.t > 2 || (!b.point && (y > w.def.length + 0.03 || y < 0)) || (w.holder < 0 && !w.stuckIn && w.flying <= 0);
      if (out || w.stuckIn) { this.bites.splice(k, 1); continue; }
      if (b.through) continue;
      w.readVel(); r.readVel();
      const push = (n: Vector3, dv: number) => { const mw = w.effMass(p, n), mr = r.effMass(p, n), j = ((mw * mr) / (mw + mr)) * dv; w.impulse(tF.copy(n).multiplyScalar(-j), p); r.impulse(tF.copy(n).multiplyScalar(j), p); };
      const rel = () => w.velAt(p, tE).sub(r.velAt(p, tF));
      const v = rel().dot(d), most = Math.max(0, (b.stop - s) / DT); if (v > most) push(d, v - most);
      // Held in the groove it cut.
      const n = new Vector3().crossVectors(b.u, b.d).applyQuaternion(r.q).normalize(); push(n, rel().dot(n) * 0.35);
      if (b.point) { const u = b.u.clone().applyQuaternion(r.q); push(u, rel().dot(u) * 0.35); }
    }
  }

  private resolve(): boolean {
    let met = false;
    for (const t of this.touches) {
      const wa = t.a.weapon!, wb = t.b.weapon;
      if (wb && wa.holder >= 0 && wb.holder >= 0 && wa.holder !== wb.holder) { if (wa.def.shield || wb.def.shield) { this.block(t); continue; } met = true; this.clash(t, this.fighters[wa.holder], this.fighters[wb.holder]); }
      else if (wb && (wa.flying > 0 || wb.flying > 0)) this.swat(t);
    }
    for (const b of this.blows) {
      // A blow stopped by steel in this very instant never arrived.
      if (!b.sure && b.att.phase !== 'release') { if (b.bite) this.bites.splice(this.bites.indexOf(b.bite), 1); continue; }
      this.land(b);
    }
    if (!met) { if (this.bindGap > 0.12) this.bindT = 0; }
    return met;
  }
  /** A flying weapon met a held one. */
  private swat(t: Touch) {
    const fly = t.a.weapon!.flying > 0 ? t.a.weapon! : t.b.weapon!, held = fly === t.a.weapon ? t.b.weapon! : t.a.weapon!; this.settle(fly);
    if (held.def.shield && held.holder >= 0 && fly.def.sharp && !fly.stuckIn) fly.lodge(held); // stands in the boards and weighs them down
    if (held.holder >= 0) this.events.push({ type: 'clash', a: held.holder, b: fly.thrower, defender: held.holder, speed: t.vel.length(), energy: 20, pos: vec(t.pos), heavy: true, result: 'parry' });
  }

  /** A blow meets a shield: boards take it, the arm feels it, and the striker is left open. */
  private block(t: Touch) {
    const s = t.a.weapon!.def.shield ? t.a.weapon! : t.b.weapon!, w = s === t.a.weapon ? t.b.weapon! : t.a.weapon!; if (w.def.shield) return;
    const def = this.fighters[s.holder], att = this.fighters[w.holder], key = 'S' + def.id, speed = t.vel.length(); const lance = att.lancing; if ((att.phase !== 'release' && !lance) || speed < 2.2 || att.team === def.team || att.struck.has(key)) return; att.struck.add(key); if (lance) { att.jar(); def.feel('chest', tE.copy(t.vel).normalize(), 0.9); }
    const force = lance ? 18 : momentumAt(att, t.pos), fresh = def.guarding && def.guardT < 0.22, energy = 0.5 * w.effMass(t.pos, tA.copy(t.vel).normalize()) * speed * speed * att.might;
    def.stamina -= ((def.guarding ? 0.015 : 0.03) + force * 0.0045) * (s.def.shield!.r > 0.35 ? 1.9 : 1) /* and they are heavy to hold up */ / def.grit; let weak = att.breaks || force * (1.25 - 0.75 * def.stamina) > 10.5 * def.grit; const held = weak && def.holds(); if (held) weak = false; def.shake(held ? 0.06 : att.breaks ? 0.5 : weak ? 0.2 : 0.03); if (fresh && !weak) def.fresh();
    this.events.push({ type: 'clash', a: att.id, b: def.id, defender: def.id, speed, energy, pos: vec(t.pos), heavy: energy > 60, result: weak ? 'weak' : fresh ? 'perfect' : 'shield', wood: true });
    if (weak) { def.stun((att.breaks ? 0.55 : 0.22) / def.grit); att.recover(0.4); } else { def.riposteT = fresh ? 0.8 : 0.45; def.sharpen = fresh ? 0.48 : 0.66; if (fresh) att.wide = 0.62; att.recover(fresh ? 0.85 : 0.56); att.shake(fresh ? 0.14 : 0.05); att.stamina -= 0.04; this.stopped(att, def); }
    s.boards -= ((energy + 26) / def.grit) * (w.def.single ? 2.6 : w.def.sharp ? 1 : 1.5) * (energy > 60 ? 1.35 : 1) * (!weak && att.made.has('stopped') && att.pair('mace_bell', 'mace_boards') ? 3 : 1); if (s.broken) { def.shed(); this.events.push({ type: 'split', who: def.id, pos: vec(s.com) }); def.stun(0.2); }
  }

  private clash(t: Touch, a: Fighter, b: Fighter) {
    this.bindT += DT; this.bindGap = 0;
    if (this.bindT > 0.22 && this.clashCd <= 0 && (a.phase === 'release' || b.phase === 'release' || a.guarding && b.guarding)) {
      this.clashCd = 0.5;
      this.events.push({ type: 'clash', a: a.id, b: b.id, defender: -1, speed: 0, energy: 0, pos: vec(t.pos), heavy: false, result: 'bind' });
    }
    const speed = t.vel.length();
    if (speed < 2.2) return;
    const key = `${a.swingId}:${b.swingId}:${a.phase}:${b.phase}`;
    if (this.clashThisSwing.has(key) && this.clashCd > 0) return;
    if (this.clashCd > 0 && a.phase !== 'release' && b.phase !== 'release') return;
    this.clashThisSwing.clear(); this.clashThisSwing.add(key); this.clashCd = 0.16;

    const square = Math.abs(t.vel.dot(t.normal)) / speed;
    const n = t.normal;
    const mA = t.a.rigid.effMass(t.pos, n), mB = t.b.rigid.effMass(t.pos, n);
    const energy = 0.5 * ((mA * mB) / (mA + mB)) * (speed * square) ** 2;
    const pos = vec(t.pos);
    const heavy = energy > 14;
    const push = (result: Extract<SimEvent, { type: 'clash' }>['result']) =>
      this.events.push({ type: 'clash', a: a.id, b: b.id, defender: a.guarding ? a.id : b.guarding ? b.id : -1, speed, energy, pos, heavy, result });

    const aStrikes = a.phase === 'release', bStrikes = b.phase === 'release';
    if (aStrikes && bStrikes) {
      // Two blows meet: the one carrying more keeps going.
      const pa = momentumAt(a, t.pos), pb = momentumAt(b, t.pos);
      push('counter');
      const lose = pa < pb ? a : b, win = lose === a ? b : a;
      lose.stun(0.16); lose.shake(0.12); if (square > 0.55 && Math.min(pa, pb) > Math.max(pa, pb) * 0.7) win.recover(0.3);
      return;
    }
    if (aStrikes || bStrikes) {
      const att = aStrikes ? a : b, def = aStrikes ? b : a;
      if (square < 0.42) { push('glance'); return; }
      if (def.guarding) {
        const fresh = def.guardT < 0.22;
        const force = momentumAt(att, t.pos);
        // A tired or late arm lets a heavy blow through: the physics decides, this only tires it further.
        def.stamina -= (fresh ? 0.02 : 0.045) + force * (fresh ? 0.004 : 0.009);
        let weak = att.breaks || force * (1.35 - 0.75 * def.stamina) > 8.6; const held = weak && def.holds(); if (held) weak = false; if (fresh && !weak) def.fresh();
        def.shake(held ? 0.06 : att.breaks ? 0.45 : weak ? 0.24 : fresh ? 0 : 0.05);
        if (weak) { push('weak'); def.stun(fresh ? 0.16 : 0.3); att.recover(0.34); return; }
        push(fresh ? 'perfect' : 'parry');
        def.riposteT = fresh ? 0.8 : 0.5; def.sharpen = fresh ? 0.46 : 0.64; if (fresh) att.wide = 0.62;
        att.recover(fresh ? 0.85 : 0.56); att.shake(fresh ? 0.14 : 0.05); att.stamina -= fresh ? 0.07 : 0.045; this.stopped(att, def);
        return;
      }
      push('touch');
      return;
    }
    if (speed > 3) push('touch');
  }

  // ------------------------------------------------------------------ what a blow does
  private land(b: Blow) {
    b.vic.lastBy = b.att.id ?? -1;
    if (b.att.phase === 'windup' && b.att.weapon?.def.couch && b.w === b.att.weapon) { // the lance has gone home
      const a = b.att, w = b.w; if (b.energy >= 150) { a.drop(); w.snapped = true; b.bite = null; this.events.push({ type: 'splinter', who: a.id, pos: vec(b.pos) }); } else if (b.slice && b.slice.depth > 0.1) { a.drop(); w.lodge(b.r); b.bite = null; } a.recover(0.5); a.through(); b.vic.shake(0.85);
    }
    const { att, vic, part, r, slice: s } = b, live = r.chunk === 0;
    const cut = !!s && s.depth > 0.004, sever = cut && s!.severs && !vic.safe;
    if (!b.thrown && att.phase === 'release' && !(s?.through && b.kind === 'cut')) { if (!att.landed) { att.landed = true; att.landedAt = att.phaseT; } }
    const wasUp = vic.able, open = vic.phase === 'windup' || vic.phase === 'recover' || vic.phase === 'release', before = vic.wounds[part];
    let o: Outcome;
    if (cut) o = wound(vic, part, s!, b.kind, sever, r.chunk);
    else {
      const u = under(part, b.local), c: Crush = b.crush ?? { joules: s!.under, bone: u.bone, frac: s!.under / u.joules, broke: s!.under >= u.joules, met: s!.met, skid: s!.skid };
      b.crush = c; o = bruise(vic, part, c, b.local, r.chunk);
    }
    if (cut && s!.under > 8) { const u = under(part, b.local), k = bruise(vic, part, { joules: s!.under, bone: u.bone, frac: s!.under / u.joules, broke: s!.under >= u.joules, met: [], skid: 0 }, b.local, r.chunk); if (k.harm > 0.3) { o.harm += k.harm * 0.5; o.fatal ??= k.fatal; o.collapse ??= k.collapse; } }
    const e: Extract<SimEvent, { type: 'hit' }> = {
      type: 'hit', attacker: att.id, victim: vic.id, kind: b.kind, part, severity: o.severity, speed: b.speed, energy: b.energy, edgeAngle: b.edge, weapon: b.name,
      pos: vec(b.pos), dir: vec(b.dir), why: b.why, bodyTurn: b.thrown || b.sure ? 0 : att.bodyTurn, harm: o.harm, safe: vic.safe, local: vec(b.local),
      met: s?.met ?? b.crush?.met ?? [], notes: o.notes, broke: o.broke, spill: o.spill && !this.mild, chunk: r.chunk,
      gash: s ? { at: vec(s!.at), u: vec(s!.u), d: vec(s!.d), half: s!.half, depth: cut ? s!.depth : 0 } : null, holes: (s?.holes ?? []).map((h) => ({ id: h.id, at: vec(h.at) })), thrown: b.thrown,
    };
    const felt = Math.min(1.2, Math.max(o.harm * 0.95, Math.min(0.55, b.energy * (cut ? 0.0022 : 0.0034)))); if (live) vic.feel(part, b.dir, felt); if (live && wasUp && vic.team !== att.team && (o.harm > 0.05 || b.energy > 25)) { const lent = (id: string) => this.events.push({ type: 'boon', who: att.id, id }); if (b.thrown && att.way?.('arash')) { vic.shake(0.55 + 0.25 * att.way('arash')); lent('arash'); } else if (!b.sure && att.way?.('rostam') && att.charge > 0.85) { vic.shake(0.3 + 0.2 * att.way('rostam')); lent('rostam'); } else if (!b.sure && att.answering && att.way?.('fereydun')) lent('fereydun'); }
    this.events.push(e);
    if (live) this.loosen(vic, part, b); if (live && !b.thrown && !b.sure && vic.team !== att.team && (o.harm > 0.03 || b.energy > 18)) { const saw = att.sees(vic, part); att.met('hit'); for (const l of att.lessons('bite', saw)) this.events.push({ type: 'boon', who: att.id, id: l.id }); att.profit('land', vic, saw); } if (!b.thrown && !b.sure && att.mount && b.kind === 'thrust' && att.weapon?.def.couch && b.energy > 30) att.jar();
    if (sever && !this.mild) this.sever(b, s!);
    if (b.thrown && b.w) { if (cut && !s!.through && s!.depth > 0.035) b.w.lodge(r); this.settle(b.w); }
    if (!live || !vic.alive) return;
    const standing = part === 'head' && sever;
    if (o.fatal && !vic.safe) { vic.die(sever && part === 'head' ? 'beheaded' : o.fatal, standing); return; }
    if (sever && part === 'head') { vic.die('beheaded', true); return; }
    if (o.collapse && !vic.safe) { vic.collapse(o.collapse); return; }
    // Scratches sting; real wounds stagger, and losing a limb is a shock the whole body feels.
    const h = Math.min(1.2, o.harm), blunt = !cut, ruined = o.severity === 'ruined' || (vic.wounds[part] >= 1 && before < 1);
    const poise = h * (blunt ? 0.8 : 0.42) * (part === 'head' ? 1.7 : 1) * (open ? 1.2 : 1) + (b.crush && blunt ? Math.min(0.3, b.energy * 0.0016) : Math.min(0.24, b.energy * 0.0024));
    if (h > 0.18) vic.stun((0.12 + 0.5 * Math.min(1, h)) * (blunt ? 1.35 : 1) + (ruined ? 0.35 : 0));
    // Armour that holds still passes the blow on: it knocks a raised arm off its line, takes the wind, and moves the feet.
    else if (b.energy > 28 && (vic.phase === 'windup' || vic.phase === 'recover') && !(vic.heavy && b.energy < 75) && !(vic.rooted && vic.phase === 'windup' && b.energy < 95)) vic.stun(0.1 + Math.min(0.16, b.energy * 0.0014));
    vic.stamina -= 0.12 * Math.min(1, h) + (ruined ? 0.25 : 0) + (h > 0.5 ? 0 : Math.min(0.13, b.energy * 0.0014));
    // Men of the line do not fight on through what a champion would: they go down, or throw up their hands.
    if (vic.grit < 1 && !vic.safe && wasUp) { vic.pain += h + (blunt ? Math.min(0.35, b.energy * 0.002) : 0); if (vic.pain > vic.grit * 0.75) { if (h > 0.3 || vic.id % 3) vic.collapse('shock'); else vic.giveUp(); return; } }
    if (vic.weapon && !vic.canHold()) vic.drop(); if (vic.shield && !vic.canHold(-vic.side)) vic.shed();
    if (vic.safe) { vic.shake(poise); return; }
    vic.shake(poise + (vic.wounds[part] >= 1 && /thigh|shin/.test(part) ? 0.35 : 0));
    if (wasUp && vic.able && ((!vic.canHold(1) && !vic.canHold(-1)) || vic.lameLegs === 2)) vic.giveUp();
  }
  /** Straps and rivets: heavy blows can knock a helmet off. */
  private loosen(vic: Fighter, part: PartName, b: Blow) {
    const helm = part === 'head' ? vic.armour.helmet() : null; if (!helm || vic.safe) return;
    const a = vic.armour; a.strain[helm.id] = (a.strain[helm.id] ?? 0) + b.energy * (b.kind === 'blunt' ? 1.2 : 0.7);
    if (a.strain[helm.id] < 165) return;
    const head = vic.rig.parts.head; a.gone.add(helm.id);
    for (const x of ['aventail', 'neckmail', 'mask']) if (a.has(x)) a.gone.add(x);
    vic.rig.reshape('head', a.pieces.filter((p) => !a.gone.has(p.id)).map((p) => p.id));
    this.events.push({ type: 'strip', who: vic.id, piece: helm.id, pos: vec(head.p), vel: vec(tA.copy(b.dir).multiplyScalar(2.6).add(tB.set(0, 2.2, 0))), spin: { x: b.dir.z * 8, y: 3, z: -b.dir.x * 8 } });
  }
  private sever(b: Blow, s: Slice) {
    const { vic, r, part } = b, n = new Vector3().crossVectors(s.u, s.d).normalize(), cut = vic.rig.split(r, s.at, n);
    if (!cut) return;
    this.bodyCut(vic, cut);
    if (cut.from === 0) for (const p of cut.lost) vic.wounds[p] = Math.max(vic.wounds[p], 2);
    // What comes away carries some of the blow with it.
    const kick = tA.copy(b.dir).multiplyScalar(1.6).add(tB.set(0, part === 'head' ? 1.5 : 0.7, 0)).multiplyScalar(cut.away.mass); cut.away.impulse(kick, b.pos);
    this.events.push({ type: 'sever', who: vic.id, part, from: cut.from, chunk: cut.chunk, at: vec(s.at), normal: vec(cut.n), lost: cut.lost, moved: cut.moved, by: b.att.id, name: pieceName(part, s.at, cut) });
    if (cut.from === 0 && (cut.lost.includes('pelvis') || cut.lost.includes('chest') || part === 'pelvis' || part === 'chest') && vic.alive && !vic.rig.has('pelvis')) vic.die('cut in two');
  }
  /** New bodies, joints and grips after a cut. */
  private bodyCut(vic: Fighter, cut: Split) {
    if (cut.made) this.refs.set(cut.made.ptr, { rigid: cut.made, fighter: vic, part: cut.made.part });
    this.shafts.regrip(cut); for (const w of this.weapons) { w.regrip(cut); if (vic.shield === w && w.holder < 0) vic.shield = null; if (vic.weapon === w && w.holder < 0) { vic.weapon = null; this.events.push({ type: 'drop', who: vic.id }); if (vic.phase === 'windup' || vic.phase === 'release') vic.setPhase('stunned'); } }
    for (const l of vic.vit.leaks) { const p = vic.rig.parts[l.part]; if (l.chunk === cut.from && cut.lost.includes(l.part) && p.chunk !== 0) l.chunk = cut.chunk; }
    for (let i = vic.vit.leaks.length - 1; i >= 0; i--) if (vic.vit.leaks[i].chunk !== 0) vic.vit.leaks.splice(i, 1);
  }

  // ------------------------------------------------------------------ arrows
  private shoot(f: Fighter) {
    const w = f.weapon!, b = w.def.bow!, from = w.p.clone().add(tA.set(-f.side * 0.012, 0.03, 0)), v = b.speed * (0.72 + 0.28 * f.strength) * Math.sqrt(f.gifts.cast), aim = tB, i = f.intent.aim; f.quiver--;
    if (i) aim.set(i.x, i.y, i.z); else { aim.set(0, Math.sin(f.pitch), -Math.cos(f.pitch)).applyAxisAngle(tC.set(0, 1, 0), f.heading).multiplyScalar(14).add(from); }
    // Nobody bends an arrow round his own back: the body must be more or less behind it.
    const vel = lob(from, aim, v, new Vector3()), face = tC.set(-Math.sin(f.heading), 0, -Math.cos(f.heading)); const flat = Math.hypot(vel.x, vel.z), turn = Math.acos(Math.min(1, (vel.x * face.x + vel.z * face.z) / (flat || 1))); if (turn > 0.5) { vel.x = face.x * flat; vel.z = face.z * flat; }
    const sp = Math.hypot(f.rig.parts.pelvis.v.x, f.rig.parts.pelvis.v.z), loose = 0.004 + 0.012 * (1 - f.strength) + 0.006 * sp - 0.003 * f.charge, r = () => (this.dice() + this.dice() - 1) * loose * v; vel.x += r(); vel.y += r(); vel.z += r(); vel.add(tC.copy(f.rig.parts.pelvis.v).multiplyScalar(f.mount ? 0.2 : 1)); // a trained rider allows for most of his own speed
    this.shafts.loose(from, vel, f.id, f.team, f.might * f.gifts.edge); this.events.push({ type: 'loose', who: f.id, pos: vec(from), pull: 1 });
  }
  private seed = 1234567; private dice() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** Whoever shot it, or a stand-in when he is not one of the fighters here. */
  private archer(s: Shaft): Fighter { return this.fighters[s.by] ?? (NOBODY as Fighter); }
  private volley() {
    if (!this.shafts.list.length) return;
    this.shafts.step(DT, this.here, (s, h) => this.pierce(s, h), (s, w, f, pos) => {
      const e = 0.5 * 0.05 * s.v.lengthSq(); this.shafts.stick(s, w, pos.addScaledVector(s.d, 0.1)); w.readVel(); w.impulse(tA.copy(s.d).multiplyScalar(2.4), pos); f.stamina -= 0.02; w.boards -= e * 0.5;
      this.events.push({ type: 'clash', a: s.by, b: f.id, defender: f.id, speed: 40, energy: e * 0.5, pos: vec(pos), heavy: false, result: 'shield', wood: true }); if (w.broken) { f.shed(); this.events.push({ type: 'split', who: f.id, pos: vec(w.com) }); }
    }, (s) => this.events.push({ type: 'stick', pos: vec(s.p), into: s.p.y < 0.1 ? 'ground' : 'wall' }));
  }
  private pierce(s: Shaft, h: Struck): 'in' | 'off' {
    const att = this.archer(s), f = h.fighter, sl = h.slice, bare = sl.depth > 0.012;
    this.land({ att, vic: f, part: h.part, r: h.r, name: 'Arrow', kind: 'thrust', slice: sl, crush: null, local: h.local, speed: h.speed, energy: h.energy, edge: 0, pos: h.pos, dir: h.d, thrown: true, bite: null, why: f.guarding ? 'behind a blade, not a shield' : 'shot from a distance', sure: true, w: null });
    h.r.readVel(); h.r.impulse(tC.copy(h.d).multiplyScalar(2.6), h.pos); return bare || (sl.met.some((m) => m.through) && sl.skid < 0.5) ? 'in' : 'off';
  }

  // ------------------------------------------------------------------ hands, feet and finishing
  /** The nearest man in front within reach. */
  private before(f: Fighter, reach: number, cone: number, down = false): Fighter | null {
    const fx = -Math.sin(f.heading), fz = -Math.cos(f.heading); let best: Fighter | null = null, bd = reach;
    for (const o of this.here) {
      if (o === f || !o.alive || (!down && o.phase === 'down')) continue;
      const p = down && o.phase === 'down' ? o.rig.parts.chest.p : o.pos, dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d < bd && (dx * fx + dz * fz) / d > cone) { bd = d; best = o; }
    }
    return best;
  }
  /** A blow was stopped: each of them may have learned something to do about that. */
  private stopped(att: Fighter, def: Fighter) { att.met('stopped'); att.profit('stopped', def, att.sees(def)); def.made.clear(); if (def.mount) def.made.add('riding'); def.profit('parry', att); }
  private strikes() {
    for (const f of this.here) {
      const { phase, phaseT } = f;
      if (f.fin) { this.finishing(f); continue; }
      if (f.kickDone) continue;
      const fwd = tB.set(-Math.sin(f.heading), 0, -Math.cos(f.heading));
      if (phase === 'release' && f.weapon?.def.bow) { f.kickDone = true; this.shoot(f); }
      else if (phase === 'throw' && phaseT > 0.29 && f.weapon) { f.kickDone = true; this.hurl(f); }
      else if (phase === 'punch' && phaseT > 0.17) {
        f.kickDone = true; const o = f.holding ?? this.before(f, 1.0, 0.6); if (!o) { f.stamina -= 0.02; continue; }
        const head = o.rig.has('head') && o.phase !== 'down', r = o.rig.parts[head ? 'head' : 'chest'], d = fwd.clone(), E = (f.weapon ? 30 : 17) * f.strength * f.might * f.gifts.crush * (f.holding ? 1.3 : 1);
        this.fist(f, o, r, new Vector3(0, head ? 0.0 : 0.08, -0.1), d, E, f.weapon ? 'Pommel' : 'Fist'); o.stun(o.firm > 0 ? 0.14 : 0.35); o.shake(o.firm > 0 ? 0.07 : 0.16); o.firm = 1.6; f.made.clear(); f.profit('punch', o, f.sees(o));
      } else if (phase === 'grab' && phaseT > 0.16) {
        f.kickDone = true; const o = this.before(f, 1.2, 0.6), saw = o ? f.sees(o) : []; if (!o || o.phase === 'release' || !f.canHold(-f.side) || o.heldBy) { f.stamina -= 0.02; continue; }
        // A man who sees the hand coming and has his feet under him strikes it away.
        const seen = tA.copy(f.pos).sub(o.pos).setY(0).normalize().dot(tC.set(-Math.sin(o.heading), 0, -Math.cos(o.heading))) > 0.3; if (seen && (o.firm > 0 || f.stamina < 0.1) && o.phase !== 'down') { f.stun(0.3); f.stamina -= 0.05; continue; } o.firm = 2;
        f.holding = o; o.heldBy = f; f.holdT = 0; o.guarding = false; o.stun(0.3); f.made.clear(); f.profit('grab', o, saw); this.events.push({ type: 'grab', who: f.id, foe: o.id, on: true });
      } else if ((phase === 'kick' && phaseT > 0.25) || (phase === 'shove' && phaseT > (f.tackle ? 0.1 : 0.14))) {
        const shove = phase === 'shove', o = this.before(f, shove ? (f.tackle ? 1.05 : f.slipT > 0 && f.pair('hand_step', 'hand_back') ? 1.5 : 1.25) : 1.42, 0.65, !shove);
        if (f.tackle && !o && phaseT < 0.5) continue; // still running at him
        const looks = o ? tA.copy(f.pos).sub(o.pos).setY(0).normalize().dot(tC.set(-Math.sin(o.heading), 0, -Math.cos(o.heading))) : 0, aware = looks > 0.25, braced = !!o && shove && !(f.tackle && f.way('bahram')) && aware && o.phase === 'ready' && (o.crouch > 0.5 || o.guarding) && f.holding !== o;
        f.kickDone = true; this.events.push({ type: 'kick', who: f.id, landed: !!o, shove, braced, tackle: f.tackle, foe: o?.id });
        const ans = f.riposteT > 0; if (!o) { f.shake(shove ? 0.06 : 0.18); f.stamina -= 0.03; continue; }
        const to = tA.copy(o.pos).sub(f.pos).setY(0).normalize(), aside = shove && !f.tackle && f.slipT > 0 && (o.phase === 'windup' || o.phase === 'release' || o.phase === 'recover') && f.pair('hand_step', 'hand_back');
        if (aside) to.multiplyScalar(0.45).add(tB.set(-Math.sin(o.heading), 0, -Math.cos(o.heading))).normalize(); // the way he was going anyway
        if (o.phase === 'down') { // the boot, on a man who is down
          const h = o.rig.parts.head, c = o.rig.parts.chest, near = o.rig.has('head') && h.p.distanceTo(f.pos) < c.p.distanceTo(f.pos) + 0.1 ? h : c; this.fist(f, o, near, near.toLocal(tC.copy(near.p).setY(near.p.y + 0.1), new Vector3()), new Vector3(0, -1, 0), 34 * f.strength * f.might, 'Boot'); continue;
        }
        const open = o.phase === 'windup' || o.phase === 'release' || o.phase === 'recover' || o.stamina < 0.15, thrown = f.holding === o && (o.worn > 0.4 || o.balance < 0.6 || !aware || f.browT > 0 || f.way('tahmuras') > 0), j = (f.way('tahmuras') > 0 && f.way('bahram') > 0 ? 1.35 : 1) * (f.tackle ? 230 : shove ? 125 : 105) * f.gifts.grip * (braced ? 0.45 : 1), firm = (o.firm > 0 ? 0.42 : 1) * (0.35 + 0.65 * Math.min(1, f.stamina / 0.3));
        o.rig.parts.chest.impulse(tC.copy(to).multiplyScalar(j * (shove ? 0.75 : 0.35))); o.rig.parts.pelvis.impulse(tC.copy(to).multiplyScalar(j * (shove ? 0.25 : 0.65)));
        if (f.heldBy === o) o.letGo();
        if (braced) { // set for it: whoever ran in is the one who staggers
          o.stamina -= 0.05; o.shake(f.tackle ? 0.2 : 0.07); f.rig.parts.chest.impulse(tC.copy(to).multiplyScalar(f.tackle ? -190 : -70)); f.shake(f.tackle ? 0.42 : 0.1); f.stun(f.tackle ? 0.8 : 0.3); f.firm = 0; o.riposteT = Math.max(o.riposteT, f.tackle ? 0.8 : 0.35); o.sharpen = 0.62; o.firm = 1.5; continue;
        }
        const saw = f.sees(o), broke = !shove && o.guarding && !o.steady; if (!o.steady) o.guarding = false; o.stamina -= 0.08;
        const lent = (id: string) => this.events.push({ type: 'boon', who: f.id, id }); if (aside) { o.shake(0.7); lent('hand_step+hand_back'); }
        if (thrown) { const hurled = f.browT > 0; f.browT = 0; f.letGo(); if (hurled) this.bowl(f, o, to); o.rig.parts.chest.impulse(tC.set(to.x * 40, 30, to.z * 40)); o.shake(2); continue; } // swept off his feet
        const hard = f.tackle ? (!aware ? 1.1 : open ? 0.8 : 0.5) * (1 - 0.4 * o.crouch) : shove ? (open ? 0.42 : !aware ? 0.5 : 0.22) : open ? 0.5 : 0.28;
        const spent = f.stamina < 0.08; o.shake(hard * firm * f.gifts.grip); if (spent) f.stun(0.45); /* nothing left behind it */ else if (o.firm <= 0 || f.tackle || !aware || broke) o.stun(((f.tackle ? 0.5 : shove ? (open ? 0.46 : 0.3) : broke ? 0.62 : 0.42) + (shove && f.shield ? 0.12 : 0)) * (o.firm > 0 ? 0.5 : 1)); o.firm = 2.4;
        if (broke) { o.wide = 0.85; f.riposteT = 0.6; f.sharpen = 0.68; } if (f.tackle) f.shake(0.15); else { f.made.clear(); if (ans) f.made.add('answer'); f.profit(shove ? 'shove' : 'kick', o, saw); }
      }
    }
    // The hand on a man's collar is a real tie between two bodies.
    for (const [f, c] of this.ties) if (!f.holding) { this.ctx.system.RemoveConstraint(c); this.ties.delete(f); }
    for (const f of this.here) if (f.holding && !this.ties.has(f)) {
      const s = new J.DistanceConstraintSettings(), hand = f.rig.parts[f.side > 0 ? 'foreArmL' : 'foreArmR'], ch = f.holding.rig.parts.chest; s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
      s.mPoint1 = new J.RVec3(-hand.comL.x, -0.155 - hand.comL.y, -hand.comL.z); s.mPoint2 = new J.RVec3(0.05 - ch.comL.x, 0.12 - ch.comL.y, -0.13 - ch.comL.z); s.mMinDistance = 0; s.mMaxDistance = 0.12;
      const c = s.Create(hand.body, ch.body); this.ctx.system.AddConstraint(c); this.ties.set(f, c); J.destroy(s);
    }
  }
  /** Thrown with a will, a man is as good as a log: he goes on, and those behind him go too. */
  private bowl(f: Fighter, o: Fighter, to: Vector3) {
    this.events.push({ type: 'boon', who: f.id, id: 'hand_brow+hand_door' }); for (const n of ['chest', 'pelvis'] as const) o.rig.parts[n].impulse(tC.copy(to).multiplyScalar(80));
    for (const q of this.here) { if (q === f || q === o || !q.able || q.mount) continue; const x = q.pos.x - o.pos.x, z = q.pos.z - o.pos.z, d = Math.hypot(x, z) || 1; if (d > 1.9 || (x * to.x + z * to.z) / d < 0.6) continue; q.rig.parts.chest.impulse(tC.copy(to).multiplyScalar(90)); q.shake(1.1); }
  }
  private fist(f: Fighter, o: Fighter, r: Rigid, at: Vector3, d: Vector3, E: number, name: string) {
    const ld = d.clone().applyQuaternion(tq.copy(r.q).conjugate()), pos = r.toWorld(at, new Vector3()), part = r.part!;
    this.land({ att: f, vic: o, part, r, name, kind: 'blunt', slice: null, crush: crush(part, o.armour, at, ld, E), local: at, speed: 6, energy: E, edge: 0, pos, dir: d.clone(), thrown: false, bite: null, why: f.holding === o ? 'held fast' : 'at close quarters', sure: true, w: null });
    r.impulse(tC.copy(d).multiplyScalar(E * 0.35), pos);
  }
  /** The blows of a finishing move fall at set moments, on the real body, with the real cutting model. */
  private finishing(f: Fighter) {
    const fin = f.fin!, o = fin.foe, t = f.phaseT, w = f.weapon, b = o.rig.parts; if (!w) return;
    const near = Math.hypot(o.rig.parts.chest.p.x - f.pos.x, o.rig.parts.chest.p.z - f.pos.z) < Math.max(2.1, w.def.length + 0.7);
    const go = (at: number, n: number) => fin.step === n && t >= at && (fin.step = n + 1) > 0 && near;
    const hit = (r: Rigid, at: Vector3, u: Vector3, d: Vector3, E: number, point: boolean, cleft = false) => {
      const loc = (v: Vector3) => v.clone().applyQuaternion(tq.copy(r.q).conjugate()).normalize(), part = r.part!, ul = loc(u), dl = loc(d);
      if (cleft) { const n = new Vector3(1, 0, 0); ul.addScaledVector(n, -ul.dot(n)).normalize(); dl.addScaledVector(n, -dl.dot(n)).normalize(); } else if (part !== 'pelvis' && part !== 'chest' && !point) { // true the edge across the neck, or the limb
        const n = new Vector3().crossVectors(ul, dl); if (n.y < 0) n.negate(); n.add(new Vector3(0, 1.6, 0)).normalize(); ul.addScaledVector(n, -ul.dot(n)).normalize(); dl.addScaledVector(n, -dl.dot(n)).normalize();
      }
      const s = drive({ part, keep: r.keep, armour: o.armour, c: at.clone(), u: ul, d: dl, lo: -0.16, hi: 0.16, joules: E * f.might, point }), pos = r.toWorld(at, new Vector3());
      const bite: Bite | null = point || !s.through ? null : { w, r, vic: o, point: false, yc: w.def.length * 0.6, at, u: ul, d: dl, stop: s.depth, thick: s.thick, through: true, t: 0 }; if (bite) this.bites.push(bite);
      this.land({ att: f, vic: o, part, r, name: w.def.name, kind: point ? 'thrust' : 'cut', slice: s, crush: null, local: at.clone(), speed: 12, energy: E, edge: 0, pos, dir: d.clone().normalize(), thrown: false, bite, why: 'at your mercy', sure: true, w });
    };
    const fwd = new Vector3(-Math.sin(f.heading), 0, -Math.cos(f.heading)), right = new Vector3(-fwd.z, 0, fwd.x).multiplyScalar(f.side), up = new Vector3(0, 1, 0), blade = up.clone().applyQuaternion(w.q);
    const bs = BEATS[fin.kind]; if (bs) {
      const q = bs[fin.step], swing = right.clone().multiplyScalar(-0.72).addScaledVector(up, q?.on === 'leg' ? -0.3 : -0.7), fall = up.clone().negate().addScaledVector(fwd, 0.15), sharp = w.def.sharp, last = bs[bs.length - 1].at;
      const club = (r: Rigid, d: Vector3, E: number) => this.fist(f, o, r, r.toLocal(tC.copy(r.p).addScaledVector(d, -0.08), new Vector3()), d.normalize(), E, w.def.name);
      if (q && go(q.at, fin.step)) {
        if (q.on === 'arm' || q.on === 'leg') { const l = limbOf(o, q.on); if (l.chunk === 0) { if (sharp) hit(l, new Vector3(0, q.on === 'leg' ? 0.08 : 0, 0), fwd, swing, 300, false); else club(l, swing, 210); } }
        else if (q.go === 'stab') { if (q.on === 'face') { if (o.rig.has('head')) hit(b.head, new Vector3(0, -0.02, -0.1), right, blade, 170, true); } else { const c = q.on === 'back' ? b.chest : b.pelvis; hit(c, new Vector3(0.02, q.on === 'back' ? 0.03 : 0.11, q.on === 'back' ? 0.12 : -0.12), right, blade, 200, true); } }
        else if (o.rig.has('head')) { if (!sharp) club(b.head, fall, q.at === last ? 240 : 150); else if (q.on === 'skull') hit(b.head, new Vector3(0.006, 0.1, 0), fwd, fall, 320, false, true); else hit(b.head, new Vector3(0, -0.112, 0.012), blade, o.rig.parts.head.p.y < 0.9 ? fall : swing, 280, false); }
      }
      // The boot goes against him, and the point comes out of the other side of the matter.
      if (fin.kind === 'spit' && fin.step === 1 && t > 1.2) { fin.step = 2; if (near) for (const r of o.rig.main) { r.readVel(); r.v.addScaledVector(fwd, 2.6).addScaledVector(up, 0.5); r.writeVel(); } }
      if (fin.step >= bs.length && t > last + 0.4 && o.alive && near) o.die({ quarter: 'cut to pieces', hew: 'cut down', split: 'the skull was split', face: 'run through the face', back: 'run through from behind', spit: 'run through the belly', pulp: 'the skull was crushed', stave: 'the skull was crushed' }[fin.kind as 'pulp']);
      if (t > FINISH_TIME[fin.kind] - 0.05 && o.pinned > 0) o.pinned = 0; return;
    }
    if (fin.kind === 'behead') { if (go(0.72, 0) && o.rig.has('head')) hit(b.head, new Vector3(0, -0.112, 0.012), blade, right.clone().multiplyScalar(-0.72).addScaledVector(up, -0.7), 260, false); }
    else if (fin.kind === 'throat') { if (go(0.46, 0) && o.rig.has('head')) hit(b.head, new Vector3(0, -0.112, -0.02), right, fwd, 62, false); }
    else if (fin.kind === 'impale') { if (go(0.57, 0)) { const c = b.chest, face = up.clone().applyQuaternion(tq.copy(c.q).conjugate()).z < 0 ? -1 : 1; hit(c, new Vector3(-0.025, 0.05, 0.115 * face), right, blade, 150, true); } }
    else if (fin.kind === 'open') {
      if (go(0.32, 0)) hit(b.pelvis, new Vector3(0.02, 0.105, -0.12), right, blade, 120, true);
      if (go(0.68, 1) && o.rig.has('pelvis')) hit(b.pelvis, new Vector3(0, 0.105, -0.12), right, fwd, 190, false);
    } else if (go(0.73, 0)) {
      const h = b.head, d = up.clone().negate().addScaledVector(fwd, 0.15);
      if (w.def.sharp && fin.kind === 'cleave' && o.rig.has('head')) hit(h, new Vector3(0, -0.112, 0.012), blade, d, 260, false); else this.fist(f, o, h, h.toLocal(tC.copy(h.p).addScaledVector(d, -0.1), new Vector3()), d, 190, w.def.name);
    }
    if (fin.kind === 'impale' && t > 0.98 && o.alive && fin.step === 1) { fin.step = 2; o.die('run through the heart'); }
    if (t > FINISH_TIME[fin.kind] - 0.05 && o.pinned > 0) o.pinned = 0;
  }
  /** Let the weapon fly, turning so that the point arrives first. */
  private hurl(f: Fighter) {
    const w = f.weapon!, o = f.foe, from = w.com.clone(), aim = new Vector3(0, Math.sin(f.pitch), -Math.cos(f.pitch)).applyAxisAngle(new Vector3(0, 1, 0), f.heading), v = (w.def.throwSpeed ?? 10.5) * (0.6 + 0.4 * f.strength) * Math.sqrt(f.gifts.cast);
    let far = 5; if (o && o.alive) { const to = o.rig.parts.chest.p.clone().sub(from), d = to.length(); if (to.normalize().dot(aim) > 0.93) { far = d; aim.copy(to); } }
    const time = far / v; aim.multiplyScalar(v); aim.y += 4.9 * time; f.weapon = null; w.release(); w.thrower = f.id; w.flying = 1e-4; this.flown.set(w, new Set());
    this.ctx.bi.SetObjectLayer(w.body.GetID(), Layer.WEAPON); w.read();
    // Angle left to turn before the point leads.
    const blade = tA.set(0, 1, 0).applyQuaternion(w.q), dir = tB.copy(aim).normalize(), axis = tC.crossVectors(blade, dir), a = Math.atan2(axis.length(), blade.dot(dir)); axis.normalize();
    w.v.copy(aim); w.w.copy(axis).multiplyScalar((a + (far > 6 && w.def.length < 1.1 ? Math.PI * 2 : 0)) / Math.max(0.12, time)); w.writeVel(); this.events.push({ type: 'hurl', who: f.id });
  }
  /** Pots leave the hand, burst, and the ground burns. Beasts will not stand it. */
  private naphtha() {
    for (const f of this.here) if (f.tossing > 0.2 && f.tossing - DT <= 0.2) { const o = f.foe, h = f.rig.parts[f.side > 0 ? 'foreArmL' : 'foreArmR'].p, p = new Vector3(h.x, Math.max(1.5, h.y + 0.25), h.z), fx = -Math.sin(f.heading), fz = -Math.cos(f.heading), up = Math.max(-0.3, Math.min(0.7, f.pitch + 0.3)), v = 11.5, d = new Vector3(fx * Math.cos(up), Math.sin(up), fz * Math.cos(up)).multiplyScalar(v); void o; this.fires.toss(p.addScaledVector(d, 0.02), d, f.id, f.team); this.events.push({ type: 'blaze', what: 'toss', pos: vec(p), who: f.id }); }
    this.fires.step(DT, this.here, (p) => this.stable.some((h) => !h.dead && Math.hypot(h.p.x - p.x, h.p.z - p.z) < (h instanceof Elephant ? 1 : 0.5) && p.y < h.p.y + 1)); if (this.tick % 24 === 0) for (const h of this.stable) if (!h.dead && this.fires.at(h.p.x, h.p.z, h instanceof Elephant ? 2.2 : 1.4)) { if (h instanceof Elephant) h.rage(11); else h.startle(0.5); }
  }
  private fly() { for (const w of this.weapons) if (w.flying > 0) { w.flying += DT; if (w.flying > 2.5 || (w.flying > 0.2 && w.v.lengthSq() < 5) || (w.flying > 0.2 && w.com.y < 0.08)) this.settle(w); } }
  private settle(w: Weapon) { w.flying = 0; this.flown.delete(w); if (w.holder < 0) this.ctx.bi.SetObjectLayer(w.body.GetID(), Layer.DEBRIS); }

  /** Counts frames where two blades passed through one another. Used by tests to keep the physics honest. */
  private watchTunnel(met: boolean) {
    const a = this.fighters[0].weapon, b = this.fighters[1].weapon;
    if (!a || !b || a.holder < 0 || b.holder < 0) { this.lastSide = 0; return; }
    const ua = tA.set(0, 1, 0).applyQuaternion(a.q), ub = tB.set(0, 1, 0).applyQuaternion(b.q);
    const n = tC.crossVectors(ua, ub), l2 = n.lengthSq();
    if (l2 < 0.03) { this.lastSide = 0; return; }
    const r = tD.copy(b.p).sub(a.p);
    const s = tE.crossVectors(r, ub).dot(n) / l2, u = tE.crossVectors(r, ua).dot(n) / l2;
    if (s < 0.05 || u < 0.05 || s > a.def.length - 0.02 || u > b.def.length - 0.02) { this.lastSide = 0; return; }
    const side = Math.sign(r.dot(n));
    if (this.lastSide && side !== this.lastSide && !met) this.tunnels++;
    this.lastSide = side;
  }
}

const NOBODY: Partial<Fighter> = { id: -1, phase: 'ready', might: 1, gifts: PLAIN, name: 'an archer', thrust: false, bodyTurn: 0 };
const [tA, tB, tC, tD, tE, tF] = Array.from({ length: 6 }, () => new Vector3());
const tq = new Quaternion();
const vec = (v: Vector3): Vec => ({ x: v.x, y: v.y, z: v.z });

function momentumAt(f: Fighter, p: Vector3) {
  const w = f.weapon; if (!w) return 0;
  const v = w.velAt(p, new Vector3()), s = v.length();
  return s < 0.01 ? 0 : w.effMass(p, v.clone().normalize()) * s;
}

/** What came off, in words. */
function pieceName(part: PartName, at: Vector3, cut: Split): string {
  const side = part.endsWith('R') ? 'right ' : part.endsWith('L') ? 'left ' : '', y = at.y;
  if (part === 'head') return y > -0.045 ? 'the top of the skull' : 'the head';
  if (part.startsWith('fore')) return side + (y < -0.08 ? 'hand' : 'forearm');
  if (part.startsWith('upper')) return side + 'arm';
  if (part.startsWith('foot')) return side + 'foot';
  if (part.startsWith('shin')) return side + (y < -0.1 ? 'foot' : 'leg below the knee');
  if (part.startsWith('thigh')) return side + 'leg';
  return cut.lost.includes('pelvis') ? 'the body in two' : cut.lost.includes('head') ? 'the head and shoulder' : 'a piece of the body';
}
export { PARTS };

/** The guard is on the side the blow comes from. */
const covers = (att: Fighter, vic: Fighter) => { const l = Math.hypot(vic.gx, vic.gy); return l > 0.25 && (vic.gx * att.dir.x - vic.gy * att.dir.y) / l > 0.6; };
/** Say why the blow got through, in terms the loser can act on. */
function explain(att: Fighter, vic: Fighter, pos: Vector3): string {
  if (!vic.able) return 'already beaten';
  if (vic.phase === 'stunned') return 'still reeling from the last blow';
  if (vic.phase === 'windup') return 'caught winding up';
  if (vic.phase === 'release') return 'both struck; this landed first';
  if (vic.phase === 'recover') return vic.landed ? 'caught recovering' : 'caught recovering from a miss';
  if (vic.phase === 'kick' || vic.phase === 'shove') return 'caught off balance in a kick or shove';
  if (vic.heldBy) return 'held fast';
  if (vic.air > 0) return 'caught in the air';
  if (!vic.weapon) return 'disarmed';
  if (vic.guarding) {
    const local = pos.clone().sub(vic.pos).applyAxisAngle(new Vector3(0, 1, 0), -vic.heading);
    const from = att.thrust ? 'a thrust' : side(-attLocalX(att), -att.dir.y);
    if (vic.guardT < 0.12) return `guard came up too late against ${att.thrust ? from : 'the blow from ' + from}`;
    if (att.thrust) return 'the thrust slipped past the guard';
    const right = covers(att, vic);
    if (right) return Math.hypot(att.pos.x - vic.pos.x, att.pos.z - vic.pos.z) < 1.2 ? 'right guard, but too close for the blade to cover it' : 'right guard, but the blow got around the blade';
    return `guard was ${side(vic.gx, vic.gy)}, blow came from ${from}${local.y < -0.15 ? ', aimed low' : ''}`;
  }
  return 'no guard up';
}
/** An attack's travel, seen from the defender's side (mirrored). */
const attLocalX = (a: Fighter) => -a.dir.x;
function side(x: number, y: number) {
  const v = y > 0.45 ? 'high' : y < -0.45 ? 'low' : '', h = x > 0.35 ? 'right' : x < -0.35 ? 'left' : '';
  return [v, h].filter(Boolean).join(' ') || 'centered';
}
export { side as sideName, jr };
