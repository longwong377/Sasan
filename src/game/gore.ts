// What leaves a body and what the ground remembers: drops, pools, mist, entrails, loose helmets, footprints.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cross, mix, mx_noise_float, positionGeometry, positionView, positionWorld, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import type { PartName, Rigid } from '../sim/rig';
import type { Fighter } from '../sim/fighter';
import type { Figure } from './figure';
import { gutMaterial, wet } from './materials';
import { keyHue, toSun } from './weather';

const { Vector3: V } = THREE;
type P3 = { x: number; y: number; z: number };
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
export const gore = { get on() { return this.want; }, set on(v: boolean) { this.want = v; wet.value = v ? 1 : 0; }, want: true };

/** A picture of the ground seen from above. Red: blood. Green: trodden snow or scuffed dust. */
export class GroundMap {
  static readonly N = 1024;
  /** Metres covered. On wide ground the map travels with the player: it wraps round, and what falls off one edge is wiped before it comes back on the other. */
  span = 20; private ci = 0; private cj = 0; readonly at_: any = uniform(new THREE.Vector3(0, 0, 20));
  private readonly data = new Uint8Array(GroundMap.N * GroundMap.N * 2); readonly tex: THREE.DataTexture;
  private dirty = false; private wait = 0; private pools: { x: number; z: number; vol: number; r: number; a: number; b: number; c: number }[] = [];
  constructor() { const t = (this.tex = new THREE.DataTexture(this.data, GroundMap.N, GroundMap.N, THREE.RGFormat, THREE.UnsignedByteType)); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
  setup(span: number) { this.span = span; this.ci = this.cj = 0; this.at_.value.set(0, 0, span); this.clear(); }
  /** Move the map so that this spot is near its middle. */
  follow(x: number, z: number) {
    const N = GroundMap.N, k = N / this.span, i = Math.round(x * k), j = Math.round(z * k), di = i - this.ci, dj = j - this.cj; if (Math.abs(di) < 24 && Math.abs(dj) < 24) return; if (Math.abs(di) >= N || Math.abs(dj) >= N) this.data.fill(0);
    else { const m = (v: number) => ((v % N) + N) % N; for (let q = 0; q < Math.abs(di); q++) { const c = m(di > 0 ? this.ci + N / 2 + q : this.ci - N / 2 - 1 - q); for (let r = 0; r < N; r++) this.data[(r * N + c) * 2] = this.data[(r * N + c) * 2 + 1] = 0; } for (let q = 0; q < Math.abs(dj); q++) { const r = m(dj > 0 ? this.cj + N / 2 + q : this.cj - N / 2 - 1 - q); this.data.fill(0, r * N * 2, (r + 1) * N * 2); } }
    this.ci = i; this.cj = j; this.at_.value.set(i / k, j / k, this.span); this.dirty = true;
  }
  /** channel 0 blood, 1 trodden. The edge is lumpy; a, b, c fix its shape so a pool can grow without wobbling. */
  stamp(x: number, z: number, r: number, amount: number, ch = 0, a = Math.random() * 6.3, b = Math.random() * 6.3, c = Math.random() * 6.3, soft = 0.45) {
    const N = GroundMap.N, k = N / this.span, cx = x * k, cz = z * k, R = r * k, lim = Math.ceil(R * 1.75 + 3);
    for (let j = Math.max(this.cj - N / 2, Math.floor(cz - lim)); j <= Math.min(this.cj + N / 2 - 1, cz + lim); j++) for (let i = Math.max(this.ci - N / 2, Math.floor(cx - lim)); i <= Math.min(this.ci + N / 2 - 1, cx + lim); i++) {
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, d = Math.hypot(dx, dz), t = Math.atan2(dz, dx), edge = R * (1 + 0.16 * Math.sin(2 * t + a) + 0.11 * Math.sin(3 * t + b) + 0.07 * Math.sin(7 * t + c)) + 0.35;
      // Past the edge it soaks on a little way: a stain, not a pool.
      const v = Math.max(Math.min(1, Math.max(0, (edge - d) / (edge * soft + 0.6))), ch ? 0 : 0.2 * Math.max(0, 1 - (d - edge) / (edge * 0.35 + 1.6))); if (v <= 0) continue;
      const o = ((j & (N - 1)) * N + (i & (N - 1))) * 2 + ch; this.data[o] = Math.min(255, Math.max(this.data[o], 0) + v * amount * 255 * (1 - (this.data[o] / 255) * 0.35));
    }
    this.dirty = true;
  }
  /** A drop that came in at a slant: a thin tail drawn out the way it flew, with torn sides. */
  streak(x: number, z: number, dx: number, dz: number, r: number, long: number) {
    const N = GroundMap.N, k = N / this.span, cx = x * k, cz = z * k, R = Math.max(0.55, r * k), L = R * long, lim = Math.ceil(L * 1.4 + R + 3), a = Math.random() * 6.3, b = Math.random() * 6.3;
    for (let j = Math.max(this.cj - N / 2, Math.floor(cz - lim)); j <= Math.min(this.cj + N / 2 - 1, cz + lim); j++) for (let i = Math.max(this.ci - N / 2, Math.floor(cx - lim)); i <= Math.min(this.ci + N / 2 - 1, cx + lim); i++) {
      const px = i + 0.5 - cx, pz = j + 0.5 - cz, u = (px * dx + pz * dz) / L, w = Math.abs(px * -dz + pz * dx); if (u < -0.3 || u > 1.25) continue;
      const half = R * (u < 0 ? Math.sqrt(Math.max(0, 1 - (u / 0.3) ** 2)) : Math.pow(Math.max(0, 1 - u / 1.25), 1.5) * (1 + 0.35 * Math.sin(u * 17 + a) + 0.25 * Math.sin(u * 31 + b))), v = Math.min(1, Math.max(0, half - w + 0.5)); if (v <= 0) continue;
      const o = ((j & (N - 1)) * N + (i & (N - 1))) * 2; this.data[o] = Math.min(255, this.data[o] + v * 200 * (1 - (this.data[o] / 255) * 0.35));
    }
    this.dirty = true;
  }
  at(x: number, z: number, ch = 0) { const N = GroundMap.N, k = N / this.span, i = Math.floor(x * k), j = Math.floor(z * k); return Math.abs(i - this.ci) >= N / 2 || Math.abs(j - this.cj) >= N / 2 ? 0 : this.data[((j & (N - 1)) * N + (i & (N - 1))) * 2 + ch] / 255; }
  /** Blood (litres) running out at one spot gathers in a pool that spreads. */
  pour(x: number, z: number, litres: number) {
    let p = this.pools.find((q) => Math.hypot(q.x - x, q.z - z) < 0.14 + q.r * 0.6);
    if (!p) { if (this.pools.length > 40) this.pools.shift(); this.pools.push((p = { x, z, vol: 0, r: 0, a: Math.random() * 6.3, b: Math.random() * 6.3, c: Math.random() * 6.3 })); }
    p.vol += litres; const r = Math.sqrt((p.vol * 0.001) / 0.0032 / Math.PI); if (r > p.r + 0.008) { p.r = r; this.stamp(p.x, p.z, r, 0.55, 0, p.a, p.b, p.c, 0.3); }
  }
  clear() { this.data.fill(0); this.pools.length = 0; this.dirty = true; }
  flush(dt: number) { this.wait -= dt; if (this.dirty && this.wait <= 0) { this.tex.needsUpdate = true; this.dirty = false; this.wait = 0.08; } }
}

/** Blood in the air. */
export class Drops {
  readonly mesh: THREE.InstancedMesh; private i = 0; private p: THREE.Vector3[] = []; private v: THREE.Vector3[] = []; private r: Float32Array; private age: Float32Array; private src: Int32Array; private odd = 0;
  constructor(private n = 320) {
    const m = new THREE.MeshStandardMaterial({ color: 0x4d0705, roughness: 0.12 }); this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    this.r = new Float32Array(n); this.age = new Float32Array(n); this.src = new Int32Array(n); for (let k = 0; k < n; k++) { this.p.push(new V(0, -9, 0)); this.v.push(new V()); this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); }
  }
  emit(p: P3, vx: number, vy: number, vz: number, r: number, src = -1) { const k = this.i++ % this.n; this.p[k].set(p.x, p.y, p.z); this.v[k].set(vx, vy, vz); this.r[k] = r; this.age[k] = 0; this.src[k] = src; }
  update(dt: number, figs: Figure[], ground: GroundMap) {
    this.odd ^= 1;
    for (let k = 0; k < this.n; k++) {
      if (this.r[k] <= 0) continue; const p = this.p[k], v = this.v[k]; v.y -= 9.8 * dt; v.multiplyScalar(1 - 0.35 * dt); p.addScaledVector(v, dt); this.age[k] += dt;
      if (p.y < 0.004) {
        const flat = Math.hypot(v.x, v.z), size = this.r[k] * (2.6 + 0.5 * Math.min(5, -v.y)); if (flat > 0.9) ground.streak(p.x, p.z, v.x / flat, v.z / flat, size, Math.min(6, 1 + flat * 0.9)); else ground.stamp(p.x, p.z, size, 0.8);
        if (size > 0.012) for (let s = 0; s < 3; s++) { const g = size * (1.2 + Math.random() * (1.5 + flat)), w = flat > 0.9 ? Math.atan2(v.z, v.x) + rnd(0.5) : Math.random() * 6.3; ground.stamp(p.x + Math.cos(w) * g, p.z + Math.sin(w) * g, size * (0.12 + Math.random() * 0.2), 0.7); }
        this.r[k] = 0;
      } else if (this.age[k] > 0.07 && (k & 1) === this.odd && p.y < 2.1) {
        for (const f of figs) { if (this.age[k] < 0.25 && f.f.id === this.src[k]) continue; const h = touch(f.f, p); if (h) { f.splash(h.part!, h.toLocal(p, tmp), 0.008 + this.r[k] * 1.6, 0.55); this.r[k] = 0; break; } }
      }
      if (this.age[k] > 4) this.r[k] = 0; const s = this.r[k], fast = Math.min(3, 1 + v.length() * 0.28);
      if (s <= 0) this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); else { Qt.setFromUnitVectors(UP, dir.copy(v).normalize()); this.mesh.setMatrixAt(k, M.compose(p, Qt, sc.set(s / Math.sqrt(fast), s * fast, s / Math.sqrt(fast)))); }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.r.fill(0); for (let k = 0; k < this.n; k++) this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); this.mesh.instanceMatrix.needsUpdate = true; }
}
const GIRTH: Partial<Record<PartName, [number, number]>> = { head: [0.11, 0.05], chest: [0.17, 0.14], pelvis: [0.16, 0.09] };
function touch(f: Fighter, p: THREE.Vector3): Rigid | null {
  const c = f.rig.parts.pelvis; if (c && c.chunk === 0 && f.rig.list.length > 10 && Math.hypot(c.p.x - p.x, c.p.z - p.z) > 1.5) return null;
  for (const r of f.rig.list) {
    const dx = r.p.x - p.x, dy = r.p.y - p.y, dz = r.p.z - p.z; if (dx * dx + dy * dy + dz * dz > 0.09) continue;
    const [rad, half] = GIRTH[r.part!] ?? (r.part!.startsWith('thigh') ? [0.095, 0.17] : r.part!.startsWith('shin') ? [0.07, 0.18] : r.part!.startsWith('foot') ? [0.06, 0.05] : [0.058, 0.13]); r.toLocal(p, tmp);
    if (Math.abs(tmp.y) < half + 0.02 && Math.hypot(tmp.x, tmp.z) < rad) return r;
  }
  return null;
}

