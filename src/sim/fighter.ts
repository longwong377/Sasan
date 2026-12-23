// A fighter turns an Intent into limited muscle force. Poses say what the body is
// TRYING to do; mass, contact, wounds and tiredness decide what actually happens.
import { Quaternion, Vector3 } from 'three';
import { Rig, Rigid, Weapon, twoBone, basis, yawQuat, DIM, type PartName, type PhysCtx, PART_NAMES } from './rig';
import { idleIntent, type Intent, type SimEvent } from './types';

export type Phase =
  | 'ready' | 'windup' | 'release' | 'recover' | 'stunned' | 'kick' | 'shove' | 'pickup' | 'down' | 'yield' | 'dead';

export const TUNE = {
  strike: { torque: 6.8, force: 230, spin: 10.5, lead: 0.7, thrustSpeed: 7 },
  hold: { torque: 26, force: 260 },
  guard: { torque: 46, force: 420 },
  windup: 0.46, recover: 0.4, recoverHit: 0.32, recoverBlocked: 0.52,
  startAngle: 2.0, endAngle: 1.45,
  // Resting guard stance. Against a blow it is on the right side for, the arm then tracks the real blade (see meet()).
  pose: { hx: 0.41, hy: 1.12, hz: -0.43, tx: 0.3, tz: -0.18, ux: 0.28, uy: 1.7, uz: -0.42, ut: 0.6, twist: 0.5 },
};

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Foot { pos: Vector3; from: Vector3; to: Vector3; t: number; dur: number; yaw: number; fromYaw: number; toYaw: number }

export class Fighter {
  readonly rig: Rig;
  weapon: Weapon | null = null;
  /** +1 fights with the right hand, -1 with the left. */
  side = 1;
  intent: Intent;

  phase: Phase = 'ready';
  phaseT = 0;
  heading: number;
  yawRate = 0;
  pitch = 0;
  dir = { x: -0.8, y: -0.6 };
  thrust = false;
  swingId = 0;
  swingAngle = 0;
  /** Parts already struck by this swing, so one swing wounds a part once. */
  readonly struck = new Set<string>();
  landed = false;
  landedAt = 0;
  charge = 0;
  private recoverDur = 0.4;
  private windupScale = 1;

  guarding = false;
  guardT = 0;
  gx = 0.3; gy = 0.2;
  riposteT = 0;
  comboFrom = 0;

  stamina = 1;
  balance = 1;
  blood = 1;
  bleed = 0;
  readonly wounds = Object.fromEntries(PART_NAMES.map((p) => [p, 0])) as Record<PartName, number>;
  cause = '';
  support = 1;
  private downT = 0;
  private armTone = 1;
  private dodgeT = 0; private dodgeDir = new Vector3(); private dodgeCd = 0;
  foe: Fighter | null = null;
  /** How well the current guard covers the incoming blow, 0..1. */
  cover = 0;
  kickDone = false;
  yielded = false;
  /** Practice switches. Blows still land and push, but `safe` takes no wounds and never falls, */
  safe = false;
  /** `steady` is not even staggered, `tireless` never loses breath, `atEase` lowers the weapon out of the way. */
  steady = false; tireless = false; atEase = false;
  readonly tipVel = new Vector3();
  peakTip = 0;
  private feet: [Foot, Foot];
  private urge = [0, 0];
  private breath = 0;
  time = 0;

  constructor(ctx: PhysCtx, readonly id: number, readonly name: string, x: number, z: number, yaw: number, private emit: (e: SimEvent) => void) {
    this.rig = new Rig(ctx, id + 1, x, z, yaw);
    this.heading = yaw;
    this.intent = idleIntent(yaw);
    const mk = (n: PartName): Foot => {
      const p = this.rig.parts[n].p.clone(); p.y = 0;
      return { pos: p, from: p.clone(), to: p.clone(), t: 1, dur: 0.2, yaw, fromYaw: yaw, toYaw: yaw };
    };
    this.feet = [mk('footR'), mk('footL')];
  }

  get alive() { return this.phase !== 'dead'; }
  get able() { return this.phase !== 'dead' && this.phase !== 'yield' && this.phase !== 'down'; }
  get pos() { return this.rig.parts.pelvis.p; }
  get weaponFore(): PartName { return this.side > 0 ? 'foreArmR' : 'foreArmL'; }
  get weaponUpper(): PartName { return this.side > 0 ? 'upperArmR' : 'upperArmL'; }
  armDamage(side = this.side) {
    return side > 0 ? Math.max(this.wounds.upperArmR, this.wounds.foreArmR) : Math.max(this.wounds.upperArmL, this.wounds.foreArmL);
  }
  legDamage(right: boolean) {
    const w = this.wounds;
    return right ? Math.max(w.thighR, w.shinR, w.footR) : Math.max(w.thighL, w.shinL, w.footL);
  }
  get lameLegs() { return (this.legDamage(true) >= 1 ? 1 : 0) + (this.legDamage(false) >= 1 ? 1 : 0); }
  /** Overall muscle available to the weapon arm. */
  get strength() {
    return (0.55 + 0.45 * smooth(0, 0.45, this.stamina)) * (1 - 0.55 * Math.min(1, this.armDamage())) * (0.6 + 0.4 * smooth(0.25, 0.7, this.blood));
  }

  arm(w: Weapon) {
    const fore = this.rig.parts[this.weaponFore];
    const grip = handOf(fore);
    // Lay the weapon in the hand pointing forward and up.
    const q = new Quaternion();
    const y = new Vector3(0, 0.75, -0.66).normalize().applyQuaternion(yawQuat(this.heading));
    const x = new Vector3(0, 0.66, 0.75).normalize().applyQuaternion(yawQuat(this.heading)).negate();
    basis(x, y, q);
    w.place(grip, q, fore.v);
    w.attach(this.id, this.rig.group, fore);
    this.weapon = w;
  }
  drop() {
    if (!this.weapon) return;
    this.weapon.release(); this.weapon = null;
    this.emit({ type: 'drop', who: this.id });
    if (this.phase === 'windup' || this.phase === 'release') this.setPhase('stunned');
  }

