// The eye: over the shoulder, through the helmet, or circling a killing blow.
import * as THREE from 'three/webgpu';
import type { Fighter } from '../sim/fighter';
import type { World } from '../sim/world';
import { Elephant } from '../sim/elephant';
import type { Battle } from '../sim/battle';
import type { Input } from './input';

const { Vector3: V } = THREE;
export class Eye {
  readonly at = new V(0, 3, 6); readonly look = new V(0, 1.2, 0); private yaw = 0; private shake = 0; private want = new V(); private to = new V(); private rt = new V(); private fw = new V();
  /** Seen through the eyes of the man himself. */
  inside = false; private cine: { a: Fighter; b: Fighter; t: number; dur: number; side: number } | null = null; private bob = new V(); private rq = new THREE.Quaternion();
  reach: [number, number] = [8.5, 8.5]; /** The player's own taste. */ wider = 0; steady = 1; private near = 0;
  constructor(readonly cam: THREE.PerspectiveCamera) {}
  /** Whoever fills the field, so that the eye can keep clear of them. */ battle: Battle | null = null; private pressed = 0; private hid = 0; private kicked = new V(); private kickV = new V(); private tilt = 0; private tiltV = 0; private solid: { x: number; z: number; ux: number; uz: number; half: number; r: number; top: number }[] = []; 
  /** A blow is felt in the picture the way it was going. */
  push(d: { x: number; z: number }, k: number) { k *= this.steady; const l = Math.hypot(d.x, d.z) || 1; this.kickV.x += (d.x / l) * k * 2.1; this.kickV.z += (d.z / l) * k * 2.1; this.kickV.y -= k * 0.5; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.tiltV += ((d.x * c - d.z * s) / l) * k * 0.55; }
  onJolt = (_: number) => {}; jolt(k: number) { this.shake = Math.max(this.shake, k * this.steady); this.onJolt(k); }
  reset(yaw = 0) { this.yaw = yaw; this.cine = null; this.shake = this.pressed = this.hid = this.tilt = this.tiltV = 0; this.kicked.set(0, 0, 0); this.kickV.set(0, 0, 0); this.battle = null; this.solid.length = 0; }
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
    const a = w.fighters[0], b = a.foe; this.gather(w, [a]); this.yaw += Math.atan2(Math.sin(input.yaw - this.yaw), Math.cos(input.yaw - this.yaw)) * (1 - Math.exp(-14 * dt));
    if (this.cine) {
      const c = this.cine; c.t += dt; if (c.t > c.dur || !c.a.alive) this.cine = null;
      const p = this.want.subVectors(c.b.pos, c.a.pos).setY(0), d = p.length() || 1; p.multiplyScalar(1 / d); this.rt.set(-p.z * c.side, 0, p.x * c.side); this.to.copy(c.a.pos).lerp(c.b.pos, 0.55); this.to.y = Math.max(0.6, Math.min(1.35, (c.b.rig.parts.chest.p.y + 1.25) / 2));
      this.gather(w, [c.a, c.b]); this.to.y = Math.min(1.02, this.to.y); const g = 0.42 + c.t * 0.1, R = 2.75 + 0.35 * d; this.want.copy(this.to).addScaledVector(this.rt, Math.cos(g) * R).addScaledVector(p, -Math.sin(g) * R); this.want.y = 1.45; this.place(this.want, this.to, 6, dt, t, 42); return;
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
      const v = Math.min(1, Math.abs(a.mount.speed) / 11), R = 4.3 + 1.6 * v; this.want.copy(a.pos).addScaledVector(fw, -R).addScaledVector(rt, 0.55); this.want.y = 3.1 + 0.3 * v - input.pitch * 1.5; this.to.copy(a.pos).addScaledVector(fw, 3.2 + 2.5 * v).addScaledVector(rt, 0.25); this.to.y = 1.75 + input.pitch * 3; this.place(this.want, this.to, 13, dt, t, 52 + 12 * v); return;
    }
    // Step out to the side as the two men close, so neither hides the other: we on the left, he on the right.
    // The more there are of them, and the more of them are where you cannot see, the further back it stands.
    const press = this.press(w, a, fw, dt), duck = (a.pos.y - 0.91) * 0.7, d = input.lockOn && b ? Math.min(4.2, Math.max(1.1, Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z))) : 4.2;
    this.near += ((input.lockOn && b?.alive ? 1 - Math.min(1, Math.max(0, (d - 1.5) / 2.4)) : 0) - this.near) * (1 - Math.exp(-3.2 * dt)); const k = this.near * this.near * (3 - 2 * this.near), side = 0.3 + 0.42 * k, R = 2.6 + 0.02 * k + 1.25 * press;
    this.want.copy(a.pos).addScaledVector(fw, -R * Math.cos(side)).addScaledVector(rt, R * Math.sin(side) + a.leanX * 0.2); this.want.y = 1.84 + 0.06 * k + 0.62 * press + 0.75 * this.hid + duck - input.pitch * 0.9;
    const f = Math.min(3, d) * (0.62 - 0.1 * k) + 0.35; this.to.copy(a.pos).addScaledVector(fw, f).addScaledVector(rt, 0.16 + 0.12 * k); this.to.y = 1.14 + duck * 0.6 + input.pitch * 1.6; this.place(this.want, this.to, 15, dt, t, 50 + 5 * press); this.hold(a, dt, t, 50 + 5 * press);
  }
  /** What the middle of the picture rests on: a man, or the ground. */
  target(w: World) {
    const o = this.at, d = this.fw.subVectors(this.look, this.at).normalize(); let far = d.y < -0.01 ? Math.min(60, -o.y / d.y) : 60;
    for (const f of w.fighters) { if (f.id === 0 || !f.alive) continue; for (const r of f.rig.main) { const t = this.rt.subVectors(r.com, o).dot(d); if (t > 1.2 && t < far && this.rt.lengthSq() - t * t < 0.045) far = t; } }
    return { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far };
  }
  /** How hard the hero is pressed, 0 to 1, and whether somebody stands between him and the eye. */
  private press(w: World, a: Fighter, fw: THREE.Vector3, dt: number) {
    let n = 0; const see = (x: number, z: number) => { const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); if (d > 6.5 || d < 0.01) return; const ahead = (dx * fw.x + dz * fw.z) / d; n += (1 - Math.max(0, d - 3) / 3.5) * (ahead < 0.72 ? 1.25 : 0.6); };
    for (const f of w.fighters) if (f !== a && f !== a.foe && f.able && f.team !== a.team) see(f.pos.x, f.pos.z); if (this.battle) { n += 1; for (const s of this.battle.men) if (s.team !== 0 && !s.f && s.st !== 'down' && s.st !== 'gone') see(s.x, s.z); }
    this.pressed += (Math.min(1, n / 2.6) - this.pressed) * (1 - Math.exp(-1.8 * dt)); const ex = a.pos.x - this.at.x, ez = a.pos.z - this.at.z, el = Math.hypot(ex, ez) || 1; let hid = 0;
    for (const q of this.solid) { const dx = q.x - this.at.x, dz = q.z - this.at.z, al = (dx * ex + dz * ez) / el, off = Math.abs(dx * ez - dz * ex) / el; if (al > 0.2 && al < el - 0.45 && off < q.r + q.half * 0.6) hid = Math.max(hid, 1 - (off / (q.r + q.half * 0.6)) ** 2); }
    this.hid += (hid - this.hid) * (1 - Math.exp(-4 * dt)); return this.pressed;
  }
  /** Everything with a body, near enough to matter. */
  private gather(w: World, but: Fighter[]) {
    const S = this.solid, X = this.at; S.length = 0; const add = (x: number, z: number, yaw: number, half: number, r: number, top: number) => { if (Math.abs(x - X.x) < 7 && Math.abs(z - X.z) < 7) S.push({ x, z, ux: Math.sin(yaw), uz: Math.cos(yaw), half, r, top }); };
    for (const f of w.fighters) if (!but.includes(f) && f.phase !== 'dead' && f.phase !== 'down') add(f.pos.x, f.pos.z, 0, 0, 0.52, f.rig.parts.head.p.y + 0.3);
    for (const h of w.horses) if (!but.some((f) => f.mount === h)) { const big = h instanceof Elephant; add(h.p.x, h.p.z, h.heading, big ? 1.5 : 0.95, big ? 1.7 : 0.72, h.dead ? 0.9 : big ? 4.4 : 2.2); }
    if (this.battle) for (const s of this.battle.men) if (!s.f && s.st !== 'down' && s.st !== 'gone') add(s.x, s.z, s.yaw, s.k.mount ? 0.95 : 0, s.k.mount ? 0.72 : 0.5, s.k.mount ? 2.7 : 2);
  }
  /** Never inside a man or a beast: step round them, or over what is low. */
  private clear(p: THREE.Vector3) {
    for (const q of this.solid) {
      if (p.y > q.top + 0.25) continue; const dx = p.x - q.x, dz = p.z - q.z, t = Math.max(-q.half, Math.min(q.half, dx * q.ux + dz * q.uz)), ox = dx - q.ux * t, oz = dz - q.uz * t, d = Math.hypot(ox, oz), r = q.r + 0.18; if (d >= r) continue;
      if (q.top + 0.3 - p.y < r - d) p.y = q.top + 0.3; else if (d > 1e-3) { const m = (r - d) / d; p.x += ox * m; p.z += oz * m; } else { p.x += r; }
    }
  }
  /** Whatever the walls do, the hero stays in the picture. */
  private hold(a: Fighter, dt: number, t: number, fov: number) {
    const c = this.rt.set(a.pos.x, a.pos.y + 0.35, a.pos.z), d = Math.hypot(c.x - this.at.x, c.z - this.at.z); let turn = false; if (d < 1.9) { this.at.y += (Math.max(this.at.y, 1.84 + (1.9 - d) * 1.1) - this.at.y) * (1 - Math.exp(-10 * dt)); turn = true; }
    const v = this.fw.subVectors(c, this.at).normalize(), l = this.bob.subVectors(this.look, this.at), len = l.length() || 1, cos = l.multiplyScalar(1 / len).dot(v), most = 0.86; if (cos < most) { l.lerp(v, Math.min(1, (most - cos) * 2.4)).normalize(); this.look.copy(this.at).addScaledVector(l, len); turn = true; }
    if (turn) this.finish(t, 0, fov);
  }
  private place(p: THREE.Vector3, look: THREE.Vector3, k: number, dt: number, t: number, fov: number) {
    const [lx, lz] = this.reach; p.x = Math.max(-lx, Math.min(lx, p.x)); p.z = Math.max(-lz, Math.min(lz, p.z)); this.clear(p); const e = 1 - Math.exp(-k * dt); this.at.lerp(p, e); this.look.lerp(look, e); this.clear(this.at); this.finish(t, dt, fov);
  }
  private finish(t: number, dt: number, fov: number) {
    const c = this.cam; fov += this.wider; if (Math.abs(c.fov - fov) > 0.05) { c.fov += (fov - c.fov) * (1 - Math.exp(-6 * dt)); c.updateProjectionMatrix(); } c.position.copy(this.at); this.shake *= Math.exp(-9 * dt); const s = this.shake * 0.035; c.position.x += Math.sin(t * 71) * s; c.position.y += Math.sin(t * 83) * s;
    // The push of a blow is a spring: out with it, and back.
    const h = Math.min(dt, 0.04); this.kickV.addScaledVector(this.kicked, -190 * h).multiplyScalar(Math.exp(-17 * h)); this.kicked.addScaledVector(this.kickV, h); this.tiltV = (this.tiltV - 190 * this.tilt * h) * Math.exp(-15 * h); this.tilt += this.tiltV * h; c.position.add(this.kicked); c.lookAt(this.look); if (Math.abs(this.tilt) > 1e-4) c.rotateZ(-this.tilt);
  }
}
const UP = new V(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ');
