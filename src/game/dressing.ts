// What makes a place look used: stones and bones underfoot, and on a battlefield the gear of the men who were here first.
import * as THREE from 'three/webgpu';
import { float, instancedBufferAttribute, max, mix, mx_noise_float, normalGeometry, normalWorld, positionGeometry, positionWorld, smoothstep, step, texture as tex, time, transformNormalToView, uniform, varying, vec2, vec3 } from 'three/tsl';
import { Arm, loadArms } from './arms';
import { geometry, pack, shape, texture } from './assets';
import { hardMaterial } from './materials';

/** Loose stones that lie where they lie in the world, but are only ever drawn near whoever is watched. */
export class Stones {
  readonly mesh: THREE.Mesh; readonly mid: any = uniform(new THREE.Vector2()); private readonly all: number;
  /** How many of them are drawn; the big ones are few and are missed when they go. */
  share(k: number): void { (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(this.all * (this.big ? Math.sqrt(k) : k)); }
  constructor(n: number, span: number, hue: [number, number, number], clear: number, private readonly big = false) {
    this.all = n;
    const b = new THREE.IcosahedronGeometry(1, big ? 2 : 0), g = new THREE.InstancedBufferGeometry(), P0 = b.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P0.count; i++) { v.fromBufferAttribute(P0, i); const k = big ? 0.82 + 0.20 * Math.sin(v.x * 2.3 + 1) * Math.sin(v.z * 2.7 + v.y * 1.9 + 2) + 0.07 * Math.sin(v.x * 6.1 + v.y * 4.3) * Math.cos(v.z * 5.3) - 0.16 * Math.max(0, v.x * 0.5 + v.y * 0.7 - 0.45) : 0.78 + 0.34 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3 + v.y * 2.1)); P0.setXYZ(i, v.x * k, Math.max(-0.35, v.y * 0.62 * k), v.z * k * 0.86); } b.computeVertexNormals();
    g.setAttribute('position', P0); g.setAttribute('normal', b.attributes.normal); g.instanceCount = n; const r = new Float32Array(n * 4); let s = big ? 917 : 91; for (let i = 0; i < r.length; i++) r[i] = (s = (s * 16807) % 2147483647) / 2147483647;
    const R: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), low = this.mid.sub(span / 2), p: any = R.xy.mul(span).sub(low).mod(vec2(span, span)).add(low), d = p.sub(this.mid).length(), a: any = R.z.mul(39), ca = a.cos(), sa = a.sin(), P: any = positionGeometry, N: any = normalGeometry, spot = smoothstep(-0.12, 0.32, mx_noise_float(vec3(p.mul(0.21), 4)));
    const size = (big ? R.w.pow(4).mul(0.21).add(0.05) : R.w.pow(3).mul(0.030).add(0.009)).mul(spot.mul(0.8).add(0.2)).mul(smoothstep(span / 2, span / 2 - 4, d)).mul(clear ? step(clear, max(p.x.abs(), p.y.abs())).mul(0.8).add(0.2) : float(1)), spin = (q: any): any => vec3(q.x.mul(ca).add(q.z.mul(sa)), q.y, q.z.mul(ca).sub(q.x.mul(sa)));
    const m = new THREE.MeshStandardNodeMaterial(); m.positionNode = vec3(p.x, 0, p.y).add(spin(P.mul(vec3(R.z.mul(0.5).add(0.8), R.y.mul(0.5).add(0.6), 1))).mul(size)); m.normalNode = (varying(transformNormalToView(spin(N) as never) as any, 'v_stn') as any).normalize();
    const at: any = varying(P.mul(0.31).add(R.xyz), 'v_stp'), k: any = varying(R.w.mul(7).fract(), 'v_stk'), c: any = (tex(texture('t_rock_c', true, true), at.xy.add(at.z)) as any).g; m.colorNode = mix(vec3(...hue), vec3(0.42, 0.38, 0.32), k.mul(0.5)).mul(c.mul(2.4).add(0.25)).mul(varying(smoothstep(-0.3, 0.5, P.y), 'v_sth').mul(0.5).add(0.5)); m.roughnessNode = float(0.88); m.envMapIntensity = 0.7;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false;
  }
}

