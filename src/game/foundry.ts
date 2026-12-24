// The sound foundry. Every sound is worked out from how the thing itself moves: a blade is a bending bar held in a hand, a shield is
// damped boards, mail is hundreds of small rings, a voice is a throat behind a moving mouth. Nothing is recorded and nothing is borrowed.
// Runs anywhere, so tools can measure it. Each recipe gives plain samples at 44,100 a second.
import { makeRng, type Rng } from '../sim/rng';

export const SR = 44100; type F = Float32Array; const TAU = Math.PI * 2;
const buf = (s: number) => new Float32Array(Math.ceil(s * SR)), at = (s: number) => Math.floor(s * SR);
const span = (r: Rng, a: number, b: number) => a + r() * (b - a);
/** Something that rings at one pitch and dies away: `x` strikes it, the ringing is added to `y`. `die` is the time to fall by 60 dB. */
function ring(y: F, x: F, f: number, die: number, g: number, from = 0) {
  if (f > SR * 0.45 || f < 15) return; const q = 10 ** (-3 / (die * SR)), w = (TAU * f) / SR, a = 2 * q * Math.cos(w), b = -q * q, k = g * Math.sin(w), end = Math.min(y.length, from + x.length + Math.floor(die * SR * 1.1)); let y1 = 0, y2 = 0;
  for (let i = from; i < end; i++) { const j = i - from, v = (j < x.length ? x[j] * k : 0) + a * y1 + b * y2; y2 = y1; y1 = v; y[i] += v; }
}
/** A filter with two poles, in place. */
export function pass(x: F, kind: 'low' | 'high' | 'band', f: number | ((t: number) => number), q = 0.7) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0; const set = (h: number) => { const w = (TAU * Math.min(h, SR * 0.46)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), n = 1 + al; if (kind === 'low') { b1 = (1 - c) / n; b0 = b2 = b1 / 2; } else if (kind === 'high') { b1 = -(1 + c) / n; b0 = b2 = -b1 / 2; } else { b0 = al / n; b1 = 0; b2 = -b0; } a1 = (-2 * c) / n; a2 = (1 - al) / n; };
  if (typeof f === 'number') set(f); for (let i = 0; i < x.length; i++) { if (typeof f !== 'number' && i % 32 === 0) set(f(i / SR)); const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; x[i] = o; } return x;
}
const noise = (r: Rng, s: number, shape: (t: number) => number = () => 1) => { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = (r() * 2 - 1) * shape(i / SR); return b; };
const add = (y: F, x: F, g = 1, t = 0) => { const o = at(t), n = Math.min(x.length, y.length - o); for (let i = 0; i < n; i++) y[o + i] += x[i] * g; return y; };
const drive = (x: F, k: number) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k); return x; };
const peak = (x: F, top = 0.92) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= top / m; const n = Math.min(x.length, 400); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
/** Two things touching: a smooth push whose length is how hard they are, with some grit in it. */
const tap = (r: Rng, ms: number, grit = 0.3) => { const b = buf(ms / 1000 + 0.0002); for (let i = 0; i < b.length; i++) b[i] = Math.sin((Math.PI * i) / b.length) ** 2 * (1 + grit * (r() * 2 - 1) * 2); return b; };
/** Hard things meeting never touch only once: they chatter. */
const chatter = (r: Rng, n: number, gap: number, ms: number, keep = 0.62) => { const y = buf(0.004 + n * gap * 2.2 + ms / 500); let t = 0, g = 1; for (let k = 0; k < n; k++) { add(y, tap(r, ms * span(r, 0.7, 1.4), 0.5), g * span(r, 0.6, 1.1), t); t += gap * span(r, 0.4, 1.5) * (1 + k * 0.12); g *= keep; } return y; };
const thump = (y: F, f: number, f2: number, len: number, g: number, t0 = 0) => { let ph = 0; const n = at(len * 1.6), o = at(t0); for (let i = 0; i < n && o + i < y.length; i++) { const t = i / SR; ph += (TAU * (f2 + (f - f2) * Math.exp(-t * 26))) / SR; y[o + i] += g * Math.sin(ph) * Math.exp((-5 * t) / len) * Math.min(1, i / 40); } };

