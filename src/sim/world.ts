// The duel: owns physics, steps fighters, and turns contacts into parries and wounds.
import { Quaternion, Vector3 } from 'three';
import { J, loadJolt } from './jolt';
import { Fighter } from './fighter';
import { Layer, NUM_LAYERS, Weapon, initScratch, jr, makeFilters, type PartName, type PhysCtx, PART_NAMES, Rigid } from './rig';
import type { HitKind, Severity, SimEvent, Vec } from './types';
import { WEAPONS, zoneAt } from './weapons';
import type JoltNS from 'jolt-physics/wasm-compat';

export const HZ = 240;
export const DT = 1 / HZ;
export const YARD = 9;

interface Ref { rigid: Rigid; fighter?: Fighter; part?: PartName; weapon?: Weapon }
interface Touch { a: Ref; b: Ref; pos: Vector3; normal: Vector3; vel: Vector3; fresh: boolean }

/** Joules a clean blow must carry to ruin each part. Tuned for play, informed by scale, not medical data. */
const TOUGH: Record<PartName, number> = {
  head: 48, chest: 155, pelvis: 150, upperArmR: 52, upperArmL: 52, foreArmR: 42, foreArmL: 42,
  thighR: 78, thighL: 78, shinR: 58, shinL: 58, footR: 40, footL: 40,
};

export interface FighterSpec { name: string; weapon: string }

export class World {
  readonly fighters: Fighter[] = [];
  readonly weapons: Weapon[] = [];
  events: SimEvent[] = [];
  time = 0;
  private jolt: JoltNS.JoltInterface;
  private listener: JoltNS.ContactListenerJS;
  private refs = new Map<number, Ref>();
  private touches: Touch[] = [];
  private clashCd = 0;
  private bindT = 0; private bindGap = 1;
  private clashThisSwing = new Set<string>();
  /** Consecutive steps where the two blades swapped sides without touching (a physics miss). */
  tunnels = 0;
  private lastSide = 0;
  ctx: PhysCtx;

  static async create(specs: [FighterSpec, FighterSpec], gap = 3.4) { await loadJolt(); return new World(specs, gap); }

