// Draws a horse: body, saddle gear and armour share one set of bones, worked out by the simulation.
import * as THREE from 'three/webgpu';
import { attribute, float, fract, max, mix, modelViewMatrix, mx_noise_float, normalLocal, positionView, screenCoordinate, smoothstep, tangentLocal, texture as tex, uniformArray, uniform, varying, vec2, vec3, vec4, abs } from 'three/tsl';
import { HairMaterial } from './skinlight';
import { tick } from './finish';
import { AT, BONES, type Horse } from '../sim/horse';
import { geometry, pack, shape, texture } from './assets';
import { Trappings } from './trappings';
import { bent, bindPos, clearView, DARK, facing, FRESH, hardMaterial, lift, wet } from './materials';

const { Matrix4: M4, Vector3: V, Quaternion: Q } = THREE;
/** Bay, chestnut, grey, black, dun: body colour, colour of legs and mane, and how glossy. */
export const COATS = [
  { name: 'bay', body: 0x4a2c1b, points: 0x15100d, gloss: 0.5 }, { name: 'chestnut', body: 0x613820, points: 0x4d2917, gloss: 0.5 },
  { name: 'grey', body: 0xb9b4aa, points: 0x55524e, gloss: 0.55 }, { name: 'black', body: 0x2b211c, points: 0x14100e, gloss: 0.5 }, { name: 'dun', body: 0xa98652, points: 0x231910, gloss: 0.5 },
];
const geos = new Map<string, THREE.BufferGeometry>();
export async function loadHorses(bard = true) { await Promise.all(['h_body', 'h_tail', 'h_mane', 'h_tack', ...(bard ? ['h_bard'] : [])].filter((n) => !geos.has(n)).map(async (n) => { const p = await pack(n); geos.set(n, geometry(shape(p, p.meta.mesh))); })); }

