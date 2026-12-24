// Arrows. Too thin and fast for the physics engine, so each one is walked along its own curve and asked,
// step by step, what it has come to: boards, iron, flesh or the ground.
import { Quaternion, Vector3 } from 'three';
import type { Fighter } from './fighter';
import type { Rigid, Split, Weapon, PartName } from './rig';
import { drive, type Slice } from './strike';

export const ARROW = { mass: 0.052, length: 0.84, drag: 0.0028 };
export interface Shaft {
  id: number; p: Vector3; v: Vector3; /** Way the point looks. */ d: Vector3; prevP: Vector3; prevD: Vector3;
  by: number; team: number; might: number; age: number;
  /** Where it has come to rest: a body or weapon it stands in, or nothing for the ground. */
  state: 'fly' | 'stuck' | 'fall' | 'rest'; in: Rigid | null; at: Vector3; look: Vector3;
}
/** Anything else that can be shot: horses, elephants, men of the line. Returns how far along the step it was struck, or -1. */
export interface Mark { shot(s: Shaft, step: number): number }

const REACH: Record<string, number> = { pelvis: 0.2, chest: 0.26, head: 0.19, upperArm: 0.19, foreArm: 0.2, thigh: 0.27, shin: 0.25, foot: 0.15 };
const reachOf = (p: PartName) => REACH[p.replace(/[RL]$/, '')] ?? 0.2;
const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), q = new Quaternion();

export interface Struck { fighter: Fighter; part: PartName; r: Rigid; slice: Slice; pos: Vector3; local: Vector3; d: Vector3; energy: number; speed: number }
export class Shafts {
  readonly list: Shaft[] = []; readonly marks: Mark[] = []; private next = 0; walls: { x: number; z: number; drop?: boolean } = { x: 9, z: 9 };
  constructor(private max = 260) {}
  loose(p: Vector3, v: Vector3, by: number, team: number, might = 1): Shaft {
    const d = v.clone().normalize(), s: Shaft = { id: this.next++, p: p.clone(), v: v.clone(), d, prevP: p.clone(), prevD: d.clone(), by, team, might, age: 0, state: 'fly', in: null, at: new Vector3(), look: new Vector3() };
    this.list.push(s); if (this.list.length > this.max) { const k = this.list.findIndex((o) => o.state !== 'fly'); this.list.splice(Math.max(0, k), 1); } return s;
  }
  stick(s: Shaft, r: Rigid, pos: Vector3) { s.state = 'stuck'; s.in = r; r.toLocal(pos, s.at); s.look.copy(s.d).applyQuaternion(q.copy(r.q).conjugate()); s.p.copy(pos); s.v.set(0, 0, 0); }
  /** Turned aside: tumbles to the ground. */
  drop(s: Shaft, away: Vector3) { s.state = 'fall'; s.v.copy(away); }