/** A blade in the hand. A free bar bends in modes that go as the squares of 3/2, 5/2, 7/2 …, which is why a sword clanks and does not chime. */
function blade(y: F, x: F, r: Rng, f0: number, damp: number, g: number, dark = 1) {
  const spot = r() * 9; for (let n = 2; n < 40; n++) { const f = f0 * (n + 0.5) ** 2 * span(r, 0.985, 1.015); if (f > 13500) break; const hold = f < 700 ? 0.10 + 0.00025 * f : 0.46 / (1 + (f / 3600) ** 1.3); ring(y, x, f, Math.max(0.018, hold * damp * span(r, 0.4, 1.35)), g * Math.sin(n * 1.9 + spot) * (f < 500 ? f / 500 : 1) * (f > 3600 * dark ? (3600 * dark / f) ** 1.1 : 1)); }
  for (let k = 0; k < 9; k++) { const f = span(r, 900, 7800); ring(y, x, f, span(r, 0.02, 0.10) * damp, g * 0.6 * span(r, -1, 1)); } // twisting, the guard, the rivets
}
export function steel(r: Rng, hard: number, heavy: boolean, slide = false): F {
  const y = buf(slide ? 0.95 : 0.55 + 0.35 * hard), x = chatter(r, 3 + Math.floor(hard * 4), 0.0035, heavy ? 0.42 : 0.16 - 0.06 * hard); const f = span(r, 15, 20);
  blade(y, x, r, f, heavy ? 0.65 : 1, 1, heavy ? 0.55 : 1); if (heavy) { for (const [m, d] of [[310, 0.07], [540, 0.09], [905, 0.08], [1430, 0.06], [2210, 0.05]]) ring(y, x, m * span(r, 0.92, 1.08), d, 1.3); } else blade(y, x, r, f * span(r, 1.12, 1.5), 0.85, 0.8);
  add(y, pass(noise(r, 0.05, (t) => Math.exp(-t * 330)), 'high', 1900, 0.7), 0.9 + hard); thump(y, heavy ? 150 : 185, heavy ? 72 : 95, 0.07, heavy ? 1.5 : 0.7);
  // The edges drag along one another, catching as they go.
  const drag = slide ? 0.42 : 0.07 + 0.08 * hard; let rough = 0; const s = noise(r, drag, (t) => { rough += ((r() < 0.012 ? span(r, 0.2, 1.5) : 0) - rough * 0.0025); return Math.min(1.6, 0.25 + rough) * Math.min(1, t * 120) * (1 - t / drag) ** 1.4; }); const d = buf(y.length / SR), up = span(r, 0.75, 1.3); add(d, s, 1, 0.003);
  const hiss = pass(d.slice(), 'band', (t) => (3100 + 2600 * (t / drag)) * up, 1.1), low = pass(d, 'band', 1500 * up, 2.4); add(y, hiss, slide ? 2.4 : 1.3); add(y, low, slide ? 1.2 : 0.7); if (slide) { const e = pass(noise(r, drag, (t) => 0.05 * (1 - t / drag)), 'high', 1500); blade(y, e, r, f * 1.2, 1.5, 0.5); }
  return peak(drive(peak(y, 1), 1.5 + hard));
}
/** What each weapon is made of answers in its own voice: a broad short blade, a knife, an axe head on ash, a shaft with nothing but wood in it. */
export function ware(r: Rng, kind: 'broad' | 'small' | 'axe' | 'haft', hard: number): F {
  const y = buf(kind === 'haft' ? 0.3 : 0.42 + 0.25 * hard), x = chatter(r, 2 + Math.floor(hard * 4 * r() + 1), span(r, 0.002, 0.006), kind === 'haft' ? 0.7 : kind === 'axe' ? 0.34 : 0.14);
  if (kind === 'broad') { blade(y, x, r, span(r, 23, 30), 0.72, 1, 0.82); blade(y, x, r, span(r, 15, 20), 0.6, 0.5); } else if (kind === 'small') { blade(y, x, r, span(r, 78, 118), 0.55, 1, 1.5); for (const m of [3900, 5600, 7900]) ring(y, x, m * span(r, 0.85, 1.15), span(r, 0.03, 0.09), 0.5); }
  else { const f = kind === 'axe' ? span(r, 44, 60) : span(r, 30, 46); for (let n = 1; n < 9; n++) { const h = f * (n + 0.5) ** 2 * span(r, 0.95, 1.05); if (h < 6000) ring(y, x, h, 0.09 / (1 + h / 900) + 0.008, Math.sin(n * 1.7 + r() * 6) * (kind === 'axe' ? 0.9 : 1.4)); } add(y, pass(noise(r, 0.02, (t) => Math.exp(-t * 420)), 'band', span(r, 1500, 2600), 0.8), 1.6); if (kind === 'haft' && hard > 0.6) splinter(y, r, 0.35, 0.01, 0.8); if (kind === 'axe') for (const [m, d] of [[720, 0.10], [1510, 0.13], [2480, 0.09], [3950, 0.06], [5300, 0.04]]) ring(y, x, m * span(r, 0.88, 1.14), d, 1.0); }
  if (kind !== 'haft') { const d = 0.05 + 0.1 * hard * r(), s = noise(r, d, (t) => (r() < 0.2 ? 1.4 : 0.5) * (1 - t / d)); add(y, pass(s, 'band', span(r, 2600, 5200), 1.2), span(r, 0.5, 1.5)); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 330)), 'high', 1900), 0.7 + hard); }
  thump(y, span(r, 150, 210), span(r, 72, 105), 0.06, kind === 'axe' ? 1.3 : 0.6); return peak(drive(peak(y, 1), 1.4 + hard));
}
/** No two blows land on the same spot with the same weight. What the spot does to the sound is a slope and a bump or two. */
export function spot(x: F, r: Rng, much: number): F {
  const low = pass(x.slice(), 'low', span(r, 160, 420), 0.7), hi = pass(x.slice(), 'high', span(r, 1800, 4200), 0.7), a = pass(x.slice(), 'band', 10 ** span(r, 2.3, 2.9), 1.3), b = pass(x.slice(), 'band', 10 ** span(r, 2.9, 3.6), 1.6), g = [span(r, -0.55, 0.9), span(r, -0.6, 1.1), span(r, -0.6, 1.3), span(r, -0.6, 1.3)].map((v) => v * much);
  for (let i = 0; i < x.length; i++) x[i] += low[i] * g[0] + hi[i] * g[1] + a[i] * g[2] + b[i] * g[3]; return peak(x);
}
/** A point going in: little slap, one hard entry, a long wet draw as it comes out. And a bone or a skull met on the way. */
export function stab(r: Rng): F { const y = buf(0.62); thump(y, span(r, 170, 260), 78, 0.06, 0.9); add(y, pass(noise(r, 0.025, (t) => Math.exp(-t * 260)), 'band', span(r, 1500, 3400), 0.8), 2.2); add(y, pass(noise(r, 0.05, (t) => Math.exp(-t * 80)), 'band', span(r, 280, 480), 0.9), 2.2); wet(y, r, 1.6, 0.01, 0.08, 12); const d = span(r, 0.10, 0.17), t0 = span(r, 0.10, 0.2); add(y, pass(noise(r, d, (t) => Math.sin((Math.PI * t) / d) ** 0.7 * (0.4 + r())), 'band', (t) => 900 + 2600 * (t / d), 2.2), 1.1, t0); wet(y, r, 1.3, t0, d, 22); return peak(drive(peak(y, 1), 2)); }
export function bone(r: Rng, skull: boolean): F { const y = buf(0.4), x = tap(r, skull ? 0.5 : 0.3, 0.6); if (skull) for (const [h, d] of [[540, 0.05], [890, 0.04], [1380, 0.03], [2250, 0.018]]) ring(y, x, h * span(r, 0.85, 1.18), d, 1.3); splinter(y, r, skull ? 1.3 : 2.4, 0.003, span(r, 0.6, 1)); if (r() < 0.6) splinter(y, r, 1, span(r, 0.02, 0.06), span(r, 0.5, 0.9)); thump(y, skull ? 210 : 160, 80, 0.06, 1); return peak(drive(peak(y, 1), 1.9)); }
/** Painted boards with hide over them and an iron boss. */
export function board(r: Rng, hard: number, heavy: boolean): F {
  const y = buf(0.42), x = chatter(r, 2 + Math.floor(hard * 2), 0.005, heavy ? 1.7 : 1.0), f = heavy ? span(r, 74, 96) : span(r, 112, 146); for (let i = 1; i < 6; i++) for (let j = 1; j < 5; j++) { const h = f * Math.sqrt((i * i * 1 + j * j * 3.4 + i * j * 0.8) / 5.2) ** 1.35; ring(y, x, h * span(r, 0.95, 1.05), span(r, 0.05, 0.11) * Math.min(1, 620 / h) ** 0.6 + 0.012, 1 / (1 + (i + j) * 0.22)); }
  thump(y, 125, heavy ? 52 : 70, 0.12, 1.4); add(y, pass(noise(r, 0.05, (t) => Math.exp(-t * 170)), 'band', 1500, 0.7), 1.3); add(y, pass(noise(r, 0.02, (t) => Math.exp(-t * 500)), 'high', 3000), 0.6 * hard); if (r() < 0.6) ring(y, x, span(r, 820, 1150), 0.09, 0.35); if (hard > 0.6) splinter(y, r, 0.7, 0.012); return peak(drive(peak(y, 1), 1.8));
}
/** Wood or bone giving way: dry snaps close together. */
function splinter(y: F, r: Rng, g: number, t: number, low = 1) { const n = 4 + Math.floor(r() * 5); for (let k = 0; k < n; k++) { const x = tap(r, 0.25, 0.8), s = buf(0.05); for (const f of [780, 1350, 2150, 3300]) ring(s, x, f * low * span(r, 0.8, 1.25), span(r, 0.006, 0.02), span(r, 0.5, 1)); add(y, s, g * span(r, 0.4, 1), t); t += span(r, 0.002, 0.016); } }
/** Wet stuff parting: many small bubbles and strands, each with its own little pitch that slides. */
function wet(y: F, r: Rng, g: number, t0: number, len: number, n: number) { for (let k = 0; k < n; k++) { const f = 10 ** span(r, 2.45, 3.35), d = span(r, 0.008, 0.045), s = noise(r, d, (t) => Math.sin((Math.PI * t) / d)); pass(s, 'band', (t) => f * (1 + 1.6 * (t / d) * (k % 2 ? 1 : -0.35)), 3.5); add(y, s, g * span(r, 0.5, 2.2), t0 + len * r() ** 1.5); } }
export function flesh(r: Rng, hard: number, blunt: boolean): F {
  const y = buf(blunt ? 0.5 : 0.55); thump(y, blunt ? 170 : 230, blunt ? 58 : 88, blunt ? 0.16 : 0.10, blunt ? 1.5 : 1.0);
  // The slap of the surface, then what is under it. The slap carries the blow on small loudspeakers.
  add(y, pass(noise(r, 0.09, (t) => Math.exp(-t * (blunt ? 60 : 85)) * Math.min(1, t * 900)), 'band', blunt ? 520 : 900, 0.6), blunt ? 3.0 : 2.2); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 210)), 'band', blunt ? 1500 : 2600, 0.7), blunt ? 1.0 : 1.9); add(y, pass(noise(r, 0.06, (t) => Math.exp(-t * 90)), 'band', 330, 0.9), 2.4);
  if (!blunt) { let c = 0; const tear = noise(r, 0.20, (t) => { if (r() < 0.02) c = span(r, 0.2, 1); c *= 0.992; return c * (1 - t / 0.2); }); pass(tear, 'band', (t) => 3400 - 9000 * t, 1); add(y, tear, 2.6, 0.012); }
  wet(y, r, blunt ? 0.6 : 1.4, 0.02, 0.16 + 0.12 * hard, Math.round((blunt ? 8 : 18) * (0.5 + hard))); if (hard > 0.65) splinter(y, r, blunt ? 2.0 : 1.2, 0.006, blunt ? 0.8 : 1.1); return peak(drive(peak(y, 1), 2.2));
}
/** A blade going through a limb: the bite, the bone, the tear, and what falls after. */
export function sever(r: Rng): F { const y = buf(1.25); add(y, flesh(r, 1, false), 1.2); splinter(y, r, 2.4, 0.012, 0.75); splinter(y, r, 1.2, 0.045, 1.1); thump(y, 120, 46, 0.22, 1.2, 0.01); wet(y, r, 2.2, 0.05, 0.42, 60); for (let k = 0; k < 70; k++) { const f = span(r, 700, 3800), s = noise(r, 0.012, (t) => Math.exp(-t * 330)); pass(s, 'band', f, 3); add(y, s, span(r, 0.3, 1.5) * Math.exp(-k * 0.012), 0.14 + 0.95 * r() ** 1.3); } return peak(drive(peak(y, 1), 2.4)); }
/** Rings on rings, or small plates laced in rows. */
export function harness(r: Rng, kind: 'mail' | 'plates' | 'helmet', hard: number): F {
  const y = buf(kind === 'helmet' ? 0.6 : 0.34 + 0.12 * hard); if (kind === 'helmet') { const x = chatter(r, 3, 0.004, 0.22), f = span(r, 430, 560); for (const [m, d] of [[1, 0.30], [1.63, 0.26], [2.29, 0.22], [2.92, 0.2], [3.71, 0.15], [4.9, 0.12], [6.3, 0.08], [8.1, 0.05], [10.4, 0.04]]) for (const s of [0.994, 1.007]) ring(y, x, f * m * s * span(r, 0.98, 1.02), d * span(r, 0.6, 1.1), (0.8 / (1 + m * 0.10)) * span(r, 0.5, 1)); thump(y, 240, 95, 0.09, 1.6); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 260)), 'high', 1800), 1.4); return peak(drive(peak(y, 1), 1.7)); }
  const mail = kind === 'mail', n = Math.round((mail ? 170 : 44) * (0.6 + 0.6 * hard)); for (let k = 0; k < n; k++) { const t = (mail ? 0.13 : 0.10) * r() ** 2.2 * (1 + hard) * 0.7, x = tap(r, mail ? 0.07 : 0.16, 0.6), g = span(r, 0.2, 1) * Math.exp(-t * 9), o = at(t); if (mail) { ring(y, x, span(r, 3400, 9800), span(r, 0.006, 0.03), g * 0.5, o); if (k % 3 === 0) ring(y, x, span(r, 1700, 3600), span(r, 0.005, 0.016), g * 0.5, o); } else { const f = span(r, 1300, 3600); ring(y, x, f, span(r, 0.012, 0.045), g, o); ring(y, x, f * span(r, 2.2, 2.9), span(r, 0.006, 0.02), g * 0.6, o); } }
  thump(y, 190, 78, 0.09, mail ? 0.9 : 1.2); add(y, pass(noise(r, 0.05, (t) => Math.exp(-t * 120)), 'band', mail ? 700 : 1100, 0.7), 1.3); return peak(drive(peak(y, 1), 1.6));
}
export type Ground = 'earth' | 'grass' | 'snow' | 'stone' | 'wood' | 'mud' | 'sand';
export function footfall(r: Rng, g: Ground): F {
  const y = buf(0.32), grains = (n: number, lo: number, hi: number, len: number, die: number, a: number, t0 = 0) => { for (let k = 0; k < n; k++) { const s = noise(r, die * 2.2, (t) => Math.exp(-t / die)); pass(s, 'band', 10 ** span(r, Math.log10(lo), Math.log10(hi)), 1.6); add(y, s, a * span(r, 0.3, 1), t0 + len * r()); } };
  if (g === 'stone') { ring(y, tap(r, 0.9), span(r, 170, 230), 0.035, 1.2); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 260)), 'band', 1900, 0.7), 1.6); grains(9, 2500, 6500, 0.10, 0.003, 0.7); thump(y, 130, 80, 0.05, 1); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 200)), 'band', 1300, 0.8), 0.9, span(r, 0.07, 0.1)); }
  else if (g === 'wood') { const x = tap(r, 1.6); for (const f of [92, 148, 231, 347, 520, 810]) ring(y, x, f * span(r, 0.93, 1.07), 0.075, 1); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 190)), 'band', 900, 0.7), 2.6); if (r() < 0.4) splinter(y, r, 0.12, 0.08, 0.6); }
  else if (g === 'snow') { grains(60, 700, 3600, 0.17, 0.004, 1); thump(y, 90, 60, 0.05, 0.5); }
  else if (g === 'mud') { thump(y, 110, 60, 0.07, 0.9); wet(y, r, 0.9, 0.0, 0.16, 16); grains(8, 400, 1500, 0.06, 0.006, 0.7); }
  else if (g === 'grass') { grains(34, 1500, 7000, 0.16, 0.004, 0.45); thump(y, 105, 62, 0.06, 0.9); grains(6, 300, 800, 0.03, 0.01, 0.7); }
  else if (g === 'sand') { grains(70, 900, 5200, 0.14, 0.003, 0.7); thump(y, 100, 60, 0.05, 0.7); }
  else { thump(y, 120, 66, 0.06, 1); grains(12, 260, 1100, 0.05, 0.009, 0.9); grains(22, 1800, 6000, 0.13, 0.0025, 0.5); }
  // The toe comes down after the heel, more or less, and sometimes drags.
  if (r() < 0.75) { const t = span(r, 0.05, 0.13), d = span(r, 0.03, 0.10), drag = g === 'stone' || g === 'wood' ? 2100 : g === 'mud' ? 700 : 2900; add(y, pass(noise(r, d, (q) => Math.sin((Math.PI * q) / d) * (0.5 + r())), 'band', drag * span(r, 0.6, 1.5), 0.8), span(r, 0.15, 1.0), t); thump(y, span(r, 95, 170), 60, 0.04, span(r, 0.1, 0.8), t); }
  return spot(peak(y), r, 0.8);
}
export function hoof(r: Rng, g: Ground): F { const y = buf(0.3), hard = g === 'stone' || g === 'wood', x = tap(r, hard ? 0.5 : 2.2); for (const f of hard ? [340, 610, 980, 1620, 2500] : [110, 175, 260, 390]) ring(y, x, f * span(r, 0.9, 1.1), hard ? 0.03 : 0.05, 1); thump(y, 150, 55, 0.09, hard ? 1 : 1.6); add(y, pass(noise(r, 0.1, (t) => Math.exp(-t * 55)), 'band', hard ? 1500 : 620, 0.6), hard ? 1.6 : 3.6); for (let k = 0; k < 18; k++) { const s = noise(r, 0.01, (t) => Math.exp(-t * 400)); pass(s, 'band', span(r, 900, 4500), 2); add(y, s, span(r, 0.2, 0.8), 0.02 + 0.2 * r()); } return peak(drive(peak(y, 1), 1.5)); }
export function fall(r: Rng, heavy: number): F { const y = buf(0.75); thump(y, 125, 40, 0.2, 1.5); thump(y, 100, 44, 0.14, 0.8, span(r, 0.07, 0.13)); add(y, pass(noise(r, 0.2, (t) => Math.exp(-t * 28)), 'band', 420, 0.5), 4.4); add(y, pass(noise(r, 0.34, (t) => Math.min(1, t * 20) * Math.exp(-t * 11)), 'band', 1900, 0.5), 0.5, 0.03); add(y, harness(r, r() < 0.5 ? 'mail' : 'plates', 0.7), 0.4 * heavy, 0.01); add(y, harness(r, 'plates', 0.4), 0.25 * heavy, span(r, 0.1, 0.18)); return peak(drive(peak(y, 1), 1.6)); }

