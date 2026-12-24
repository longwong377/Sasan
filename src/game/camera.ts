// The eye: over the shoulder, through the helmet, or circling a killing blow.
import * as THREE from 'three/webgpu';
import type { Fighter } from '../sim/fighter';
import type { World } from '../sim/world';
import type { Input } from './input';

const { Vector3: V } = THREE;
export class Eye {
  readonly at = new V(0, 3, 6); readonly look = new V(0, 1.2, 0); private yaw = 0; private shake = 0; private want = new V(); private to = new V(); private rt = new V(); private fw = new V();
  /** Seen through the eyes of the man himself. */
  inside = false; private cine: { a: Fighter; b: Fighter; t: number; dur: number; side: number } | null = null; private bob = new V(); private rq = new THREE.Quaternion();
  reach: [number, number] = [8.5, 8.5]; /** The player's own taste. */ wider = 0; steady = 1; private near = 0;
  constructor(readonly cam: THREE.PerspectiveCamera) {}
  onJolt = (_: number) => {}; jolt(k: number) { this.shake = Math.max(this.shake, k * this.steady); this.onJolt(k); }
  reset(yaw = 0) { this.yaw = yaw; this.cine = null; this.shake = 0; }
  /** Step round to the side to watch a killing move. */
  /** Back to the player's own shoulder. */
  drop() { this.cine = null; }
  watch(a: Fighter, b: Fighter, dur: number) { const s = this.rt.subVectors(this.at, a.pos), d = this.fw.subVectors(b.pos, a.pos); this.cine = { a, b, t: 0, dur, side: s.x * -d.z + s.z * d.x > 0 ? 1 : -1 }; }
  get watching() { return !!this.cine; }

  menu(w: World, t: number, dt: number) {
    const [a, b] = w.fighters, mid = this.to.copy(a.pos).add(b.pos).multiplyScalar(0.5), g = t * 0.1 + 0.6, r = 4.2; this.want.set(mid.x + Math.sin(g) * r, 1.5, mid.z + Math.cos(g) * r); mid.y = 0.95;
    this.rt.subVectors(mid, this.want).cross(UP).normalize(); if (innerWidth > 820) mid.addScaledVector(this.rt, -1.15); this.place(this.want, mid, 2.2, dt, t, 44);
  }
  /** A portrait of the man himself, standing to the right of the page that is about him. */
  mirror(w: World, t: number, dt: number) {
    const a = w.fighters[0].pos, wide = innerWidth > 1000, g = Math.sin(t * 0.22) * 0.5 + 0.25, r = 3.35; this.want.set(a.x - Math.sin(g) * r, 1.5, a.z - Math.cos(g) * r); this.to.set(a.x, 1.02, a.z);
    this.rt.subVectors(this.to, this.want).setY(0).cross(UP).normalize(); if (wide) this.to.addScaledVector(this.rt, -0.98); this.place(this.want, this.to, 4, dt, t, 42);
  }
  /** After the last blow: the fallen man, from low down, turning slowly. */
  after(p: THREE.Vector3, t: number, dt: number) { const g = t * 0.14, r = 2.9; this.want.set(p.x + Math.sin(g) * r, 1.35, p.z + Math.cos(g) * r); this.to.set(p.x, 0.55, p.z); this.place(this.want, this.to, 2.4, dt, t, 46); }

