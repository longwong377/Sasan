// What hangs on a horse and is not tied down: wool tassels on cords at the breast and the haunch, and the fringed edge of the saddle cloth.
import * as THREE from 'three/webgpu';
import { abs, float, If, Discard, Fn, mix, mx_noise_float, positionGeometry, smoothstep, uv, vec3 } from 'three/tsl';
import { AT } from '../sim/horse';
import { Sheet, type Cut } from './drape';
import { draught } from './weather';
import { clearView } from './materials';

/** How far along the horse they hang, length of the cord, and size. The gilt studs they hang from are in tools/forge/build_horse.py. */
const HANG: [number, number, number][] = [[-0.34, 0.10, 0.85], [-0.47, 0.11, 1], [-0.60, 0.10, 0.85], [0.42, 0.13, 1], [0.55, 0.17, 1.35], [0.66, 0.13, 1]];
const strapAt = (z: number) => (z < 0 ? 1.235 - 0.22 * (z + 0.30) * (z > -0.45 ? 1 : 0) : 1.26 + 0.22 * (z - 0.36));
/** How far out the finished gear reaches near this height and length. */
const reach = (P: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, y: number, z: number, near: number) => { let x = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < near && Math.abs(P.getZ(i) - z) < near) x = Math.max(x, Math.abs(P.getX(i))); return x || 0.22; };