// ------------------------------------------------------------------ voices
/** Mouth shapes: the first four resonances, how open the lips are, how much throat, how much hiss, and where the hiss sits. */
interface Phone { f: [number, number, number, number]; v: number; h?: number; hf?: number; stop?: boolean; nose?: boolean; roll?: boolean }
const PHONES: Record<string, Phone> = {
  a: { f: [760, 1270, 2550, 3500], v: 1 }, A: { f: [690, 1080, 2500, 3400], v: 1 }, e: { f: [520, 1780, 2550, 3500], v: 1 }, E: { f: [430, 2020, 2650, 3550], v: 1 }, i: { f: [310, 2200, 2900, 3600], v: 0.9 }, o: { f: [500, 880, 2450, 3350], v: 1 }, u: { f: [340, 790, 2300, 3300], v: 0.9 },
  m: { f: [270, 1000, 2200, 3200], v: 0.42, nose: true }, n: { f: [280, 1650, 2500, 3300], v: 0.42, nose: true }, l: { f: [380, 1150, 2600, 3300], v: 0.6 }, r: { f: [440, 1320, 2000, 3200], v: 0.6, roll: true }, y: { f: [300, 2150, 2900, 3600], v: 0.7 }, w: { f: [320, 720, 2200, 3200], v: 0.6 }, v: { f: [330, 1100, 2300, 3200], v: 0.5, h: 0.15, hf: 5000 },
  b: { f: [260, 850, 2200, 3200], v: 0.12, stop: true }, d: { f: [280, 1700, 2600, 3400], v: 0.12, stop: true }, g: { f: [280, 1700, 2200, 3300], v: 0.12, stop: true }, p: { f: [300, 850, 2200, 3200], v: 0, stop: true, h: 0.5, hf: 900 }, t: { f: [300, 1750, 2600, 3400], v: 0, stop: true, h: 0.9, hf: 4200 }, k: { f: [300, 1700, 2100, 3300], v: 0, stop: true, h: 0.8, hf: 1900 },
  s: { f: [320, 1700, 2600, 3400], v: 0, h: 0.8, hf: 6200 }, S: { f: [320, 1800, 2500, 3400], v: 0, h: 0.95, hf: 3000 }, z: { f: [300, 1700, 2600, 3400], v: 0.4, h: 0.4, hf: 6000 }, h: { f: [650, 1300, 2500, 3400], v: 0.05, h: 0.45, hf: 1500 }, x: { f: [450, 1300, 2300, 3300], v: 0, h: 0.8, hf: 1500 }, f: { f: [330, 1100, 2300, 3200], v: 0, h: 0.35, hf: 6500 }, '-': { f: [600, 1250, 2500, 3400], v: 0, h: 0 },
};
/** `say` is a list like 'm60 a180 r70 d40': sounds and how many milliseconds each. `tune` is the pitch along the way, in shares of `base`. `effort` 0 speaks, 1 screams. */
export function voice(r: Rng, say: string, base: number, tune: number[], effort: number, size = 1, breath = 0.1): F {
  const seq = say.split(' ').map((s) => ({ p: PHONES[s[0]], ms: +s.slice(1) })), total = seq.reduce((n, s) => n + s.ms, 0) / 1000, y = buf(total + 0.12), hiss = buf(total + 0.12), N = y.length, B = 48;
  const st = Array.from({ length: 5 }, () => [0, 0]), bw = [70 + 50 * effort, 90 + 50 * effort, 130 + 40 * effort, 190, 260]; let ph = 0, per = 1, shim = 1, odd = 0, seg = 0, t0 = 0, n0 = 0, n1 = 0, h1 = 0, h2 = 0, tilt = 0; const F_ = [600, 1250, 2500, 3400], co: number[][] = [[], [], [], [], []]; let amp = 0, hAmp = 0, hC = [0, 0, 0], drift = 0, burst = 0, last: Phone | null = null, f0 = base;
  for (let i = 0; i < N; i++) {
    const t = i / SR; if (i % B === 0) {
      while (seg < seq.length - 1 && t > t0 + seq[seg].ms / 1000) { t0 += seq[seg].ms / 1000; seg++; } const over = t > total, p = over ? PHONES['-'] : seq[seg].p, nx = seq[Math.min(seq.length - 1, seg + 1)].p, left = t0 + seq[seg].ms / 1000 - t, ahead = !over && left < 0.028 ? 0.5 * (1 - left / 0.028) : 0; if (p !== last) { if (last?.stop) burst = 1; last = p; }
      const k = 1 - Math.exp(-B / SR / 0.020); for (let q = 0; q < 4; q++) { const to = (p.f[q] * (1 - ahead) + nx.f[q] * ahead) * size * (q === 0 ? 1 + 0.22 * effort * (p.v > 0.9 ? 1 : 0) : 1); F_[q] += (to - F_[q]) * k; }
      for (let q = 0; q < 5; q++) { const f = q < 4 ? F_[q] : 4500 * size, R = Math.exp((-Math.PI * bw[q] * (p.nose ? 1.6 : 1)) / SR); co[q] = [2 * R * Math.cos((TAU * f) / SR), -R * R]; }
      const u = Math.min(0.9999, t / total) * (tune.length - 1), a = Math.floor(u); drift += (r() * 2 - 1) * 0.012 - drift * 0.05; f0 = base * (tune[a] + (tune[a + 1] - tune[a]) * (u - a)) * (1 + drift + 0.012 * Math.sin(t * 34));
      const fade = Math.min(1, t / 0.018) * Math.min(1, Math.max(0, (total - t) / Math.min(0.22, total * 0.35))) ** 0.8, roll = p.roll ? 0.45 + 0.55 * Math.sin(t * 165) : 1; amp += (p.v * roll * (over ? 0 : fade) - amp) * (1 - Math.exp(-B / SR / 0.007)); hAmp += ((over ? 0 : (p.h ?? 0) * (p.stop ? 0.1 : 1)) - hAmp) * (1 - Math.exp(-B / SR / 0.008)); burst *= 0.88; { const w = (TAU * Math.min(9000, (p.hf ?? 3000) * size)) / SR, al = Math.sin(w) / 2.4; hC = [al / (1 + al), (-2 * Math.cos(w)) / (1 + al), (1 - al) / (1 + al)]; }
    }
    // The throat: opens slowly, snaps shut, never quite the same twice. A scream presses every second beat.
    ph += (f0 / SR) * per; if (ph >= 1) { ph -= 1; per = 1 + (r() * 2 - 1) * (0.012 + 0.05 * effort * effort); odd ^= 1; shim = 1 + (r() * 2 - 1) * (0.05 + 0.16 * effort) - (odd ? 0.34 * Math.max(0, effort - 0.45) : 0); }
    const open = 0.62 - 0.16 * effort, g = ph < open ? Math.sin((Math.PI * ph) / open) * (1 - 0.35 * Math.cos((Math.PI * ph) / open)) : ph < open + 0.10 ? -(1.5 + 1.8 * effort) * Math.sin((Math.PI * (ph - open)) / 0.10) : 0; tilt += (g - tilt) * (0.35 + 0.6 * effort);
    const w = r() * 2 - 1; let v = tilt * shim * amp + w * (breath + 0.10 * effort) * amp * (ph < open ? 1 : 0.35); for (let q = 0; q < 5; q++) { const c = co[q], s = st[q], o = v * (1 - c[0] - c[1]) + c[0] * s[0] + c[1] * s[1]; s[1] = s[0]; s[0] = o; v = q < 4 ? o : v * 0.4 + o * 0.6; } y[i] = v;
    const e = w * (hAmp + burst * 0.9), o = hC[0] * (e - n1) - hC[1] * h1 - hC[2] * h2; n1 = n0; n0 = e; h2 = h1; h1 = o; hiss[i] = o;
  }
  // Lips throw the high part forward. Then the strain.
  let q = 0; for (let i = 0; i < N; i++) { const v = y[i]; y[i] = v - 0.88 * q; q = v; } peak(y, 1); add(y, peak(hiss, 1), 0.28); return peak(drive(y, 1 + 2.4 * effort));
}
/** What is shouted, by people. Middle Persian as the books give it (mard o mard, man against man, was the cry before a duel), camp Latin, and plain Arabic. */
export const SHOUTS: Record<string, string[]> = {
  persian: ['m70 a190 r80 d50 -20 o110 -20 m70 a210 r90 d60 -60', 'z70 a150 n120 -40', 'p60 E260 S150 -30', 'E140 r70 A280 n150 -40', 'h60 A110 n60 -20 h50 A260 n90 -40', 'm60 a110 r60 d40 A220 n120 -30'],
  roman: ['p60 e110 r60 k60 u90 t50 e190 -40', 'm60 o170 v60 e210 t60 -30', 'k60 o70 n60 t40 r50 a230 -40', 'n60 o90 b50 i80 s70 k50 u130 m90 -40'],
  arab: ['s90 a90 b50 r60 A120 n110 -40', 'k60 a80 r90 r60 u150 -40', 'y60 A260 -20 b40 a90 n60 i150 -40', 'h60 a120 y50 y50 A260 -40'],
};
const pick = <T>(r: Rng, l: T[]): T => l[Math.floor(r() * l.length)];
export const cries = {
  effort: (r: Rng, b: number) => voice(r, pick(r, ['h30 a110 -50', 'h40 u90 h60 -30', 'e60 a90 h50 -30', 'h30 A150 h40 -30', 'n50 g30 a110 -40', 'h60 e80 -30', 'm50 h40 a90 h50 -30', 'h30 o130 h60 -30']), b * span(r, 0.95, 1.07), [1.25, 1.5, 1.05], 0.55, 1, 0.3),
  pain: (r: Rng, b: number) => voice(r, pick(r, ['a160 a120 h70 -40', 'A120 h40 a150 h60 -40', 'e90 a170 h60 -40', 'o70 a160 h80 -30', 'h40 A210 h90 -30', 'n60 g30 A140 h70 -30', 'u80 h50 e130 h80 -40', 'E130 -30 a90 h60 -30', 'm80 A170 a80 h70 -40', 'A90 -20 A130 h110 -30', 'h30 i110 a130 h60 -30']), b * span(r, 0.93, 1.09), pick(r, [[1.7, 2.3, 1.9, 1.2], [2.2, 2.0, 1.5, 1.1], [1.3, 1.9, 2.5, 1.7], [1.9, 1.5, 1.8, 1.2]]), span(r, 0.7, 1), 1.03, 0.2),
  scream: (r: Rng, b: number) => voice(r, pick(r, ['a240 A360 a260 h140 -50', 'A180 a420 o180 h160 -50', 'e120 a500 a200 h120 -50', 'A300 -40 h60 A340 a160 h150 -40', 'o90 A620 h170 -50', 'i80 e160 A420 a180 h140 -40', 'A140 h40 A180 h40 A330 h170 -40']), b * span(r, 0.94, 1.08), pick(r, [[1.8, 2.7, 2.9, 2.5, 2.1, 1.4], [2.6, 3.0, 2.6, 2.2, 1.7, 1.3], [1.6, 2.1, 2.8, 3.1, 2.6, 1.6]]), 1, 1.06, 0.22),
  death: (r: Rng, b: number) => voice(r, pick(r, ['a200 o420 u260 h380 -90', 'h100 o520 o300 h420 -90', 'a160 h60 o360 h100 u240 h360 -60', 'A170 a260 h180 -60 h90 u200 h420 -60', 'h70 e180 o300 h500 -80', 'o140 -50 o220 h120 -40 h60 u180 h380 -60']), b, [1.4, 1.25, 0.95, 0.72, 0.6], 0.35, 0.98, 0.5),
  roar: (r: Rng, b: number) => voice(r, ['h40 a500 A700 a300 h80 -40', 'h40 e300 a900 h90 -40', 'o300 A800 a200 h80 -40'][Math.floor(r() * 3)], b, [1.5, 2.2, 2.3, 2.1, 1.6], 0.85, 1.02, 0.18),
};
/** Drowning in one's own blood. */
export function gurgle(r: Rng): F { const y = buf(1.5); add(y, cries.death(r, 95), 0.5); wet(y, r, 2.4, 0.05, 1.3, 130); return peak(drive(peak(y, 1), 1.5)); }