  setPhase(p: Phase) { this.phase = p; this.phaseT = 0; if (p !== 'ready' && p !== 'recover') this.guarding = false; }

  stun(t: number) {
    if (!this.able || this.steady) return;
    if (this.phase === 'stunned') { this.recoverDur = Math.max(this.recoverDur - this.phaseT, t); this.phaseT = 0; return; }
    this.setPhase('stunned'); this.recoverDur = t;
  }
  /** Knock the fighter's poise. Below zero, they go down. */
  shake(amount: number) {
    if (this.steady) return;
    this.balance -= amount;
    if (this.safe) { this.balance = Math.max(0.15, this.balance); return; }
    if (this.balance < 0 && this.able) this.fall();
  }
  fall() {
    this.setPhase('down'); this.downT = 0; this.balance = 0.35;
    this.rig.setLimp(true); this.buckle();
    this.emit({ type: 'fall', who: this.id, dead: false });
  }
  /** The legs stop holding: knees give first, so nobody dies standing up. */
  private buckle() {
    const right = new Vector3(1, 0, 0).applyQuaternion(yawQuat(this.heading)), p = this.rig.parts;
    const turn = (r: Rigid, k: number) => { r.readVel(); r.w.addScaledVector(right, k); r.writeVel(); };
    turn(p.thighR, 3.2); turn(p.thighL, 2.4); turn(p.shinR, -3.6); turn(p.shinL, -2.6); turn(p.chest, -0.8);
  }
  die(cause: string) {
    if (!this.alive) return;
    this.cause = cause;
    this.drop();
    this.setPhase('dead'); this.rig.setLimp(true); this.buckle();
    this.emit({ type: 'fall', who: this.id, dead: true });
    this.emit({ type: 'death', who: this.id, cause });
  }
  giveUp() {
    if (!this.able) return;
    this.drop(); this.yielded = true; this.setPhase('yield');
    this.emit({ type: 'yield', who: this.id });
  }

  // ---------------------------------------------------------------- decisions
  private startWindup(thrust: boolean) {
    const i = this.intent;
    this.thrust = thrust && !!this.weapon?.def.canThrust;
    this.setDir(i.dirX, i.dirY);
    this.windupScale = this.riposteT > 0 ? 0.62 : 1;
    this.riposteT = 0; this.charge = 0;
    this.setPhase('windup'); this.swingId++;
  }
  private setDir(x: number, y: number) {
    const l = Math.hypot(x, y); if (l < 0.01) return;
    this.dir.x = x / l; this.dir.y = y / l;
  }
  get windupTime() {
    const inertia = this.weapon ? this.weapon.stats.swingInertia : 0.3;
    return TUNE.windup * this.windupScale * (0.78 + 0.62 * inertia) / Math.sqrt(this.strength);
  }

