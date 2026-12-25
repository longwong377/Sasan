// Cuts dressed bodies in two on screen, along the same plane that parted the physical ones.
import * as THREE from 'three/webgpu';
import { ANATOMY } from '../sim/anatomy';
import { PARTS, type PartName } from '../sim/rig';
import { tissueAt } from './flesh';

const { Vector3: V } = THREE;
/** How much each bone belongs to each physical part. */
export function boneParts(names: string[]): [PartName, number][][] {
  return names.map((n) => {
    if (n in PARTS) return [[n as PartName, 1]];
    if (/^(jaw|lipU|frown|(corn|brow|cheek|lid|low|eye)[RL])$/.test(n)) return [['head', 1]];
    const S = n.slice(-1), two = (a: string, b: string): [PartName, number][] => [[a as PartName, 0.5], [b as PartName, 0.5]];
    if (n === 'waist') return two('pelvis', 'chest'); if (n === 'neck') return two('chest', 'head');
    if (n.startsWith('shoulder')) return two('chest', 'upperArm' + S); if (n.startsWith('elbow')) return two('upperArm' + S, 'foreArm' + S);
    if (n.startsWith('hip')) return two('pelvis', 'thigh' + S); if (n.startsWith('knee')) return two('thigh' + S, 'shin' + S);
    if (n.startsWith('skirt') || n.startsWith('net')) return [['pelvis', 1]]; return [[('foreArm' + S) as PartName, 1]];
  });
}
export interface Plane { part: PartName; at: THREE.Vector3; n: THREE.Vector3; moved: Set<PartName> }

/** Positive where a vertex leaves with the severed piece. */
function field(g: THREE.BufferGeometry, bones: [PartName, number][][], c: Plane): Float32Array {
  const pos = g.attributes.position.array, ji = g.attributes.skinIndex.array, jw = g.attributes.skinWeight.array, n = g.attributes.position.count, s = new Float32Array(n);
  const M = ANATOMY.toBind[c.part], at = c.at.clone().applyMatrix4(M), dir = c.n.clone().transformDirection(M), d = at.dot(dir), K = 0.14;
  const kind = bones.map((b) => { let own = 0, away = 0; for (const [p, w] of b) { if (p === c.part) own += w; else if (c.moved.has(p)) away += w; } return [own, away, 1 - own - away]; });
  for (let i = 0; i < n; i++) {
    let own = 0, away = 0, stay = 0; for (let k = 0; k < 4; k++) { const w = jw[i * 4 + k]; if (!w) continue; const b = kind[ji[i * 4 + k]]; own += w * b[0]; away += w * b[1]; stay += w * b[2]; }
    s[i] = own < 0.02 ? (away > stay ? 1 : -1) : pos[i * 3] * dir.x + pos[i * 3 + 1] * dir.y + pos[i * 3 + 2] * dir.z - d + K * (away - stay);
    if (Math.abs(s[i]) < 1e-5) s[i] = 1e-5;
  }
  return s;
}