// ------------------------------------------------------------------ beasts, bows, fire and water
/** A big animal's throat: folds that flap at `f0(t)`, rough when pressed, in a long head whose resonances are `f`. Several ways of vibrating at once is what makes it wild. */
function bray(r: Rng, len: number, f0: (t: number) => number, f: [number, number, number][], press: (t: number) => number, breath: number, loud: (t: number) => number): F {
  const y = buf(len), n = noise(r, len); let ph = 0, sub = 0, jit = 1, sh = 1, slow = 0; for (let i = 0; i < y.length; i++) { const t = i / SR, k = press(t); slow += (r() * 2 - 1) * 0.004 - slow * 0.002; ph += (f0(t) * jit * (1 + slow)) / SR; if (ph >= 1) { ph -= 1; sub ^= 1; jit = 1 + (r() * 2 - 1) * 0.10 * k * k; sh = 1 - (sub ? 0.55 * k : 0) + (r() * 2 - 1) * 0.35 * k; }
    const o = 0.55 - 0.2 * k, g = ph < o ? Math.sin((Math.PI * ph) / o) : ph < o + 0.12 ? -(1.2 + 2 * k) * Math.sin((Math.PI * (ph - o)) / 0.12) : 0; y[i] = (g * sh + n[i] * breath * (0.4 + ph)) * loud(t); }
  const out = buf(len); for (const [h, q, g] of f) { const b = pass(y.slice(), 'band', h, q); add(out, b, g); } add(out, pass(y, 'low', 500, 0.7), 0.35); return out;
}
export function neigh(r: Rng): F {
  const len = span(r, 1.15, 1.7), top = span(r, 860, 1120), shake = span(r, 9, 12), y = bray(r, len, (t) => { const u = t / len, w = Math.sin(TAU * shake * t * (1 - 0.18 * u)); return top * (u < 0.1 ? 0.55 + 4.5 * u : 1.0 - 0.62 * ((u - 0.1) / 0.9) ** 1.25) * (1 + 0.085 * w * Math.min(1, u * 5)); }, [[900, 2.4, 1], [1750, 3, 0.9], [2900, 3.5, 0.7], [4300, 4, 0.35]], (t) => 0.35 + 0.65 * (t / len) ** 1.5, 0.22, (t) => Math.min(1, t / 0.05) * (0.62 + 0.38 * Math.sin(TAU * shake * t - 1)) * Math.min(1, ((len - t) / len) * 2.2) ** 1.2);
  const z = buf(len + 0.45); add(z, y); add(z, snort(r), 0.22 * (r() < 0.6 ? 1 : 0), len - 0.08); return peak(drive(peak(z, 1), 1.7));
}
/** Air through big soft nostrils, which flutter. */
export function snort(r: Rng): F { const len = span(r, 0.42, 0.62), fl = span(r, 21, 30), y = noise(r, len, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 4.6) * (0.35 + 0.65 * Math.max(0, Math.sin(TAU * fl * t * (1 - 0.3 * t))) ** 0.6)), a = pass(y.slice(), 'band', 620, 0.9), b = pass(y.slice(), 'band', 1900, 1.1); pass(y, 'low', 260); add(y, a, 1.5); add(y, b, 0.6); return peak(drive(peak(y, 1), 1.4)); }
export function trumpet(r: Rng): F {
  const len = span(r, 1.5, 2.3), base = span(r, 300, 390), crack = span(r, 0.35, 0.6), y = bray(r, len, (t) => { const u = t / len; return base * (u < 0.09 ? 0.6 + 6.6 * u : 1.2 + 0.22 * Math.sin(Math.PI * u)) * (u > crack ? 1.32 : 1) * (1 - 0.45 * Math.max(0, u - 0.82) / 0.18) * (1 + 0.018 * Math.sin(TAU * 27 * t)); }, [[420, 2, 0.7], [980, 2.4, 1], [1750, 2.6, 1.0], [2900, 3, 0.75], [4400, 3, 0.4]], (t) => 0.7 + 0.3 * Math.sin(t * 9), 0.3, (t) => Math.min(1, t / 0.06) * Math.min(1, (len - t) / 0.3) * (0.85 + 0.15 * Math.sin(TAU * 7 * t)));
  const z = buf(len + 0.6); add(z, y); let ph = 0; for (let i = 0; i < z.length; i++) { const s = i / SR; ph += (TAU * (31 + 4 * Math.sin(s * 5))) / SR; z[i] += 0.5 * (Math.sin(ph) + 0.6 * Math.sin(2 * ph) + 0.4 * Math.sin(3 * ph)) * Math.min(1, s * 5) * Math.max(0, 1 - s / (len + 0.55)); } return peak(drive(peak(z, 1), 2.2));
}
/** Horn, wood and sinew: two limbs stopping dead against the string, the string humming, and the arrow gone. */
export function twang(r: Rng): F { const y = buf(0.5), x = tap(r, 0.30, 0.6), f = span(r, 118, 146); for (let k = 1; k < 16; k++) ring(y, x, f * k * (1 + 0.0009 * k * k), 0.20 / k ** 0.45, (Math.sin(k * 0.46) + 0.12) / k ** 0.55); for (const [h, d, g] of [[88, 0.07, 1.6], [236, 0.045, 1.3], [518, 0.03, 0.9], [1130, 0.018, 0.7]]) ring(y, x, h * span(r, 0.93, 1.07), d, g); thump(y, 170, 74, 0.06, 0.35); add(y, pass(noise(r, 0.02, (t) => Math.exp(-t * 260)), 'high', 1500), 3.2); add(y, pass(noise(r, 0.3, (t) => Math.min(1, t * 90) * Math.exp(-t * 13)), 'band', (t) => 3300 - 5200 * t, 1.0), 2.6, 0.008); return peak(drive(peak(y, 1), 1.5)); }
/** An arrow going home, and its tail shaking. */
export function stuck(r: Rng): F { const y = buf(0.55), x = chatter(r, 2, 0.002, 0.25); for (const [f, d, g] of [[205, 0.05, 1.2], [440, 0.035, 1.1], [910, 0.022, 0.9], [1740, 0.012, 0.6]]) ring(y, x, f * span(r, 0.9, 1.1), d, g); thump(y, 210, 82, 0.05, 0.6); add(y, pass(noise(r, 0.03, (t) => Math.exp(-t * 190)), 'band', 2100, 0.6), 4.2); const w = span(r, 26, 38), hum = noise(r, 0.42, (t) => Math.exp(-t * 10) * Math.max(0, Math.sin(TAU * w * t)) ** 3); pass(hum, 'band', span(r, 420, 640), 2.4); add(y, hum, 7, 0.012); return peak(drive(peak(y, 1), 1.6)); }
/** Sticking and slipping: rope, leather, a bow being bent. */
export function creak(r: Rng): F { const y = buf(0.95); let t = 0.02, gap = 0.030; const f = span(r, 380, 560); while (t < 0.82) { const x = tap(r, 0.22, 0.8), s = buf(0.07), up = 1 + 0.5 * t; for (const [m, d] of [[1, 0.03], [1.71, 0.022], [2.63, 0.016], [4.1, 0.010]]) ring(s, x, f * m * up * span(r, 0.97, 1.03), d, 1 / m); add(y, s, span(r, 0.25, 1) * (0.4 + 0.6 * t), t); t += gap * span(r, 0.4, 1.7); gap = Math.max(0.011, gap * 0.985); } return peak(y); }
/** Naphtha catching: the air is pulled in, then thrown out. */
export function blaze(r: Rng): F { const len = 2.6, y = noise(r, len, (t) => Math.min(1, t / 0.09) * (t < 0.16 ? 1.2 : 0.95 * Math.exp(-(t - 0.16) * 1.7))), a = pass(y.slice(), 'band', (t) => 240 + 1500 * Math.exp(-((t - 0.13) ** 2) / 0.018) + 380 * Math.exp(-t * 1.4), 0.6), b = pass(y.slice(), 'low', (t) => 70 + 170 * Math.exp(-t * 1.8), 0.9); let g = 1, to = 1; for (let i = 0; i < a.length; i++) { if (i % 1100 === 0) to = span(r, 0.35, 1.25); g += (to - g) * 0.0022; a[i] *= g; b[i] *= 0.6 + 0.4 * g; } const o = buf(len); add(o, a, 1.6); add(o, b, 2.6); thump(o, 95, 34, 0.42, 1.0, 0.05); for (let k = 0; k < 90; k++) { const s = buf(0.03), c = 0.15 + (len - 0.3) * r() ** 1.4; ring(s, tap(r, 0.14, 0.9), span(r, 900, 5200), span(r, 0.003, 0.014), 1); add(o, s, 0.5 * r() ** 2.4 * Math.exp(-c * 0.7), c); } return peak(drive(peak(o, 1), 1.8)); }
/** Tons of flesh or timber hitting the ground, and what was on it coming down after. */
export function crash(r: Rng): F { const y = buf(1.9); thump(y, 92, 27, 0.55, 2.0); thump(y, 130, 40, 0.24, 1.2, 0.05); add(y, pass(noise(r, 0.9, (t) => Math.min(1, t * 160) * Math.exp(-t * 6.5)), 'low', 340, 0.7), 5.0); add(y, pass(noise(r, 0.35, (t) => Math.exp(-t * 17)), 'band', 1100, 0.6), 2.2); for (let k = 0; k < 7; k++) splinter(y, r, span(r, 0.5, 1.5) * Math.exp(-k * 0.2), 0.01 + 0.09 * k * span(r, 0.6, 1.3), span(r, 0.35, 0.8)); for (let k = 0; k < 5; k++) add(y, board(r, 0.6, r() < 0.5), span(r, 0.18, 0.5), 0.14 + r() * 0.8); for (let k = 0; k < 60; k++) { const s = noise(r, 0.03, (t) => Math.exp(-t * 170)); pass(s, 'band', span(r, 400, 2600), 2); add(y, s, span(r, 0.2, 1.1), 0.2 + 1.4 * r() ** 1.3); } return peak(drive(peak(y, 1), 2)); }
/** A stone coming: it tumbles, and the pitch sinks as it passes over. Two seconds long, played to fit. */
export function falling(r: Rng): F { const len = 2, sp = span(r, 13, 17), y = noise(r, len), z = noise(r, len), up = (t: number) => (t / len) ** 2.6; for (let i = 0; i < y.length; i++) { const t = i / SR, w = 0.6 + 0.4 * Math.sin(TAU * sp * t); y[i] *= up(t) * w; z[i] *= up(t); } pass(y, 'band', (t) => 1250 - 780 * (t / len) ** 3, 7); pass(z, 'band', (t) => 520 - 250 * (t / len) ** 3, 1); const o = buf(len); add(o, y, 2.2); add(o, z, 1.4); return peak(o); }
/** A man in harness going into a river. */
export function splash(r: Rng): F { const y = buf(1.8); thump(y, 150, 48, 0.18, 1.5); add(y, pass(noise(r, 0.3, (t) => Math.min(1, t * 90) * Math.exp(-t * 15)), 'band', 700, 0.5), 3.4); add(y, pass(noise(r, 0.9, (t) => Math.min(1, t * 9) * Math.exp(-t * 5)), 'band', (t) => 3000 - 1900 * t, 0.6), 1.8, 0.05); for (let k = 0; k < 46; k++) { const f = 10 ** span(r, 2.45, 3.2), d = span(r, 0.015, 0.06), s = buf(d); let ph = 0; for (let i = 0; i < s.length; i++) { const u = i / s.length; ph += (TAU * f * (1 + 0.55 * u * u)) / SR; s[i] = Math.sin(ph) * Math.sin(Math.PI * u) * (1 - u * 0.5); } add(y, s, span(r, 0.08, 0.5), 0.12 + 1.5 * r() ** 1.5); } return peak(drive(peak(y, 1), 1.5)); }
/** Heavy paper turned over. */
export function leaf(r: Rng): F { const y = buf(0.5); let c = 0; const s = noise(r, 0.42, (t) => { if (r() < 0.004) c = span(r, 0.4, 1); c *= 0.9965; return (0.35 + c) * Math.sin((Math.PI * t) / 0.42) ** 0.8; }); add(y, pass(s.slice(), 'band', (t) => 1100 + 5200 * t, 0.8), 1.6); add(y, pass(s, 'band', 620, 1), 0.5); add(y, pass(noise(r, 0.06, (t) => Math.exp(-t * 70)), 'band', 1500, 0.6), 1.3, 0.38); return peak(y, 0.8); }
/** Skirts and sleeves in a hurry. */
export function cloth(r: Rng): F { const len = span(r, 0.16, 0.26), y = noise(r, len, (t) => Math.sin((Math.PI * t) / len) ** 1.4); const a = pass(y.slice(), 'band', (t) => 900 + 2600 * Math.sin((Math.PI * t) / len), 0.7); pass(y, 'low', 420); add(a, y, 0.9); return peak(a, 0.8); }
/** A tired man: in through the mouth, out with a little voice in it. */
export function pant(r: Rng, out: boolean): F { return out ? voice(r, 'h70 A40 h210 -50', 92, [1.2, 1.0, 0.85], 0.05, 1, 1.4) : voice(r, 'x40 h230 -40', 90, [1, 1], 0, 1.12, 1.2); }