  think(dt: number, loose: Weapon[]) {
    const i = this.intent;
    this.time += dt; this.phaseT += dt;
    this.riposteT = Math.max(0, this.riposteT - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.breath += dt * (1.6 + 5 * (1 - this.stamina));

    if (this.tireless) this.stamina = 1;
    // Bleeding and breath.
    if (this.alive) {
      this.blood = Math.max(0, this.blood - this.bleed * dt);
      this.bleed = Math.max(0, this.bleed - this.bleed * 0.02 * dt);
      if (this.blood <= 0) this.die('bled out');
    }
    const resting = this.phase === 'ready' && !this.guarding;
    const cap = 0.35 + 0.65 * smooth(0, 0.8, this.blood) - 0.15 * Math.min(1, this.wounds.chest);
    if (this.stamina < cap) this.stamina = Math.min(cap, this.stamina + dt * (resting ? 0.13 : this.guarding ? 0.03 : 0.02));
    this.balance = Math.min(1, this.balance + dt * (this.phase === 'stunned' ? 0.12 : 0.3));

    if (!this.able) { this.guarding = false; this.stand(dt); return; }
    if (i.yield) { this.giveUp(); return; }

    // Turning. A committed swing turns slower, but the turn you do make goes into the blow.
    const maxRate = this.phase === 'release' ? 3.6 : this.phase === 'stunned' ? 1.5 : this.phase === 'windup' ? 4.5 : 7;
    const lame = this.lameLegs ? 0.5 : 1;
    const want = clamp(wrap(i.yaw - this.heading) * 14, -maxRate * lame, maxRate * lame);
    this.yawRate += clamp(want - this.yawRate, -60 * dt, 60 * dt);
    this.heading += this.yawRate * dt;
    this.pitch += clamp(clamp(i.pitch, -0.7, 0.5) - this.pitch, -3 * dt, 3 * dt);

    const canGuard = this.phase === 'ready' || (this.phase === 'recover' && this.phaseT > this.recoverDur * 0.45);
    if (i.guard && canGuard && this.weapon) {
      if (!this.guarding) { this.guarding = true; this.guardT = 0; if (this.phase === 'recover') this.setPhase('ready'); this.guarding = true; }
      this.guardT += dt;
    } else if (this.guarding) this.guarding = false;
    const g = Math.min(1, dt * 16);
    this.gx += (clamp(i.guardX, -1, 1) - this.gx) * g; this.gy += (clamp(i.guardY, -1, 1) - this.gy) * g;

    if (i.dodge && this.dodgeCd <= 0 && !this.lameLegs && (this.phase === 'ready' || this.phase === 'recover') && this.stamina > 0.05) {
      this.dodgeT = 0.2; this.dodgeCd = 0.75; this.stamina -= 0.1;
      const mx = i.moveX, mz = i.moveZ || (i.moveX ? 0 : -1);
      this.dodgeDir.set(mx, 0, -mz).normalize().applyQuaternion(yawQuat(this.heading));
    }

    switch (this.phase) {
      case 'ready':
        if (this.weapon && (i.attack || i.thrust)) this.startWindup(i.thrust);
        else if (i.kick && !this.lameLegs) { this.setPhase('kick'); this.kickDone = false; this.stamina -= 0.07; }
        else if (i.shove) { this.setPhase('shove'); this.kickDone = false; this.stamina -= 0.06; }
        else if (i.pickup && !this.weapon && this.nearest(loose)) this.setPhase('pickup');
        break;
      case 'windup': {
        const held = i.thrust || i.attack;
        if (held) {
          // You can change your mind between cut and thrust while the blow is still gathering.
          if (i.thrust !== this.thrust && this.weapon?.def.canThrust) { this.thrust = i.thrust; this.phaseT = Math.min(this.phaseT, this.windupTime * 0.45); }
          this.setDir(i.dirX, i.dirY);
        }
        if (i.feint || i.guard) {
          this.stamina -= 0.045; this.setPhase('ready'); this.emit({ type: 'feint', who: this.id });
          break;
        }
        // Holding a ready blow gathers a little more force, then only tires the arm.
        const over = this.phaseT - this.windupTime;
        if (over > 0) { this.charge = Math.min(1, over / 0.45); if (over > 0.6) this.stamina -= 0.09 * dt; }
        if ((!held && over >= 0) || over > 2.2) {
          this.setPhase('release'); this.struck.clear(); this.landed = false; this.peakTip = 0;
          this.swingAngle = -TUNE.startAngle; this.stamina -= 0.06;
          this.emit({ type: 'swing', who: this.id, thrust: this.thrust });
        }
        break;
      }
      case 'release': {
        if (i.feint && this.phaseT < 0.07) { this.stamina -= 0.07; this.setPhase('ready'); this.emit({ type: 'feint', who: this.id }); break; }
        const done = this.thrust ? this.phaseT > 0.34 : this.swingAngle > TUNE.endAngle - 0.12;
        const bitten = this.landed && this.phaseT > this.landedAt + 0.13;
        if (done || bitten || this.phaseT > 0.75) {
          if (!this.landed) { this.emit({ type: 'whiff', who: this.id }); this.stamina -= 0.04; }
          this.recover(this.landed ? TUNE.recoverHit : TUNE.recover);
        }
        break;
      }
      case 'recover':
        if (this.phaseT > this.recoverDur) this.setPhase('ready');
        break;
      case 'stunned':
        if (this.phaseT > this.recoverDur) this.setPhase('ready');
        break;
      case 'kick': if (this.phaseT > 0.62) this.setPhase('ready'); break;
      case 'shove': if (this.phaseT > 0.5) this.setPhase('ready'); break;
      case 'pickup':
        if (this.phaseT > 0.38 && !this.weapon) {
          const w = this.nearest(loose);
          if (w) {
            if (this.armDamage() >= 1) this.side = -this.side;
            this.arm(w); this.emit({ type: 'pickup', who: this.id });
          } else this.setPhase('ready');
        }
        if (this.phaseT > 0.7) this.setPhase('ready');
        break;
    }
    this.stamina = Math.max(0, this.stamina);
    this.stand(dt);
  }
  recover(dur: number) { this.setPhase('recover'); this.recoverDur = dur; }
  private nearest(loose: Weapon[]): Weapon | null {
    if (this.armDamage(1) >= 1 && this.armDamage(-1) >= 1) return null;
    let best: Weapon | null = null, bd = 1.5;
    for (const w of loose) {
      const d = Math.hypot(w.com.x - this.pos.x, w.com.z - this.pos.z);
      if (w.holder < 0 && d < bd) { bd = d; best = w; }
    }
    return best;
  }

  private stand(dt: number) {
    if (this.phase === 'dead') { this.support = 0; return; }
    if (this.phase === 'down') {
      this.downT += dt;
      this.support = 0;
      if (this.downT > 1.15 && this.pos.y < 1.2) {
        this.setPhase('stunned'); this.recoverDur = 0.95; this.support = 0.05;
        for (const f of this.feet) { f.t = 1; f.pos.set(this.pos.x, 0, this.pos.z); }
        // Get up facing the way we meant to.
      }
      return;
    }
    this.support = Math.min(1, this.support + dt * 1.25);
    if (this.support > 0.85) this.rig.setLimp(false);
  }

  // ---------------------------------------------------------------- muscles
  private frameQ = new Quaternion();
  private origin = new Vector3();
  private toWorld(v: Vector3) { return v.applyQuaternion(this.frameQ).add(this.origin); }

  drive(dt: number) {
    this.stamina = Math.max(0, this.stamina);
    const parts = this.rig.parts, sup = this.support;
    for (const r of this.rig.list) r.readVel();
    // Hold the body's weight in proportion to how well it is standing.
    if (sup > 0) {
      const dv = 9.81 * dt * Math.min(1, sup * 1.6);
      for (const r of this.rig.list) r.v.y += dv;
    }
    if (sup <= 0) { for (const r of this.rig.list) r.writeVel(); return; }

    const i = this.intent, pel = parts.pelvis, chest = parts.chest;
    const yielding = this.phase === 'yield';
    const kneel = yielding ? 1 : this.lameLegs ? 0.85 : 0;
    const crouch = this.phase === 'pickup' ? 0.3 * Math.sin(Math.min(1, this.phaseT / 0.7) * Math.PI) : 0;
    const height = DIM.pelvisY - 0.07 - 0.02 * Math.min(1, Math.hypot(i.moveX, i.moveZ)) - 0.36 * kneel - crouch - (this.phase === 'release' ? 0.03 : 0) - 0.03 * (1 - this.stamina);
    yawQuat(this.heading, this.frameQ);

    // --- pelvis: walking, balance, height
    const wish = tmp1.set(0, 0, 0);
    if (this.able && this.phase !== 'stunned' && this.phase !== 'pickup') {
      let sp = i.moveZ > 0 ? (i.run && this.phase === 'ready' && !this.guarding ? 3.9 : 2.3) : 1.85;
      if (this.phase === 'windup') sp *= 0.8; else if (this.phase === 'release') sp *= 1.05; else if (this.phase === 'recover') sp *= 0.55;
      else if (this.phase === 'kick' || this.phase === 'shove') sp *= 0.4;
      if (this.guarding) sp *= 0.75;
      sp *= [1, 0.3, 0.16][this.lameLegs] * (1 - 0.35 * Math.min(1, Math.max(this.legDamage(true), this.legDamage(false)))) * (0.75 + 0.25 * smooth(0, 0.3, this.stamina));
      const l = Math.hypot(i.moveX, i.moveZ);
      if (l > 0.05) wish.set(i.moveX * 0.88, 0, -i.moveZ).multiplyScalar(sp / Math.max(1, l));
      if (this.phase === 'release' && this.phaseT < 0.24 && i.moveZ >= 0 && !this.lameLegs) wish.z -= i.moveZ > 0.3 ? 1.2 : 0.6;
      wish.applyQuaternion(this.frameQ);
      // Nobody strolls chest to chest with an armed man: steps toward him fade out inside sword's length.
      // Running, or a shove, still closes the last of it.
      const o = this.foe;
      if (o && o.able && !(i.run && this.phase === 'ready') && this.phase !== 'shove') {
        const dx = o.pos.x - pel.p.x, dz = o.pos.z - pel.p.z, d = Math.hypot(dx, dz) || 1, toward = (wish.x * dx + wish.z * dz) / d;
        if (toward > 0) { const cut = toward * (1 - smooth(0.92, 1.2, d)) / d; wish.x -= dx * cut; wish.z -= dz * cut; }
      }
      if (this.dodgeT > 0) { this.dodgeT -= dt; wish.copy(this.dodgeDir).multiplyScalar(4.6); }
    }
    const grip = (this.dodgeT > 0 ? 34 : 13) * dt * (0.25 + 0.75 * this.balance) * sup;
    tmp2.set(wish.x - pel.v.x, 0, wish.z - pel.v.z);
    // Push the whole upper body, not just the hips, so walking does not whip the spine.
    const torsoV = tmp3.copy(pel.v).multiplyScalar(0.4).addScaledVector(chest.v, 0.6);
    tmp2.set(wish.x - torsoV.x, 0, wish.z - torsoV.z);
    if (tmp2.length() > grip) tmp2.setLength(grip);
    for (const n of BODY_PARTS) parts[n].v.add(tmp2);
    const lift = clamp((height - pel.p.y) * 11 - pel.v.y, -30 * dt, (24 + 30 * sup) * dt) * Math.min(1, sup * 2);
    for (const n of BODY_PARTS) parts[n].v.y += lift * (n === 'pelvis' ? 1 : 0.8);

    this.origin.set(pel.p.x, pel.p.y - DIM.pelvisY, pel.p.z);

    // --- torso pose
    let twist = 0, lean = 0.06, roll = 0;
    const d = this.dir;
    if (this.phase === 'windup') {
      const k = smooth(0, 1, this.phaseT / this.windupTime);
      twist = this.thrust ? -0.5 * k * this.side : d.x * 0.75 * k; lean = 0.02 - 0.1 * k * Math.max(0, -d.y);
    } else if (this.phase === 'release') {
      const k = this.thrust ? smooth(0, 0.18, this.phaseT) : smooth(-1.6, 1.0, this.swingAngle);
      twist = this.thrust ? (-0.5 + 1.0 * k) * this.side : d.x * (0.75 - 1.4 * k); lean = 0.04 + 0.2 * k;
    } else if (this.phase === 'recover') lean = 0.16;
    else if (this.phase === 'kick') lean = -0.2;
    else if (this.phase === 'shove') lean = 0.3 * smooth(0.08, 0.2, this.phaseT);
    else if (this.phase === 'stunned') { lean = 0.28; roll = 0.12; }
    else if (yielding) lean = 0.4;
    if (this.phase === 'pickup') lean = 0.8 * Math.sin(Math.min(1, this.phaseT / 0.7) * Math.PI);
    lean += 0.1 * (1 - smooth(0, 0.5, this.stamina)) + 0.015 * Math.sin(this.breath * 2);
    const tone = sup * (this.phase === 'stunned' ? 0.45 : 1);
    qa.setFromAxisAngle(X, -lean * 0.4);
    qb.setFromAxisAngle(Y, twist * 0.35);
    drive(pel, qc.copy(this.frameQ).multiply(qb).multiply(qa), 16, 0.35, 260 * tone * dt, this.yawRate);
    qa.setFromAxisAngle(X, -lean); qb.setFromAxisAngle(Y, twist); qd.setFromAxisAngle(Z, roll);
    drive(chest, qc.copy(this.frameQ).multiply(qb).multiply(qa).multiply(qd), 18, 0.35, 260 * tone * dt, this.yawRate);
    qa.setFromAxisAngle(X, clamp(this.pitch * 0.5, -0.4, 0.3) - lean * 0.3 - (yielding ? 0.5 : 0));
    drive(parts.head, qc.copy(this.frameQ).multiply(qa), 14, 0.3, 200 * tone * dt, this.yawRate);

    this.driveLegs(dt, tone, kneel);
    this.driveArms(dt, tone);
    for (const r of this.rig.list) r.writeVel();
  }

  private driveLegs(dt: number, tone: number, kneel: number) {
    const parts = this.rig.parts, pel = parts.pelvis;
    const speed = Math.hypot(pel.v.x, pel.v.z);
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1, f = this.feet[k], other = this.feet[1 - k];
      const lame = this.legDamage(k === 0) >= 1 || (this.phase === 'yield' && k === 0);
      // The sword-side foot leads; the other braces behind.
      const lead = (s === this.side ? -0.16 : 0.18) * (1 - 0.6 * Math.min(1, speed / 2));
      tmp1.set(s * 0.13, 0, kneel && lame ? 0.36 : kneel ? -0.2 : lead).applyQuaternion(this.frameQ);
      tmp1.x += pel.p.x + pel.v.x * 0.115; tmp1.z += pel.p.z + pel.v.z * 0.115; tmp1.y = 0;
      const off = Math.hypot(tmp1.x - f.pos.x, tmp1.z - f.pos.z), turn = Math.abs(wrap(this.heading - f.yaw));
      if (f.t >= 1) {
        const urge = off / (0.17 + 0.035 * speed) + turn / 0.7;
        // One foot stays planted; only a run or a lunge lets them overlap.
        if (urge > 1 && other.t >= (speed > 3 ? 0.8 : 1) && urge >= this.urge[1 - k] * 0.9) {
          f.t = 0; f.dur = clamp(0.25 - 0.045 * speed, 0.11, 0.25); f.from.copy(f.pos); f.fromYaw = f.yaw;
        }
      }
      this.urge[k] = f.t >= 1 ? off / (0.17 + 0.035 * speed) + turn / 0.7 : 0;
      if (f.t < 1) {
        f.to.copy(tmp1); f.toYaw = this.heading - s * 0.18;
        f.t = Math.min(1, f.t + dt / f.dur);
        const e = smooth(0, 1, f.t);
        f.pos.lerpVectors(f.from, f.to, e); f.yaw = f.fromYaw + wrap(f.toYaw - f.fromYaw) * e;
        f.pos.y = Math.sin(Math.PI * f.t) * (0.045 + 0.012 * speed);
        if (f.t >= 1) { f.pos.y = 0; this.emit({ type: 'step', who: this.id, pos: { x: f.pos.x, y: 0, z: f.pos.z } }); }
      }
      const names = k === 0 ? LEG_R : LEG_L;
      const hip = tmp2.set(s * DIM.hipX, DIM.hipY - DIM.pelvisY, 0).applyQuaternion(pel.q).add(pel.p);
      const ankle = tmp3.copy(f.pos); ankle.y += DIM.ankleY;
      let footPitch = 0, strong = 1;
      if (f.t < 1) footPitch = -0.3 * Math.sin(Math.PI * f.t);
      else if (!kneel) {
        // A trailing foot rolls onto its ball instead of leaving the ground.
        const roll = clamp((Math.hypot(ankle.x - hip.x, ankle.z - hip.z) - 0.24) * 3, 0, 0.8);
        footPitch = -roll; ankle.y += 0.1 * Math.sin(roll);
      }
      if (this.phase === 'kick' && s === -this.side) {
        const t = this.phaseT, c = smooth(0, 0.18, t) * (1 - smooth(0.42, 0.62, t)), x = smooth(0.17, 0.28, t);
        tmp4.set(s * 0.05, 0.62 + 0.33 * x, -0.28 - 0.5 * x).applyQuaternion(this.frameQ);
        tmp4.x += pel.p.x; tmp4.z += pel.p.z; tmp4.y += this.origin.y;
        ankle.lerp(tmp4, c); footPitch = 1.2 * c; strong = 1.8;
      }
      if (kneel && lame) footPitch = -1.2;
      const bend = tmp5.set(s * 0.25, 0.15, -1).applyQuaternion(this.frameQ);
      twoBone(hip, ankle, DIM.thigh, DIM.shin, bend, true, qa, qb);
      const t = (lame ? 0.6 : 1) * tone * strong;
      drive(parts[names[0]], qa, 45, 0.7, 1500 * t * dt, 0);
      drive(parts[names[1]], qb, 48, 0.7, 1700 * t * dt, 0);
      yawQuat(f.yaw, qc); qd.setFromAxisAngle(X, footPitch); qc.multiply(qd);
      drive(parts[names[2]], qc, 45, 0.7, 1800 * t * dt, 0);
    }
  }