  play(w: World, input: Input, t: number, dt: number) {
    const a = w.fighters[0], b = a.foe; this.yaw += Math.atan2(Math.sin(input.yaw - this.yaw), Math.cos(input.yaw - this.yaw)) * (1 - Math.exp(-14 * dt));
    if (this.cine) {
      const c = this.cine; c.t += dt; if (c.t > c.dur || !c.a.alive) this.cine = null;
      const p = this.want.subVectors(c.b.pos, c.a.pos).setY(0), d = p.length() || 1; p.multiplyScalar(1 / d); this.rt.set(-p.z * c.side, 0, p.x * c.side); this.to.copy(c.a.pos).lerp(c.b.pos, 0.55); this.to.y = Math.max(0.6, Math.min(1.35, (c.b.rig.parts.chest.p.y + 1.25) / 2));
      const g = 0.35 + c.t * 0.12, R = 1.95 + 0.25 * d; this.want.copy(this.to).addScaledVector(this.rt, Math.cos(g) * R).addScaledVector(p, -Math.sin(g) * R); this.want.y = 1.45; this.place(this.want, this.to, 6, dt, t, 42); return;
    }
    const fw = this.fw.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = this.rt.set(-fw.z, 0, fw.x), h = a.rig.parts.head;
    if (this.inside && a.able && h?.chunk === 0) {
      // Eyes sit in the skull; most of its shaking is taken out, as the real eye does.
      this.bob.set(0, 0.012, -0.108).applyQuaternion(h.q).add(h.p); const look = this.rq.setFromEuler(E.set(input.pitch, this.yaw, 0)); this.to.set(0, 0, -1).applyQuaternion(look); this.at.lerp(this.bob, 1 - Math.exp(-26 * dt)); this.look.copy(this.at).add(this.to); this.finish(t, dt, 78); return;
    }
    if (input.bow && a.able) {
      // Down the arrow: close behind the string hand, looking exactly where it will go.
      const cp = Math.cos(input.pitch), sp = Math.sin(input.pitch), draw = a.pull, R = (a.mount ? 2.5 : 1.75) - 0.35 * draw, dk = (a.pos.y - 0.91) * 0.8; this.want.copy(a.pos).addScaledVector(fw, -R * cp).addScaledVector(rt, 0.72 - 0.08 * draw); this.want.y = 1.66 + dk - R * sp * 0.8;
      this.to.copy(this.want).addScaledVector(fw, 6 * cp); this.to.y += 6 * sp; this.place(this.want, this.to, 22, dt, t, 52 - 16 * draw); return;
    }
    if (a.mount) {
      // High and behind, further back the faster he goes.
      const v = Math.min(1, Math.abs(a.mount.speed) / 11), R = 3.7 + 1.5 * v; this.want.copy(a.pos).addScaledVector(fw, -R).addScaledVector(rt, 0.55); this.want.y = 2.95 + 0.25 * v - input.pitch * 1.5; this.to.copy(a.pos).addScaledVector(fw, 3.2 + 2.5 * v).addScaledVector(rt, 0.25); this.to.y = 1.75 + input.pitch * 3; this.place(this.want, this.to, 13, dt, t, 52 + 12 * v); return;
    }
    // Step out to the side as the two men close, so neither hides the other: we on the left, he on the right.
    const duck = (a.pos.y - 0.91) * 0.7, d = input.lockOn && b ? Math.min(4.2, Math.max(1.1, Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z))) : 4.2;
    this.near += ((input.lockOn && b?.alive ? 1 - Math.min(1, Math.max(0, (d - 1.5) / 2.4)) : 0) - this.near) * (1 - Math.exp(-3.2 * dt)); const k = this.near * this.near * (3 - 2 * this.near), side = 0.3 + 0.42 * k, R = 2.6 + 0.02 * k;
    this.want.copy(a.pos).addScaledVector(fw, -R * Math.cos(side)).addScaledVector(rt, R * Math.sin(side) + a.leanX * 0.2); this.want.y = 1.84 + 0.06 * k + duck - input.pitch * 0.9;
    const f = Math.min(3, d) * (0.62 - 0.1 * k) + 0.35; this.to.copy(a.pos).addScaledVector(fw, f).addScaledVector(rt, 0.16 + 0.12 * k); this.to.y = 1.14 + duck * 0.6 + input.pitch * 1.6; this.place(this.want, this.to, 15, dt, t, 50);
  }
  /** What the middle of the picture rests on: a man, or the ground. */
  target(w: World) {
    const o = this.at, d = this.fw.subVectors(this.look, this.at).normalize(); let far = d.y < -0.01 ? Math.min(60, -o.y / d.y) : 60;
    for (const f of w.fighters) { if (f.id === 0 || !f.alive) continue; for (const r of f.rig.main) { const t = this.rt.subVectors(r.com, o).dot(d); if (t > 1.2 && t < far && this.rt.lengthSq() - t * t < 0.045) far = t; } }
    return { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far };
  }
  private place(p: THREE.Vector3, look: THREE.Vector3, k: number, dt: number, t: number, fov: number) {
    const [lx, lz] = this.reach; p.x = Math.max(-lx, Math.min(lx, p.x)); p.z = Math.max(-lz, Math.min(lz, p.z)); const e = 1 - Math.exp(-k * dt); this.at.lerp(p, e); this.look.lerp(look, e); this.finish(t, dt, fov);
  }
  private finish(t: number, dt: number, fov: number) {
    const c = this.cam; fov += this.wider; if (Math.abs(c.fov - fov) > 0.05) { c.fov += (fov - c.fov) * (1 - Math.exp(-6 * dt)); c.updateProjectionMatrix(); } c.position.copy(this.at); this.shake *= Math.exp(-9 * dt); const s = this.shake * 0.035; c.position.x += Math.sin(t * 71) * s; c.position.y += Math.sin(t * 83) * s; c.lookAt(this.look);
  }
}
const UP = new V(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ');