// ------------------------------------------------------------------ long sounds, made to go round without a seam
const loopAdd = (y: F, x: F, g: number, o: number, rate = 1) => { const n = Math.floor(x.length / rate) - 1; for (let i = 0; i < n; i++) { const u = i * rate, k = Math.floor(u), f = u - k; y[(o + i) % y.length] += g * (x[k] * (1 - f) + x[k + 1] * f); } };
const seam = (x: F, s = 0.6) => { const n = at(s), y = x.slice(0, x.length - n); for (let i = 0; i < n; i++) { const k = i / n; y[i] = x[i] * Math.sqrt(k) + x[x.length - n + i] * Math.sqrt(1 - k); } return y; };
/** Hundreds of men shouting, near and far, and iron among them. Two sides, so that it stands around you. */
export function* host(r: Rng, len = 9): Generator<void, [F, F]> {
  const L = buf(len), R = buf(len), men = [] as F[], iron = Array.from({ length: 5 }, (_, k) => (k < 3 ? steel(r, 0.7, k === 2) : board(r, 0.8, true)));
  for (let k = 0; k < 8; k++) { men.push(cries.roar(r, span(r, 95, 140))); yield; } for (const s of ['persian', 'roman', 'arab'].flatMap((k) => SHOUTS[k].slice(0, 3))) { men.push(voice(r, s, span(r, 110, 140), [1.6, 2.1, 1.9, 1.5], 0.8)); yield; }
  for (let k = 0; k < 330; k++) { if (k % 8 === 0) yield; const far = r(), g = 0.10 + 0.9 * (1 - far) ** 4, p = r(), o = Math.floor(r() * L.length), v = men[Math.floor(r() * men.length)], q = span(r, 0.8, 1.22); loopAdd(L, v, g * Math.cos(p * 1.57), o, q); loopAdd(R, v, g * Math.sin(p * 1.57), o + Math.floor(span(r, 0, 60)), q); }
  for (let k = 0; k < 150; k++) { if (k % 12 === 0) yield; const g = 0.12 + 0.5 * r() ** 5, p = r(), o = Math.floor(r() * L.length), v = iron[Math.floor(r() * iron.length)], q = span(r, 0.75, 1.3); loopAdd(L, v, g * Math.cos(p * 1.57), o, q); loopAdd(R, v, g * Math.sin(p * 1.57), o, q); }
  return [peak(L, 0.8), peak(R, 0.8)];
}
/** Feet and harness of many men moving together, a little out of step. */
export function tramp(r: Rng, len = 5): F { const y = buf(len), beat = len / 10, feet = Array.from({ length: 6 }, () => footfall(r, 'earth')), rattle = Array.from({ length: 4 }, () => harness(r, r() < 0.5 ? 'mail' : 'plates', 0.3)); for (let b = 0; b < 10; b++) for (let k = 0; k < 34; k++) { const o = Math.floor(((b + 0.5) * beat + (r() + r() - 1) * 0.09 + len) * SR) % y.length; loopAdd(y, feet[k % 6], span(r, 0.2, 1), o, span(r, 0.75, 1.15)); if (k % 6 === 0) loopAdd(y, rattle[k % 4], 0.22, o, span(r, 0.8, 1.2)); } return peak(y, 0.8); }
export function river(r: Rng, len = 7): F { const y = noise(r, len), z = noise(r, len); let a = 0; for (let i = 0; i < y.length; i++) { a += (r() * 2 - 1) * 0.004 - a * 0.0004; y[i] *= 0.8 + a * 6; } pass(y, 'band', (t) => 520 + 130 * Math.sin(t * 2.1) + 90 * Math.sin(t * 5.3), 0.45); pass(z, 'low', 240); add(y, z, 1.1); for (let k = 0; k < 700; k++) { const f = 10 ** span(r, 2.6, 3.25), d = span(r, 0.02, 0.06), o = at(r() * (len - 0.1)); let ph = 0; for (let i = 0; i < at(d); i++) { const u = i / at(d); ph += (TAU * f * (1 + 0.35 * u)) / SR; y[o + i] += 0.045 * Math.sin(ph) * Math.sin(Math.PI * u) * r(); } } return peak(seam(y), 0.8); }
export function gale(r: Rng, len = 9): F { const y = noise(r, len), z = noise(r, len); let g = 0.5, to = 0.5; for (let i = 0; i < y.length; i++) { if (i % 9000 === 0) to = span(r, 0.2, 1); g += (to - g) * 0.00006; y[i] *= g; z[i] *= g * g; } pass(y, 'low', (t) => 300 + 150 * Math.sin(t * 0.9), 0.6); pass(z, 'band', (t) => 640 + 160 * Math.sin(t * 1.3) + 90 * Math.sin(t * 3.1), 5); add(y, z, 1.4); return peak(seam(y, 1), 0.8); }
export function hearth(r: Rng, len = 6): F { const y = noise(r, len); let g = 0.6, to = 0.6; for (let i = 0; i < y.length; i++) { if (i % 1500 === 0) to = span(r, 0.35, 1); g += (to - g) * 0.0007; y[i] *= g; } pass(y, 'low', 260, 0.7); for (let k = 0; k < 160; k++) { const s = buf(0.03); ring(s, tap(r, 0.12, 0.9), span(r, 900, 4200), span(r, 0.003, 0.02), 1); add(y, s, 0.6 * r() ** 3, r() * (len - 0.05)); } return peak(seam(y), 0.8); }
/** What lives there: crickets by night, small birds by day, a kite over the plain. */
export function creatures(r: Rng, kind: 'night' | 'birds' | 'kite', len = 11): [F, F] {
  const L = buf(len), R = buf(len), put = (s: F, g: number, p: number, t: number) => { loopAdd(L, s, g * Math.cos(p * 1.57), at(t)); loopAdd(R, s, g * Math.sin(p * 1.57), at(t)); };
  const chirp = (f: number[], d: number, trill = 0) => { const s = buf(d); let ph = 0; for (let i = 0; i < s.length; i++) { const u = i / s.length, q = u * (f.length - 1), k = Math.floor(q); ph += (TAU * (f[k] + (f[Math.min(f.length - 1, k + 1)] - f[k]) * (q - k)) * (1 + trill * Math.sin((TAU * 28 * i) / SR))) / SR; s[i] = (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * Math.sin(Math.PI * u) ** 0.7; } return s; };
  if (kind === 'night') for (let c = 0; c < 6; c++) { const f = span(r, 4100, 5100), p = r(), g = span(r, 0.1, 0.5), gap = span(r, 0.55, 1.0), n = Math.round(len / gap); for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) put(chirp([f, f * 0.99], 0.022), g, p, (k * len) / n + j * 0.034 + span(r, 0, 0.02)); } else if (kind === 'birds') for (let k = 0; k < 16; k++) { const p = r(), f = span(r, 2300, 4600), g = span(r, 0.08, 0.5), t = r() * len, song = Array.from({ length: 2 + Math.floor(r() * 5) }, () => span(r, 0.75, 1.3)); song.forEach((m, j) => put(chirp([f * m, f * m * span(r, 0.8, 1.25), f * m * 0.95], span(r, 0.05, 0.16), r() < 0.3 ? 0.06 : 0), g, p, t + j * 0.19)); } else { const f = span(r, 0.85, 1.12), n = r() < 0.4 ? 2 : 1; for (let k = 0; k < n; k++) put(chirp([2400 * f, 2850 * f * span(r, 0.95, 1.05), 2500 * f, 1900 * f * span(r, 0.85, 1.1)], len * span(r, 0.4, 0.55) / n, span(r, 0.02, 0.07)), 0.4 / (1 + k), 0.5, 0.02 + (k * len) / 2.2); } return [peak(L, 0.6), peak(R, 0.6)];
}