  /** Where the hand and blade should be, in the fighter's own frame. Returns muscle limits. */
  private weaponPose(hand: Vector3, blade: Vector3, edge: Vector3, handV: Vector3, spin: Vector3): { torque: number; force: number; stiff: number } {
    const s = this.side, p = this.pitch;
    handV.set(0, 0, 0); spin.set(0, 0, 0);
    const tired = 1 - smooth(0.05, 0.45, this.stamina);
    const fwd = F.set(0, Math.sin(p), -Math.cos(p));
    if (this.phase === 'windup' || this.phase === 'release') {
      const rel = this.phase === 'release';
      if (this.thrust) {
        const k = rel ? smooth(0, 0.16, this.phaseT) : 0, w = smooth(0, 1, this.phaseT / this.windupTime);
        hand.set(s * (0.26 - 0.16 * k), 1.24 + 0.08 * k, -0.12 + (rel ? 0 : 0.16 * w));
        if (rel) { hand.addScaledVector(fwd, 0.16 + 0.62 * k); if (this.phaseT < 0.2) handV.copy(fwd).multiplyScalar(TUNE.strike.thrustSpeed * (0.9 + 0.15 * this.charge)); }
        else hand.z += 0.1;
        blade.copy(fwd); blade.x -= s * 0.1; blade.normalize();
        edge.set(0, -1, 0);
        return rel ? { torque: TUNE.guard.torque, force: TUNE.strike.force * 1.5, stiff: 24 } : { torque: 30, force: 260, stiff: 16 };
      }
      const T = tmpT.set(this.dir.x, this.dir.y, 0);
      if (p) { T.y *= Math.cos(p); T.z = this.dir.y * Math.sin(p); }
      let phi: number, handPhi = 0;
      if (!rel) phi = -TUNE.startAngle * (0.62 + 0.38 * smooth(0, 1, this.phaseT / this.windupTime));
      else {
        // Chase a point just ahead of where the blade really is. A heavy or blocked blade falls behind.
        const by = tmpB.set(0, 1, 0).applyQuaternion(this.weapon!.q).applyQuaternion(qi.copy(this.frameQ).conjugate());
        let a = Math.atan2(by.dot(T), by.dot(fwd));
        if (a > 2.7) a -= Math.PI * 2;
        this.swingAngle = Math.max(this.swingAngle - 0.3, a);
        phi = Math.min(TUNE.endAngle, a + TUNE.strike.lead);
        handPhi = Math.min(phi, a + 0.5);
      }
      const hp = clamp((rel ? handPhi : phi) * 0.82, -1.75, 1.3), r = 0.36 + 0.2 * Math.max(0, Math.cos(hp));
      hand.set(s * 0.05, 1.33, -0.08).addScaledVector(fwd, Math.cos(hp) * r).addScaledVector(T, Math.sin(hp) * r);
      if (this.dir.y > 0.2) hand.y += 0.06;
      blade.copy(fwd).multiplyScalar(Math.cos(phi)).addScaledVector(T, Math.sin(phi));
      edge.copy(fwd).multiplyScalar(-Math.sin(phi)).addScaledVector(T, Math.cos(phi));
      if (rel) {
        // The body's own turn adds to or steals from the blow.
        const into = clamp(1 + this.bodyTurn * 0.14, 0.6, 1.4), power = (1 + 0.14 * this.charge) * into * (this.landed ? 0.35 : 1);
        const ease = 1 - smooth(TUNE.endAngle - 0.6, TUNE.endAngle, this.swingAngle);
        const w = TUNE.strike.spin * into * ease * (0.45 + 0.55 * this.strength);
        spin.crossVectors(fwd, T).multiplyScalar(w);
        handV.copy(fwd).multiplyScalar(-Math.sin(hp)).addScaledVector(T, Math.cos(hp)).multiplyScalar(w * 0.82 * r);
        return { torque: TUNE.strike.torque * power, force: TUNE.strike.force * power, stiff: 13 };
      }
      return { ...TUNE.hold, torque: TUNE.hold.torque * 1.3, stiff: 15 };
    }
    if (this.guarding) {
      const gx = this.gx, gy = this.gy, hi = smooth(0.2, 0.8, gy), lo = smooth(0.15, 0.55, -gy) * (1 - hi);
      const g = TUNE.pose;
      hand.set(s * 0.02 + gx * g.hx, g.hy + gy * 0.1 - 0.07 * tired, g.hz);
      blade.set(gx * g.tx, 1, g.tz);
      // High guard: hand up on the weapon side, blade across the head, tip dropping to cover the far shoulder.
      if (hi > 0) { hand.lerp(tmpB.set(s * g.ux + gx * 0.1, g.uy, g.uz), hi); blade.lerp(tmpB.set(-s, 0.18 + g.ut * gx * s, -0.1), hi); }
      if (lo > 0) { hand.lerp(tmpB.set(s * 0.12 + gx * 0.28, 1.18, -0.42), lo); blade.lerp(tmpB.set(gx * 0.5 - s * 0.1, -0.8, -0.35), lo); }
      blade.normalize();
      this.meet(hand, blade);
      edge.set(gx >= 0 ? 1 : -1, 0, -0.6); if (hi > 0.5) edge.set(0, 1, -0.4);
      return { ...TUNE.guard, stiff: 21 };
    }
    if (this.atEase && this.phase === 'ready') {
      hand.set(s * 0.3, 0.86, 0.02); blade.set(s * 0.25, -0.95, 0.3).normalize(); edge.set(0, -0.3, -0.95);
      return { ...TUNE.hold, stiff: 9 };
    }
    // At rest: point toward the enemy, sinking as the arm tires.
    hand.set(s * 0.24, 1.06 - 0.12 * tired, -0.34);
    blade.set(-s * 0.16, 0.62 - 0.75 * tired, -0.75).normalize();
    edge.set(0, -0.75, -0.62);
    if (this.phase === 'recover') { hand.set(-this.dir.x * -0.18 + s * 0.08, 1.02, -0.36); return { torque: TUNE.hold.torque * 0.6, force: 200, stiff: 8 }; }
    if (this.phase === 'stunned') return { torque: 5, force: 90, stiff: 6 };
    if (this.phase === 'kick' || this.phase === 'shove') { hand.set(s * 0.34, 1.12, -0.12); blade.set(s * 0.3, 0.9, -0.2).normalize(); }
    return { ...TUNE.hold, stiff: 12 };
  }

