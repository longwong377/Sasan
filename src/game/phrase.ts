// Whole phrases, played the way a person plays them: one breath from end to end, sliding from note to note, leaning on the long ones,
// shaking them late and unevenly, and touching the note above before a strong beat. Runs anywhere; the game runs it off to one side.
import { makeRng, type Rng } from '../sim/rng';
import { SR, type Take } from './foundry';

export type Wind = 'ney' | 'horn' | 'zurna' | 'choir';
/** One note: its pitch, the pitch one step above it in the mode, how long, whether it trembles. A null pitch is a rest. */
export interface Tone { f: number | null; up: number; s: number; roll: boolean }
type F = Float32Array; const TAU = Math.PI * 2, C = 32;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
interface Hand { /** Seconds it takes to slide. */ slide: number; /** How far the shake goes, in semitones, how fast, and how long before it starts. */ shake: number; rate: number; late: number; /** What is left of the sound between two notes, and how quickly it speaks. */ tongue: number; speak: number; /** How far under the first note it starts. */ scoop: number; grace: number; tail: number }
const HANDS: Record<Wind, Hand> = {
  ney: { slide: 0.050, shake: 0.26, rate: 5.0, late: 0.28, tongue: 0.62, speak: 0.055, scoop: 0.7, grace: 0.42, tail: 0.22 }, horn: { slide: 0.034, shake: 0.10, rate: 4.4, late: 0.5, tongue: 0.30, speak: 0.045, scoop: 1.1, grace: 0.10, tail: 0.3 },
  zurna: { slide: 0.022, shake: 0.32, rate: 6.1, late: 0.16, tongue: 0.45, speak: 0.018, scoop: 0.5, grace: 0.60, tail: 0.09 }, choir: { slide: 0.095, shake: 0.17, rate: 5.4, late: 0.35, tongue: 0.80, speak: 0.14, scoop: 0.5, grace: 0, tail: 0.6 },
};
/** Pitch in semitones and loudness, some fourteen hundred times a second. */
function line(r: Rng, tones: Tone[], h: Hand, loose = 0): { p: F; a: F; hit: F; n: number } {
  const total = tones.reduce((s, t) => s + t.s, 0) + h.tail + 0.1, n = Math.ceil((total * SR) / C), p = new Float32Array(n), a = new Float32Array(n), hit = new Float32Array(n), st = (f: number) => 12 * Math.log2(f / 440);
  const highs = tones.filter((t) => t.f).map((t) => st(t.f!)), top = Math.max(...highs, 0), low = Math.min(...highs, 0); let at = 0, air = 0, cur = NaN, wob = r() * 6, wander = 0, last: number | null = null;
  for (let j = 0; j < tones.length; j++) {
    const t = tones[j], next = tones[j + 1], t0 = at + (loose ? (r() - 0.35) * loose : 0), t1 = at + t.s; at = t1; if (t.f === null) { last = null; air = 0; continue; }
    // Nobody plays for ever on one lungful.
    air += t.s; const breathe = !next || next.f === null || (air > 4.6 && t.s > 0.5); if (breathe) air = 0; const end = breathe && next && next.f !== null ? t1 - Math.min(0.2, t.s * 0.3) : t1;
    const f = st(t.f), above = st(t.up), fresh = last === null, touch = !fresh && t.s > 0.32 && r() < h.grace, same = last === f, weight = 0.72 + 0.28 * soft(low, top, f) + (t.s > 0.6 ? 0.06 : 0), i0 = Math.max(0, Math.floor((t0 * SR) / C)), i1 = Math.min(n, Math.ceil(((end + (breathe ? h.tail : 0)) * SR) / C)); if (Number.isNaN(cur) || fresh) cur = f - h.scoop;
    for (let i = i0; i < i1; i++) {
      const u = (i * C) / SR - t0, left = end - (i * C) / SR; wander += (r() * 2 - 1) * 0.006 - wander * 0.004; let to = touch && u < 0.075 ? above : f;
      if (t.roll && u > t.s * 0.3 && left > 0.16) to = lerp(f, above, 0.5 - 0.5 * Math.cos((u - t.s * 0.3) * TAU * (h.rate + 1.4 * soft(0, t.s, u)))); cur += (to - cur) * (1 - Math.exp(-C / SR / (touch && u < 0.15 ? 0.016 : t.roll && u > t.s * 0.3 ? 0.012 : h.slide * 0.45)));
      wob += (TAU * h.rate * (1 + 0.10 * Math.sin(u * 2.1 + j)) * C) / SR; const sh = t.roll && u > t.s * 0.3 ? 0 : h.shake * soft(h.late, h.late + 0.55, u) * soft(-0.05, 0.25, left); p[i] = cur + wander + sh * Math.sin(wob);
      // Each note swells into itself; the join between two is a touch of the tongue, firmer when the pitch does not change.
      const speak = soft(0, h.speak, u), swell = 0.80 + 0.20 * soft(0, 0.35, u) + 0.12 * Math.sin(Math.PI * Math.min(1, u / Math.max(0.3, t.s))) * (t.s > 0.5 ? 1 : 0), join = fresh ? speak : lerp(same ? h.tongue * 0.5 : h.tongue, 1, speak), gone = breathe ? 1 - soft(0, h.tail, -left) : 1; a[i] = weight * swell * join * gone * (1 + 0.05 * Math.sin(wob + 0.6) * (sh > 0 ? 1 : 0)); if (u < 0.05) hit[i] = Math.max(hit[i], (fresh ? 1 : same ? 0.7 : 0.35) * (1 - u / 0.05));
    }
    last = breathe ? null : f;
  }
  // No lungs change in no time at all.
  const k = (by: number) => 1 - Math.exp(-C / SR / by), up = k(0.006); for (let i = 1; i < n; i++) a[i] = a[i - 1] + (a[i] - a[i - 1]) * up; for (let i = n - 2; i >= 0; i--) a[i] = a[i + 1] + (a[i] - a[i + 1]) * up; return { p, a, hit, n };
}
const hz = (s: number) => 440 * 2 ** (s / 12);
/** A resonance that can be moved while it sounds. */
class Bell { a = 0; b = 0; c = 0; y1 = 0; y2 = 0; x1 = 0; x2 = 0; set(f: number, q: number) { const w = (TAU * Math.min(f, SR * 0.45)) / SR, al = Math.sin(w) / (2 * q), n = 1 + al; this.a = al / n; this.b = (-2 * Math.cos(w)) / n; this.c = (1 - al) / n; } run(x: number) { const y = this.a * (x - this.x2) - this.b * this.y1 - this.c * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }
const top = (x: F, to: number) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; };