// ------------------------------------------------------------------ instruments
/** A skin over a bowl or a hoop: the round modes of a stretched skin, and the hand or stick that struck it. */
export function drum(r: Rng, f: number, die: number, stick: number, rings = 0): F { const y = buf(die * 1.2 + 0.1), x = tap(r, stick, 0.25); [1, 1.593, 2.135, 2.295, 2.653, 2.917, 3.155, 3.5, 3.6, 4.06, 4.83].forEach((m, i) => ring(y, x, f * m * span(r, 0.99, 1.01), die / (1 + i * 0.42), (1 + (f < 120 ? i * 0.35 : 0)) / (1 + i * 0.35))); thump(y, f * 3.2, f, die * 0.3, 1.0); add(y, pass(noise(r, 0.05, (t) => Math.exp(-t * 190)), 'band', 1500 / stick ** 0.6, 0.6), f < 120 ? 4.5 : 1.2); for (let k = 0; k < rings; k++) ring(y, tap(r, 0.08), span(r, 3200, 8800), span(r, 0.04, 0.16), 0.10 * r(), at(0.05 * r() ** 2)); return peak(drive(peak(y, 1), f < 120 ? 3.2 : 1.5)); }
/** A long bronze horn at 110 Hz: the louder it is blown the brighter it gets. */
export function karnay(r: Rng, len: number): F { const y = buf(len), ph = new Float64Array(16); for (let i = 0; i < y.length; i++) { const t = i / SR, b = Math.min(1, t / 0.16) * Math.min(1, (len - t) / 0.35) * (0.86 + 0.14 * Math.sin(t * 5.2)), f = 110 * (1 - 0.07 * Math.exp(-t * 17) + 0.0022 * Math.sin(t * 33) + 0.0015 * Math.sin(t * 71)); let v = 0; for (let h = 1; h < 16; h++) { ph[h] += (TAU * f * h) / SR; v += Math.sin(ph[h]) * b ** (1 + h * 0.30) / (1 + 0.32 * (h - 1)) * (h === 2 || h === 3 ? 1.3 : 1); } y[i] = v; } add(y, pass(noise(r, 0.2, (t) => Math.exp(-t * 26)), 'band', 700, 1), 0.7); return peak(drive(peak(y, 1), 1.6)); }