export interface Halves { stay: THREE.BufferGeometry; away: THREE.BufferGeometry; rim: number[]; touched: boolean }
/** Divide a mesh. Both halves share vertex buffers and differ only in their triangles. */
export function divide(g: THREE.BufferGeometry, bones: [PartName, number][][], c: Plane): Halves {
  const s = field(g, bones, c), ix = g.index!.array, A: number[] = [], B: number[] = [], rim: number[] = [], made = new Map<number, number>(), pairs: number[] = [], base = s.length;
  const mid = (i: number, j: number) => { const a = Math.min(i, j), b = Math.max(i, j), k = a * 262144 + b; let v = made.get(k); if (v === undefined) { v = base + made.size; made.set(k, v); pairs.push(a, b, s[a] / (s[a] - s[b])); } return v; };
  for (let t = 0; t < ix.length; t += 3) {
    let i = ix[t], j = ix[t + 1], k = ix[t + 2]; const a = s[i] > 0, b = s[j] > 0, e = s[k] > 0;
    if (a === b && b === e) { (a ? B : A).push(i, j, k); continue; }
    // Turn the triangle so the lone corner comes first.
    if (b !== a && b !== e) { const x = i; i = j; j = k; k = x; } else if (e !== a && e !== b) { const x = i; i = k; k = j; j = x; }
    const p = mid(i, j), q = mid(i, k), lone = s[i] > 0 ? B : A, rest = s[i] > 0 ? A : B;
    lone.push(i, p, q); rest.push(p, j, k, p, k, q); if (s[i] > 0) rim.push(p, q); else rim.push(q, p);
  }
  if (!made.size) { const other = new THREE.BufferGeometry(), same = new THREE.BufferGeometry(); for (const x of [other, same]) for (const n in g.attributes) x.setAttribute(n, g.attributes[n]); same.setIndex(new THREE.BufferAttribute(Uint32Array.from(A), 1)); other.setIndex(new THREE.BufferAttribute(Uint32Array.from(B), 1)); return { stay: same, away: other, rim, touched: false }; }
  const stay = new THREE.BufferGeometry(), away = new THREE.BufferGeometry(), extra = made.size;
  for (const n in g.attributes) {
    const src = g.attributes[n] as THREE.BufferAttribute, w = src.itemSize, old = src.array as Float32Array, arr = new (old.constructor as Float32ArrayConstructor)((base + extra) * w); arr.set(old);
    if (n === 'skinIndex' || n === 'skinWeight') continue;
    for (let m = 0; m < extra; m++) { const a = pairs[m * 3], b = pairs[m * 3 + 1], u = pairs[m * 3 + 2]; for (let k = 0; k < w; k++) arr[(base + m) * w + k] = n === 'tangent' && k === 3 ? old[a * w + k] : old[a * w + k] * (1 - u) + old[b * w + k] * u; }
    const at = new THREE.BufferAttribute(arr, w); stay.setAttribute(n, at); away.setAttribute(n, at);
  }
  const J = g.attributes.skinIndex.array as Uint16Array, W = g.attributes.skinWeight.array as Float32Array, nj = new Uint16Array((base + extra) * 4), nw = new Float32Array((base + extra) * 4); nj.set(J); nw.set(W);
  for (let m = 0; m < extra; m++) { // the four strongest of both ends' bones
    const a = pairs[m * 3], b = pairs[m * 3 + 1], u = pairs[m * 3 + 2], sum = new Map<number, number>(); for (let k = 0; k < 4; k++) { sum.set(J[a * 4 + k], (sum.get(J[a * 4 + k]) ?? 0) + W[a * 4 + k] * (1 - u)); sum.set(J[b * 4 + k], (sum.get(J[b * 4 + k]) ?? 0) + W[b * 4 + k] * u); }
    const best = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = best.reduce((x, y) => x + y[1], 0) || 1; best.forEach(([bn, w], k) => { nj[(base + m) * 4 + k] = bn; nw[(base + m) * 4 + k] = w / tot; });
  }
  const ja = new THREE.BufferAttribute(nj, 4), wa = new THREE.BufferAttribute(nw, 4); for (const x of [stay, away]) { x.setAttribute('skinIndex', ja); x.setAttribute('skinWeight', wa); }
  stay.setIndex(new THREE.BufferAttribute(Uint32Array.from(A), 1)); away.setIndex(new THREE.BufferAttribute(Uint32Array.from(B), 1));
  return { stay, away, rim, touched: true };
}

