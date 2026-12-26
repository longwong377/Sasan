// Cloth that is really simulated: a net of points with weight, threads between them that cannot stretch, wind on every
// patch, and bodies it lies on. Coats, mail skirts, cloaks, streamers and banners all hang on such nets. The seen mesh
// follows its net like a skin follows bones, so shading, shadows, wounds and motion blur need nothing special.
import * as THREE from 'three/webgpu';
import { draught } from './weather';

type Bones = THREE.Bone[];
/** How a cloth behaves. */
export interface Stuff { /** Kilograms a square metre: silk 0.15, wool 0.5, mail 9. */ weight: number; /** Resistance to folding, 0 to 1. */ body: number; /** How fast movement dies away in it, per second. */ calm: number; /** How much wider the lower rows may open, as pleats and slits let a coat do: 0.7 is seven tenths. */ pleat?: number; /** However hard he turns, cloth this far below where it is held (0.4: four tenths of its length) comes back under its own weight, so a cloak never rolls up round the neck. */ droop?: number; /** Threads drawn on the slant: 0 loose, 1 firm. */ shear?: number; /** How far it stands off the limbs under it: its own thickness and what is worn below. */ off?: number }

/** Rounded rods that cloth cannot pass: two ends and their radii. The same rods must be given in the same order every time. */
export class Rods {
  n = 0; at = new Float64Array(8 * 16); was = new Float64Array(8 * 16); private old = 0;
  begin() { const t = this.was; this.was = this.at; this.at = t; this.old = this.n; this.n = 0; }
  add(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number) { if (this.n >= 16) return; const o = this.n++ * 8, d = this.at; d[o] = a.x; d[o + 1] = a.y; d[o + 2] = a.z; d[o + 3] = b.x; d[o + 4] = b.y; d[o + 5] = b.z; d[o + 6] = ra; d[o + 7] = rb; }
  end() { if (this.old !== this.n) this.was.set(this.at); }
}