  /**
   * Choosing the line is the player's job; finding the blade along that line is the trained arm's.
   * If the guard is on the side the blow is coming from, steer the strong part of our blade
   * across where theirs is about to be. A wrong guess gets no help at all.
   */
  private sweep = 0;
  private meet(hand: Vector3, blade: Vector3) {
    this.cover = 0;
    if (this.foe?.phase !== 'release' && this.foe?.phase !== 'windup') this.sweep = 0;
    const o = this.foe, w = o?.weapon;
    if (!o || !w || !(o.phase === 'release' || (o.phase === 'windup' && o.phaseT > o.windupTime * 0.7))) return;
    let match: number;
    if (o.thrust) match = 1 - smooth(0.45, 0.8, Math.hypot(this.gx, Math.max(0, this.gy)));
    else {
      const l = Math.hypot(this.gx, this.gy);
      match = l < 0.25 ? 0 : smooth(0.5, 0.8, (this.gx * o.dir.x - this.gy * o.dir.y) / l) * smooth(0.25, 0.5, l);
    }
    if (match <= 0) return;
    const inv = qe2.copy(this.frameQ).conjugate(), ahead = 0.05;
    const p = m1.copy(w.v).multiplyScalar(ahead).add(w.p).sub(this.origin).applyQuaternion(inv);
    const u = m2.set(0, 1, 0).applyQuaternion(w.q);
    u.addScaledVector(m3.crossVectors(w.w, u), ahead).applyQuaternion(inv).normalize();
    // Meet it about a forearm's length in front of the chest.
    const plane = -0.44;
    let s = u.z > 0.15 ? (plane - p.z) / u.z : w.def.length * 0.5;
    s = clamp(s, 0.18, w.def.length * 0.85);
    const c = m3.copy(p).addScaledVector(u, s);
    if (Math.abs(c.x) > 0.85 || c.y > 2.1 || c.y < 0.35 || c.z < -1.1) return;
    if (o.thrust) {
      // Beat a thrust aside: sweep through it from whichever side our blade is on.
      const mine = m4.copy(hand).addScaledVector(blade, this.weapon!.def.length * 0.4).x;
      if (this.sweep === 0) this.sweep = mine < c.x ? 1 : -1;
      c.x += this.sweep * (o.phase === 'release' ? 0.28 : -0.12);
    }
    else {
      // Never give ground along the blow's travel: hold the stance's line, pushed slightly into it.
      m4.copy(hand).addScaledVector(blade, this.weapon!.def.length * 0.4);
      const tx = -o.dir.x, ty = o.dir.y, hold = m4.x * tx + m4.y * ty - 0.07, now = c.x * tx + c.y * ty;
      c.x += tx * (hold - now); c.y += ty * (hold - now);
    }
    // Turn our blade square across theirs, keeping the way the stance was pointing.
    m4.copy(blade).addScaledVector(u, -blade.dot(u));
    if (m4.lengthSq() < 0.05) return;
    m4.normalize();
    const k = match * 0.9;
    this.cover = match;
    blade.lerp(m4, k).normalize();
    hand.lerp(c.addScaledVector(blade, -this.weapon!.def.length * 0.4), k);
  }

