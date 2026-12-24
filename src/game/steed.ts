// Draws a horse: body, saddle gear and armour share one set of bones, worked out by the simulation.
import * as THREE from 'three/webgpu';
import { float, max, mix, mx_noise_float, smoothstep, texture as tex, uniformArray, uniform, vec3, abs, dot } from 'three/tsl';
import { AT, BONES, type Horse } from '../sim/horse';
import { geometry, pack, shape, texture } from './assets';
import { bent, bindPos, clearView, DARK, facing, FRESH, hardMaterial, lift, wet } from './materials';

const { Matrix4: M4, Vector3: V, Quaternion: Q } = THREE;
/** Bay, chestnut, grey, black, dun: body colour, colour of legs and mane, and how glossy. */
export const COATS = [
  { name: 'bay', body: 0x4b2a17, points: 0x0e0907, gloss: 0.5 }, { name: 'chestnut', body: 0x6f3a1f, points: 0x572a16, gloss: 0.5 },
  { name: 'grey', body: 0xb9b4aa, points: 0x55524e, gloss: 0.55 }, { name: 'black', body: 0x1d1a1b, points: 0x0d0c0d, gloss: 0.36 }, { name: 'dun', body: 0xa98652, points: 0x231910, gloss: 0.5 },
];
const geos = new Map<string, THREE.BufferGeometry>();
export async function loadHorses(bard = true) { await Promise.all(['h_body', 'h_tack', ...(bard ? ['h_bard'] : [])].filter((n) => !geos.has(n)).map(async (n) => { const p = await pack(n); geos.set(n, geometry(shape(p, p.meta.mesh))); })); }

function coatMaterial(coat: number, wounds: any, sweat: any) {
  const m = new THREE.MeshPhysicalNodeMaterial(), C = COATS[coat % COATS.length], c: any = tex(texture('h_body_c')), nm: any = tex(texture('h_body_n')), k = (h: number) => { const q = new THREE.Color(h); return vec3(q.r, q.g, q.b); };
  const hair: any = mx_noise_float((bindPos as any).mul(vec3(260, 60, 60))).mul(0.10).add(mx_noise_float((bindPos as any).mul(7)).mul(0.10)).add(1), hoof = smoothstep(0.3, 0.45, c.b).mul(smoothstep(0.68, 0.6, c.b)), nose = smoothstep(0.62, 0.7, c.b).mul(smoothstep(0.92, 0.85, c.b)), eye = smoothstep(0.86, 0.95, c.b);
  let base: any = mix(k(C.body), k(C.points), c.g).mul(c.r.mul(1.1).add(0.12)).mul(hair); if (C.name === 'grey') base = base.mul(mix(float(1), float(0.72), smoothstep(0.05, 0.5, mx_noise_float((bindPos as any).mul(14))).mul(smoothstep(1.55, 0.9, (bindPos as any).y)))); // dapples
  base = mix(mix(mix(base, vec3(0.10, 0.075, 0.05), hoof), vec3(0.03, 0.018, 0.016), nose), vec3(0.012, 0.007, 0.005), eye);
  let red: any = float(0); for (let i = 0; i < 6; i++) { const w: any = wounds.element(i), d = (bindPos as any).sub(w.xyz), run = d.y.negate().max(0), side = vec3(d.x, d.y.max(0), d.z).length(); red = max(red, smoothstep(w.w, w.w.mul(0.35), side.add(run.mul(0.12)).add(mx_noise_float((bindPos as any).mul(vec3(38, 9, 38))).mul(0.03)))); }
  red = red.mul(wet).toVar(); const damp = (sweat as any).mul(0.35).mul(smoothstep(0.2, 0.7, nm.b));
  m.colorNode = mix(base.mul(damp.mul(0.5).oneMinus()), mix(FRESH, DARK, 0.6), red.mul(0.9)) as any; m.roughnessNode = mix(mix(mix(float(C.gloss + 0.12), float(0.8), c.g.mul(0.5)).sub(damp.mul(0.6)), float(0.05), eye), float(0.14), red) as any; m.metalnessNode = float(0) as any; m.aoNode = nm.b;
  m.sheenNode = k(C.body).mul(0.22) as any; m.sheenRoughnessNode = float(0.4) as any; m.clearcoatNode = eye as any; m.clearcoatRoughnessNode = float(0.03) as any; m.specularIntensityNode = float(0.6) as any;
  m.normalNode = facing(lift(bent(nm))); void abs; void dot; return m;
}
const one = new V(1, 1, 1), t = new V();
export class Steed {
  readonly group = new THREE.Group(); private bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); private skel = new THREE.Skeleton(this.bones, AT.map((a) => new M4().makeTranslation(-a.x, -a.y, -a.z)));
  private wounds = Array.from({ length: 6 }, () => new THREE.Vector4(0, -9, 0, 0.001)); private next = 0; private sweat = uniform(0); private mats: THREE.Material[] = [];
  constructor(readonly h: Horse, cloth = 0xffffff) {
    this.add('h_body', coatMaterial(h.look.coat, uniformArray(this.wounds as any), this.sweat)); if (h.look.tack) this.add('h_tack', hardMaterial('h_tack', null, cloth, -1, THREE.DoubleSide)); if (h.look.bard) this.add('h_bard', hardMaterial('h_bard', null, 0xffffff, -1, THREE.DoubleSide));
  }
  private add(name: string, mat: THREE.NodeMaterial) { clearView(mat, 0.9, 1.5); const m = new THREE.SkinnedMesh(geos.get(name)!, mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); return m; }
  /** Open a wound at a point in the world. */
  hurt(p: { x: number; y: number; z: number }, harm: number) { const B = this.h.bones; let best = 0, bd = 9; for (let i = 0; i < B.length; i++) { const d = t.set(p.x, p.y, p.z).distanceTo(B[i].p); if (d < bd) { bd = d; best = i; } } t.set(p.x, p.y, p.z).sub(B[best].p).applyQuaternion(new Q().copy(B[best].q).conjugate()).add(AT[best]); this.wounds[this.next++ % 6].set(t.x, t.y, t.z, 0.05 + 0.11 * Math.min(1, harm)); }
  sync(a: number, _dt = 0) {
    const B = this.h.pose(a); for (let i = 0; i < B.length; i++) { this.bones[i].matrixWorld.compose(B[i].p, B[i].q, one); } this.sweat.value = 1 - this.h.wind;
  }
  dispose() { for (const m of this.mats) m.dispose(); this.skel.dispose(); }
}