/** Blood thrown in sheets: ribbons drawn out along their flight that tear into strands, then into beads. */
export class Sheets {
  readonly mesh: THREE.Mesh; private i = 0; private s: { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; w: number; l: number }[] = []; private home: THREE.InstancedBufferAttribute; private way: THREE.InstancedBufferAttribute; private form: THREE.InstancedBufferAttribute;
  constructor(private n = 56) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
    const add = (name: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }; this.home = add('home'); this.way = add('way'); this.form = add('form');
    const H: any = attribute('home', 'vec4'), W: any = attribute('way', 'vec4'), F: any = attribute('form', 'vec4'), P: any = positionGeometry, m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.28 });
    const eye: any = cameraPosition.sub(H.xyz).normalize(), side: any = cross(W.xyz, eye).normalize(), bow = P.y.add(0.5); m.positionNode = H.xyz.add(W.xyz.mul(P.y.mul(F.y))).add(side.mul(P.x.mul(F.x).mul(bow.mul(0.75).add(0.25)))).add(vec3(0, -1, 0).mul(bow.oneMinus().mul(F.y).mul(F.y).mul(0.25)));
    const age: any = varying(W.w, 'v_bage'), sd: any = varying(F.z, 'v_bseed'), gone: any = varying(F.w, 'v_bon'), U: any = uv(), x: any = U.x.sub(0.5).mul(2), y: any = U.y;
    // Long threads first; across them a finer noise that eats the sheet as it ages.
    const thread = mx_noise_float(vec3(x.mul(3.2), y.mul(1.3), sd)), fine = mx_noise_float(vec3(x.mul(8), y.mul(4.5), sd.add(9))), bead = mx_noise_float(vec3(x.mul(11), y.mul(13), sd.add(21))), rim = x.abs().oneMinus().mul(y.mul(y.oneMinus()).mul(4)).sqrt();
    const body = rim.mul(1.15).add(thread.mul(0.85)).add(fine.mul(0.5)).add(bead.mul(age.mul(0.9))).sub(age.mul(1.25)).sub(0.42), a = smoothstep(0, 0.10, body).mul(gone);
    m.colorNode = mix(vec3(0.21, 0.010, 0.007), vec3(0.052, 0.002, 0.002), smoothstep(0, 0.55, body)); m.opacityNode = a.mul(0.94).mul(smoothstep(0.25, 0.6, (positionView as any).length())); m.normalNode = (cameraViewMatrix as any).transformDirection(eyeUp(eye, thread, fine)) as any;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; for (let k = 0; k < n; k++) this.s.push({ p: new V(), v: new V(), age: 1, life: 0, w: 0, l: 0 });
  }
  emit(p: P3, vx: number, vy: number, vz: number, w: number, life = 0.42) { const k = this.i++ % this.n, s = this.s[k]; s.p.set(p.x, p.y, p.z); s.v.set(vx, vy, vz); Object.assign(s, { age: 0, life, w, l: 0 }); this.form.setZ(k, Math.random() * 40); }
  update(dt: number) {
    for (let k = 0; k < this.n; k++) {
      const s = this.s[k]; if (s.life <= 0) continue; s.age += dt; const t = s.age / s.life; if (t >= 1) { s.life = 0; this.form.setXYZW(k, 0, 0, 0, 0); continue; } s.v.y -= 7 * dt; s.v.multiplyScalar(1 - 1.4 * dt); s.p.addScaledVector(s.v, dt * 0.62); const v = s.v.length() || 1; s.l = Math.min(0.62, 0.035 + v * s.age * 0.75);
      this.home.setXYZW(k, s.p.x, s.p.y, s.p.z, 1); this.way.setXYZW(k, s.v.x / v, s.v.y / v, s.v.z / v, t); this.form.setX(k, s.w * (0.35 + 1.5 * t)); this.form.setY(k, s.l); this.form.setW(k, 1);
    }
    this.home.needsUpdate = this.way.needsUpdate = this.form.needsUpdate = true;
  }
  clear() { for (let k = 0; k < this.n; k++) { this.s[k].life = 0; this.form.setXYZW(k, 0, 0, 0, 0); } this.form.needsUpdate = true; }
}
const eyeUp = (eye: any, a: any, b: any) => eye.mul(0.8).add(vec3(0, 0.55, 0)).add(vec3(a, b, a.negate()).mul(0.7)).normalize();