/** A net of n points across and m down. */
export class Net {
  readonly N: number; readonly p: Float64Array; readonly v: Float64Array; private q: Float64Array; private nrm: Float64Array;
  /** Where points that are held must be, now and a moment ago. */ readonly pin: Float64Array; private pinWas: Float64Array; readonly held: Uint8Array;
  /** How much longer each thread may grow almost for nothing: pleats open before cloth pulls. */ private ease: Float64Array; private a: Int32Array; private b: Int32Array; private len: Float64Array; private k: Float64Array; private top: Float64Array; readonly lead: Int32Array;
  readonly rods = new Rods(); /** The first so many rods are limbs inside this garment: whatever they do, each column stays on its own outer side of them. */ inside = 0; readonly out: Float64Array; /** Cloth that lies under this one: a ring round the hips, which it may not sink into. */ under: Net | null = null; /** How far off it to stay. */ over = 0.02; fresh = true; /** The ground, or below everything. */ floor = 0.014;
  /** How firmly each point rests where the wearer's shoulders carry it, 0 for free. */ readonly rests: Float64Array;
  private F0: Float64Array;
  constructor(readonly n: number, readonly m: number, readonly ring: boolean, readonly rest: Float64Array, held: (i: number, j: number) => boolean, readonly stuff: Stuff) {
    const N = (this.N = n * m), at = (i: number, j: number) => j * n + (ring ? (i + n) % n : i), A: number[] = [], B: number[] = [], K: number[] = [], L: number[] = [];
    this.p = Float64Array.from(rest); this.v = new Float64Array(N * 3); this.q = new Float64Array(N * 3); this.nrm = new Float64Array(N * 3); this.pin = Float64Array.from(rest); this.pinWas = Float64Array.from(rest); this.held = new Uint8Array(N); this.rests = new Float64Array(N); this.top = new Float64Array(N); this.lead = new Int32Array(N);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.held[at(i, j)] = held(i, j) ? 1 : 0;
    const far = (x: number, y: number) => Math.hypot(rest[x * 3] - rest[y * 3], rest[x * 3 + 1] - rest[y * 3 + 1], rest[x * 3 + 2] - rest[y * 3 + 2]), tie = (x: number, y: number, k: number) => { if (this.held[x] && this.held[y]) return; A.push(x); B.push(y); K.push(k); L.push(far(x, y)); };
    const w = ring ? n : n - 1, slant = stuff.shear ?? 0.25; for (let j = 0; j < m; j++) { for (let i = 0; i < n; i++) if (j) tie(at(i, j - 1), at(i, j), 1); for (let i = 0; i < w; i++) tie(at(i, j), at(i + 1, j), 0.85); if (j) for (let i = 0; i < w; i++) { tie(at(i, j - 1), at(i + 1, j), slant); tie(at(i + 1, j - 1), at(i, j), slant); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (j > 1) tie(at(i, j - 2), at(i, j), stuff.body); if (ring || i < n - 2) tie(at(i, j), at(i + 2, j), stuff.body); }
    { const open = (x: number) => { const t = Math.min(1, Math.max(0, (Math.floor(x / n) - 0.5) / (m * 0.6))); return t * t * (3 - 2 * t); }; this.ease = Float64Array.from(A, (x, c) => (ring && stuff.pleat && /* never downwards */ x % n !== B[c] % n ? stuff.pleat * (open(x) + open(B[c])) / 2 : 0)); }
    this.a = Int32Array.from(A); this.b = Int32Array.from(B); this.k = Float64Array.from(K); this.len = Float64Array.from(L);
    // No point can be further from where its column is held than the cloth between is long.
    for (let i = 0; i < n; i++) { let h = -1, d = 0; for (let j = 0; j < m; j++) { const x = at(i, j); if (j) d += far(x, at(i, j - 1)); if (this.held[x]) { h = x; d = 0; } this.lead[x] = h; this.top[x] = d; } }
    this.out = new Float64Array(n * 3); this.F0 = new Float64Array(N * 9); this.frame(rest, this.F0);
  }
  /** At each point: across, outward and down, square to each other. */
  private frame(p: Float64Array, o: Float64Array) {
    const { n, m, ring } = this;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const x = j * n + i, l = (ring ? j * n + ((i + n - 1) % n) : i ? x - 1 : x) * 3, r = (ring ? j * n + ((i + 1) % n) : i < n - 1 ? x + 1 : x) * 3, u = (j ? x - n : x) * 3, d = (j < m - 1 ? x + n : x) * 3, k = x * 9;
      let ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], dx = p[d] - p[u], dy = p[d + 1] - p[u + 1], dz = p[d + 2] - p[u + 2]; let s = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= s; dy *= s; dz *= s;
      let nx = ay * dz - az * dy, ny = az * dx - ax * dz, nz = ax * dy - ay * dx; s = Math.sqrt(nx * nx + ny * ny + nz * nz); if (s < 1e-9) { nx = o[k + 3]; ny = o[k + 4]; nz = o[k + 5]; s = 1; } s = 1 / s; nx *= s; ny *= s; nz *= s;
      ax = dy * nz - dz * ny; ay = dz * nx - dx * nz; az = dx * ny - dy * nx; o[k] = ax; o[k + 1] = ay; o[k + 2] = az; o[k + 3] = nx; o[k + 4] = ny; o[k + 5] = nz; o[k + 6] = dx; o[k + 7] = dy; o[k + 8] = dz;
    }
  }
  private F1 = new Float64Array(0);
  /** Hand the net's shape to its bones. */
  give(bones: Bones, from: number) {
    const N = this.N, F = (this.F1.length ? this.F1 : (this.F1 = Float64Array.from(this.F0))), G = this.F0, p = this.p; this.frame(p, F);
    for (let x = 0; x < N; x++) {
      const e = bones[from + x].matrixWorld.elements, k = x * 9; // turn = now * rest^T, column by column
      for (let c = 0; c < 3; c++) { const g0 = G[k + c], g1 = G[k + 3 + c], g2 = G[k + 6 + c]; e[c * 4] = F[k] * g0 + F[k + 3] * g1 + F[k + 6] * g2; e[c * 4 + 1] = F[k + 1] * g0 + F[k + 4] * g1 + F[k + 7] * g2; e[c * 4 + 2] = F[k + 2] * g0 + F[k + 5] * g1 + F[k + 8] * g2; }
      e[12] = p[x * 3]; e[13] = p[x * 3 + 1]; e[14] = p[x * 3 + 2];
    }
  }
  /** Put it, at rest, where this matrix carries it. */
  lay(M: THREE.Matrix4) { const e = M.elements, r = this.rest, p = this.p; for (let x = 0; x < this.N; x++) { const k = x * 3, a = r[k], b = r[k + 1], c = r[k + 2]; p[k] = e[0] * a + e[4] * b + e[8] * c + e[12]; p[k + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; p[k + 2] = e[2] * a + e[6] * b + e[10] * c + e[14]; } this.v.fill(0); this.pinWas.set(this.pin); this.fresh = false; }
  /** First sight of him: the cloth is hung on a man who stands straight, who then moves into the pose he is in. */
  settle(M: THREE.Matrix4, start: Float64Array, go: THREE.Vector3) {
    this.lay(M); const R = this.rods, end = R.at.slice(0, R.n * 8), K = 26, L = 18; for (let k = 0; k < K; k++) { for (let i = 0; i < end.length; i++) { const f = (n: number) => start[i] + (end[i] - start[i]) * Math.min(1, n / L); R.was[i] = f(k); R.at[i] = f(k + 1); } this.run(0.022, go, 3); } R.at.set(end); R.was.set(end);
  }
  /** Let time pass: `go` is how fast the wearer moves, `care` how exactly to work (1 far away, 4 close). */
  private owed = 0; private odd = false;
  /** How much of the wind reaches it: a rider's cloak hangs in the still air behind his back. */ lee = 1;
  /** Which way is up for the man in a coat. */ readonly up = new THREE.Vector3(0, 1, 0);
  run(dt: number, go: THREE.Vector3, care: number) {
    /* Far away the cloth is worked out every other picture, and between them only carried along with what holds it. */
    if (care < 2) { this.odd = !this.odd; if (this.odd && dt > 0) { this.owed = dt; const p = this.p, P = this.pin, W = this.pinWas, H = this.held; let x = 0, y = 0, z = 0, n = 0; for (let i = 0; i < this.N; i++) if (H[i]) { x += P[i * 3] - W[i * 3]; y += P[i * 3 + 1] - W[i * 3 + 1]; z += P[i * 3 + 2] - W[i * 3 + 2]; n++; } if (n) { x /= n; y /= n; z /= n; } for (let i = 0; i < this.N; i++) { const k = i * 3; if (H[i]) { p[k] = P[k]; p[k + 1] = P[k + 1]; p[k + 2] = P[k + 2]; } else { p[k] += x; p[k + 1] += y; p[k + 2] += z; } } W.set(P); return; } }
    if (this.owed) { dt += this.owed; this.owed = 0; }
    const { N, p, v, q, a, b, len, ease, k, held, pin, pinWas, rods, stuff } = this, sub = Math.max(1, Math.min(care > 2 ? 4 : care > 1 ? 2 : 1, Math.ceil(dt / (care > 2 ? 0.0085 : 0.017)))), h = Math.min(dt, 0.034) / sub, turns = care > 2 ? 5 : care > 1 ? 3 : 2;
    if (h <= 0) return; const nr = this.nrm, calm = Math.exp(-stuff.calm * h), F = this.F1.length ? this.F1 : this.F0; for (let x = 0; x < N; x++) { nr[x * 3] = F[x * 9 + 3]; nr[x * 3 + 1] = F[x * 9 + 4]; nr[x * 3 + 2] = F[x * 9 + 5]; }
    // Wind, here and now. A patch takes it across its face, more as the square of its speed.
    const W = draught(p[0], p[2], gale), drag = 0.6 * this.lee / stuff.weight;
    for (let s = 1; s <= sub; s++) {
      const t = s / sub;
      for (let x = 0; x < N; x++) {
        const o = x * 3; q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
        if (held[x]) { p[o] = pinWas[o] + (pin[o] - pinWas[o]) * t; p[o + 1] = pinWas[o + 1] + (pin[o + 1] - pinWas[o + 1]) * t; p[o + 2] = pinWas[o + 2] + (pin[o + 2] - pinWas[o + 2]) * t; continue; }
        let vx = go.x + (v[o] - go.x) * calm, vy = go.y + (v[o + 1] - go.y) * calm, vz = go.z + (v[o + 2] - go.z) * calm; vy -= 9.81 * h;
        // No two hand-widths of cloth meet quite the same air.
        const f = 1 + 0.45 * Math.sin(p[o] * 9 + p[o + 1] * 7 + W.w * 5.1) * Math.cos(p[o + 2] * 8 - W.w * 3.7), rx = W.x * f - vx, ry = W.y - vy, rz = W.z * f - vz, nx = nr[o], ny = nr[o + 1], nz = nr[o + 2], across = rx * nx + ry * ny + rz * nz, c = drag * Math.sqrt(rx * rx + ry * ry + rz * rz) * h, g = (c / (1 + c)) * across;
        vx += nx * g; vy += ny * g; vz += nz * g; p[o] += vx * h; p[o + 1] += vy * h; p[o + 2] += vz * h;
      }
      for (let r = 0; r < turns; r++) {
        for (let c = 0; c < a.length; c++) {
          const i = a[c], j = b[c], I = i * 3, J = j * 3, dx = p[J] - p[I], dy = p[J + 1] - p[I + 1], dz = p[J + 2] - p[I + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wi = held[i] ? 0 : 1, wj = held[j] ? 0 : 1, l0 = len[c], e = ease[c], g = (e && d > l0 ? (d > l0 * (1 + e) ? (d - l0 * (1 + e)) / d * k[c] + 0.05 * (l0 * e) / d : 0.05 * (d - l0) / d) : ((d - l0) / d) * k[c]) / (wi + wj);
          if (wi) { p[I] += dx * g; p[I + 1] += dy * g; p[I + 2] += dz * g; } if (wj) { p[J] -= dx * g; p[J + 1] -= dy * g; p[J + 2] -= dz * g; }
        }
      }
      // Bodies, tethers, ground. What lies on something is carried along by it.
      const lid = this.inside > 0 && this.up.y > 0.55, droop = !lid && stuff.droop && this.up.y > 0.35 ? stuff.droop * Math.min(1, (this.up.y - 0.35) * 3) : 0, soft = this.rests, R = rods.at, Q = rods.was, floor = this.floor, O = this.out, B = this.under; let bx0 = 0, by0 = 0, bz0 = 0; if (B) { for (let i = 0; i < B.n; i++) { bx0 += B.p[i * 3]; by0 += B.p[i * 3 + 1]; bz0 += B.p[i * 3 + 2]; } bx0 /= B.n; by0 /= B.n; bz0 /= B.n; }
      for (let x = 0; x < N; x++) {
        if (held[x]) continue; const o = x * 3, L = this.lead[x]; if (L >= 0) { const l = L * 3, dx = p[o] - p[l], dy = p[o + 1] - p[l + 1], dz = p[o + 2] - p[l + 2], d2 = dx * dx + dy * dy + dz * dz, T = this.top[x] * 1.015; if (d2 > T * T) { const g = T / Math.sqrt(d2); p[o] = p[l] + dx * g; p[o + 1] = p[l + 1] + dy * g; p[o + 2] = p[l + 2] + dz * g; }
          if (droop) { const most = p[l + 1] + 0.05 - droop * Math.max(0, this.top[x] - 0.12); if (p[o + 1] > most) p[o + 1] = most; } }
        if (soft[x]) { const w = soft[x]; for (let c = 0; c < 3; c++) p[o + c] += (pinWas[o + c] + (pin[o + c] - pinWas[o + c]) * t - p[o + c]) * w; }
        for (let r = 0; r < rods.n; r++) {
          const e = r * 8, u = 1 - t, ax = Q[e] * u + R[e] * t, ay = Q[e + 1] * u + R[e + 1] * t, az = Q[e + 2] * u + R[e + 2] * t, bx = Q[e + 3] * u + R[e + 3] * t - ax, by = Q[e + 4] * u + R[e + 4] * t - ay, bz = Q[e + 5] * u + R[e + 5] * t - az, cx = p[o] - ax, cy = p[o + 1] - ay, cz = p[o + 2] - az;
          let w = (cx * bx + cy * by + cz * bz) / (bx * bx + by * by + bz * bz || 1); const past = w < -0.02 || w > 1.02; w = w < 0 ? 0 : w > 1 ? 1 : w; const dx = cx - bx * w, dy = cy - by * w, dz = cz - bz * w, rad = R[e + 6] + (R[e + 7] - R[e + 6]) * w, d2 = dx * dx + dy * dy + dz * dz; let done = false;
          if (r < this.inside && !past) {
            const c = (x % this.n) * 3, l2 = bx * bx + by * by + bz * bz || 1, al = (O[c] * bx + O[c + 1] * by + O[c + 2] * bz) / l2; let ux = O[c] - bx * al, uy = O[c + 1] - by * al, uz = O[c + 2] - bz * al; const ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
            if (ul > 0.35) { ux /= ul; uy /= ul; uz /= ul; const f = dx * ux + dy * uy + dz * uz, sx = dx - ux * f, sy = dy - uy * f, sz = dz - uz * f, l = sx * sx + sy * sy + sz * sz; if (l >= rad * rad || f < (r < 2 ? -0.46 : -0.24)) continue; const g = Math.sqrt(rad * rad - l) - f; if (g <= 0) continue; p[o] += ux * g; p[o + 1] += uy * g; p[o + 2] += uz * g; done = true; }
          }
          if (!done) { if (d2 >= rad * rad) continue; const d = Math.sqrt(d2) || 1e-5, g = (rad - d) / d; p[o] += dx * g; p[o + 1] += dy * g; p[o + 2] += dz * g; }
          const mx = ((R[e] - Q[e]) * (1 - w) + (R[e + 3] - Q[e + 3]) * w) / sub, my = ((R[e + 1] - Q[e + 1]) * (1 - w) + (R[e + 4] - Q[e + 4]) * w) / sub, mz = ((R[e + 2] - Q[e + 2]) * (1 - w) + (R[e + 5] - Q[e + 5]) * w) / sub, rub = 0.28; q[o] += (p[o] - mx - q[o]) * rub; q[o + 1] += (p[o + 1] - my - q[o + 1]) * rub; q[o + 2] += (p[o + 2] - mz - q[o + 2]) * rub;
        }
        if (B && p[o + 1] < B.p[1] + 0.10) { // which thread of the skirt beneath is this in front of, and how far down it
          const bp = B.p, bn = B.n, F = B.out, qd = (bn >> 2) * 3, dx = p[o] - bx0, dz = p[o + 2] - bz0, dy = p[o + 1] - by0, f = dx * F[0] + dy * F[1] + dz * F[2], g = dx * F[qd] + dy * F[qd + 1] + dz * F[qd + 2], c = Math.round((Math.atan2(g, f) / 6.283185307 + 1) * bn) % bn;
          for (let j = 1; j < B.m; j++) { const u = ((j - 1) * bn + c) * 3, w = (j * bn + c) * 3; if (p[o + 1] < bp[w + 1] - (j === B.m - 1 ? 0.05 : 0) || p[o + 1] > bp[u + 1] + 0.10) continue; const h = bp[u + 1] - bp[w + 1], t2 = h > 1e-4 ? Math.min(1, Math.max(0, (bp[u + 1] - p[o + 1]) / h)) : 0, k = c * 3, deep = (p[o] - (bp[u] + (bp[w] - bp[u]) * t2)) * F[k] + (p[o + 2] - (bp[u + 2] + (bp[w + 2] - bp[u + 2]) * t2)) * F[k + 2] - this.over; if (deep < 0 && deep > -0.30) { p[o] -= F[k] * deep; p[o + 2] -= F[k + 2] * deep; q[o] -= F[k] * deep * 0.8; q[o + 2] -= F[k + 2] * deep * 0.8; } break; }
        }
        /* a coat on a man who is up never rises past his belt: a knee lifts it level at most, and it falls from there */
        if (lid) { const k = (x % this.n) * 3, u = this.up, up = (p[o] - p[k]) * u.x + (p[o + 1] - p[k + 1]) * u.y + (p[o + 2] - p[k + 2]) * u.z + 0.02 * Math.floor(x / this.n); if (up > 0) { p[o] -= u.x * up; p[o + 1] -= u.y * up; p[o + 2] -= u.z * up; q[o] -= u.x * up; q[o + 1] -= u.y * up; q[o + 2] -= u.z * up; } }
        if (p[o + 1] < floor) { p[o + 1] = floor; q[o] += (p[o] - q[o]) * 0.6; q[o + 2] += (p[o + 2] - q[o + 2]) * 0.6; q[o + 1] = floor; }
      }
      const i1 = 1 / h; for (let x = 0; x < N; x++) { const o = x * 3; let vx = (p[o] - q[o]) * i1, vy = (p[o + 1] - q[o + 1]) * i1, vz = (p[o + 2] - q[o + 2]) * i1; const s2 = vx * vx + vy * vy + vz * vz; if (s2 > 400) { const g = 20 / Math.sqrt(s2); vx *= g; vy *= g; vz *= g; } v[o] = vx; v[o + 1] = vy; v[o + 2] = vz; }
    }
    pinWas.set(pin);
  }
}
const gale = { x: 0, y: 0, z: 0, w: 0 };

// ---- the skirts of coats and mail ----
/** Threads around the hips and down from them. */
export const HEM = { n: 28, m: 8, top: 0.975, low: 0.425 }; /** How far down a woman's robe hangs. */ export const LONG = 0.10;
/** The rest shape, in the modelling pose: an oval that widens downward, as the garments were cut. */
export function hemRest(low = HEM.low) {
  const { n, m, top } = HEM, o = new Float64Array(n * m * 3);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const y = top + ((low - top) * j) / (m - 1), t = (1.05 - y) / 0.55, a = (i / n) * Math.PI * 2, k = (j * n + i) * 3; o[k] = Math.sin(a) * (0.150 + 0.074 * t); o[k + 1] = y; o[k + 2] = -Math.cos(a) * (0.122 + 0.080 * t) + 0.008; }
  return o;
}
export const STUFFS = { linen: { weight: 0.45, body: 0.12, calm: 1.6, off: 0.004, pleat: 0.8 }, quilt: { weight: 1.8, body: 0.62, calm: 2.8, shear: 0.5, off: 0.022, pleat: 0.7 }, mail: { weight: 7, body: 0.18, calm: 2.2, off: 0.014, pleat: 0.7 }, plates: { weight: 9, body: 0.5, calm: 3.0, shear: 0.4, off: 0.022, pleat: 0.7 } } satisfies Record<string, Stuff>;
/** Ties a garment made for the sixteen flaps to the net instead. `flap` says which bones those were, `first` where the net's bones start. */
/** A scabbard is wood: all of it goes with the same four threads at the left hip. */
export const HIP = [20, 22].flatMap((c) => [1, 3].map((r) => r * HEM.n + c));
export function sling(joints: Uint16Array, weights: Float32Array, first: number) { for (let i = 0; i < joints.length; i++) { joints[i] = first + HIP[i % 4]; weights[i] = 0.25; } }
export function tie(pos: Float32Array, joints: Uint16Array, weights: Float32Array, flap: (bone: number) => boolean, first: number, low = HEM.low) {
  const { n, m, top } = HEM, count = joints.length / 4, share = new Float32Array(count); let most = 0, any = false;
  for (let i = 0; i < count; i++) { let s = 0; for (let k = 0; k < 4; k++) if (weights[i * 4 + k] && flap(joints[i * 4 + k])) s += weights[i * 4 + k]; share[i] = s; if (s > 0) any = true; if (pos[i * 3 + 1] < 0.72) most = Math.max(most, s); }
  if (!any) return; if (!most) most = 1; if (most > 0.97) most = 1;
  for (let i = 0; i < count; i++) {
    if (share[i] <= 0) continue; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], w = Math.min(1, Math.max(0, (0.985 - y) / 0.045)), a = ((Math.atan2(x, -z + 0.008) / (Math.PI * 2)) * n + n * 2) % n, c = Math.floor(a), f = a - c, d = Math.min(m - 1.0001, Math.max(0, ((top - y) / (top - low)) * (m - 1))), r = Math.floor(d), g = d - r; let rest = 0; for (let k = 0; k < 4; k++) if (!flap(joints[i * 4 + k])) rest += weights[i * 4 + k]; const h = rest > 0.001 ? most * w * w * (3 - 2 * w) : 1;
    const all: [number, number][] = [[c % n + r * n, (1 - f) * (1 - g)], [(c + 1) % n + r * n, f * (1 - g)], [c % n + (r + 1) * n, (1 - f) * g], [(c + 1) % n + (r + 1) * n, f * g]].map(([b, q]) => [first + b, q * h] as [number, number]);
    if (h < 0.999) for (let k = 0; k < 4; k++) if (!flap(joints[i * 4 + k]) && weights[i * 4 + k]) all.push([joints[i * 4 + k], (weights[i * 4 + k] / rest) * (1 - h)]);
    all.sort((p, q) => q[1] - p[1]); all.length = 4; const sum = all.reduce((p, q) => p + q[1], 0) || 1; all.forEach(([b, q], k) => { joints[i * 4 + k] = b; weights[i * 4 + k] = q / sum; });
  }
}