/** Closed outlines from loose cut edges. Seams in the surface leave doubled points, so join by place. */
function loops(g: THREE.BufferGeometry, rim: number[]): number[][] {
  const p = g.attributes.position.array, key = (i: number) => `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`, next = new Map<string, number[]>();
  for (let i = 0; i < rim.length; i += 2) { const k = key(rim[i]); if (k === key(rim[i + 1])) continue; const l = next.get(k); if (l) l.push(rim[i], rim[i + 1]); else next.set(k, [rim[i], rim[i + 1]]); }
  const out: number[][] = [];
  for (;;) {
    const first = next.entries().next(); if (first.done) break; const loop: number[] = []; let k = first.value[0];
    for (let guard = 0; guard < 4000; guard++) { const l = next.get(k); if (!l) break; const [a, b] = l.splice(0, 2); if (!l.length) next.delete(k); loop.push(a); k = key(b); }
    if (loop.length > 5) out.push(loop);
  }
  return out;
}

/** The raw face of a cut: flesh drawn back, bone standing proud. `away` builds the matching face of the piece that left. */
export function capFor(g: THREE.BufferGeometry, rim: number[], plane: Plane, bone: number, away: boolean): THREE.BufferGeometry | null {
  const P = g.attributes.position.array, J = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, pos: number[] = [], ji: number[] = [], jw: number[] = [], ix: number[] = [];
  const M = ANATOMY.toBind[plane.part], n = plane.n.clone().transformDirection(M).multiplyScalar(away ? -1 : 1), c = new V(), v = new V(), q = new V(), e1 = new V(), e2 = new V(), nn = new V();
  for (const loop of loops(g, rim)) {
    c.set(0, 0, 0); let len = 0; loop.forEach((i, k) => { const j = loop[(k + 1) % loop.length]; v.fromArray(P, i * 3); q.fromArray(P, j * 3); const l = v.distanceTo(q); c.addScaledVector(v.add(q), l / 2); len += l; }); c.multiplyScalar(1 / Math.max(len, 1e-6)); if (len < 0.03) continue;
    // Its own facing: a slanted or bent outline still gets a proper normal.
    nn.set(0, 0, 0); loop.forEach((i, k) => { const j = loop[(k + 1) % loop.length]; e1.fromArray(P, i * 3).sub(c); e2.fromArray(P, j * 3).sub(c); nn.add(e1.cross(e2)); }); const flip = nn.dot(n) < 0; nn.normalize(); if (flip) nn.negate();
    const N = loop.length, radii = [1, 0.965, 0.9, 0.8, 0.68, 0.54, 0.38, 0.2], start = pos.length / 3;
    radii.forEach((r, k) => loop.forEach((i) => {
      v.fromArray(P, i * 3); q.copy(v).sub(c).multiplyScalar(r).add(c);
      if (k) { const t = tissueAt(q), h = Math.sin(q.x * 410 + q.y * 230) * Math.sin(q.z * 370 - q.y * 190), out = t.bone < 0.001 ? 0.007 + 0.002 * h : t.organ ? 0.002 + 0.004 * h : -0.0035 + 0.0028 * h; q.addScaledVector(nn, k === 1 ? 0.001 : out); }
      pos.push(q.x, q.y, q.z);
      if (k < 2) for (let b = 0; b < 4; b++) { ji.push(J[i * 4 + b]); jw.push(W[i * 4 + b]); } else { ji.push(bone, 0, 0, 0); jw.push(1, 0, 0, 0); }
    }));
    const centre = pos.length / 3; { const t = tissueAt(c); q.copy(c).addScaledVector(nn, t.bone < 0.001 ? 0.007 : -0.003); pos.push(q.x, q.y, q.z); ji.push(bone, 0, 0, 0); jw.push(1, 0, 0, 0); }
    const tri = (a: number, b: number, d: number) => (flip ? ix.push(a, d, b) : ix.push(a, b, d));
    for (let r = 0; r < radii.length; r++) for (let k = 0; k < N; k++) {
      const a = start + r * N + k, b = start + r * N + ((k + 1) % N); if (r === radii.length - 1) tri(a, b, centre); else { tri(a, b, a + N); tri(b, b + N, a + N); }
    }
  }
  if (!ix.length) return null;
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('home', o.attributes.position); o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); o.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); o.setIndex(ix); o.computeVertexNormals(); return o;
}