// ------------------------------------------------------------------ the bank
export interface Take { l: F; r?: F }
type Recipe = (r: Rng, k: number) => F | [F, F] | Generator<void, [F, F]>;
/** Everything that is made ready before a fight, how many takes of each, most needed first. */
export const BANK: Record<string, [number, Recipe]> = {
  steel1: [4, (r) => steel(r, 0.3, false)], steel2: [9, (r) => steel(r, span(r, 0.75, 1), false)], broad: [5, (r) => ware(r, 'broad', span(r, 0.4, 1))], small: [4, (r) => ware(r, 'small', span(r, 0.3, 0.9))], axe: [5, (r) => ware(r, 'axe', span(r, 0.4, 1))], haft: [6, (r) => ware(r, 'haft', span(r, 0.3, 1))], maul: [4, (r) => steel(r, 0.9, true)], slide: [4, (r) => steel(r, 0.5, false, true)], board: [7, (r) => board(r, 0.6, false)], boards: [6, (r) => board(r, 0.95, true)], mail: [6, (r) => harness(r, 'mail', 0.8)], plates: [6, (r) => harness(r, 'plates', 0.8)], helmet: [5, (r) => harness(r, 'helmet', 0.8)],
  cut: [6, (r) => spot(flesh(r, span(r, 0.3, 0.65), false), r, 0.7)], deep: [6, (r) => spot(flesh(r, span(r, 0.8, 1), false), r, 0.6)], stab: [6, (r) => spot(stab(r), r, 0.6)], blow: [6, (r) => spot(flesh(r, span(r, 0.3, 0.65), true), r, 0.9)], crush: [5, (r) => spot(flesh(r, span(r, 0.8, 1), true), r, 0.7)], bone: [8, (r) => bone(r, false)], skull: [7, (r) => bone(r, true)], sever: [6, (r) => spot(sever(r), r, 0.5)], fall: [7, (r) => spot(fall(r, span(r, 0.4, 1.6)), r, 0.9)],
  twang: [4, (r) => twang(r)], stuck: [4, (r) => stuck(r)], pant: [4, (r) => pant(r, true)], gasp: [4, (r) => pant(r, false)], cloth: [4, (r) => cloth(r)], leaf: [3, (r) => leaf(r)],
  effort: [10, (r, k) => cries.effort(r, 96 + k * 5)], pain: [14, (r, k) => cries.pain(r, 98 + k * 5)], scream: [10, (r, k) => cries.scream(r, 98 + k * 7)], death: [8, (r, k) => cries.death(r, 92 + k * 6)], roar: [4, (r, k) => cries.roar(r, 100 + k * 9)], gurgle: [3, (r) => gurgle(r)],
  neigh: [6, (r) => neigh(r)], snort: [3, (r) => snort(r)], trumpet: [4, (r) => trumpet(r)], creak: [3, (r) => creak(r)], blaze: [3, (r) => blaze(r)], crash: [3, (r) => crash(r)], falling: [2, (r) => falling(r)], splash: [3, (r) => splash(r)],
  persian: [6, (r, k) => voice(r, SHOUTS.persian[k], 112 + k * 5, [1.5, 2.0, 1.9, 1.7], 0.75)], roman: [4, (r, k) => voice(r, SHOUTS.roman[k], 108 + k * 7, [1.5, 1.9, 1.8, 1.4], 0.75)], arab: [4, (r, k) => voice(r, SHOUTS.arab[k], 114 + k * 6, [1.6, 2.1, 1.8, 1.6], 0.75)],
  ...Object.fromEntries((['earth', 'grass', 'snow', 'stone', 'wood', 'mud', 'sand'] as Ground[]).map((g) => ['step_' + g, [8, (r: Rng) => footfall(r, g)] as [number, Recipe]])), ...Object.fromEntries((['earth', 'stone', 'wood'] as Ground[]).map((g) => ['hoof_' + g, [4, (r: Rng) => hoof(r, g)] as [number, Recipe]])),
  kettle: [5, (r) => drum(r, 54, 0.9, 3.2)], dum: [5, (r) => drum(r, 84, 0.42, 1.8, 10)], tek: [6, (r) => drum(r, 310, 0.08, 0.5, 26)], karnay: [2, (r, k) => karnay(r, k ? 1.1 : 2.6)],
  wind: [1, (r) => gale(r)], fire: [1, (r) => hearth(r)], river: [1, (r) => river(r)], night: [1, (r) => creatures(r, 'night')], birds: [1, (r) => creatures(r, 'birds')], kite: [4, (r) => creatures(r, 'kite', span(r, 1.3, 2.4))], host: [1, (r) => host(r)], tramp: [1, (r) => tramp(r)],
};
/** Every launch of the game makes its bank afresh. Tools leave this alone, so that what they measure can be measured again. */
let luck = 7; export const reroll = () => { luck = 1 + Math.floor(Math.random() * 99991); };
/** Works one sound out, stopping for breath where a recipe is long. */
export function* making(name: string, k: number): Generator<void, Take> { let h = luck; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 100003; let o = BANK[name][1](makeRng(h * 17 + k * 101 + 3), k); if (!(o instanceof Float32Array) && !Array.isArray(o)) o = yield* o; return Array.isArray(o) ? { l: o[0], r: o[1] } : { l: o }; }
export function make(name: string, k: number): Take { const g = making(name, k); for (;;) { const s = g.next(); if (s.done) return s.value; } }
