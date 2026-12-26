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
  reach: [number, number] = [8.5, 8.5]; /** The player's own taste. */ wider = 0; steady = 1; private near = 0; private lean = 0;
  /** Which shoulder it looks over: the one that leaves the other man’s weapon in plain view. */ private hand = -1;
  constructor(readonly cam: THREE.PerspectiveCamera) {}
  /** Whoever fills the field, so that the eye can keep clear of them. */ battle: Battle | null = null; private pressed = 0; private hid = 0; private kicked = new V(); private kickV = new V(); private tilt = 0; private tiltV = 0; private solid: { x: number; z: number; ux: number; uz: number; half: number; r: number; top: number }[] = []; 
  /** A blow is felt in the picture the way it was going. */
  push(d: { x: number; z: number }, k: number) { k *= this.steady; const l = Math.hypot(d.x, d.z) || 1; this.kickV.x += (d.x / l) * k * 2.1; this.kickV.z += (d.z / l) * k * 2.1; this.kickV.y -= k * 0.5; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.tiltV += ((d.x * c - d.z * s) / l) * k * 0.55; }
  onJolt = (_: number) => {}; jolt(k: number) { this.shake = Math.max(this.shake, k * this.steady); this.onJolt(k); }
  reset(yaw = 0) { this.yaw = yaw; this.g0 = null; this.cine = this.come = null; this.close = this.beside = 0; this.shake = this.pressed = this.hid = this.tilt = this.tiltV = 0; this.kicked.set(0, 0, 0); this.kickV.set(0, 0, 0); this.battle = null; this.solid.length = 0; }
  /** Step round to the side to watch a killing move. */
  /** Back to the player's own shoulder. */
  drop() { this.cine = null; }
  watch(a: Fighter, b: Fighter, dur: number) { const s = this.rt.subVectors(this.at, a.pos), d = this.fw.subVectors(b.pos, a.pos); this.cine = { a, b, t: 0, dur, side: s.x * -d.z + s.z * d.x > 0 ? 1 : -1 }; }
  get watching() { return !!this.cine; }
  /** The first seconds in a place: down out of the air, over the ground that matters, to the hero's shoulder. */
  private come: { t: number; dur: number; at: THREE.Vector3; look: THREE.Vector3 } | null = null; get arriving() { return !!this.come; } landed() { this.come = null; }
  arrive(w: World, open: boolean, dur: number) {
    const a = w.fighters[0], b = a.foe, yaw = b ? Math.atan2(-(b.pos.x - a.pos.x), -(b.pos.z - a.pos.z)) : a.heading, fw = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, back = open ? 15 : 5.2, off = open ? 7 : 2.6, [lx, lz] = this.reach, c = (v: number, l: number) => Math.max(-l, Math.min(l, v));
    this.come = { t: 0, dur, at: new V(c(a.pos.x - fw.x * back - fw.z * off, lx), open ? 7.5 : 3.9, c(a.pos.z - fw.z * back + fw.x * off, lz)), look: new V(a.pos.x + fw.x * (open ? 34 : 9), open ? 5.2 : 2.4, a.pos.z + fw.z * (open ? 34 : 9)) };
  }
  /** Laid over the player's own view once that has been worked out, so that the one runs into the other. */
  descend(dt: number) {
    const q = this.come; if (!q) return; q.t += dt; const u = Math.min(1, q.t / q.dur), k = u * u * u * (u * (6 * u - 15) + 10), c = this.cam; if (u >= 1) { this.come = null; return; }
    const at = this.want.lerpVectors(q.at, this.at, k), look = this.to.lerpVectors(q.look, this.look, k); at.y += Math.sin(Math.PI * k) * 0.35; this.gather2(at); c.position.copy(at); c.lookAt(look); const f = 42 + (c.fov - 42) * k; if (Math.abs(f - c.fov) > 0.01) { const keep = c.fov; c.fov = f; c.updateProjectionMatrix(); c.fov = keep; }
  }
  private gather2(p: THREE.Vector3) { if (p.y < 3) this.clear(p); }

  menu(w: World, t: number, dt: number) {
    const [a, b] = w.fighters, mid = this.to.copy(a.pos).add(b.pos).multiplyScalar(0.5), g = t * 0.1 + 0.6, r = 4.2; this.want.set(mid.x + Math.sin(g) * r, 1.5, mid.z + Math.cos(g) * r); mid.y = 0.95;
    this.rt.subVectors(mid, this.want).cross(UP).normalize(); if (innerWidth > 820) mid.addScaledVector(this.rt, -1.15); this.place(this.want, mid, 2.2, dt, t, 44);
  }
  /** A portrait of the man himself, standing to the right of the page that is about him. */
  mirror(w: World, t: number, dt: number) {
    const a = w.fighters[0].pos, wide = innerWidth > 1000, g = Math.sin(t * 0.22) * 0.5 + 0.25, r = 3.35; this.want.set(a.x - Math.sin(g) * r, 1.5, a.z - Math.cos(g) * r); this.to.set(a.x, 1.02, a.z);
    this.rt.subVectors(this.to, this.want).setY(0).cross(UP).normalize(); if (wide) this.to.addScaledVector(this.rt, -0.98); this.place(this.want, this.to, 4, dt, t, 42);
  }
  /** After the last blow: the fallen man, from low down, turning slowly, from whichever side nobody is standing. */
  private g0: number | null = null;
  after(w: World, man: Fighter, t: number, dt: number, by: Fighter | null = null) {
    // With the victor beside him both are in the picture: the body near, the man who did it standing over it. A man alone is seen from the knees up.
    const p = man.rig.parts.chest.p, up = man.able, v = by && by.able ? by.pos : null, near = v ? Math.hypot(v.x - p.x, v.z - p.z) : 0, r = v ? 3.1 + 0.3 * near : man.mount ? 4.4 : up ? 3 : 2.9, x = v ? p.x * 0.6 + v.x * 0.4 : p.x, z = v ? p.z * 0.6 + v.z * 0.4 : p.z, face = v ? Math.atan2(p.x - v.x, p.z - v.z) : up ? man.heading + Math.PI : null; this.gather(w, v ? [man, by!] : [man]);
    if (this.g0 === null) { let best = 1e9; const now = Math.atan2(this.at.x - x, this.at.z - z); for (let k = 0; k < 24; k++) { const g = now + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.262, sx = Math.sin(g), sz = Math.cos(g); let bad = k * 0.02 + (face === null ? 0 : 0.8 * (1 - Math.cos(g - face - 0.5))); const [lx, lz] = this.reach; bad += 2 * Math.max(0, Math.abs(x + sx * r) - lx) + 2 * Math.max(0, Math.abs(z + sz * r) - lz); for (const q of this.solid) for (const turn of [0, 0.35]) { const ux = Math.sin(g + turn), uz = Math.cos(g + turn), al = (q.x - x) * ux + (q.z - z) * uz, off = Math.abs((q.x - x) * uz - (q.z - z) * ux) - q.half; if (al > 0.15 && al < r + 0.8 && off < q.r + 0.35) bad += 1.2 - Math.max(0, off) + 0.2 * al; } if (bad < best) { best = bad; this.g0 = g; } } }
    this.g0! += dt * 0.09; this.want.set(x + Math.sin(this.g0!) * r, (v ? 1.05 : man.mount ? 1.7 : up ? 1.25 : 1.55), z + Math.cos(this.g0!) * r); this.to.set(x, v ? 0.95 : man.mount ? 1.6 : up ? 1.12 : 0.5, z); this.place(this.want, this.to, 2.4, dt, t, 46);
  }

  play(w: World, input: Input, t: number, dt: number) { this.g0 = null;
    const a = w.fighters[0], b = a.foe; this.gather(w, [a]); this.yaw += Math.atan2(Math.sin(input.yaw - this.yaw), Math.cos(input.yaw - this.yaw)) * (1 - Math.exp(-14 * dt));
    if (this.cine) {
      const c = this.cine; c.t += dt; if (c.t > c.dur || !c.a.alive) this.cine = null;
      const p = this.fw.subVectors(c.b.pos, c.a.pos).setY(0), d = p.length() || 1; p.multiplyScalar(1 / d); this.rt.set(-p.z * c.side, 0, p.x * c.side); this.to.copy(c.a.pos).lerp(c.b.pos, 0.55); this.to.y = Math.max(0.6, Math.min(1.35, (c.b.rig.parts.chest.p.y + 1.25) / 2));
      this.gather(w, [c.a, c.b]); this.to.y = Math.min(1.02, this.to.y); const g = 0.30 + c.t * 0.12, R = 2.35 + 0.35 * d; this.want.copy(this.to).addScaledVector(this.rt, Math.cos(g) * R).addScaledVector(p, -Math.sin(g) * R); this.want.y = 1.42; this.place(this.want, this.to, 9, dt, t, 44); return;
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
      const v = Math.min(1, Math.abs(a.mount.speed) / 11), R = 4.3 + 1.6 * v; this.want.copy(a.pos).addScaledVector(fw, -R).addScaledVector(rt, 0.55); this.want.y = 3.1 + 0.3 * v - input.pitch * 1.5; this.to.copy(a.pos).addScaledVector(fw, 3.2 + 2.5 * v).addScaledVector(rt, 0.25); this.to.y = 1.75 + input.pitch * 3;
      // The man you are riding at stays in the picture: the eye turns toward him as far as it can without losing the horse.
      if (b?.alive && input.lockOn) { const ex = b.pos.x - this.want.x, ez = b.pos.z - this.want.z, l = Math.hypot(ex, ez) || 1, cos = (ex * fw.x + ez * fw.z) / l; if (l < 45 && cos > 0.05) { const far = Math.min(l, 9), k = 0.55 * Math.min(1, (cos - 0.05) * 2) * Math.min(1, 14 / l + 0.35); this.to.lerp(this.bob.set(this.want.x + (ex / l) * far, 1.5, this.want.z + (ez / l) * far), k); } }
      this.place(this.want, this.to, 13, dt, t, 52 + 12 * v); return;
    }
    // Step out to the side as the two men close, so neither hides the other: we on the left, he on the right.
    // The more there are of them, and the more of them are where you cannot see, the further back it stands.
    const press = this.press(w, a, fw, dt), duck = (a.pos.y - 0.91) * 0.7, d = input.lockOn && b ? Math.min(4.2, Math.max(1.1, Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z))) : 4.2;
    this.near += ((input.lockOn && b?.alive ? 1 - Math.min(1, Math.max(0, (d - 1.5) / 2.4)) : 0) - this.near) * (1 - Math.exp(-3.2 * dt)); const k = this.near * this.near * (3 - 2 * this.near), side = (0.3 + 0.42 * k) * this.hand, R = 2.6 + 0.02 * k + 1.25 * press - 0.2 * this.lean;
    this.hand += ((b?.alive && b.side < 0 ? 1 : -1) - this.hand) * (1 - Math.exp(-1.6 * dt)); { const go = a.phase === 'release' ? 1 : a.phase === 'windup' ? -0.5 : b?.phase === 'windup' && this.near > 0.4 ? -0.45 : 0; this.lean += (go - this.lean) * (1 - Math.exp(-(go > 0 ? 16 : 5) * dt)); }
    this.want.copy(a.pos).addScaledVector(fw, -R * Math.cos(side)).addScaledVector(rt, R * Math.sin(side) + a.leanX * 0.2 + 1.25 * this.dodge); this.want.y = 1.84 + 0.06 * k + 0.26 * press + 0.38 * this.hid + duck - input.pitch * 0.9;
    const f = Math.min(3, d) * (0.62 - 0.1 * k) + 0.35; this.to.copy(a.pos).addScaledVector(fw, f).addScaledVector(rt, (0.16 + 0.12 * k) * this.hand); this.to.y = 1.14 + duck * 0.6 + input.pitch * 1.6; this.place(this.want, this.to, 15, dt, t, 50 + 5 * press); this.hold(a, dt, t, 50 + 5 * press);
  }
  /** A scene that is walked through. On foot the hero keeps to one side of the picture; near somebody the eye comes up to his shoulder and looks the other man in the face; what is done between two men is seen from beside them both. */
  private close = 0; private beside = 0;
  scene(w: World, input: Input, who: Fighter | null, both: boolean, up: number, t: number, dt: number) {
    const a = w.fighters[0]; this.gather(w, who ? [a, who] : [a]); this.yaw += Math.atan2(Math.sin(input.yaw - this.yaw), Math.cos(input.yaw - this.yaw)) * (1 - Math.exp(-14 * dt)); const hs = a.rig.parts.head?.p ?? a.pos, low = Math.min(0, hs.y - 1.6);
    let k = 0; if (who) { const dx = who.pos.x - a.pos.x, dz = who.pos.z - a.pos.z, off = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - this.yaw), Math.cos(Math.atan2(-dx, -dz) - this.yaw))), moving = Math.abs(a.intent.moveX) + Math.abs(a.intent.moveZ) > 0.2; k = off < 1.15 && (!moving || both) ? 1 : 0; }
    this.close += (k - this.close) * (1 - Math.exp(-(k ? 2.6 : 5) * dt)); this.beside += ((both && k && !up ? 1 : 0) - this.beside) * (1 - Math.exp(-2.2 * dt)); const fw = this.fw.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = this.rt.set(-fw.z, 0, fw.x);
    this.want.copy(a.pos).addScaledVector(fw, -2.75).addScaledVector(rt, 0.95); this.want.y = 1.72 + low * 0.6 - input.pitch * 0.9; this.to.copy(a.pos).addScaledVector(fw, 2.6).addScaledVector(rt, 0.8); this.to.y = 1.2 + low * 0.5 + input.pitch * 1.6; let fov = 48;
    if (who && this.close > 0.01) {
      const p = this.head.copy(who.rig.parts.head?.p ?? who.pos), dx = p.x - hs.x, dz = p.z - hs.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sx = -uz, sz = ux, c = this.close * this.close * (3 - 2 * this.close), s = this.beside * this.beside * (3 - 2 * this.beside), m = this.bob, far = Math.max(0, d - 1.7); p.y += up;
      // Beside his right shoulder, not behind it: a cloaked back is as wide as a door. His cheek and collar stand at the edge of the picture, and the other man fills it.
      m.set(hs.x - ux * 0.78 + sx * 0.98, Math.max(0.95, hs.y + Math.min(0, p.y - hs.y) * 0.62 + 0.06), hs.z - uz * 0.78 + sz * 0.98); const cx = (hs.x + p.x) / 2, cz = (hs.z + p.z) / 2, R = 1.75 + 0.62 * d; m.lerp(this.kicked2.set(cx + sx * R, 1.3 + low * 0.2, cz + sz * R), s); this.want.lerp(m, c);
      m.set(p.x - sx * 0.2, p.y - 0.13, p.z - sz * 0.2).lerp(this.kicked2.set(cx, (hs.y + p.y) / 2 - 0.34, cz), s); this.to.lerp(m, c); fov += (Math.max(11.5, 29 - 3.4 * far) + (6 - 1.2 * Math.min(4, far)) * s - fov) * c;
    }
    this.place(this.want, this.to, 9, dt, t, fov);
  }
  private kicked2 = new V(); private head = new V();
  /** What the middle of the picture rests on: a man, or the ground. */
  target(w: World) {
    const o = this.at, d = this.fw.subVectors(this.look, this.at).normalize(); let far = d.y < -0.01 ? Math.min(60, -o.y / d.y) : 60;
    for (const f of w.fighters) { if (f.id === 0 || !f.alive) continue; for (const r of f.rig.main) { const t = this.rt.subVectors(r.com, o).dot(d); if (t > 1.2 && t < far && this.rt.lengthSq() - t * t < 0.045) far = t; } }
    for (const g of w.beasts) { if (g.dead || g.kind === 'hound') continue; const t = this.rt.set(g.p.x, g.p.y, g.p.z).sub(o).dot(d); if (t > 1.2 && t < far && this.rt.lengthSq() - t * t < 0.3) far = t; }
    return { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far };
  }
  private dodge = 0; private turned = 0;
  /** How hard the hero is pressed, 0 to 1, and whether somebody stands between him and the eye. */
  private press(w: World, a: Fighter, fw: THREE.Vector3, dt: number) {
    let n = 0; const see = (x: number, z: number) => { const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); if (d > 6.5 || d < 0.01) return; const ahead = (dx * fw.x + dz * fw.z) / d; n += (1 - Math.max(0, d - 3) / 3.5) * (ahead < 0.72 ? 1.25 : 0.6); };
    for (const f of w.fighters) if (f !== a && f !== a.foe && f.able && f.team !== a.team) see(f.pos.x, f.pos.z); if (this.battle) { n += 1; for (const s of this.battle.men) if (s.team !== 0 && !s.f && s.st !== 'down' && s.st !== 'gone') see(s.x, s.z); }
    this.pressed += (Math.min(1, n / 2.6) - this.pressed) * (1 - Math.exp(-1.8 * dt)); const ex = a.pos.x - this.at.x, ez = a.pos.z - this.at.z, el = Math.hypot(ex, ez) || 1; let hid = 0, way = 0;
    for (const q of this.solid) { const dx = q.x - this.at.x, dz = q.z - this.at.z, al = (dx * ex + dz * ez) / el, off = Math.abs(dx * ez - dz * ex) / el; if (al > 0.2 && al < el - 0.45 && off < q.r + 0.42 + q.half * 0.6) { const k = 1 - (off / (q.r + 0.42 + q.half * 0.6)) ** 3; if (k > hid) { hid = k; way = dx * ez - dz * ex > 0 ? 1 : -1; } } }
    this.hid += (hid - this.hid) * (1 - Math.exp(-(hid > this.hid ? 6 : 1.8) * dt)); /* Someone between the eye and the hero: step round him, on the side he leaves open, and once begun do not dither. */ if (hid < 0.05) this.turned = 0; else this.turned ||= way; this.dodge += (this.turned * hid - this.dodge) * (1 - Math.exp(-(hid > 0.05 ? 5 : 1.6) * dt)); return this.pressed;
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