  /** Radians per second of body turn that go WITH the current swing (negative works against it). */
  get bodyTurn() { return this.thrust ? 0 : -this.dir.x * this.yawRate; }

  private driveArms(dt: number, tone: number) {
    const parts = this.rig.parts, chest = parts.chest;
    const up = parts[this.weaponUpper], fore = parts[this.weaponFore];
    const hand = h1, blade = h2, edge = h3, hv = h4, spin = h5;
    const lim = this.weaponPose(hand, blade, edge, hv, spin);
    this.toWorld(hand);
    blade.applyQuaternion(this.frameQ); edge.applyQuaternion(this.frameQ); hv.applyQuaternion(this.frameQ); spin.applyQuaternion(this.frameQ);
    const sh = h6.set(this.side * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p);
    const reach = (DIM.upperArm + DIM.foreArm) * 0.97;
    tmp1.copy(hand).sub(sh); if (tmp1.length() > reach) hand.copy(sh).add(tmp1.setLength(reach));
    const str = this.strength * tone * Math.min(1, this.armTone);
    const w = this.weapon;
    if (w) {
      w.readVel();
      edge.addScaledVector(blade, -edge.dot(blade)).normalize();
      // Either edge will do on a double-edged blade: use the nearer one.
      tmp2.set(1, 0, 0).applyQuaternion(w.q);
      if (tmp2.dot(edge) < 0 && this.phase !== 'release') edge.negate();
      if (this.phase === 'release' && tmp2.dot(edge) < 0) edge.negate();
      basis(edge, blade, qa);
      rotErr(w.q, qa, tmp3);
      const wantW = tmp3.multiplyScalar(lim.stiff);
      // Do not ask the wrist for more than it could ever give.
      if (wantW.length() > 24) wantW.setLength(24);
      if (spin.lengthSq() > 0) { // keep plane-correction but use the swing's own speed along the cut
        tmp4.copy(spin).normalize(); wantW.addScaledVector(tmp4, -wantW.dot(tmp4)).add(spin);
      }
      wantW.addScaledVector(Y, this.yawRate);
      const wantV = tmp4.copy(hand).sub(w.p).multiplyScalar(lim.stiff);
      if (wantV.length() > 6) wantV.setLength(6);
      if (hv.lengthSq() > 0) { tmp5.copy(hv).normalize(); const al = wantV.dot(tmp5); wantV.addScaledVector(tmp5, -al).add(hv); }
      const pel = parts.pelvis;
      wantV.x += pel.v.x; wantV.z += pel.v.z;
      // Desired velocity at the balance point.
      tmp5.copy(w.com).sub(w.p); tmp6.crossVectors(wantW, tmp5).add(wantV).sub(w.v);
      const force = tmp6.multiplyScalar((w.mass * 0.45) / dt); force.y += w.mass * 9.81;
      if (force.length() > lim.force * str) force.setLength(lim.force * str);
      tmp5.copy(wantW).sub(w.w);
      const torque = w.inertiaMul(tmp5, tmp1).multiplyScalar(0.45 / dt);
      if (torque.length() > lim.torque * str) torque.setLength(lim.torque * str);
      w.v.addScaledVector(force, dt / w.mass);
      w.invInertiaMul(torque, tmp5); w.w.addScaledVector(tmp5, dt);
      w.writeVel();
      chest.v.addScaledVector(force, (-0.5 * dt) / chest.mass);
      // Work done tires the arm.
      const work = Math.abs(force.dot(w.v)) + Math.abs(torque.dot(w.w));
      this.stamina -= work * dt * (this.phase === 'release' ? 0.00055 : 0.00012);
      w.velAt(tmp1.set(0, w.def.length, 0).applyQuaternion(w.q).add(w.p), this.tipVel);
      if (this.phase === 'release') this.peakTip = Math.max(this.peakTip, this.tipVel.length());
    }
    // Weapon arm follows the grip, elbow out and down.
    const target = w ? tmp1.copy(w.p).lerp(hand, 0.35) : tmp1.copy(hand);
    const elbow = tmp2.set(this.side * 0.75, -0.8, 0.45);
    if (hand.y > sh.y + 0.05) elbow.set(this.side * 1, 0.1, 0.1);
    twoBone(sh, target, DIM.upperArm, DIM.foreArm, elbow.applyQuaternion(this.frameQ), false, qa, qb);
    const at = tone * (this.armDamage() >= 1 ? 0.12 : 1) * (this.phase === 'stunned' ? 0.4 : 1);
    drive(up, qa, 30, 0.45, 900 * at * dt, 0);
    drive(fore, qb, 30, 0.45, 1000 * at * dt, 0);

    // Off arm: balance, shoving, clutching, begging.
    const o = -this.side, oUp = parts[o > 0 ? 'upperArmR' : 'upperArmL'], oFore = parts[o > 0 ? 'foreArmR' : 'foreArmL'];
    const oh = h1.set(o * 0.25, 1.12, -0.22);
    if (this.phase === 'windup') oh.set(o * 0.2, 1.3, -0.36);
    else if (this.phase === 'release') oh.set(o * 0.38, 1.1, 0.02);
    else if (this.guarding) oh.set(o * 0.15, 0.95, 0.2); // free hand kept back, out of the blade's way
    else if (this.phase === 'shove') { const k = smooth(0.1, 0.2, this.phaseT) * (1 - smooth(0.3, 0.5, this.phaseT)); oh.set(o * (0.2 - 0.1 * k), 1.28, -0.2 - 0.38 * k); }
    else if (this.phase === 'kick') oh.set(o * 0.45, 1.25, -0.1);
    else if (this.phase === 'yield') oh.set(o * 0.3, 1.5, -0.4);
    else if (this.phase === 'pickup') oh.set(o * 0.2, 1.0, -0.2);
    else if (this.armDamage() > 0.5) oh.set(this.side * 0.1, 1.1, -0.2);
    else if (this.wounds.chest > 0.35 || this.wounds.pelvis > 0.35) oh.set(o * 0.05, 1.08, -0.16);
    this.toWorld(oh);
    const osh = h6.set(o * DIM.shoulderX, DIM.shoulderY - DIM.chestY, 0).applyQuaternion(chest.q).add(chest.p);
    twoBone(osh, oh, DIM.upperArm, DIM.foreArm, tmp2.set(o * 0.8, -0.8, 0.4).applyQuaternion(this.frameQ), false, qa, qb);
    const ot = tone * (this.armDamage(o) >= 1 ? 0.12 : 1);
    drive(oUp, qa, 20, 0.4, 600 * ot * dt, 0);
    drive(oFore, qb, 20, 0.4, 700 * ot * dt, 0);
  }