// ---- cloaks and streamers ----
export interface Cut { n: number; m: number; rest: Float64Array; held: (i: number, j: number) => boolean; /** How firmly a row rests on the shoulders. */ rests?: (j: number) => number; /** Which bone each held point rides on. */ on: (i: number) => 'chest' | 'head'; stuff: Stuff; thick: number; fine: number }
/** A riding cloak, clasped on the breast and hanging down the back: a half circle of wool, wide at the hem. */
export function cloakCut(long = 0.88): Cut {
  const n = 19, m = 13, rest = new Float64Array(n * m * 3), P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * 2 - 1, a = Math.abs(s), f = s * Math.PI * (0.80 - 0.06 * a); // round the neck: 0 behind, both clasps in front
    P.set(Math.sin(f) * (0.118 + 0.052 * Math.sin(Math.min(1, a * 1.15) * Math.PI)), 1.492 - 0.080 * Math.pow(a, 3), Math.cos(f) * (0.112 + 0.062 * a) + 0.012);
    for (let j = 0; j < m; j++) {
      const t = j / (m - 1), out = Math.min(1, t * 3.2), g = s * Math.PI * (0.80 - 0.06 * a - 0.20 * Math.min(1, t * 2.4)), r = 0.225 + 0.20 * t + 0.036 * Math.pow(t, 0.7) * Math.cos(s * Math.PI * 4) * (1 - 0.6 * a); /* pleats, that open toward the hem */ // off the shoulders, then straight down and wider
      Q.set(Math.sin(g) * r * 1.12, 1.44 - 0.05 * a - (t - 0.12) * long, Math.cos(g) * r + 0.015); const w = out * out * (3 - 2 * out), k = (j * n + i) * 3; rest[k] = P.x + (Q.x - P.x) * w; rest[k + 1] = P.y - t * long * 0.55 + (Q.y - (P.y - t * long * 0.55)) * w; rest[k + 2] = P.z + (Q.z - P.z) * w;
    }
  }
  return { n, m, rest, held: (_, j) => j === 0, on: () => 'chest', rests: (j) => [0, 0.5, 0.22, 0.07][j] ?? 0, stuff: { weight: 0.95, body: 0.12, calm: 1.5, shear: 0.2, droop: 0.42 }, thick: 0.0022, fine: 3 };
}
/** The long pleated ribbons of the noble houses, tied at the back of the helmet. */
export function ribbonCut(long = 0.52): Cut[] {
  return [-1, 1].map((s) => { const n = 3, m = 13, rest = new Float64Array(n * m * 3); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = j / (m - 1), k = (j * n + i) * 3, w = 0.020 + 0.062 * Math.min(1, t * 1.5); rest[k] = s * (0.022 + 0.09 * t) + (i / (n - 1) - 0.5) * w; rest[k + 1] = 1.655 - long * t; rest[k + 2] = 0.140 + 0.05 * Math.min(1, t * 4) + 0.03 * t; } return { n, m, rest, held: (_, j) => j < 1, on: () => 'head', stuff: { weight: 0.16, body: 0.06, calm: 0.9, shear: 0.6, droop: 0.34 }, thick: 0.0012, fine: 4 } as Cut; });
}
/** The knot the ribbons are tied in, with its two short loops, against the back of the helmet. */
export function bow() {
  const parts: THREE.BufferGeometry[] = [], y = 1.662, z = 0.142, S = (x: number, yy: number, zz: number, a: number, b: number, c: number, turn: number) => { const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const r = 1 + 0.10 * Math.sin(Math.atan2(p.getY(i), p.getZ(i)) * 7 + x * 90); p.setXYZ(i, p.getX(i), p.getY(i) * r, p.getZ(i) * r); } g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, yy, zz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, turn)), new THREE.Vector3(a, b, c))); g.computeVertexNormals(); parts.push(g); };
  S(0, y, z + 0.006, 0.015, 0.017, 0.014, 0); for (const s of [-1, 1]) { S(s * 0.036, y + 0.007, z, 0.029, 0.0165, 0.011, s * 0.32); S(s * 0.019, y - 0.016, z + 0.002, 0.012, 0.017, 0.008, s * 0.45); }
  return joined(parts);
}
/** Two round brooches and the cord between them, in the modelling pose. */
export function clasps() {
  const parts: THREE.BufferGeometry[] = [], cut = cloakCut().rest, n = 19, ends = [0, n - 1].map((i) => new THREE.Vector3(cut[i * 3], cut[i * 3 + 1] - 0.012, cut[i * 3 + 2] - 0.010));
  const dome = new THREE.LatheGeometry([[0, 0.0085], [0.006, 0.0080], [0.009, 0.0060], [0.010, 0.0050], [0.013, 0.0072], [0.017, 0.0066], [0.019, 0.0035], [0.0225, 0.0050], [0.0245, 0.0030], [0.0245, 0], [0, 0]].map(([r, h]) => new THREE.Vector2(r, h)), 28), bead = new THREE.SphereGeometry(0.0021, 8, 6);
  for (const p of ends) { const M = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(p.x * 2.2, 0.12, -1).normalize()), new THREE.Vector3(1, 1, 1)); parts.push(dome.clone().applyMatrix4(M)); for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; parts.push(bead.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(Math.sin(a) * 0.0208, 0.0050, Math.cos(a) * 0.0208).premultiply(M))); } }
  const [a, b] = ends, mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= 0.022; mid.z -= 0.030; parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.55).add(new THREE.Vector3(0, -0.006, -0.010)), mid, b.clone().lerp(mid, 0.55).add(new THREE.Vector3(0, -0.006, -0.010)), b]), 28, 0.0034, 8, false));
  return joined(parts);
}
function joined(parts: THREE.BufferGeometry[]) {
  const g = new THREE.BufferGeometry(), pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = []; for (const q of parts) { const o = pos.length / 3; pos.push(...q.attributes.position.array); nrm.push(...q.attributes.normal.array); uv.push(...q.attributes.uv.array); idx.push(...Array.from(q.index!.array, (v) => v + o)); q.dispose(); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** A sheet of cloth in the scene: net, bones and mesh. */
export class Sheet {
  readonly net: Net; readonly mesh: THREE.SkinnedMesh; private bones: Bones; private local: THREE.Vector3[];
  constructor(readonly cut: Cut, mat: THREE.Material, /** Where the bones it is held by lie in the modelling pose. */ private at: Record<'chest' | 'head', THREE.Vector3>) {
    const { n, m, rest } = cut; this.net = new Net(n, m, false, rest, cut.held, cut.stuff); this.net.floor = 0.02; if (cut.rests) for (let x = 0; x < n * m; x++) this.net.rests[x] = cut.rests(Math.floor(x / n));
    this.bones = Array.from({ length: n * m }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    const skel = new THREE.Skeleton(this.bones, this.bones.map((_, x) => new THREE.Matrix4().makeTranslation(-rest[x * 3], -rest[x * 3 + 1], -rest[x * 3 + 2])));
    this.mesh = new THREE.SkinnedMesh(this.sew(), mat); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(skel, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
    this.local = Array.from({ length: n * m }, (_, x) => new THREE.Vector3(rest[x * 3], rest[x * 3 + 1], rest[x * 3 + 2]).sub(at[cut.on(x)]));
  }
  /** Two faces a thread apart, closed round the edge. */
  private sew() {
    const { n, m, rest, fine: F, thick } = this.cut, W = (n - 1) * F + 1, H = (m - 1) * F + 1, C = W * H, pos = new Float32Array(C * 6), nrm = new Float32Array(C * 6), tan = new Float32Array(C * 8), uv = new Float32Array(C * 4), tile = new Float32Array(C * 4), J = new Uint16Array(C * 8), K = new Float32Array(C * 8), P = (i: number, j: number, c: number) => rest[(j * n + i) * 3 + c], idx: number[] = [];
    const curve = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), pt = (u: number, v: number, c: number) => { const i = Math.min(n - 2, Math.floor(u)), j = Math.min(m - 2, Math.floor(v)), f = u - i, g = v - j, I = (q: number) => Math.min(n - 1, Math.max(0, q)), L = (q: number) => Math.min(m - 1, Math.max(0, q)), row = (q: number) => curve(P(I(i - 1), L(q), c), P(i, L(q), c), P(i + 1, L(q), c), P(I(i + 2), L(q), c), f); return curve(row(j - 1), row(j), row(j + 1), row(j + 2), g); };
    const du = new THREE.Vector3(), dv = new THREE.Vector3(), N = new THREE.Vector3(), last = new Float64Array(W); let down = 0;
    for (let y = 0; y < H; y++) { let across = 0; const base = y * W; for (let x = 0; x < W; x++) {
      const u = x / F, v = y / F, a = base + x, e = 0.02, p = [0, 1, 2].map((c) => pt(u, v, c)); du.set(...([0, 1, 2].map((c) => pt(Math.min(n - 1, u + e), v, c) - pt(Math.max(0, u - e), v, c)) as [number, number, number])).normalize(); dv.set(...([0, 1, 2].map((c) => pt(u, Math.min(m - 1, v + e), c) - pt(u, Math.max(0, v - e), c)) as [number, number, number])).normalize(); N.crossVectors(du, dv).normalize(); du.crossVectors(dv, N);
      if (x) { const q = (a - 1) * 3; across += Math.hypot(p[0] - pos[q], p[1] - pos[q + 1], p[2] - pos[q + 2]); } if (y) { const q = (a - W) * 3; last[x] += Math.hypot(p[0] - pos[q], p[1] - pos[q + 1], p[2] - pos[q + 2]); } down = last[x];
      const i = Math.min(n - 2, Math.floor(u)), j = Math.min(m - 2, Math.floor(v)), f = u - i, g = v - j, ids = [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1], ws = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g];
      for (const s of [0, 1]) { const o = a + s * C, k = s ? -1 : 1; for (let c = 0; c < 3; c++) { pos[o * 3 + c] = p[c] + (s ? -thick : 0) * N.getComponent(c); nrm[o * 3 + c] = N.getComponent(c) * k; tan[o * 4 + c] = du.getComponent(c); } tan[o * 4 + 3] = k; uv[o * 2] = u / (n - 1); uv[o * 2 + 1] = v / (m - 1); tile[o * 2] = across + s * 0.3; tile[o * 2 + 1] = down; for (let c = 0; c < 4; c++) { J[o * 4 + c] = ids[c]; K[o * 4 + c] = ws[c]; } }
    } }
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const a = y * W + x, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d, a + C, b + C, c + C, b + C, d + C, c + C); }
    const rim = (a: number, b: number) => idx.push(a, b, a + C, b, b + C, a + C); for (let y = 0; y < H - 1; y++) { rim(y * W, y * W + W); rim(y * W + W * 2 - 1, y * W + W - 1); } for (let x = 0; x < W - 1; x++) { rim(x + 1, x); rim((H - 1) * W + x, (H - 1) * W + x + 1); }
    { /* The cut is laid out in whatever order was easiest; the outside of the cloth has to be its front, or the light falls on the lining. */ const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); let k = 0; for (let i = 0; i < idx.length; i += 3) { const o = v(idx[i]), c = v(idx[i + 1]).sub(o).cross(v(idx[i + 2]).sub(o)); k += c.dot(new THREE.Vector3(nrm[idx[i] * 3], nrm[idx[i] * 3 + 1], nrm[idx[i] * 3 + 2])); } if (k < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
    const g = new THREE.BufferGeometry(), set = (k: string, a: any, s: number) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); set('position', pos, 3); g.setAttribute('home', g.attributes.position); set('normal', nrm, 3); set('tangent', tan, 4); set('uv', uv, 2); set('tile', tile, 2); set('skinIndex', J, 4); set('skinWeight', K, 4); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1)); return g;
  }
  /** `by` says where the bone that holds it is now; the rods must have been laid already. */
  run(by: { p: THREE.Vector3; q: THREE.Quaternion }, dt: number, go: THREE.Vector3, care: number) {
    const N = this.net, c = this.cut; for (let x = 0; x < N.N; x++) if (N.held[x] || N.rests[x]) { s1.copy(this.local[x]).applyQuaternion(by.q).add(by.p); N.pin[x * 3] = s1.x; N.pin[x * 3 + 1] = s1.y; N.pin[x * 3 + 2] = s1.z; }
    N.up.set(0, 1, 0).applyQuaternion(by.q); const A = this.at[c.on(0)]; if (!N.fresh) { const q = (N.lead[0] >= 0 ? N.lead[0] : 0) * 3; if (Math.hypot(N.pin[q] - N.p[q], N.pin[q + 1] - N.p[q + 1], N.pin[q + 2] - N.p[q + 2]) > 0.8) N.fresh = true; }
    if (N.fresh) { N.lay(S1.compose(by.p, by.q, s2.set(1, 1, 1)).multiply(S2.makeTranslation(-A.x, -A.y, -A.z))); N.rods.was.set(N.rods.at); for (let k = 0; k < 40; k++) N.run(0.025, s2.set(0, 0, 0), 3); } else N.run(dt, go, care);
    N.give(this.bones, 0);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
}
const s1 = new THREE.Vector3(), s2 = new THREE.Vector3(), S1 = new THREE.Matrix4(), S2 = new THREE.Matrix4();