/** Works a phrase out, stopping for breath every so often. */
export function* phrase(seed: number, by: Wind, tones: Tone[]): Generator<void, Take> {
  const r = makeRng(seed), h = HANDS[by]; if (by === 'choir') return yield* choir(r, tones, h);
  const L = line(r, tones, h), y = new Float32Array(L.n * C); const f1 = new Bell(), f2 = new Bell(), f3 = new Bell(); let ph = 0, q = 0, prev = 0;
  if (by === 'zurna') { f1.set(1180, 2.0); f2.set(2650, 2.6); f3.set(4100, 3); } else if (by === 'horn') { f1.set(420, 1.1); f2.set(900, 1.4); f3.set(1900, 2); }
  const H = by === 'horn' ? 15 : 7, amp = new Float32Array(H + 1);
  for (let i = 0; i < L.n; i++) {
    if (i % 700 === 699) yield; const f = hz(L.p[i]), g = L.a[i], g2 = L.a[Math.min(L.n - 1, i + 1)], hit = L.hit[i]; if (g <= 1e-4 && g2 <= 1e-4) { q *= 0.5; continue; }
    if (by === 'ney') { f1.set(f * 1.02, 5); f2.set(f * 2.05, 4); f3.set(3300, 0.9); amp[1] = 1; amp[2] = 0.10 + 0.42 * g * g; amp[3] = 0.05 + 0.20 * g ** 3; amp[4] = 0.10 * g ** 4; amp[5] = 0.05 * g ** 5; amp[6] = amp[7] = 0; }
    else if (by === 'horn') for (let k = 1; k <= H; k++) amp[k] = f * k > 7000 ? 0 : (k === 2 || k === 3 ? 1.3 : 1) * Math.max(0.0001, g) ** (0.25 * k) / (1 + 0.26 * (k - 1));
    for (let k = 0; k < C; k++) {
      const e = lerp(g, g2, k / C), w = r() * 2 - 1; ph += f / SR; if (ph >= 1) ph -= 1; let v = 0;
      if (by === 'ney') { const x = TAU * ph; for (let m = 1; m < 6; m++) v += amp[m] * Math.sin(m * x + m * 0.4); /* Breath: some of it finds the pipe, some goes past the edge. */ const b = w * (0.35 + 0.9 * hit); v = v * e * (1 + 0.03 * w) + (f1.run(b) * 1.5 + f2.run(b) * 1.1 + f3.run(b) * (0.10 + 0.5 * hit)) * Math.sqrt(e) * 0.62; }
      else if (by === 'zurna') { const o = 0.30 + 0.05 * (1 - g), s = ph < o ? Math.sin((Math.PI * ph) / o) ** 1.4 : -0.33; const x = (s * (1 + 0.04 * w)) * e; q += (x - q) * 0.75; v = q * 0.22 + f1.run(q) * 1.1 + f2.run(q) * (0.5 + 0.6 * g) + f3.run(q) * 0.45 * g; }
      else { const x = TAU * ph; for (let m = 1; m <= H; m++) if (amp[m]) v += amp[m] * Math.sin(m * x); v *= e; const b = w * hit * 0.7 * e; v = v * 0.5 + f1.run(v) * 0.7 + f2.run(v + b) * 0.7 + f3.run(v + b) * 0.3; }
      y[i * C + k] = v - prev * (by === 'zurna' ? 0.2 : 0); prev = v;
    }
  }
  top(y, 1); if (by === 'horn') for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * 1.5); return { l: top(y, 0.92) };
}
/** Men singing together. Each has his own throat, his own idea of the note, and comes in when he comes in. */
function* choir(r: Rng, tones: Tone[], h: Hand): Generator<void, Take> {
  const N = 9, first = line(makeRng(1), tones, h), len = first.n * C + Math.ceil(0.2 * SR), l = new Float32Array(len), rr = new Float32Array(len), vow = tones.map(() => (r() < 0.5 ? [640, 1080, 2500, 3300] : r() < 0.5 ? [470, 820, 2450, 3250] : [330, 720, 2350, 3200])); // ah, oh, oo
  for (let s = 0; s < N; s++) {
    const own = makeRng(Math.floor(r() * 1e9)), L = line(own, tones, { ...h, rate: h.rate * (0.9 + 0.2 * own()), shake: h.shake * (0.5 + own()), slide: h.slide * (0.7 + 0.7 * own()) }, 0.07), size = 0.93 + 0.14 * own(), off = (own() * 2 - 1) * 0.16, low = s >= N - 3 ? -12 : 0, pan = (s * 0.618) % 1, gl = Math.cos(pan * 1.57), gr = Math.sin(pan * 1.57), late = Math.floor(own() * 0.03 * SR), F4 = [new Bell(), new Bell(), new Bell(), new Bell()], F = [...vow[0]]; let ph = own(), g0 = 0, tilt = 0, j = 0, end = tones[0]?.s ?? 0, shim = 1;
    for (let i = 0; i < L.n; i++) {
      if (i % 300 === 299) yield; const t = (i * C) / SR; while (j < tones.length - 1 && t > end) end += tones[++j].s; if (i % 6 === 0) for (let k = 0; k < 4; k++) { F[k] += (vow[j][k] - F[k]) * 0.05; F4[k].set(F[k] * size, [7, 9, 16, 18][k]); } const e = L.a[i], f = hz(L.p[i] + off + low); if (e < 1e-4 && g0 < 1e-4) continue;
      for (let k = 0; k < C; k++) { const g = lerp(g0, e, k / C), w = own() * 2 - 1; ph += f / SR; if (ph >= 1) { ph -= 1; shim = 1 + (own() * 2 - 1) * 0.05; } const o = 0.6, x = (ph < o ? Math.sin((Math.PI * ph) / o) : ph < o + 0.12 ? -1.7 * Math.sin((Math.PI * (ph - o)) / 0.12) : 0) * shim * g + w * 0.05 * g; tilt += (x - tilt) * 0.34; const v = F4[0].run(tilt) + F4[1].run(tilt) * 0.62 + F4[2].run(tilt) * 0.34 + F4[3].run(tilt) * 0.26, at = i * C + k + late; l[at] += v * gl; rr[at] += v * gr; }
      g0 = e;
    }
  }
  let m = 1e-6; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(l[i]), Math.abs(rr[i])); for (let i = 0; i < len; i++) { l[i] *= 0.8 / m; rr[i] *= 0.8 / m; } return { l, r: rr };
}
/** A string plucked near the bridge: a burst of noise going round and round, losing its edge (Karplus and Strong's method), over a wooden body that has notes of its own. */
export function* string(f: number, bright: number, harp: boolean): Generator<void, Take> {
  const len = Math.floor(SR * Math.min(harp ? 3.4 : 2.4, (harp ? 1.4 : 0.9) + 170 / f)), out = new Float32Array(len);
  for (const cents of harp ? [0] : [0, 5]) { // two strings to a course of the lute, never quite agreeing
    const P = SR / (f * 2 ** (cents / 1200)), n = Math.floor(P - 0.5), frac = P - 0.5 - n, ring = new Float32Array(n + 2), al = (1 - frac) / (1 + frac), r = makeRng(cents + 3 + Math.round(f)); let lp = 0, ax = 0, ay = 0, prev = 0; for (let i = 0; i < n; i++) { lp += (r() * 2 - 1 - lp) * bright; ring[i] = lp; }
    const pick = Math.floor(n * (harp ? 0.31 : 0.15)), raw = ring.slice(0, n); for (let i = 0; i < n; i++) ring[i] = raw[i] - raw[(i + n - pick) % n]; const loss = 0.5 ** (P / SR / ((harp ? 0.62 : 0.38) + 75 / f));
    for (let i = 0, k = 0; i < len; i++, k = (k + 1) % n) { if (i % 16384 === 16383) yield; const v = ring[k]; out[i] += v * 0.5; const a = (v + prev) * 0.5 * loss; prev = v; const y = al * a + ax - al * ay; ax = a; ay = y; ring[k] = y; }
  }
  const body = (harp ? [[172, 7, 0.9], [318, 9, 0.7], [655, 10, 0.5]] : [[118, 8, 0.9], [236, 9, 1.0], [472, 10, 0.7], [1180, 6, 0.3]]).map(([w, q, g]) => { const b = new Bell(); b.set(w, q); return { b, g }; }), r = makeRng(5); // the nail, then the wood
  for (let i = 0; i < len; i++) { const nail = i < 260 ? (r() * 2 - 1) * Math.exp(-i / 60) * (harp ? 0.10 : 0.3) : 0, x = out[i] + nail; let v = x; for (const { b, g } of body) v += b.run(x) * g; out[i] = v * Math.min(1, i / 24) * Math.min(1, (len - i) / (SR * 0.12)); }
  return { l: top(out, 0.8) };
}
