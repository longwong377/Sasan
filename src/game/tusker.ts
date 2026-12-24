// Draws a war elephant: skin, war cloth, and the fighting tower that can come off.
import * as THREE from 'three/webgpu';
import { float, max, mix, mx_noise_float, positionWorld, smoothstep, texture as tex, uniformArray, uniform, vec3 } from 'three/tsl';
import { ELEPHANT, type Elephant } from '../sim/elephant';
import { geometry, pack, shape, texture } from './assets';
import { clearView, bent, bindPos, DARK, facing, FRESH, hardMaterial, lift, wet } from './materials';

const { Matrix4: M4, Vector3: V, Quaternion: Q } = THREE, AT = ELEPHANT.at, ID = ELEPHANT.id;
const geos = new Map<string, THREE.BufferGeometry>();
export async function loadTuskers() { await Promise.all(['e_body', 'e_tack', 'e_tower'].filter((n) => !geos.has(n)).map(async (n) => { const p = await pack(n); geos.set(n, geometry(shape(p, p.meta.mesh))); })); }
function hide(wounds: any, trunk: any) {
  const m = new THREE.MeshPhysicalNodeMaterial(), c: any = tex(texture('e_body_c', true)), nm: any = tex(texture('e_body_n')); let red: any = float(0); const P: any = bindPos;
  for (let i = 0; i < 8; i++) { const w: any = wounds.element(i), d = P.sub(w.xyz), run = d.y.negate().max(0), side = vec3(d.x, d.y.max(0), d.z).length(); red = max(red, smoothstep(w.w, w.w.mul(0.35), side.add(run.mul(0.10)).add(mx_noise_float(P.mul(vec3(26, 6, 26))).mul(0.05)))); }
  // Where the trunk was cut away.
  red = max(red, (trunk as any).mul(smoothstep(1.62, 1.36, P.y)).mul(smoothstep(-1.95, -2.05, P.z)).mul(smoothstep(0.24, 0.18, P.x.abs()))).mul(wet).toVar();
  m.colorNode = mix(c.rgb, mix(FRESH, DARK, 0.6), red.mul(0.92)) as any; const ivory = smoothstep(0.30, 0.42, c.g); m.roughnessNode = mix(mix(float(0.88), float(0.42), ivory), float(0.16), red) as any; m.metalnessNode = float(0) as any; m.aoNode = nm.b; m.specularIntensityNode = float(0.45) as any; m.normalNode = facing(lift(bent(nm))); void positionWorld; return m;
}
const one = new V(1, 1, 1), t = new V(), m4 = new M4();
export class Tusker {
  readonly group = new THREE.Group(); private bones = AT.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); private skel = new THREE.Skeleton(this.bones, AT.map((a) => new M4().makeTranslation(-a.x, -a.y, -a.z))); private mats: THREE.Material[] = [];
  private wounds = Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.001)); private next = 0; private cut = uniform(0); private box: THREE.Mesh; private loose: { p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; rest: boolean } | null = null;
  constructor(readonly h: Elephant) {
    this.add('e_body', hide(uniformArray(this.wounds as any), this.cut)); this.add('e_tack', hardMaterial('e_tack', null, 0xffffff, -1, THREE.DoubleSide));
    const mat = hardMaterial('e_tower', null, 0xffffff, -1, THREE.DoubleSide); clearView(mat, 2.4, 4.6); this.mats.push(mat); this.box = new THREE.Mesh(geos.get('e_tower')!, mat); this.box.matrixAutoUpdate = false; this.box.matrixWorldAutoUpdate = false; this.box.frustumCulled = false; this.box.castShadow = this.box.receiveShadow = true; this.group.add(this.box);
  }
  private add(name: string, mat: THREE.NodeMaterial) { clearView(mat, 2.4, 4.6); const m = new THREE.SkinnedMesh(geos.get(name)!, mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); }
  hurt(p: { x: number; y: number; z: number }, harm: number) { const B = this.h.bones; let best = 0, bd = 9; for (let i = 0; i < B.length; i++) { const d = t.set(p.x, p.y, p.z).distanceTo(B[i].p) - (i < 2 ? 0.55 : 0); if (d < bd) { bd = d; best = i; } } t.set(p.x, p.y, p.z).sub(B[best].p).applyQuaternion(new Q().copy(B[best].q).conjugate()).add(AT[best]); this.wounds[this.next++ % 8].set(t.x, t.y, t.z, 0.07 + 0.16 * Math.min(1, harm)); }
  sync(a: number, dt = 0) {
    const h = this.h, B = h.pose(a), gone = h.trunk >= 1; this.cut.value = gone ? 1 : 0; for (let i = 0; i < B.length; i++) { const off = gone && i >= ID.T3 && i <= ID.T5; this.bones[i].matrixWorld.compose(off ? B[ID.T3].p : B[i].p, B[i].q, off ? t.set(0.001, 0.001, 0.001) : one); }
    if (h.tower) { this.box.matrixWorld.copy(this.bones[0].matrixWorld).multiply(m4.makeTranslation(-AT[0].x, -AT[0].y, -AT[0].z)); return; }
    let L = this.loose; if (!L) { const p = new V(), q = new Q(), side = h.id % 2 ? 1 : -1; t.set(0, 2.9 - AT[0].y, 0).applyQuaternion(B[0].q).add(B[0].p); p.copy(t); q.copy(B[0].q); const r = new V(side, 0, 0).applyQuaternion(q); this.loose = L = { p, q, v: r.clone().multiplyScalar(2.3).setY(0.6), w: new V(0, 0, -side * 2.1).applyQuaternion(q), rest: false }; }
    if (!L.rest && dt > 0) { L.v.y -= 9.8 * dt; L.p.addScaledVector(L.v, dt); const w = L.w.length(); if (w > 1e-3) L.q.premultiply(new Q().setFromAxisAngle(t.copy(L.w).divideScalar(w), w * dt)); const up = t.set(0, 1, 0).applyQuaternion(L.q).y, floor = 0.45 + 0.22 * (1 - Math.abs(up)); if (L.p.y < floor) { L.p.y = floor; if (L.v.y < -1) { L.v.y *= -0.18; L.v.x *= 0.5; L.v.z *= 0.5; L.w.multiplyScalar(0.45); } else { L.v.multiplyScalar(0.9); L.w.multiplyScalar(0.8); if (L.v.length() < 0.15) L.rest = true; } } }
    this.box.matrixWorld.compose(L.p, L.q, one).multiply(m4.makeTranslation(0, -2.9, 0));
  }
  dispose() { for (const m of this.mats) m.dispose(); this.skel.dispose(); }
}