  private constructor(specs: [FighterSpec, FighterSpec], gap: number) {
    initScratch();
    const s = new J.JoltSettings();
    s.mMaxBodies = 128; s.mMaxBodyPairs = 1024; s.mMaxContactConstraints = 1024; s.mMaxWorkerThreads = 0;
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
    ps.mNumVelocitySteps = 8; ps.mNumPositionSteps = 2; ps.mSpeculativeContactDistance = 0.03;
    system.SetPhysicsSettings(ps);
    const f = makeFilters();
    this.ctx = { system, bi: system.GetBodyInterface(), aliveFilter: f.alive, limpFilter: f.limp };

    // Ground and four walls.
    this.box(0, -0.5, 0, YARD + 2, 0.5, YARD + 2);
    this.box(YARD + 0.5, 2, 0, 0.5, 2.5, YARD + 1); this.box(-YARD - 0.5, 2, 0, 0.5, 2.5, YARD + 1);
    this.box(0, 2, YARD + 0.5, YARD + 1, 2.5, 0.5); this.box(0, 2, -YARD - 0.5, YARD + 1, 2.5, 0.5);

    this.listener = new J.ContactListenerJS();
    this.listener.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
    this.listener.OnContactAdded = (a, b, m) => this.touch(a, b, m, true);
    this.listener.OnContactPersisted = (a, b, m) => this.touch(a, b, m, false);
    this.listener.OnContactRemoved = () => {};
    system.SetContactListener(this.listener);

    const emit = (e: SimEvent) => this.events.push(e);
    specs.forEach((sp, i) => {
      const fighter = new Fighter(this.ctx, i, sp.name, 0, i === 0 ? gap / 2 : -gap / 2, i === 0 ? 0 : Math.PI, emit);
      for (const p of PART_NAMES) this.refs.set(fighter.rig.parts[p].ptr, { rigid: fighter.rig.parts[p], fighter, part: p });
      this.fighters.push(fighter);
      const w = new Weapon(this.ctx, WEAPONS[sp.weapon], 100 + i, new Vector3(i ? 3 : -3, 1, 0), new Quaternion());
      this.refs.set(w.ptr, { rigid: w, weapon: w }); this.weapons.push(w);
      fighter.arm(w);
    });
    this.fighters[0].foe = this.fighters[1]; this.fighters[1].foe = this.fighters[0];
    this.jolt.GetPhysicsSystem().OptimizeBroadPhase();
  }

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
    this.time += DT;
    this.clashCd -= DT; this.bindGap += DT;
    for (const f of this.fighters) f.save();
    for (const w of this.weapons) w.save();
    for (const f of this.fighters) f.think(DT, this.weapons);
    for (const f of this.fighters) f.drive(DT);
    this.strikes();
    this.touches.length = 0;
    this.jolt.Step(DT, 1);
    for (const f of this.fighters) f.read();
    for (const w of this.weapons) w.read();
    const met = this.resolve();
    this.watchTunnel(met);
  }

  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }

  // ------------------------------------------------------------------ contacts
  private touch(pa: number, pb: number, pm: number, fresh: boolean) {
    let a = this.refs.get(pa), b = this.refs.get(pb);
    if (!a || !b) return;
    if (!a.weapon) { const t = a; a = b; b = t; }
    if (!a.weapon) return;
    const m = J.wrapPointer(pm, J.ContactManifold);
    const c = m.GetWorldSpaceContactPointOn1(0);
    const pos = new Vector3(c.GetX(), c.GetY(), c.GetZ());
    const n = m.mWorldSpaceNormal;
    const normal = new Vector3(n.GetX(), n.GetY(), n.GetZ());
    // Speeds before the engine resolves the collision: this is what the blow carried.
    a.rigid.readVel(); b.rigid.readVel();
    const vel = a.rigid.velAt(pos, new Vector3()).sub(b.rigid.velAt(pos, new Vector3()));
    this.touches.push({ a, b, pos, normal, vel, fresh });
  }

  private resolve(): boolean {
    let met = false;
    for (const t of this.touches) {
      const wa = t.a.weapon!, wb = t.b.weapon;
      if (wb) {
        if (wa.holder >= 0 && wb.holder >= 0 && wa.holder !== wb.holder) { met = true; this.clash(t, this.fighters[wa.holder], this.fighters[wb.holder]); }
      }
    }
    for (const t of this.touches) if (t.b.fighter && t.a.weapon!.holder >= 0) this.hit(t, this.fighters[t.a.weapon!.holder], t.b.fighter, t.b.part!);
    if (!met) { if (this.bindGap > 0.12) this.bindT = 0; }
    return met;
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
        const weak = force * (1.35 - 0.75 * def.stamina) > 8.6;
        def.shake(weak ? 0.24 : fresh ? 0 : 0.05);
        if (weak) { push('weak'); def.stun(fresh ? 0.16 : 0.3); att.recover(0.34); return; }
        push(fresh ? 'perfect' : 'parry');
        def.riposteT = fresh ? 0.75 : 0.5;
        att.recover(fresh ? 0.7 : 0.56); att.shake(fresh ? 0.14 : 0.05); att.stamina -= fresh ? 0.07 : 0.045;
        return;
      }
      push('touch');
      return;
    }
    if (speed > 3) push('touch');
  }

  private hit(t: Touch, att: Fighter, vic: Fighter, part: PartName) {
    const w = t.a.weapon!;
    const striking = att.phase === 'release';
    if (att === vic) return;
    const speed = t.vel.length();
    if (speed < (striking ? 2.5 : 5.5)) return;
    if (att.struck.has(part) || att.struck.size >= 2) return;

    const inv = tq.copy(w.q).conjugate();
    const lp = tA.copy(t.pos).sub(w.p).applyQuaternion(inv);
    const lv = tB.copy(t.vel).applyQuaternion(inv);
    const zone = zoneAt(w.def, lp.y);
    const dir = tC.copy(t.vel).normalize();
    const m = w.effMass(t.pos, dir);
    const along = lv.y / speed;
    let kind: HitKind, energy: number, factor: number, edge = 0;
    if (zone === 'tip' && w.def.sharp && along > 0.6) {
      kind = 'thrust';
      // Arm and shoulder follow a thrust in, so more than the blade's own weight is behind it.
      energy = 0.5 * (w.mass + 2.2) * lv.y ** 2; factor = 1.55;
    } else if ((zone === 'blade' || zone === 'tip') && w.def.sharp) {
      const flat = Math.hypot(lv.x, lv.z);
      edge = Math.acos(Math.min(1, Math.abs(lv.x) / Math.max(flat, 1e-3)));
      energy = 0.5 * m * flat * flat;
      if (edge > 1.0) { kind = 'flat'; factor = 0.3; }
      else { kind = 'cut'; factor = 1.25 - 0.85 * (edge / 1.0) ** 1.5; }
    } else {
      kind = 'blunt'; energy = 0.5 * m * speed * speed;
      factor = zone === 'head' ? 1.65 : 0.35;
    }
    if (energy < 5) return;
    att.struck.add(part);
    if (!att.landed) { att.landed = true; att.landedAt = att.phaseT; }

    let sev = (energy * factor) / TOUGH[part];
    const before = vic.wounds[part];
    const why = explain(att, vic, t);
    const wasOpen = vic.phase === 'windup' || vic.phase === 'recover' || vic.phase === 'release';
    const total = before + sev;
    if (!vic.safe) vic.wounds[part] = total;
    if (vic.safe) { /* reported, not suffered */ }
    else if (kind === 'cut' || kind === 'thrust') vic.bleed += Math.min(0.07, 0.022 * sev * (kind === 'thrust' ? 1.4 : 1) + (total >= 1 ? 0.035 : 0));
    else if (kind === 'blunt') vic.bleed += Math.min(0.01, 0.004 * sev);

    let severity: Severity = sev < 0.12 ? 'graze' : sev < 0.4 ? 'cut' : 'deep';
    if (total >= 1 && before < 1) severity = 'ruined';
    const vital = part === 'head' || part === 'chest' || part === 'pelvis';
    const fatal = vic.alive && vital && total >= 1;
    if (fatal) severity = 'fatal';

    this.events.push({
      type: 'hit', attacker: att.id, victim: vic.id, kind, part, severity, speed, energy, edgeAngle: edge, weapon: w.def.name,
      pos: vec(t.pos), dir: vec(dir), why, bodyTurn: striking ? att.bodyTurn : 0,
      harm: sev, safe: vic.safe,
      local: vec(tA.copy(t.pos).sub(t.b.rigid.p).applyQuaternion(tq.copy(t.b.rigid.q).conjugate())),
    });
    if (!vic.alive) return;
    const poise = sev * (kind === 'blunt' ? 0.75 : 0.42) * (part === 'head' ? 1.7 : 1) * (wasOpen ? 1.2 : 1);
    if (fatal && !vic.safe) { vic.die(part === 'head' ? `struck in the head (${kind})` : `${kind} to the ${part === 'chest' ? 'chest' : 'belly'}`); return; }
    // Scratches sting; real wounds stagger, and losing a limb is a shock the whole body feels.
    const ruined = severity === 'ruined';
    if (sev > 0.18) vic.stun((0.12 + 0.5 * Math.min(1, sev)) * (kind === 'blunt' ? 1.35 : 1) + (ruined ? 0.35 : 0));
    vic.stamina -= 0.12 * Math.min(1, sev) + (ruined ? 0.25 : 0);
    if (vic.weapon && vic.armDamage() >= 1) vic.drop();
    if (vic.safe) { vic.shake(poise); return; }
    vic.shake(poise + (total >= 1 && /thigh|shin/.test(part) ? 0.35 : 0));
    if (vic.able && vic.armDamage(1) >= 1 && vic.armDamage(-1) >= 1) vic.giveUp();
    else if (vic.able && vic.lameLegs === 2) vic.giveUp();
  }

  /** Kicks and shoves. */
  private strikes() {
    for (const f of this.fighters) {
      if ((f.phase !== 'kick' && f.phase !== 'shove') || f.kickDone) continue;
      const shove = f.phase === 'shove';
      if (f.phaseT < (shove ? 0.14 : 0.25)) continue;
      f.kickDone = true;
      const o = this.fighters[1 - f.id];
      const to = tA.copy(o.pos).sub(f.pos); to.y = 0;
      const d = to.length(); to.normalize();
      const fwd = tB.set(-Math.sin(f.heading), 0, -Math.cos(f.heading));
      const landed = d < (shove ? 1.1 : 1.28) && to.dot(fwd) > 0.65 && o.alive;
      this.events.push({ type: 'kick', who: f.id, landed, shove });
      if (!landed) { f.shake(shove ? 0.06 : 0.18); f.stamina -= 0.03; continue; }
      const open = o.phase === 'windup' || o.phase === 'release' || o.phase === 'recover' || o.stamina < 0.2;
      const j = shove ? 125 : 105;
      const chest = o.rig.parts.chest, pel = o.rig.parts.pelvis;
      chest.impulse(tC.copy(to).multiplyScalar(j * (shove ? 0.75 : 0.35)));
      pel.impulse(tC.copy(to).multiplyScalar(j * (shove ? 0.25 : 0.65)));
      if (!o.steady) o.guarding = false;
      o.stamina -= 0.08;
      o.shake((shove ? 0.4 : 0.3) + (open ? 0.3 : 0));
      o.stun(shove ? 0.42 : 0.5);
    }
  }

  /** Counts frames where two blades passed through one another. Used by tests to keep the physics honest. */
  private watchTunnel(met: boolean) {
    const [a, b] = this.weapons;
    if (a.holder < 0 || b.holder < 0) { this.lastSide = 0; return; }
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

const [tA, tB, tC, tD, tE] = Array.from({ length: 5 }, () => new Vector3());
const tq = new Quaternion();
const vec = (v: Vector3): Vec => ({ x: v.x, y: v.y, z: v.z });

function momentumAt(f: Fighter, p: Vector3) {
  const w = f.weapon; if (!w) return 0;
  const v = w.velAt(p, new Vector3()), s = v.length();
  return s < 0.01 ? 0 : w.effMass(p, v.clone().normalize()) * s;
}

/** Say why the blow got through, in terms the loser can act on. */
function explain(att: Fighter, vic: Fighter, t: Touch): string {
  if (!vic.able) return 'already beaten';
  if (vic.phase === 'stunned') return 'still reeling from the last blow';
  if (vic.phase === 'windup') return 'caught winding up';
  if (vic.phase === 'release') return 'both struck; this landed first';
  if (vic.phase === 'recover') return vic.landed ? 'caught recovering' : 'caught recovering from a miss';
  if (vic.phase === 'kick' || vic.phase === 'shove') return 'caught off balance in a kick or shove';
  if (!vic.weapon) return 'disarmed';
  if (vic.guarding) {
    const local = t.pos.clone().sub(vic.pos).applyAxisAngle(new Vector3(0, 1, 0), -vic.heading);
    const from = att.thrust ? 'a thrust' : side(-attLocalX(att), -att.dir.y);
    if (vic.guardT < 0.12) return `guard came up too late against ${att.thrust ? from : 'the blow from ' + from}`;
    if (att.thrust) return 'the thrust slipped past the guard';
    const l = Math.hypot(vic.gx, vic.gy), right = l > 0.25 && (vic.gx * att.dir.x - vic.gy * att.dir.y) / l > 0.6;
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
