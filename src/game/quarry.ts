// Draws the beasts of the hunt, and the nets that keep them in.
import * as THREE from 'three/webgpu';
import { float, max, mix, mx_noise_float, positionView, smoothstep, texture as tex, uniformArray, vec2, vec3 } from 'three/tsl';
import { BREEDS, COATS, type Game, type Kind } from '../sim/game';
import { geometry, pack, shape, texture } from './assets';
import { bent, bindPos, clearView, DARK, facing, FRESH, lift, wet } from './materials';

const { Matrix4: M4, Vector3: V, Quaternion: Q } = THREE, geos = new Map<string, THREE.BufferGeometry>();
export async function loadWild(kinds: Kind[] = [...COATS]) { await Promise.all(kinds.map((k) => 'q_' + k).filter((n) => !geos.has(n)).map(async (n) => { const p = await pack(n); geos.set(n, geometry(shape(p, p.meta.mesh))); })); }
function pelt(kind: Kind, wounds: any) {
  const m = new THREE.MeshPhysicalNodeMaterial(), c: any = tex(texture(`q_${kind}_c`, true)), nm: any = tex(texture(`q_${kind}_n`)), P: any = bindPos, near: any = smoothstep(8, 2.5, (positionView as any).length()), k = kind === 'boar' ? 150 : kind === 'hound' ? 330 : 230;
  // Hair lies back along the body. A boar's stands up.
  const hair: any = mx_noise_float(vec3(P.x.mul(k), P.y.mul(k).add(P.z.mul(k * 0.25)), P.z.mul(k * 0.13))).toVar(), clump: any = mx_noise_float(P.mul(vec3(17, 17, 8))).toVar(); let red: any = float(0);
  for (let i = 0; i < 8; i++) { const w: any = wounds.element(i), d = P.sub(w.xyz), run = d.y.negate().max(0), side = vec3(d.x, d.y.max(0), d.z).length(); red = max(red, smoothstep(w.w, w.w.mul(0.35), side.add(run.mul(0.12)).add(mx_noise_float(P.mul(vec3(38, 9, 38))).mul(0.03)))); } red = red.mul(wet).toVar();
  m.colorNode = mix(c.rgb.mul(hair.mul(0.30).mul(near).add(clump.mul(0.14)).add(1)), mix(FRESH, DARK, 0.6), red.mul(0.9)) as any; m.roughnessNode = mix(float(kind === 'boar' ? 0.82 : 0.68), float(0.14), red) as any; m.metalnessNode = float(0) as any; m.aoNode = nm.b; m.specularIntensityNode = float(0.45) as any; m.sheenNode = c.rgb.mul(0.22) as any; m.sheenRoughnessNode = float(0.45) as any; m.userData.fur = true;
  m.normalNode = facing(lift(bent(nm, 1.2).add(vec2(hair.mul(0.24).mul(near).add(clump.mul(0.10)), hair.mul(-0.10).mul(near))))); return m;
}
const one = new V(1, 1, 1), t = new V();
export class Quarry {
  readonly group = new THREE.Group(); private at: THREE.Vector3[]; private bones: THREE.Bone[]; private skel: THREE.Skeleton; private mat: THREE.NodeMaterial; private wounds = Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.001)); private next = 0;
  constructor(readonly h: Game) {
    this.at = BREEDS[h.kind].at; this.bones = this.at.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, this.at.map((a) => new M4().makeTranslation(-a.x, -a.y, -a.z)));
    this.mat = pelt(h.kind, uniformArray(this.wounds as any)); clearView(this.mat, 0.9, 1.5); const m = new THREE.SkinnedMesh(geos.get('q_' + h.kind)!, this.mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
  }
  hurt(p: { x: number; y: number; z: number }, harm: number) { const B = this.h.bones; let best = 0, bd = 9; for (let i = 0; i < B.length; i++) { const d = t.set(p.x, p.y, p.z).distanceTo(B[i].p) - (i ? 0 : 0.25); if (d < bd) { bd = d; best = i; } } t.set(p.x, p.y, p.z).sub(B[best].p).applyQuaternion(new Q().copy(B[best].q).conjugate()).add(this.at[best]); this.wounds[this.next++ % 8].set(t.x, t.y, t.z, 0.045 + 0.09 * Math.min(1, harm)); }
  sync(a: number) { const B = this.h.pose(a); for (let i = 0; i < B.length; i++) this.bones[i].matrixWorld.compose(B[i].p, B[i].q, one); }
  dispose() { this.mat.dispose(); this.skel.dispose(); }
}
/** Nets hung on poles all round the field, with rags in them, which is what frightens the deer. */
export function nets(x: number, z: number): THREE.Group {
  const G = new THREE.Group(), step = 4, H = 2.3, posts: [number, number, number][] = [], X = x + 1.2, Z = z + 1.2, nx = Math.round((2 * X) / step), nz = Math.round((2 * Z) / step); for (let i = 0; i < nx; i++) posts.push([-X + (2 * X * i) / nx, -Z, 0], [X - (2 * X * i) / nx, Z, Math.PI]); for (let i = 0; i < nz; i++) posts.push([X, -Z + (2 * Z * i) / nz, -Math.PI / 2], [-X, Z - (2 * Z * i) / nz, Math.PI / 2]);
  const wood = new THREE.MeshStandardNodeMaterial({ color: 0x55402a, roughness: 0.9 }), hemp = new THREE.MeshStandardNodeMaterial({ color: 0x8d7a55, roughness: 1, side: THREE.DoubleSide }), rag = new THREE.MeshStandardNodeMaterial({ color: 0x7d1b16, roughness: 0.95, side: THREE.DoubleSide }), put = (g: THREE.BufferGeometry, m: THREE.Material, f: (o: THREE.Object3D, p: [number, number, number], i: number) => void) => { const I = new THREE.InstancedMesh(g, m, posts.length), o = new THREE.Object3D(); posts.forEach((p, i) => { o.position.set(p[0], 0, p[1]); o.rotation.set(0, p[2], 0); f(o, p, i); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = false; G.add(I); };
  put(new THREE.CylinderGeometry(0.035, 0.05, H + 0.25, 6).translate(0, H / 2 + 0.05, 0), wood, (o, _p, i) => { o.rotation.z = Math.sin(i * 7.3) * 0.05; o.rotation.x = Math.sin(i * 3.1) * 0.05; });
  // One stretch of net: cords crossing on the slant, hanging lower in the middle.
  const v: number[] = [], sag = (u: number, h: number) => h * (H - 0.42 * 4 * u * (1 - u)), cord = (u0: number, h0: number, u1: number, h1: number, r: number, bits = 1) => { for (let b = 0; b < bits; b++) { const a = b / bits, c = (b + 1) / bits, ua = u0 + (u1 - u0) * a, uc = u0 + (u1 - u0) * c, ya = sag(ua, h0 + (h1 - h0) * a), yc = sag(uc, h0 + (h1 - h0) * c), xa = ua * step, xc = uc * step, dx = xc - xa, dy = yc - ya, l = Math.hypot(dx, dy) || 1, px = (-dy / l) * r, py = (dx / l) * r, zz = 0.05 * Math.sin(ua * 6); v.push(xa - px, ya - py, zz, xc - px, yc - py, zz, xc + px, yc + py, zz, xa - px, ya - py, zz, xc + px, yc + py, zz, xa + px, ya + py, zz); } };
  cord(0, 1, 1, 1, 0.012, 8); cord(0, 0.02, 1, 0.02, 0.01, 4); const c = 13, k = 7 / c; for (let i = -7; i < c; i++) { const u0 = Math.max(0, i / c), h0 = (u0 - i / c) / k, u1 = Math.min(1, i / c + k), h1 = (u1 - i / c) / k; if (u1 > u0) { cord(u0, h0, u1, h1, 0.0055, 2); cord(1 - u0, h0, 1 - u1, h1, 0.0055, 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); put(g, hemp, () => {}); const f = new THREE.PlaneGeometry(0.13, 0.42).translate(1.4, H - 0.62, 0.03); put(f, rag, (o, _p, i) => { o.position.y = -0.1 * (i % 3); }); return G;
}