function coatMaterial(coat: number, wounds: any, sweat: any) {
  const m = new THREE.MeshPhysicalNodeMaterial(), C = COATS[coat % COATS.length], c: any = tex(texture('h_body_c')), nm: any = tex(texture('h_body_n')), k = (h: number) => { const q = new THREE.Color(h); return vec3(q.r, q.g, q.b); };
  /* Short hair lies back along the body and down the legs; muscle rolls under it and turns it, so the light breaks up. */ const B: any = bindPos, low = smoothstep(0.95, 0.70, B.y), lay: any = mix(vec3(B.x.mul(210), B.y.mul(210).add(B.z.mul(60)), B.z.mul(26)), vec3(B.x.mul(230), B.y.mul(30), B.z.mul(230)), low), near: any = smoothstep(7, 2.5, (positionView as any).length()), strand: any = mx_noise_float(lay).toVar(), strand2: any = mx_noise_float(lay.mul(2.3).add(5)).toVar(), roll: any = mx_noise_float(B.mul(vec3(6, 6, 3.2))).toVar(), whorl: any = mx_noise_float(B.mul(vec3(19, 19, 9))).toVar(),
    /* darker along the back, paler under the belly, inside the thigh and round the muzzle, as wild things are */ back: any = smoothstep(0.95, 1.55, B.y.add(roll.mul(0.12))), under: any = smoothstep(1.08, 0.86, B.y.add(roll.mul(0.10))).mul(low.oneMinus()), hair: any = strand.mul(0.16).add(strand2.mul(0.12)).mul(near).add(roll.mul(0.16)).add(whorl.mul(0.10)).add(1).mul(mix(float(1.10), float(0.74), back)).mul(under.mul(0.35).add(1)), hoof = smoothstep(0.3, 0.45, c.b).mul(smoothstep(0.68, 0.6, c.b)), nose = smoothstep(0.62, 0.7, c.b).mul(smoothstep(0.92, 0.85, c.b)), eye = smoothstep(0.86, 0.95, c.b);
  let base: any = mix(k(C.body), k(C.points), c.g).mul(c.r.mul(1.1).add(0.12)).mul(hair); if (C.name === 'grey') base = base.mul(mix(float(1), float(0.72), smoothstep(0.05, 0.5, mx_noise_float((bindPos as any).mul(14))).mul(smoothstep(1.55, 0.9, (bindPos as any).y)))); // dapples
  base = base.mul(vec3(1).add(vec3(0.10, 0.0, -0.10).mul(roll.add(whorl.mul(0.5))))); /* the road, to the knee */ base = mix(base, vec3(0.125, 0.092, 0.062), smoothstep(0.62, 0.04, B.y.add(whorl.mul(0.22))).mul(0.42).add(smoothstep(0.25, 0.6, roll.add(whorl.mul(0.6))).mul(0.10)));
  base = mix(mix(mix(base, vec3(0.10, 0.075, 0.05), hoof), vec3(0.03, 0.018, 0.016), nose), vec3(0.012, 0.007, 0.005), eye);
  let red: any = float(0); for (let i = 0; i < 6; i++) { const w: any = wounds.element(i), d = (bindPos as any).sub(w.xyz), run = d.y.negate().max(0), side = vec3(d.x, d.y.max(0), d.z).length(); red = max(red, smoothstep(w.w, w.w.mul(0.35), side.add(run.mul(0.12)).add(mx_noise_float((bindPos as any).mul(vec3(38, 9, 38))).mul(0.03)))); }
  red = red.mul(wet).toVar(); const damp = (sweat as any).mul(0.35).mul(smoothstep(0.2, 0.7, nm.b));
  m.colorNode = mix(base.mul(damp.mul(0.5).oneMinus()), mix(FRESH, DARK, 0.6), red.mul(0.9)) as any; m.roughnessNode = mix(mix(mix(float(C.gloss + 0.18), float(0.86), c.g.mul(0.5)).sub(damp.mul(0.22)), float(0.05), eye), float(0.14), red) as any; m.userData.fur = true; m.metalnessNode = float(0) as any; m.aoNode = nm.b;
  m.sheenNode = k(C.body).mul(0.22) as any; m.sheenRoughnessNode = float(0.4) as any; m.clearcoatNode = eye as any; m.clearcoatRoughnessNode = float(0.03) as any; m.specularIntensityNode = float(0.6) as any;
  m.normalNode = facing(lift(bent(nm, 1.35).add(vec2(strand.add(strand2.mul(0.7)).mul(0.20).mul(near).add(whorl.mul(0.12)), strand2.sub(strand.mul(0.5)).mul(0.12).mul(near).add(roll.mul(0.12)))).mul(eye.oneMinus()))); void abs; return m;
}
/** Mane, forelock, tail and the feather over the hooves: painted strands, as the men's hair is (materials.ts), coarser, bleached at the tips by a summer outdoors. */
function maneMaterial(coat: number) {
  const m = new HairMaterial(), C = COATS[coat % COATS.length], at: any = varying(attribute('uv', 'vec2'), 'v_huv'), t: any = tex(texture('t_strands'), at), kind: any = varying(attribute('color', 'vec3'), 'v_kind'), blur: any = max((at as any).dFdx().mul(vec2(1024, 512)).length(), (at as any).dFdy().mul(vec2(1024, 512)).length()).max(1).log2(), q = new THREE.Color(C.points), dark: any = vec3(q.r, q.g, q.b), sun = new THREE.Color(C.body);
  const N: any = (varying((modelViewMatrix as any).mul(vec4(normalLocal, 0)).xyz, 'v_hn') as any).normalize(), T: any = (varying((modelViewMatrix as any).mul(vec4(tangentLocal as any, 0)).xyz, 'v_ht') as any).normalize(), slant: any = t.g.sub(0.5).mul(0.5);
  const base: any = mix(dark.mul(1.5).add(vec3(0.007, 0.005, 0.004)), mix(dark, vec3(sun.r, sun.g, sun.b), 0.55).mul(1.3), kind.z.pow(1.6).mul(kind.y).mul(0.75)).mul(kind.y.mul(0.5).add(0.75)).mul(t.g.mul(1.3).add(0.32)).mul(kind.x.pow(1.35).mul(0.86).add(0.14));
  m.colorNode = base; m.roughnessNode = float(0.58); m.metalnessNode = float(0); m.normalNode = N.add(T.mul(slant)).normalize(); m.specularIntensityNode = kind.x.mul(0.35) as any; m.aoNode = kind.x.mul(0.8).add(0.2); m.strandNode = N.mul(slant.mul(0.42)).add(T).normalize(); m.softNode = N; m.bodyNode = base; m.glossNode = kind.x.mul(kind.x).mul(t.g.mul(0.9).add(0.1)); m.userData.fur = true;
  const cast: any = fract((screenCoordinate.xy.floor() as any).dot(vec2(0.75487766, 0.56984029)).add((tick as any).mul(0.61803399))); m.opacityNode = t.r.mul(blur.mul(0.14).add(1.05)); m.alphaTestNode = cast.mul(0.74).add(0.10) as any; m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; return m;
}
const one = new V(1, 1, 1), t = new V(), q0 = new V(), q1 = new V(), q2 = new V(), away = new V(); const SEG = 14;
/** The reins: a red strap from each end of the bit, round the neck, to the hand that holds them; let go, they lie on the withers. */
class Reins {
  readonly mesh: THREE.Mesh; private at = new Float32Array(2 * (SEG + 1) * 4 * 3); private slack = 0; private from = new V(); private held = false;
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.at.length), 3).setUsage(THREE.DynamicDrawUsage));
    for (let s = 0; s < 2; s++) for (let i = 0; i < SEG; i++) for (let k = 0; k < 4; k++) { const b = (s * (SEG + 1) + i) * 4, c = b + ((k + 1) % 4), d = b + k; ix.push(d, d + 4, c, c, d + 4, c + 4); } g.setIndex(ix);
    const m = new THREE.MeshStandardNodeMaterial(); m.color.set(0x5e130f); m.roughness = 0.6; m.side = THREE.DoubleSide; clearView(m, 0.9, 1.5); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  run(B: readonly { p: THREE.Vector3; q: THREE.Quaternion }[], hand: THREE.Vector3 | null, dt: number) {
    const put = (out: THREE.Vector3, i: number, x: number, y: number, z: number) => out.set(x - AT[i].x, y - AT[i].y, z - AT[i].z).applyQuaternion(B[i].q).add(B[i].p), rest = put(q2, 2, 0, 1.60, -0.40); if (hand && hand.distanceTo(rest) > 0.75) hand = null; if (!this.held && !hand) this.from.copy(rest); this.from.lerp(hand ?? rest, hand && this.held ? 1 : 1 - Math.exp(-9 * dt)); if (hand && this.from.distanceTo(hand) < 0.05) this.held = true; if (!hand) this.held = false; this.slack += ((hand ? 0.02 : 0.10) - this.slack) * (1 - Math.exp(-6 * dt));
    const N = (this.mesh.geometry.attributes.normal as THREE.BufferAttribute).array as Float32Array; for (let s = 0; s < 2; s++) { const o = s ? -1 : 1; put(q0, 4, o * 0.058, 1.52, -1.218); put(q1, 3, o * 0.155, 1.49, -0.70); q1.y -= this.slack; away.set(o, 0, 0).applyQuaternion(B[3].q); const cx = 2 * q1.x - (q0.x + this.from.x) / 2, cy = 2 * q1.y - (q0.y + this.from.y) / 2, cz = 2 * q1.z - (q0.z + this.from.z) / 2;
      for (let i = 0; i <= SEG; i++) { const u = i / SEG, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, x = a * q0.x + b * cx + c * this.from.x, y = a * q0.y + b * cy + c * this.from.y, z = a * q0.z + b * cz + c * this.from.z;
        for (let k = 0; k < 4; k++) { const e = k === 0 ? 0.0028 : k === 2 ? -0.0028 : 0, h = k === 1 ? 0.011 : k === 3 ? -0.011 : 0, j = ((s * (SEG + 1) + i) * 4 + k) * 3; this.at[j] = x + away.x * e; this.at[j + 1] = y + h; this.at[j + 2] = z + away.z * e; const w = k % 2 ? 0.3 : k ? -1 : 1; N[j] = away.x * w; N[j + 1] = k === 1 ? 0.9 : k === 3 ? -0.9 : 0.1; N[j + 2] = away.z * w; } } }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
export class Steed {
  readonly group = new THREE.Group(); private bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); private skel = new THREE.Skeleton(this.bones, AT.map((a) => new M4().makeTranslation(-a.x, -a.y, -a.z)));
  private wounds = Array.from({ length: 6 }, () => new THREE.Vector4(0, -9, 0, 0.001)); private next = 0; private sweat = uniform(0); private mats: THREE.Material[] = [];
  private reins: Reins | null = null; private hung: Trappings | null = null; /** How exactly to work the cloth, as with the men. */ care = 2;
  constructor(readonly h: Horse, cloth = 0xffffff) {
    if (h.look.tack) { this.reins = new Reins(); this.group.add(this.reins.mesh); this.hung = new Trappings(geos.get('h_tack')!); this.group.add(this.hung.group); }
    this.add('h_body', coatMaterial(h.look.coat, uniformArray(this.wounds as any), this.sweat)); { const hair = maneMaterial(h.look.coat); this.add('h_tail', hair); if (!h.look.bard) this.add('h_mane', hair); } if (h.look.tack) this.add('h_tack', hardMaterial('h_tack', null, cloth, -1, THREE.DoubleSide)); if (h.look.bard) this.add('h_bard', hardMaterial('h_bard', null, 0xffffff, -1, THREE.DoubleSide));
  }
  private add(name: string, mat: THREE.NodeMaterial) { clearView(mat, 0.9, 1.5); const m = new THREE.SkinnedMesh(geos.get(name)!, mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.skel, new M4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.mats.push(mat); this.group.add(m); return m; }
  /** Open a wound at a point in the world. */
  hurt(p: { x: number; y: number; z: number }, harm: number) { const B = this.h.bones; let best = 0, bd = 9; for (let i = 0; i < B.length; i++) { const d = t.set(p.x, p.y, p.z).distanceTo(B[i].p); if (d < bd) { bd = d; best = i; } } t.set(p.x, p.y, p.z).sub(B[best].p).applyQuaternion(new Q().copy(B[best].q).conjugate()).add(AT[best]); this.wounds[this.next++ % 6].set(t.x, t.y, t.z, 0.05 + 0.11 * Math.min(1, harm)); }
  sync(a: number, dt = 0, hand: THREE.Vector3 | null = null) {
    const B = this.h.pose(a); for (let i = 0; i < B.length; i++) { this.bones[i].matrixWorld.compose(B[i].p, B[i].q, one); } this.sweat.value = 1 - this.h.wind; this.reins?.run(B as any, hand, dt); this.hung?.run(B[0] as any, dt, this.care);
  }
  dispose() { for (const m of this.mats) m.dispose(); this.skel.dispose(); this.hung?.dispose(); if (this.reins) { this.reins.mesh.geometry.dispose(); (this.reins.mesh.material as THREE.Material).dispose(); } }
}