/** Arrows standing in the earth, spears broken off or driven in, shields let fall. */
export async function aftermath(seed: number, wide: number, deep: number, ours: string, theirs: string, edge: { x: number; z: number; drop?: boolean }): Promise<THREE.Group> {
  /* nothing stands up in paving */ const hard = !!edge.drop, G = new THREE.Group(), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), t = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); let s = 7 + seed * 131; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const roman = theirs === 'scutum', kinds = ['spear', 'shield', ...(roman ? ['scutum'] : []), 'sasanian-sword']; await loadArms(kinds); const A = await pack('w_arrow'), ag = geometry(shape(A, A.meta.mesh));
  // They fell in knots, where the lines met, not evenly over the field.
  const knots = Array.from({ length: 9 }, () => [(r() - 0.5) * 2 * wide, (r() - 0.5) * 2 * deep]), put = (far = 5) => { const k = knots[Math.floor(r() * knots.length)], a = r() * 6.283, d = r() * r() * far; p.set(k[0] + Math.cos(a) * d, 0, k[1] + Math.sin(a) * d); };
  const lay = (g: THREE.BufferGeometry, m: THREE.Material, n: number, pose: (i: number) => void) => { const I = new THREE.InstancedMesh(g, m, n); for (let i = 0; i < n; i++) { put(); pose(i); /* nothing stands on the river, or in a wall */ p.x = Math.max(-edge.x, Math.min(edge.x, p.x)) * (Math.abs(p.x) > edge.x ? 0.55 + 0.45 * r() : 1); p.z = Math.max(-edge.z, Math.min(edge.z, p.z)); I.setMatrixAt(i, M.compose(p, q, one)); } I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.matrixAutoUpdate = false; G.add(I); };
  lay(ag, hardMaterial('w_arrow', null), 130, () => { p.x += (r() - 0.5) * 9; p.z += (r() - 0.5) * 9; if (hard) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.015; return; } q.setFromAxisAngle(Y, (r() - 0.5) * 0.9 + (r() < 0.5 ? 0 : Math.PI)).multiply(t.setFromAxisAngle(X, Math.PI - 0.5 - r() * 0.5)); p.add(D.set(0, -0.30, 0).applyQuaternion(q)); });
  const arm = (id: string, board = '') => { const a = new Arm(id, board); a.smear(0.35); return a.mesh; };
  { const a = arm('spear'); lay(a.geometry, a.material as THREE.Material, 24, (i) => { if (i % 3 && !hard) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI + (r() - 0.5) * 1.1)); p.y = 1.35 + r() * 0.2; } else { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.03; } }); }
  { const boards = new Set([ours, theirs]); for (const [id, board] of [['shield', boards.has('scutum') ? '' : theirs], ['shield', ours], ...(roman ? [['scutum', '']] : [])]) { const a = arm(id, board === 'scutum' ? '' : board); lay(a.geometry, a.material as THREE.Material, 9, (i) => { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, (i % 4 ? -Math.PI / 2 : -0.5) + (r() - 0.5) * 0.24)); if (i % 4 && r() < 0.4) q.multiply(t.setFromAxisAngle(Y, Math.PI)); p.y = i % 4 ? 0.07 : 0.26; }); } }
  { const a = arm('sasanian-sword'); lay(a.geometry, a.material as THREE.Material, 9, (i) => { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(i % 3 ? X : Z, i % 3 ? Math.PI / 2 : Math.PI + (r() - 0.5) * 0.6)); p.y = i % 3 ? 0.03 : 0.72; if (hard && !(i % 3)) { q.setFromAxisAngle(Y, r() * 6.283).multiply(t.setFromAxisAngle(X, Math.PI / 2)); p.y = 0.03; } }); }
  return G;
}
const D = new THREE.Vector3();
export function strike(g: THREE.Group) { g.traverse((o) => { if (o instanceof THREE.InstancedMesh) { (o.material as THREE.Material).dispose(); o.dispose(); } }); g.removeFromParent(); }

