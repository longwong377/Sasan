// Standards: painted and woven cloth on tall poles, carried behind each body of men or planted where a lord keeps his
// tent. The cloth is simulated like every other, so it says which way the wind blows and how hard.
import * as THREE from 'three/webgpu';
import { Matte } from './skinlight';
import { abs, attribute, dot, float, fract, max, min, mix, normalWorld, positionWorld, smoothstep, step, texture as tex, uv, vec2, vec3, varying } from 'three/tsl';
import type { Battle, Squad } from '../sim/battle';
import type { Aim } from '../sim/aims';
import { texture } from './assets';
import { Sheet, type Cut } from './drape';
import { bent, facing, lift } from './materials';
import type { PlaceId } from './place';
import { keyHue, toSun, underCloud } from './weather';

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
export type Device = 'royal' | 'house' | 'rebel' | 'roman' | 'desert' | 'steppe' | 'hills' | 'cross' | 'huns' | 'khazar';
interface Look { /** Hung from a crossbar, or by one edge. */ bar: boolean; w: number; h: number; tails: number; ground: number; main: number; edge: number; art?: string }
const LOOKS: Record<Device, Look> = {
  royal: { bar: true, w: 1.30, h: 1.42, tails: 3, ground: 0x4a1040, main: 0xe0b860, edge: 0xc79a3a, art: 't_derafsh' },
  house: { bar: true, w: 0.92, h: 1.35, tails: 2, ground: 0x8a1a16, main: 0xe9c987, edge: 0x1c3f63 },
  rebel: { bar: true, w: 0.92, h: 1.35, tails: 2, ground: 0x173844, main: 0xd9c9a0, edge: 0x7a1f1a },
  hills: { bar: true, w: 0.80, h: 1.10, tails: 3, ground: 0x35503c, main: 0xd8c08a, edge: 0x8a2e20 },
  roman: { bar: false, w: 1.05, h: 0.80, tails: 3, ground: 0x9a2418, main: 0xe6d3a0, edge: 0x2c2a4a },
  desert: { bar: false, w: 1.30, h: 0.85, tails: 0, ground: 0x15161a, main: 0xd8d0bc, edge: 0xd8d0bc },
  steppe: { bar: false, w: 0.75, h: 0.90, tails: 4, ground: 0x2f4c6a, main: 0xd8c08a, edge: 0x5a1c1c },
  cross: { bar: true, w: 0.86, h: 1.25, tails: 2, ground: 0x1c3a6a, main: 0xece2c8, edge: 0x9a4a1e }, huns: { bar: false, w: 0.62, h: 1.20, tails: 2, ground: 0x6a1c30, main: 0xe0c070, edge: 0x2a1a14 }, khazar: { bar: false, w: 0.95, h: 0.70, tails: 5, ground: 0xb8862c, main: 0x2a3a5a, edge: 0x4a2418 },
};
/** The cloth before anything pulls at it: hung by its upper edge, or by the edge along the pole. Origin: the top of the pole. */
function cutOf(L: Look): Cut {
  const n = L.bar ? 9 : 11, m = L.bar ? 12 : 8, rest = new Float64Array(n * m * 3);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1), t = j / (m - 1), k = (j * n + i) * 3; rest[k] = L.bar ? (u - 0.5) * L.w : 0.035 + u * L.w; rest[k + 1] = -0.10 - t * L.h; rest[k + 2] = 0.03 * Math.sin(u * 9 + t * 4); }
  return { n, m, rest, held: (i, j) => (L.bar ? j === 0 : i === 0), on: () => 'chest', stuff: { weight: 0.28, body: 0.05, calm: 0.5, shear: 0.35 }, thick: 0.0012, fine: 3 };
}
const mats = new Map<string, THREE.Material>();
/** Woven wool or silk with a border, a device in the middle and tails cut into the free end; the sun shines through it. */
function clothOf(d: Device) {
  const had = mats.get(d); if (had) return had; const L = LOOKS[d], m = new Matte(), U: any = uv(), T: any = varying(attribute('tile', 'vec2'), 'v_tile'), hue = (c: number) => { const k = new THREE.Color(c); return vec3(k.r, k.g, k.b); };
  const along: any = L.bar ? U.y : U.x, side: any = L.bar ? U.x : U.y, W = L.w, H = L.h, weave: any = tex(texture('t_linen_n', false, true), T.div(0.096)), fold: any = tex(texture('t_crease', false, true), T.div(0.9));
  const ex: any = min(U.x, U.x.oneMinus()).mul(W), ey: any = min(U.y, U.y.oneMinus()).mul(H), e: any = min(ex, ey); let c: any;
  if (L.art) c = tex(texture(L.art, true, false), vec2(U.x, U.y.mul(H / W).oneMinus().clamp(0.002, 0.998))).rgb;
  else {
    // One great roundel from the woven silks, small knots round the border.
    const q: any = vec2(U.x.sub(0.5).mul(W), U.y.sub(L.bar ? 0.44 : 0.5).mul(H)).div(Math.min(W, H) * 0.70), inside = step(max(abs(q.x), abs(q.y)), 0.5), r: any = tex(texture('t_roundel', false, true), q.add(0.5)), knot: any = abs(fract(max(U.x.mul(W), U.y.mul(H)).mul(1 / 0.09)).sub(0.5)).add(abs(e.sub(0.05).div(0.09)));
    c = mix(hue(L.ground), hue(L.main), r.r.mul(inside)); c = mix(c, hue(L.edge), r.g.mul(inside)); const band = step(e, 0.085); c = mix(c, hue(L.edge), band); c = mix(c, hue(L.main), max(smoothstep(0.30, 0.24, knot).mul(band), smoothstep(0.007, 0.003, abs(e.sub(0.085)))));
    if (d === 'desert') c = mix(hue(L.ground), hue(L.main), band);
  }
  const old: any = fold.b.sub(0.5); c = c.mul(old.mul(0.9).add(1)).mul(weave.b.mul(0.5).add(0.5)).mul(mix(float(1), vec3(0.72, 0.64, 0.52), smoothstep(0.45, 1.05, along.add(old)))); m.colorNode = c;
  const thin: any = dot(normalWorld as any, toSun).negate().max(0); m.emissiveNode = c.mul(keyHue).mul(thin).mul(underCloud(positionWorld)).mul(0.85);
  m.normalNode = facing(lift(bent(weave, 0.8).add(bent(fold, 0.9)))); m.roughnessNode = float(d === 'desert' ? 0.95 : 0.78); m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
  if (L.tails) { const x: any = abs(fract(side.mul(L.tails)).sub(0.5)).mul(2); m.opacityNode = step(along, float(1).sub(x.mul(0.26))) as any; m.alphaTest = 0.5; }
  mats.set(d, m); return m;
}
let wood: THREE.Material | null = null, gold: THREE.Material | null = null; const poles = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>();
const LONG = 3.5;
/** Ash pole, crossbar with turned ends, and a gilded globe between two wings of a crescent. */
function poleOf(L: Look) {
  const k = `${L.bar}${L.w}`, had = poles.get(k); if (had) return had; const place = (g: THREE.BufferGeometry, x: number, y: number, z = 0, rz = 0, rx = 0) => g.applyMatrix4(new M4().compose(new V(x, y, z), new Q().setFromEuler(new THREE.Euler(rx, 0, rz)), new V(1, 1, 1)));
  const shaft = [place(new THREE.CylinderGeometry(0.016, 0.021, LONG, 9, 6), 0, -LONG / 2 + 0.06)], metal: THREE.BufferGeometry[] = [place(new THREE.SphereGeometry(0.046, 16, 12), 0, 0.150), place(new THREE.CylinderGeometry(0.021, 0.026, 0.13, 12), 0, 0.045), place(new THREE.TorusGeometry(0.085, 0.010, 7, 20, Math.PI), 0, 0.235, 0, Math.PI), place(new THREE.ConeGeometry(0.024, 0.13, 10), 0, -LONG + 0.02, 0, Math.PI)];
  if (L.bar) { shaft.push(place(new THREE.CylinderGeometry(0.012, 0.012, L.w + 0.10, 8), 0, -0.075, 0, Math.PI / 2)); for (const s of [-1, 1]) metal.push(place(new THREE.SphereGeometry(0.024, 12, 9), s * (L.w / 2 + 0.06), -0.075)); }
  const join = (l: THREE.BufferGeometry[]) => { const g = new THREE.BufferGeometry(), p: number[] = [], n: number[] = [], u: number[] = [], ix: number[] = []; for (const q of l) { const o = p.length / 3; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); u.push(...q.attributes.uv.array); ix.push(...Array.from(q.index!.array, (v) => v + o)); q.dispose(); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  const r: [THREE.BufferGeometry, THREE.BufferGeometry] = [join(shaft), join(metal)]; poles.set(k, r); return r;
}
const at0 = { chest: new V(), head: new V() }, up = new V(0, 1, 0), v1 = new V(), v2 = new V(), q1 = new Q(), one = new V(1, 1, 1);
class Standard {
  readonly group = new THREE.Group(); private sheet: Sheet; private top = { p: new V(), q: new Q() }; private was = new V(); private staff: THREE.Mesh[]; readonly foot = new V(); private lean = new V(); private fallen = 0; private skip = 0; yaw = 0;
  constructor(readonly d: Device) {
    const L = LOOKS[d], [a, b] = poleOf(L); wood ??= new THREE.MeshStandardNodeMaterial({ color: 0x4a3018, roughness: 0.7 }); gold ??= new THREE.MeshStandardNodeMaterial({ color: 0xc79a4a, metalness: 1, roughness: 0.38 });
    this.staff = [new THREE.Mesh(a, wood), new THREE.Mesh(b, gold)]; for (const m of this.staff) { m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); } this.sheet = new Sheet(cutOf(L), clothOf(d), at0); this.group.add(this.sheet.mesh);
  }
  /** Stand with the foot of the pole here, facing `yaw`; `down` lets it fall. */
  put(dt: number, x: number, y: number, z: number, yaw: number, care: number, down = false) {
    const dx = dt > 0 ? (x - this.foot.x) / dt : 0, dz = dt > 0 ? (z - this.foot.z) / dt : 0, k = 1 - Math.exp(-3 * dt); if (Math.hypot(dx, dz) < 14) { this.lean.x += (dz * 0.022 - this.lean.x) * k; this.lean.z += (-dx * 0.022 - this.lean.z) * k; } this.foot.set(x, y, z); this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (dt > 0 ? k : 1);
    if (down) this.fallen = Math.min(1.50, this.fallen + dt * (0.25 + this.fallen * 2.6)); const T = this.top; T.q.setFromAxisAngle(up, -this.yaw); q1.setFromEuler(E.set(this.lean.x, 0, this.lean.z + this.fallen)); T.q.premultiply(q1); T.p.copy(up).applyQuaternion(T.q).multiplyScalar(LONG - 0.06).add(v1.set(x, y * (1 - this.fallen / 1.5) + 0.03, z));
    for (const m of this.staff) { m.matrix.compose(T.p, T.q, one); m.matrixWorldNeedsUpdate = true; }
    // Far off, every other picture is enough.
    this.skip ^= 1; if (care < 2 && this.skip && dt > 0) return; const step = care < 2 ? dt * 2 : dt, R = this.sheet.net.rods; R.begin(); v1.set(0, -0.05, 0).applyQuaternion(T.q).add(T.p); v2.set(0, -LONG + 0.4, 0).applyQuaternion(T.q).add(T.p); R.add(v1, v2, 0.022, 0.026); R.end();
    const go = v1.copy(T.p).sub(this.was).multiplyScalar(step > 0 ? 0.3 / step : 0); if (go.lengthSq() > 60) go.set(0, 0, 0); this.was.copy(T.p); this.sheet.run(T, step, go, care);
  }
  dispose() { this.sheet.dispose(); this.group.removeFromParent(); }
}
const E = new THREE.Euler();
const DEVICE: Record<string, Device> = { spearman: 'house', bowman: 'house', savar: 'house', guard: 'royal', daylamite: 'hills', rebel: 'rebel', rebelrider: 'rebel', roman: 'roman', romansword: 'roman', bucellarius: 'roman', arab: 'desert', arabsword: 'desert', arabrider: 'desert', turk: 'steppe', hillspear: 'hills', armenian: 'cross', nakharar: 'cross', hunsword: 'huns', hunlancer: 'huns', khazar: 'khazar', khazaraxe: 'khazar' };
/** Where standards are planted when there is no battle: whose, where, and which way they face. */
export const PLANTED: Partial<Record<PlaceId, [Device, number, number, number][]>> = {
  yard: [['house', -7.4, -7.6, 0.3], ['house', 7.4, -7.6, -0.3]], vault: [['royal', -7.8, -7.4, 0.4], ['royal', 7.8, -7.4, -0.4]], garden: [['house', -7.6, -7.2, 0.4]],
  plain: [['rebel', -6.5, -11, 0.2], ['rebel', 7.5, -13, -0.2], ['house', -11, 6, 0.9]], valley: [['hills', -7, -12, 0.3], ['house', 11, 3, -0.8]], dara: [['roman', -7, -12, 0.2], ['roman', 8, -14, -0.2], ['house', 12, 2, -0.8]], desert: [['desert', -7, -12, 0.2], ['desert', 8, -13, -0.2]], strait: [['royal', 9, -10, -0.3]], shore: [['house', -9, -8, 0.4]], mill: [['house', -7.6, -7.8, 0.4]],
};
/** All the standards of a place and a battle. */
export class Standards {
  readonly group = new THREE.Group(); private planted: { s: Standard; x: number; z: number; yaw: number }[] = []; private borne: { s: Standard; q: Squad; man: Squad['men'][0] | null; x: number; z: number; new: boolean }[] = [];
  constructor(plan: [Device, number, number, number][], private battle: Battle | null) {
    for (const [d, x, z, yaw] of plan) { const s = new Standard(d); this.planted.push({ s, x, z, yaw }); this.group.add(s.group); }
    if (battle) { const big = [...battle.squads].filter((q) => q.size >= 5).sort((a, b) => b.size - a.size), pick = [0, 1].flatMap((t) => big.filter((q) => q.team === t).slice(0, 3)), kings = new Set<number>(); for (const q of pick) { let d = DEVICE[q.k.id] ?? 'house'; if (d === 'house' && !kings.has(q.team) && q.size >= 10) { d = 'royal'; kings.add(q.team); } if (battle.squads.some((o) => o.team !== q.team && DEVICE[o.k.id] === d) && q.team === 1 && (d === 'house' || d === 'royal')) d = 'rebel'; const s = new Standard(d); this.borne.push({ s, q, man: null, x: q.x, z: q.z, new: true }); this.group.add(s.group); } }
  }
  /** Ground that is fought over: their colours come down as yours go up. */ private spots: { mine: Standard; his: Standard; k: number }[] = []; private about: Aim | null = null;
  private ground(b: Battle, dt: number, care: (x: number, z: number) => number) {
    if (b.aim !== this.about) { for (const p of this.spots) { p.mine.dispose(); p.his.dispose(); } this.spots = []; this.about = b.aim; if (b.aim?.goal.kind === 'take' && !b.aim.goal.loot) for (const _ of b.aim.spots) { const foe = b.squads.find((q) => q.team === 1), d = DEVICE[foe?.k.id ?? 'rebel'] ?? 'rebel', p = { mine: new Standard('house'), his: new Standard(d === 'house' ? 'rebel' : d), k: 0 }; this.spots.push(p); this.group.add(p.mine.group, p.his.group); } }
    b.aim?.spots.forEach((s, i) => { const p = this.spots[i]; if (!p) return; p.k += (s.k - p.k) * Math.min(1, dt * 2.5); p.his.put(dt, s.x, -LONG * 1.02 * Math.min(1, p.k * 1.7), s.z, 0.4 + i, care(s.x, s.z)); p.mine.put(dt, s.x + 0.12, -LONG * 1.02 * Math.min(1, Math.max(0, 1.7 - p.k * 1.7)), s.z, 0.4 + i, care(s.x, s.z)); p.his.group.visible = p.k < 0.62; p.mine.group.visible = p.k > 0.38; });
  }
  sync(dt: number, eye: THREE.Vector3) {
    const care = (x: number, z: number) => (Math.hypot(x - eye.x, z - eye.z) < 16 ? 2 : 1);
    if (this.battle) this.ground(this.battle, dt, care);
    for (const p of this.planted) p.s.put(dt, p.x, 0, p.z, p.yaw, care(p.x, p.z));
    for (const b of this.borne) {
      const q = b.q; b.s.group.visible = q.come; if (!q.come) continue; const fit = (m: Squad['men'][0] | null) => !!m && m.st !== 'down' && m.st !== 'gone' && !m.f;
      if (!q.broken && !fit(b.man)) { let best = 1e9; b.man = null; const c = Math.sin(q.yaw), k = Math.cos(q.yaw); for (const m of q.men) { if (!fit(m)) continue; const dx = m.x - q.x, dz = m.z - q.z, back = -(dx * c - dz * k), side = Math.abs(dx * k + dz * c), v = side - back * 1.4; if (v < best) { best = v; b.man = m; } } }
      const m = q.broken ? null : b.man; if (m) { const r = 0.34, tx = m.x + Math.cos(m.yaw) * r, tz = m.z + Math.sin(m.yaw) * r, far = Math.hypot(tx - b.x, tz - b.z), k = b.new || dt <= 0 ? 1 : Math.min(1, (dt * 9 * Math.max(1, far)) / Math.max(far, 0.05)); b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.new = false; }
      b.s.put(dt, b.x, q.k.mount ? 0.95 : 0.35, b.z, m ? m.yaw : b.s.yaw, care(b.x, b.z), !m);
    }
  }
  dispose() { for (const p of this.spots) { p.mine.dispose(); p.his.dispose(); } for (const p of this.planted) p.s.dispose(); for (const b of this.borne) b.s.dispose(); this.group.removeFromParent(); }
}
