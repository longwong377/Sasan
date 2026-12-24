// Arrows on the screen: one shape, drawn once for all of them, with a pale streak behind those in flight.
import * as THREE from 'three/webgpu';
import type { Shaft, Shafts } from '../sim/shafts';
import { geometry, pack, shape } from './assets';
import { hardMaterial } from './materials';

let geo: THREE.BufferGeometry | null = null;
export async function loadArrow() { if (!geo) { const p = await pack('w_arrow'); geo = geometry(shape(p, p.meta.mesh)); hardMaterial('w_arrow', null).dispose(); } }
const UP = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3();
export class Arrows {
  readonly group = new THREE.Group(); private mesh: THREE.InstancedMesh | null = null; private streaks: THREE.InstancedMesh; readonly max = 280;
  constructor() {
    const g = new THREE.CylinderGeometry(0.004, 0.0015, 1, 4, 1, true).translate(0, -0.5, 0); this.streaks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2dc, transparent: true, opacity: 0.16, depthWrite: false }), 80); this.streaks.frustumCulled = false; this.streaks.count = 0; this.group.add(this.streaks);
  }
  ready() { if (this.mesh || !geo) return; const mat = hardMaterial('w_arrow', null); mat.envMapIntensity = 1.1; this.mesh = new THREE.InstancedMesh(geo, mat, this.max); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.group.add(this.mesh); }
  sync(s: Shafts, a: number) {
    if (!this.mesh) this.ready(); const M = this.mesh; if (!M) return; let n = 0, k = 0;
    for (const o of s.list) { if (n >= this.max || o.p.y < -1) continue; this.matrix(o, a); M.setMatrixAt(n++, m); if (o.state === 'fly' && k < 80) { sc.set(1, Math.min(2.2, o.age * 40), 1); this.streaks.setMatrixAt(k++, m.compose(p, q, sc)); } }
    M.count = n; M.instanceMatrix.needsUpdate = true; this.streaks.count = k; this.streaks.instanceMatrix.needsUpdate = true; this.streaks.visible = k > 0;
  }
  /** The shaft's own origin is its middle; the simulation keeps the point. */
  private matrix(o: Shaft, a: number) { if (o.in) { const r = o.in; q.slerpQuaternions(r.prevQ, r.q, a); d.copy(o.look).applyQuaternion(q); p.copy(o.at).applyQuaternion(q).add(sc.lerpVectors(r.prevP, r.p, a)); } else { p.lerpVectors(o.prevP, o.p, a); d.lerpVectors(o.prevD, o.d, a).normalize(); } q.setFromUnitVectors(UP, d); p.addScaledVector(d, -0.42); m.compose(p, q, one); }
}
/** One loose arrow, for the bow hand. */
export function arrowMesh() { const o = new THREE.Mesh(geo!, hardMaterial('w_arrow', null)); o.castShadow = true; return o; }