  step(dt: number, men: Fighter[], hit: (s: Shaft, h: Struck) => 'in' | 'off', board: (s: Shaft, w: Weapon, f: Fighter, pos: Vector3) => void, ground: (s: Shaft) => void) {
    for (const s of this.list) {
      s.prevP.copy(s.p); s.prevD.copy(s.d);
      if (s.state === 'rest') continue;
      if (s.state === 'stuck') { const r = s.in!; r.toWorld(s.at, s.p); s.d.copy(s.look).applyQuaternion(r.q); continue; }
      s.age += dt; s.v.y -= 9.81 * dt;
      if (s.state === 'fall') { s.p.addScaledVector(s.v, dt); s.d.applyAxisAngle(b.set(s.v.z, 0, -s.v.x).normalize(), 9 * dt); if (s.p.y < 0.02) { s.p.y = 0.012; s.d.y = 0; if (s.d.lengthSq() < 0.01) s.d.set(1, 0, 0); s.d.normalize(); s.state = 'rest'; } continue; }
      const sp = s.v.length(); s.v.multiplyScalar(1 - ARROW.drag * sp * dt); s.d.copy(s.v).normalize(); const len = s.v.length() * dt;
      let best = len, take: (() => void) | null = null;
      for (const f of men) {
        if (f.id === s.by && s.age < 0.12) continue; const pel = f.pos; a.copy(pel).sub(s.p); const along = a.dot(s.d); if (along < -1.4 || along > len + 1.4 || a.lengthSq() - along * along > 1.7) continue;
        const w = f.shield; let boards = Infinity; if (w && w.holder >= 0) { // nothing behind the boards can be reached, not even by looking a little ahead
          n.set(0, 0, -1).applyQuaternion(w.q); const h = c.set(0, 0, -0.05).applyQuaternion(w.q).add(w.p).sub(s.p).dot(n), den = s.d.dot(n), t = Math.abs(den) < 0.05 ? -1 : h / den;
          if (t >= 0 && t <= best + 0.32) { a.copy(s.p).addScaledVector(s.d, t); if (a.distanceTo(c.add(s.p)) >= 0) { b.copy(a).sub(w.p); if (b.lengthSq() < w.def.shield!.r ** 2 + 0.003) { const pos = a.clone(); boards = t; if (t <= best) { best = t; take = () => board(s, w, f, pos); } } } }
        }
        const near = f.rig.list.map((r) => { a.copy(r.com).sub(s.p); const t = a.dot(s.d), off = Math.sqrt(Math.max(0, a.lengthSq() - t * t)), R = reachOf(r.part!); return { r, t: t - Math.sqrt(Math.max(0, R * R - off * off)), ok: off < R }; }).filter((k) => k.ok && k.t <= len && k.t > -0.35).sort((x, y) => x.t - y.t);
        for (const k of near) {
          if (k.t > best) break; const r = k.r, inv = q.copy(r.q).conjugate(), start = s.p.clone().addScaledVector(s.d, Math.max(0, k.t)), local = r.toLocal(start, new Vector3()), d = s.d.clone().applyQuaternion(inv), u = new Vector3(d.y, d.z, d.x).cross(d).normalize(), energy = 0.36 * ARROW.mass * sp * sp * s.might;
          const sl = drive({ part: r.part!, keep: r.keep, armour: f.armour, c: local, u, d, lo: -0.02, hi: 0.02, joules: energy, point: true, tough: f.gifts.skin }); if (!sl.thick && !sl.met.length) continue;
          const t = Math.max(0, k.t) + Math.max(0, sl.sIn); if (t > best + 0.3 || t > boards) continue; best = Math.min(best, t); const pos = start.addScaledVector(s.d, sl.sIn);
          take = () => { const how = hit(s, { fighter: f, part: r.part!, r, slice: sl, pos, local: r.toLocal(pos, new Vector3()), d: s.d.clone(), energy, speed: sp }); if (how === 'in') this.stick(s, r, pos.clone().addScaledVector(s.d, sl.depth)); else this.drop(s, new Vector3().copy(s.v).multiplyScalar(-0.05).add(c.set((Math.random() - 0.5) * 2.4, 1.2, (Math.random() - 0.5) * 2.4))); };
          break;
        }
      }
      for (const m of this.marks) { const t = m.shot(s, best); if (t >= 0) { best = t; take = null; if (s.state !== 'fly') break; } }
      if (s.state !== 'fly') continue;
      if (take) { take(); continue; }
      s.p.addScaledVector(s.v, dt);
      if (s.p.y <= 0.02) { const k = (s.prevP.y - 0.02) / Math.max(1e-5, s.prevP.y - s.p.y); s.p.lerpVectors(s.prevP, s.p, Math.max(0, Math.min(1, k))); if (s.d.y > -0.16) { s.d.y = 0; s.d.normalize(); } else s.p.addScaledVector(s.d, 0.07); s.state = 'rest'; ground(s); }
      else if ((!this.walls.drop && Math.abs(s.p.x) > this.walls.x) || Math.abs(s.p.z) > this.walls.z || s.age > 6) { s.state = 'rest'; ground(s); }
    }
  }
  /** A limb was cut: arrows standing past the cut go with it. */
  regrip(cut: Split) { if (cut.made) for (const s of this.list) if (s.in === cut.stay && s.at.dot(cut.n) > (cut.made.keep.at(-1)!.d) * -1) s.in = cut.made; }
}

/** The way to send something at speed v so that it falls on the target. */
export function lob(from: Vector3, to: Vector3, v: number, out = new Vector3()): Vector3 {
  out.copy(to).sub(from); const h = Math.hypot(out.x, out.z) || 1e-3, y = out.y, g = 9.81, k = v * v, s = k * k - g * (g * h * h + 2 * y * k), tan = s < 0 ? 1 : (k - Math.sqrt(s)) / (g * h), cos = 1 / Math.sqrt(1 + tan * tan);
  return out.set((out.x / h) * cos, cos * tan, (out.z / h) * cos).multiplyScalar(v);
}