  read() { for (const r of this.rig.list) r.read(); }
  save() { for (const r of this.rig.list) r.save(); }
}

export function handOf(fore: Rigid, out = new Vector3()) {
  return out.set(0, -DIM.foreArm / 2, 0).applyQuaternion(fore.q).add(fore.p);
}

const BODY_PARTS: PartName[] = ['pelvis', 'chest', 'head', 'upperArmR', 'upperArmL', 'foreArmR', 'foreArmL', 'thighR', 'thighL'];
const LEG_R: PartName[] = ['thighR', 'shinR', 'footR'], LEG_L: PartName[] = ['thighL', 'shinL', 'footL'];
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), F = new Vector3();
const [tmp1, tmp2, tmp3, tmp4, tmp5, tmp6, tmpT, tmpB, h1, h2, h3, h4, h5, h6, eA, eB] = Array.from({ length: 16 }, () => new Vector3());
const [qa, qb, qc, qd, qi, qe] = Array.from({ length: 6 }, () => new Quaternion());

/** Rotation vector taking `from` to `to`. */
export function rotErr(from: Quaternion, to: Quaternion, out: Vector3): Vector3 {
  qe.copy(to).multiply(qi2.copy(from).conjugate());
  const s = qe.w < 0 ? -1 : 1, l = Math.hypot(qe.x, qe.y, qe.z);
  if (l < 1e-6) return out.set(0, 0, 0);
  const a = 2 * Math.atan2(l, Math.abs(qe.w));
  return out.set(qe.x, qe.y, qe.z).multiplyScalar((s * a) / l);
}
const qi2 = new Quaternion(), qe2 = new Quaternion();
const [m1, m2, m3, m4] = Array.from({ length: 4 }, () => new Vector3());

/** Muscle: turn a body toward a pose, changing its spin by at most `maxDw` this step. */
function drive(r: Rigid, target: Quaternion, stiff: number, gain: number, maxDw: number, yawRate: number) {
  rotErr(r.q, target, eA).multiplyScalar(stiff);
  if (eA.length() > 28) eA.setLength(28);
  eA.y += yawRate;
  eB.copy(eA).sub(r.w).multiplyScalar(gain);
  if (eB.length() > maxDw) eB.setLength(maxDw);
  r.w.add(eB);
}