/** What a burning street drops into the road: heaps of brick under the broken walls, roof beams burnt through and still glowing, and embers between them. */
export function wreckage(fires: [number, number, number, number][]): THREE.Group {
  const G = new THREE.Group(), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), k = new THREE.Vector3(); let s = 4711; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const brick: THREE.Matrix4[] = [], beam: THREE.Matrix4[] = [], coal: number[] = [];
  for (const [x, , z, big] of fires) {
    if (big !== 1.5) continue; const e2 = Math.sign(x), wall = x - e2 * 1.9;
    for (let h = 0; h < 2; h++) { const cz = z + (h ? 2.1 : -2.4) + (r() - 0.5), cx = wall - e2 * (0.35 + 0.3 * r()), R = 0.9 + 0.7 * r(); for (let i = 0; i < 64; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.75) * R * (i > 52 ? 2.3 : 1), t = Math.max(0, 1 - d / R); p.set(cx + Math.cos(a) * d * 0.8, 0.02 + t * R * 0.52 * r(), cz + Math.sin(a) * d * 1.25); if (Math.abs(p.x) > Math.abs(wall) - 0.08) p.x = e2 * (Math.abs(wall) - 0.08); const u = 0.5 + 0.6 * r(); k.set(0.30 * (r() < 0.45 ? 0.5 : 1), 0.085, 0.30 * u); brick.push(M.compose(p, q.setFromEuler(e.set((r() - 0.5) * 1.5 * (0.3 + t), r() * 6.283, (r() - 0.5) * 1.5 * (0.3 + t))), k).clone()); } }
    for (let i = 0; i < 4; i++) { const L = 1.5 + 1.7 * r(), lean = i < 2 ? 0.45 + 0.5 * r() : 0.04 + 0.07 * r(); p.set(wall - e2 * (Math.cos(lean) * L * 0.5 + 0.05 + (i > 1 ? r() * 0.9 : 0)), Math.sin(lean) * L * 0.5 + 0.09, z + (r() - 0.5) * 5.2); q.setFromEuler(e.set((r() - 0.5) * 0.4, (r() - 0.5) * 1.1, e2 * lean)); beam.push(M.compose(p, q, k.set(L, 0.15 + 0.05 * r(), 0.15 + 0.05 * r())).clone()); for (let c = 0; c < 9; c++) coal.push(p.x + (r() - 0.5) * L, p.z + (r() - 0.5) * 0.9, 0.012 + 0.030 * r() * r(), r()); }
  }
  const box = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), lay = (m: THREE.Material, l: THREE.Matrix4[]) => { const I = new THREE.InstancedMesh(box, m, l.length); l.forEach((t, i) => I.setMatrixAt(i, t)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.matrixAutoUpdate = false; G.add(I); };
  const W: any = positionWorld, grit: any = mx_noise_float(W.mul(17)).mul(0.5).add(0.5), a = new THREE.MeshStandardNodeMaterial(); a.colorNode = mix(vec3(0.235, 0.150, 0.095), vec3(0.055, 0.043, 0.036), smoothstep(0.35, 0.75, mx_noise_float(W.mul(2.1)).mul(0.5).add(0.5).add(grit.mul(0.25)))).mul(grit.mul(0.5).add(0.7)) as any; a.roughnessNode = float(0.95); lay(a, brick);
  // Burnt wood splits into small squares, and the splits are where it is still alight.
  const coalish: any = mx_noise_float(W.mul(vec3(26, 34, 34))).mul(0.6).add(mx_noise_float(W.mul(61)).mul(0.5)), hot: any = smoothstep(0.02, 0.55, coalish).mul(smoothstep(0.08, 0.55, mx_noise_float(vec3(W.x.mul(2.1), W.y.mul(1.5), W.z.mul(2.1)).add(vec3(0, (time as any).mul(0.16), 0))))), b = new THREE.MeshStandardNodeMaterial(); b.colorNode = vec3(0.022, 0.019, 0.018).add(vec3(0.05).mul(grit.mul(grit)).mul(smoothstep(0.3, 0.9, normalWorld.y))) as any; b.roughnessNode = float(0.8); b.emissiveNode = vec3(1, 0.17, 0.022).mul(hot).mul(2.4) as any; lay(b, beam);
  const g = new THREE.InstancedBufferGeometry(), o = new THREE.OctahedronGeometry(1, 0); g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.normal); g.instanceCount = coal.length / 4; const C: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(coal), 4), 'vec4'), c = new THREE.MeshBasicNodeMaterial(); c.positionNode = vec3(C.x, C.z.mul(0.5), C.y).add((positionGeometry as any).mul(C.z)); c.colorNode = mix(vec3(0.03, 0.02, 0.018), vec3(1, 0.20, 0.03).mul(2.6), varying(smoothstep(0.25, 0.9, ((time as any).mul(C.w.mul(1.3).add(0.5)).add(C.w.mul(40)) as any).sin().mul(0.35).add(C.w)), 'v_coal')) as any; const I = new THREE.Mesh(g, c); I.frustumCulled = false; G.add(I);
  return G;
}