/** Soft puffs that always face the eye: blood mist, dust, breath, smoke. */
export class Motes {
  readonly mesh: THREE.InstancedMesh; private i = 0; private s: { p: THREE.Vector3; v: THREE.Vector3; size: number; grow: number; life: number; full: number; a: number; drag: number; rise: number; spin: number }[] = []; private info: THREE.InstancedBufferAttribute;
  constructor(private n = 460) {
    const g = new THREE.PlaneGeometry(1, 1); this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.info.setUsage(THREE.DynamicDrawUsage); g.setAttribute('info', this.info);
    const seed = new Float32Array(n); for (let k = 0; k < n; k++) seed[k] = Math.random() * 40; g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), I: any = varying(attribute('info', 'vec4'), 'v_info'), S: any = varying(attribute('seed', 'float'), 'v_seed'), q: any = uv().sub(0.5).mul(2);
    const n1: any = mx_noise_float(vec3(q.mul(1.4), S)), n2: any = mx_noise_float(vec3(q.mul(3.4), S.add(7))); /* dust between the eye and the sun is brighter than dust with the sun behind you */ const see: any = varying((positionWorld as any).sub(cameraPosition), 'v_msee'), back: any = see.normalize().dot(toSun).max(0); m.colorNode = I.rgb.mul(back.pow(6).mul(keyHue).mul(1.6).add(back.mul(0.25)).add(0.82)); m.opacityNode = smoothstep(1, 0.1, q.length().add(n1.mul(0.45))).mul(smoothstep(1, 0.72, q.length())).mul(n2.mul(0.5).add(0.75)).mul(I.a).mul(smoothstep(1.4, 3.6, (positionView as any).length()));
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    for (let k = 0; k < n; k++) { this.s.push({ p: new V(), v: new V(), size: 0, grow: 0, life: 0, full: 1, a: 0, drag: 1, rise: 0, spin: 0 }); this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); }
  }
  emit(p: P3, v: P3, color: THREE.Color, size: number, grow: number, life: number, alpha: number, drag = 2, rise = 0) {
    const k = this.i++ % this.n, s = this.s[k]; s.p.set(p.x, p.y, p.z); s.v.set(v.x, v.y, v.z); Object.assign(s, { size, grow, life, full: life, a: alpha, drag, rise, spin: Math.random() * 6.3 }); this.info.setXYZW(k, color.r, color.g, color.b, alpha);
  }
  update(dt: number, cam: THREE.Camera) {
    cam.getWorldQuaternion(Qc);
    for (let k = 0; k < this.n; k++) {
      const s = this.s[k]; if (s.life <= 0) continue; s.life -= dt; if (s.life <= 0) { this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); continue; }
      s.v.multiplyScalar(Math.exp(-s.drag * dt)); s.v.y += s.rise * dt; s.p.addScaledVector(s.v, dt); s.size += s.grow * dt; const t = 1 - s.life / s.full; this.info.setW(k, s.a * Math.min(1, t * 8) * (1 - t));
      this.mesh.setMatrixAt(k, M.compose(s.p, Qt.setFromAxisAngle(FWD, s.spin).premultiply(Qc), sc.setScalar(s.size)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true;
  }
}

/** Sparks off steel. */
export class Sparks {
  readonly mesh: THREE.InstancedMesh; private i = 0; private p: THREE.Vector3[] = []; private v: THREE.Vector3[] = []; private life: Float32Array;
  constructor(private n = 120) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 2.7, 0.7) }); this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, n); this.mesh.frustumCulled = false; this.life = new Float32Array(n);
    for (let k = 0; k < n; k++) { this.p.push(new V()); this.v.push(new V()); this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); }
  }
  burst(at: P3, count: number, speed: number) { for (let q = 0; q < count; q++) { const k = this.i++ % this.n; this.p[k].set(at.x, at.y, at.z); this.life[k] = 0.12 + Math.random() * 0.35; this.v[k].set(rnd(), rnd() + 0.35, rnd()).normalize().multiplyScalar(speed * (0.25 + Math.random())); } }
  update(dt: number) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue; this.life[k] -= dt; const v = this.v[k], p = this.p[k]; v.y -= 9.8 * dt; v.multiplyScalar(1 - 1.5 * dt); p.addScaledVector(v, dt); if (p.y < 0.005) { p.y = 0.005; v.y = Math.abs(v.y) * 0.35; v.x *= 0.6; v.z *= 0.6; }
      const L = Math.min(0.055, v.length() * 0.010), w = 0.0013 * Math.min(1, this.life[k] * 8); if (this.life[k] <= 0) this.mesh.setMatrixAt(k, M.makeScale(0, 0, 0)); else this.mesh.setMatrixAt(k, M.compose(p, Qt.setFromUnitVectors(UP, dir.copy(v).normalize()), sc.set(w, L, w)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Entrails: ropes that slide out of an opened belly and hang by both ends. */
export class Guts {
  readonly group = new THREE.Group(); private ropes: { n: number; rest: number; r: number; p: THREE.Vector3[]; o: THREE.Vector3[]; a: THREE.Vector3; b: THREE.Vector3; geo: THREE.BufferGeometry; pos: Float32Array; nor: Float32Array }[] = []; private t = 0; private wet = 0;
  constructor(readonly f: Fighter, at: P3) {
    const mat = gutMaterial(), pel = f.rig.parts.pelvis, S = 7, mouth = new V(Math.max(-0.07, Math.min(0.07, at.x)), Math.max(-0.02, Math.min(0.09, at.y)), -0.105);
    for (let k = 0; k < 4; k++) {
      const n = 13 + k * 3, L = 0.42 + 0.21 * k, a = mouth.clone().add(new V(-0.035 + 0.02 * k, -0.01 + 0.008 * (k % 2), 0)), b = mouth.clone().add(new V(-0.015 + 0.022 * k, -0.018, 0)), geo = new THREE.BufferGeometry(), pos = new Float32Array(n * S * 3), nor = new Float32Array(n * S * 3), along = new Float32Array(n * S * 2), ix: number[] = [];
      for (let i = 0; i < n; i++) for (let s = 0; s < S; s++) { along.set([(i / (n - 1)) * L, (s / S) * 6.283], (i * S + s) * 2); if (i < n - 1) { const c = i * S + s, d = i * S + ((s + 1) % S); ix.push(c, d, c + S, d, d + S, c + S); } }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('along', new THREE.BufferAttribute(along, 2)); geo.setIndex(ix);
      const p = Array.from({ length: n }, () => pel.toWorld(a.clone().add(new V(rnd(0.02), rnd(0.02), -0.01 - Math.random() * 0.02)), new V())), m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m);
      this.ropes.push({ n, rest: L / (n - 1), r: 0.0135 + 0.002 * (k % 3), p, o: p.map((q) => q.clone()), a, b, geo, pos, nor });
    }
  }
  update(dt: number, ground: GroundMap) {
    const h = Math.min(dt, 1 / 30); if (h <= 0) return; this.t += h; const pel = this.f.rig.parts.pelvis, legs = (['thighR', 'thighL', 'shinR', 'shinL'] as PartName[]).map((n) => this.f.rig.parts[n]).filter((r) => r && r.chunk === pel.chunk), grow = Math.min(1, 0.12 + this.t / 1.3);
    this.wet -= h;
    for (const w of this.ropes) {
      const rest = w.rest * grow, A = pel.toWorld(w.a, a1), B = pel.toWorld(w.b, a2);
      for (let i = 0; i < w.n; i++) { const p = w.p[i], o = w.o[i]; tmp.copy(p).sub(o).multiplyScalar(0.975); o.copy(p); p.add(tmp); p.y -= 9.8 * h * h; }
      for (let it = 0; it < 7; it++) {
        w.p[0].copy(A); w.p[w.n - 1].copy(B);
        for (let i = 0; i < w.n - 1; i++) { const p = w.p[i], q = w.p[i + 1]; tmp.copy(q).sub(p); const d = tmp.length() || 1e-5, k = ((d - rest) / d) * 0.5; p.addScaledVector(tmp, k); q.addScaledVector(tmp, -k); }
        for (let i = 0; i < w.n - 2; i++) { const p = w.p[i], q = w.p[i + 2]; tmp.copy(q).sub(p); const d = tmp.length() || 1e-5, m = rest * 1.15; if (d < m) { const k = ((d - m) / d) * 0.25; p.addScaledVector(tmp, k); q.addScaledVector(tmp, -k); } }
        for (let i = 1; i < w.n - 1; i++) {
          const p = w.p[i]; if (p.y < w.r) { p.y = w.r; const o = w.o[i]; o.x += (p.x - o.x) * 0.5; o.z += (p.z - o.z) * 0.5; }
          for (const g of legs) { g.toLocal(p, tmp); const rad = g.part![0] === 't' ? 0.118 : 0.09, d = Math.hypot(tmp.x, tmp.z); if (d < rad && Math.abs(tmp.y) < 0.23) { const k = rad / (d || 1e-4); tmp.x *= k; tmp.z *= k; g.toWorld(tmp, p); } }
          pel.toLocal(p, tmp); if (tmp.z > -0.118 && tmp.y < 0.12 && tmp.y > -0.12 && Math.abs(tmp.x) < 0.15) { tmp.z = -0.118; pel.toWorld(tmp, p); }
        }
      }
      if (this.wet <= 0) { const p = w.p[Math.floor(w.n / 2)]; if (p.y < 0.03) ground.stamp(p.x, p.z, 0.05, 0.25); }
      const S = 7; side.set(1, 0, 0);
      for (let i = 0; i < w.n; i++) {
        dir.copy(w.p[Math.min(w.n - 1, i + 1)]).sub(w.p[Math.max(0, i - 1)]).normalize(); side.addScaledVector(dir, -side.dot(dir)); if (side.lengthSq() < 1e-4) side.set(dir.y, dir.z, dir.x).addScaledVector(dir, -(dir.y * dir.x + dir.z * dir.y + dir.x * dir.z)); side.normalize(); up.crossVectors(dir, side);
        const r = w.r * (1 + 0.14 * Math.sin(i * 2.3 + w.n) + 0.10 * Math.sin(i * 5.1)) * (i === 0 || i === w.n - 1 ? 0.8 : 1);
        for (let s = 0; s < S; s++) { const t = (s / S) * 6.283, c = Math.cos(t), q = Math.sin(t), o = (i * S + s) * 3; for (let k = 0; k < 3; k++) { const n = side.getComponent(k) * c + up.getComponent(k) * q; w.nor[o + k] = n; w.pos[o + k] = w.p[i].getComponent(k) + n * r; } }
      }
      (w.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; (w.geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    }
    if (this.wet <= 0) this.wet = 0.25;
  }
  dispose() { for (const w of this.ropes) w.geo.dispose(); }
}

/** A helmet that has come off: it bounces, rolls and lies still. */
export class Loose {
  private v = new V(); private w = new V(); private still = 0; private c = new V(0, 0.1, 0);
  constructor(readonly mesh: THREE.Object3D, at: P3, vel: P3, spin: P3, q: THREE.Quaternion, private onHit: (p: THREE.Vector3, k: number) => void) { mesh.position.set(at.x, at.y, at.z); mesh.quaternion.copy(q); this.v.set(vel.x, vel.y, vel.z); this.w.set(spin.x, spin.y, spin.z); }
  update(dt: number) {
    if (this.still > 0.6 || dt <= 0) return; const h = Math.min(dt, 1 / 30), m = this.mesh; this.v.y -= 9.8 * h; m.position.addScaledVector(this.v, h); const a = this.w.length(); if (a > 1e-3) m.quaternion.premultiply(Qt.setFromAxisAngle(tmp.copy(this.w).multiplyScalar(1 / a), a * h)).normalize();
    // The bowl rolls on a ball centred inside it.
    const c = tmp.copy(this.c).applyQuaternion(m.quaternion).add(m.position); if (c.y < 0.1) {
      m.position.y += 0.1 - c.y; if (this.v.y < -0.6) this.onHit(c, Math.min(1, -this.v.y / 4)); this.v.y = Math.abs(this.v.y) * 0.32; this.v.x *= 1 - 3 * h; this.v.z *= 1 - 3 * h; this.w.lerp(dir.set(this.v.z / 0.1, 0, -this.v.x / 0.1), 1 - Math.exp(-9 * h)); if (this.v.length() < 0.35) { this.still += h; this.v.multiplyScalar(0.9); this.w.multiplyScalar(0.85); }
    }
  }
}
const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Qc = new THREE.Quaternion(), sc = new V(), dir = new V(), tmp = new V(), side = new V(), up = new V(), a1 = new V(), a2 = new V(), UP = new V(0, 1, 0), FWD = new V(0, 0, 1);