let wool: THREE.BufferGeometry | null = null;
/** Cord, gilt cap, a ball of wool and the loose ends below it; hangs from its own zero, one long. */
function tassel() {
  if (wool) return wool; const L: [number, number][] = [[0.0030, 0], [0.0030, -0.62], [0.011, -0.64], [0.014, -0.68], [0.012, -0.72]], ball: [number, number][] = Array.from({ length: 9 }, (_, i) => { const a = 0.35 + (i / 8) * 2.35; return [Math.sin(a) * 0.034, -0.86 + Math.cos(a) * 0.17] as [number, number]; });
  wool = new THREE.LatheGeometry([...L, ...ball, [0.019, -1.02], [0.026, -1.12], [0.031, -1.26], [0.012, -1.24], [0, -1.2]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 12); return wool;
}
function woolly() {
  const m = new THREE.MeshStandardNodeMaterial(), P: any = positionGeometry, a: any = P.x.atan2(P.z), y: any = P.y, thread: any = mx_noise_float(vec3(a.mul(9), y.mul(7), 3)).mul(0.5).add(0.5), cap: any = smoothstep(-0.635, -0.645, y).mul(smoothstep(-0.735, -0.725, y)), band: any = smoothstep(0.35, 0.65, y.mul(26).sin().mul(0.5).add(0.5)).mul(smoothstep(-0.73, -0.75, y)).mul(smoothstep(-1.03, -1.0, y));
  m.colorNode = mix(mix(vec3(0.30, 0.020, 0.014), vec3(0.62, 0.50, 0.33), band).mul(thread.mul(0.9).add(0.45)), vec3(0.86, 0.60, 0.24), cap) as any; m.metalnessNode = cap; m.roughnessNode = mix(float(0.95), float(0.32), cap) as any; m.side = THREE.DoubleSide; m.userData.fur = true; clearView(m, 0.9, 1.5); return m;
}
/** Red wool, a blue border sewn with cream squares, and a knotted fringe of loose threads. */
function edging() {
  const m = new THREE.MeshStandardNodeMaterial(), U: any = uv(), wide = 0.76, tall = 0.30, x: any = U.x.mul(wide), y: any = U.y.mul(tall), end: any = float(tall).sub(y), fringe = 0.075, k: any = x.mul(Math.PI * 2 / 0.0085), side: any = x.min(float(wide).sub(x));
  const bd: any = smoothstep(0.052, 0.050, end.sub(fringe).min(side)), sq: any = smoothstep(0.013, 0.011, abs(end.sub(fringe).min(side).sub(0.026))).mul(smoothstep(0.1, 0.2, x.add(y).mul(120).sin())), loose: any = smoothstep(fringe + 0.001, fringe - 0.001, end), knot: any = smoothstep(0.009, 0.006, abs(end.sub(fringe - 0.008))), weave: any = x.mul(2400).sin().mul(y.mul(2400).sin()).mul(0.12).add(1), worn: any = mx_noise_float(vec3(x.mul(14), y.mul(14), 1)).mul(0.22).add(0.95);
  const red = vec3(0.27, 0.020, 0.013), cream = vec3(0.60, 0.50, 0.34), blue = vec3(0.022, 0.050, 0.115);
  m.colorNode = Fn(() => { /* the ends hang apart, and no two are of one length */ If(loose.greaterThan(0.5).and(knot.lessThan(0.4)).and(k.sin().lessThan(-0.15).or(end.lessThan(mx_noise_float(vec3(x.mul(260), 0, 5)).mul(0.012).add(0.010)))), () => { Discard(); }); return mix(mix(mix(red, blue, bd), cream, bd.mul(sq)), mix(cream, red, smoothstep(0.2, 0.3, x.mul(48).sin())), loose).mul(weave).mul(worn); })() as any;
  m.roughnessNode = float(0.93); m.side = THREE.DoubleSide; clearView(m, 0.9, 1.5); return m;
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), go = new THREE.Vector3(), air = { x: 0, y: 0, z: 0, w: 0 };
export class Trappings {
  readonly group = new THREE.Group(); private balls: THREE.InstancedMesh; private at: { hang: THREE.Vector3; out: number; long: number; big: number; p: THREE.Vector3; v: THREE.Vector3 }[] = []; private flaps: Sheet[]; private fresh = true; private was = new THREE.Vector3(); private wool = woolly(); private cloth = edging();
  constructor(tack: THREE.BufferGeometry) {
    const P = tack.attributes.position as THREE.BufferAttribute; for (const s of [1, -1]) for (const [z, long, big] of HANG) { const y = strapAt(z); this.at.push({ hang: new THREE.Vector3(s * (reach(P, y, z, 0.025) + 0.004), y, z).sub(AT[0]), out: s, long, big, p: new THREE.Vector3(), v: new THREE.Vector3() }); }
    this.balls = new THREE.InstancedMesh(tassel(), this.wool, this.at.length); this.balls.frustumCulled = false; this.balls.castShadow = this.balls.receiveShadow = true; this.balls.matrixAutoUpdate = false; this.group.add(this.balls);
    this.flaps = [1, -1].map((s) => {
      const n = 13, m = 6, rest = new Float64Array(n * m * 3); for (let i = 0; i < n; i++) { const t = i / (n - 1), z = -0.32 + 0.76 * (s > 0 ? t : 1 - t), top = 0.905 + 0.05 * THREE.MathUtils.smoothstep(z, 0.18, 0.40), x = Math.max(0.10, reach(P, top + 0.02, z, 0.035)); for (let j = 0; j < m; j++) { const u = j / (m - 1), k = (j * n + i) * 3; rest[k] = s * (x + 0.004 + 0.02 * u); rest[k + 1] = top + 0.02 - 0.30 * u; rest[k + 2] = z; } }
      const cut: Cut = { n, m, rest, held: (_, j) => j === 0, on: () => 'chest', stuff: { weight: 0.7, body: 0.18, calm: 1.5, shear: 0.3 }, thick: 0.003, fine: 3 }, f = new Sheet(cut, this.cloth, { chest: AT[0], head: AT[0] }); this.group.add(f.mesh); return f;
    });
  }
  run(T: { p: THREE.Vector3; q: THREE.Quaternion }, dt: number, care: number) {
    const d = Math.min(dt, 0.034); go.copy(T.p).sub(this.was).multiplyScalar(1 / Math.max(dt, 1e-3)); if (this.fresh || go.length() > 25) go.set(0, 0, 0); this.was.copy(T.p);
    const steps = care > 2 ? 3 : 2, k = d / steps; draught(T.p.x, T.p.z, air);
    this.at.forEach((t, i) => {
      a.copy(t.hang).applyQuaternion(T.q).add(T.p); o.set(t.out, 0, 0).applyQuaternion(T.q); const L = t.long * 0.86; if (this.fresh || t.p.distanceTo(a) > 1.5) { t.p.copy(a); t.p.y -= L; t.v.copy(go); }
      if (d > 0) for (let s = 0; s < steps; s++) {
        b.copy(t.p); t.v.y -= 9.81 * k; const c = 1 - Math.exp(-1.7 * k); t.v.x += (air.x * 0.6 - t.v.x) * c; t.v.y -= t.v.y * c; t.v.z += (air.z * 0.6 - t.v.z) * c; t.p.addScaledVector(t.v, k);
        /* the cord holds, and the flank is in the way */ t.p.sub(a); const l = t.p.length(); if (l > L) t.p.multiplyScalar(L / l); const f = t.p.dot(o), least = 0.020 * t.big; if (f < least) t.p.addScaledVector(o, least - f); t.p.add(a); t.v.copy(t.p).sub(b).multiplyScalar(1 / k);
      }
      b.copy(a).sub(t.p); const l = b.length() || 1; q.setFromUnitVectors(UP, b.multiplyScalar(1 / l)); this.balls.setMatrixAt(i, M.compose(a, q, S.set(t.big, t.long, t.big)));
    }); this.balls.instanceMatrix.needsUpdate = true;
    for (const f of this.flaps) { const R = f.net.rods; R.begin(); R.add(a.set(0, 1.21 - AT[0].y, -0.36 - AT[0].z).applyQuaternion(T.q).add(T.p), b.set(0, 1.21 - AT[0].y, 0.46 - AT[0].z).applyQuaternion(T.q).add(T.p), 0.285, 0.285); R.end(); f.mesh.visible = care > 1; if (care > 1) f.run(T, dt, go, care); else f.net.fresh = true; }
    this.fresh = false;
  }
  dispose() { for (const f of this.flaps) f.dispose(); this.wool.dispose(); this.cloth.dispose(); this.balls.dispose(); }
}
