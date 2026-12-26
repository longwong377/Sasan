// The weather: wind that comes in gusts, the shadows of clouds crossing the land, mist and dust that drift and
// catch the light, rain, wet ground, lightning. One set of numbers, read by every surface and by the finish, so
// that a gust bends the grass, lifts the sand and drives the rain at the same moment.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, diffuseContribution, dot, exp, float, instancedBufferAttribute, max, metalness, mix, normalWorld, pow, positionGeometry, positionWorld, property, roughness, smoothstep, step, texture as tex, time, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { gloom } from './air';
import type { PlaceId, Sky } from './place';

type T3 = [number, number, number];
export interface Mood {
  /** How dark the shadows of clouds are, 0..1, and how much of the land lies under them. */ clouds: number; cover: number;
  /** Mist or dust in the low air: how thick, how high it lies, and its own colour. */ mist: number; lie: number; hue: T3;
  /** Metres a second. */ wind: number; /** Sand or snow running along the ground. */ sand: number;
  rain: number; /** Lightning. */ storm: number; /** What blows about. */ litter: number; leaf: T3; /** Carrion birds. */ birds: number; /** Smoke on the skyline. */ pyres: number;
  /** How the finished picture leans. */ contrast: number; rich: number; low: T3; high: T3; bloom: number;
}
const PLAIN: Mood = { clouds: 0.45, cover: 0.45, mist: 0.010, lie: 2.2, hue: [1, 1, 1], wind: 3, sand: 0, rain: 0, storm: 0, litter: 0, leaf: [0.30, 0.20, 0.07], birds: 0, pyres: 0, contrast: 1.30, rich: 1.24, low: [0.93, 0.98, 1.07], high: [1.04, 1, 0.94], bloom: 1 };
/** Every place has a temper of its own. */
const PLACE: Partial<Record<PlaceId, Partial<Mood>>> = {
  valley: { clouds: 0.78, cover: 0.34, wind: 6, mist: 0.0018, lie: 1.5, birds: 0.6, contrast: 1.45, rich: 1.18, low: [0.88, 0.98, 1.10], high: [1.06, 1.0, 0.90] },
  ctesiphon: { contrast: 1.24, clouds: 0.45, cover: 0.4, wind: 4, mist: 0.010, sand: 0.15, birds: 0.8, low: [0.94, 0.97, 1.07], high: [1.07, 1.0, 0.90] },
  tombs: { contrast: 1.26, clouds: 0.6, cover: 0.48, wind: 5, mist: 0.008, sand: 0.25, birds: 0.9, low: [0.92, 0.97, 1.08], high: [1.07, 1.0, 0.90] },
  grotto: { contrast: 1.2, clouds: 0.5, cover: 0.45, wind: 2.5, mist: 0.014, lie: 1.6, litter: 0.7, leaf: [0.42, 0.34, 0.08], birds: 0.4, low: [0.90, 0.99, 1.08], high: [1.06, 1.0, 0.91] },
  lake: { contrast: 1.3, clouds: 0.65, cover: 0.42, wind: 6, mist: 0.010, lie: 1.2, birds: 0.7, low: [0.90, 0.98, 1.10], high: [1.08, 1.0, 0.89] },
  church: { clouds: 0, mist: 0.012, lie: 14, wind: 0.4, low: [0.94, 0.96, 1.04], high: [1.06, 1.0, 0.9], bloom: 1.25 }, gor: { contrast: 1.2, clouds: 0.45, cover: 0.4, wind: 4, mist: 0.01, birds: 1, low: [0.92, 0.96, 1.08], high: [1.07, 1.0, 0.91] }, cave: { clouds: 0.4, cover: 0.4, mist: 0.014, lie: 5, wind: 1.4, low: [0.9, 0.95, 1.08], high: [1.08, 1.0, 0.88], bloom: 1.15 },
  polis: { contrast: 1.22, clouds: 0.5, cover: 0.45, wind: 4, mist: 0.012, birds: 1, low: [0.92, 0.97, 1.09], high: [1.07, 1.0, 0.91] },
  shore: { contrast: 1.2, clouds: 0.5, mist: 0.030, lie: 1.6, wind: 3, birds: 0.5, low: [0.92, 1.0, 1.05], high: [1.06, 1.0, 0.90] },
  gate: { contrast: 1.22, clouds: 0.6, cover: 0.48, wind: 6, mist: 0.014, sand: 0.35, birds: 1, pyres: 1, low: [0.94, 0.97, 1.07], high: [1.07, 1.0, 0.90] },
  rampart: { contrast: 1.24, clouds: 0.6, cover: 0.46, wind: 8, mist: 0.008, sand: 0.15, birds: 1, pyres: 1, low: [0.92, 0.97, 1.08], high: [1.08, 1.0, 0.89] },
  dara: { contrast: 1.22, clouds: 0.62, cover: 0.5, wind: 6, mist: 0.020, sand: 0.35, birds: 1, pyres: 1, low: [0.95, 0.97, 1.06], high: [1.06, 1.0, 0.90] },
  desert: { contrast: 1.14, clouds: 0.25, cover: 0.3, wind: 7, mist: 0.016, lie: 0.9, sand: 0.8, birds: 0.7, low: [0.98, 0.95, 1.02], high: [1.07, 1.0, 0.88] },
  plain: { contrast: 1.25, clouds: 0.55, cover: 0.48, wind: 5, mist: 0.020, sand: 0.3, birds: 0.7, pyres: 0.6, low: [0.94, 0.96, 1.08], high: [1.08, 1.0, 0.88] },
  strait: { contrast: 1.18, clouds: 0.3, wind: 5, mist: 0.012, sand: 0.3, pyres: 1, birds: 0.7, low: [0.90, 0.92, 1.12], high: [1.10, 0.99, 0.86] },
  passage: { contrast: 1.2, clouds: 0.55, cover: 0.5, wind: 4, mist: 0.034, lie: 3.2, litter: 0.5, low: [0.88, 0.98, 1.12], high: [1.07, 1.0, 0.90] },
  bridge: { clouds: 0.6, wind: 4, mist: 0.012, lie: 1.4, birds: 0.4, contrast: 1.18, low: [0.90, 0.97, 1.10], high: [1.08, 1.0, 0.89] },
  garden: { clouds: 0.35, wind: 2, mist: 0.006, litter: 1, leaf: [0.80, 0.42, 0.45], low: [0.92, 0.99, 1.06], high: [1.05, 1.0, 0.93] },
  yard: { clouds: 0.4, wind: 3, mist: 0.016, litter: 0.8, leaf: [0.34, 0.20, 0.05], low: [0.92, 0.95, 1.08], high: [1.08, 1.0, 0.88] },
  vault: { clouds: 0, mist: 0.014, lie: 9, wind: 0.6, low: [0.92, 0.95, 1.05], high: [1.07, 1.0, 0.88], bloom: 1.2 },
  temple: { clouds: 0.2, wind: 6, mist: 0.030, lie: 1.3, sand: 0.9, low: [0.84, 0.95, 1.18], high: [1.08, 1.0, 0.90] },
  mill: { clouds: 0, wind: 5, mist: 0.022, rain: 0.8, storm: 0.7, litter: 0.3, low: [0.85, 0.97, 1.15], high: [1.08, 1.0, 0.88] },
  town: { clouds: 0, wind: 4, mist: 0.020, lie: 5, contrast: 1.38, rich: 1.12, low: [0.86, 0.98, 1.16], high: [1.05, 1, 0.92] },
};
const SKY: Record<Sky, Partial<Mood>> = {
  dusk: { clouds: 0.5, mist: 0.022, contrast: 1.36, rich: 0.98, low: [0.86, 0.96, 1.15], high: [1.05, 1.0, 0.93] },
  night: { clouds: 0.55, mist: 0.010, hue: [1.1, 1.02, 0.86], sand: 0, contrast: 1.35, rich: 0.98, low: [0.92, 0.99, 1.08], high: [1.05, 1.0, 0.94], birds: 0 },
  fog: { clouds: 0, mist: 0.05, lie: 6, wind: 1.5, sand: 0, birds: 0.4, rich: 0.92, pyres: 0 }, dust: { clouds: 0, mist: 0.075, lie: 6, wind: 13, rich: 1.0, low: [0.94, 0.96, 1.02], high: [1.04, 1.0, 0.92], sand: 1, litter: 0.7, leaf: [0.24, 0.16, 0.07], birds: 0, contrast: 1.45, pyres: 0 },
  storm: { clouds: 0.88, cover: 0.62, mist: 0.024, wind: 10, sand: 0.2, rain: 1, storm: 1, litter: 0.7, contrast: 1.45, rich: 1.08, low: [0.95, 0.985, 1.05], high: [1.08, 1.0, 0.88], birds: 0.5 },
  mist: { clouds: 0.3, mist: 0.034, lie: 1.5, hue: [0.94, 1.02, 1.10], wind: 1.2, sand: 0, birds: 0.5, pyres: 0, contrast: 1.45, rich: 1.14, low: [0.92, 0.99, 1.10], high: [1.08, 1.01, 0.92] },
};

/** A small cloth of noise that repeats without a seam: broad cloud, finer cloud, fine grain. Reading it is far cheaper than working noise out. */
const cloth = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), ch = [[3, 5], [7, 4], [23, 3]]; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ch.forEach(([base, oct], c) => {
    const f = new Float32Array(N * N); let amp = 1, p = base; for (let o = 0; o < oct; o++, amp *= 0.52, p *= 2) { const g = Float32Array.from({ length: p * p }, rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = (x / N) * p, Y = (y / N) * p, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (m: number, n: number) => g[(n % p) * p + (m % p)]; f[y * N + x] += amp * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v); } }
    // Spread evenly, so that a share of the cloth and a share of the land are the same thing.
    const r = Array.from(f.keys()).sort((a, b) => f[a] - f[b]); r.forEach((i, k) => (d[i * 4 + c] = (k / r.length) * 255));
  }); for (let i = 3; i < d.length; i += 4) d[i] = 255;
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
const N = (p: any, l = 0): any => (tex(cloth, p) as any).level(l);

const sun: any = uniform(new THREE.Vector3(0, 1, 0)), blown: any = uniform(new THREE.Vector2()), way: any = uniform(new THREE.Vector2(1, 0)), run: any = uniform(0), fell: any = uniform(new THREE.Vector3());
const clouds: any = uniform(0), cover: any = uniform(0.5), sand: any = uniform(0), breeze: any = uniform(3), rain: any = uniform(0), wild: any = uniform(0), dirt: any = uniform(new THREE.Vector3(0.2, 0.15, 0.1)), pale: any = uniform(new THREE.Vector3(0.5, 0.4, 0.3)), look: any = uniform(new THREE.Vector3(1, 1, 1)), right: any = uniform(new THREE.Vector3(1, 0, 0));
/** 0..1: how wet everything under the open sky is. */ export const soaked: any = uniform(0);
/** A flash of lightning, for the finish. */ export const flash: any = uniform(0), /** Where in the sky it struck. */ strike: any = uniform(new THREE.Vector3(0.5, 0.5, 0.7));
/** Mist: thickness, height, light of the sun in it, light of the sky in it. */ export const mist = { thick: uniform(0) as any, lie: uniform(2) as any, sun: uniform(new THREE.Vector3()) as any, sky: uniform(new THREE.Vector3()) as any };
export const toSun = sun;
/** How hard it rains, and the way it falls. */ export const raining = rain; export const falling = (): any => vec3(way.x.mul(breeze).mul(0.62), -9, way.y.mul(breeze).mul(0.62)).normalize();

/** How much of the sun gets past the clouds at a place in the world. */
export const underCloud = (p: any): any => { const q = p.xz.sub(sun.xz.div(max(sun.y, 0.25)).mul(p.y)).sub(blown.mul(1.4)), n = N(q.div(230)).r.mul(0.78).add(N(q.div(61)).g.mul(0.22)); return float(1).sub(clouds.mul(smoothstep(cover.oneMinus(), cover.oneMinus().add(0.26), n))); };
/** The same wind for things worked out by the processor: metres a second at a place, and the time. */
export const draught = (x: number, z: number, out: { x: number; y: number; z: number; w: number }) => {
  const W = way.value as THREE.Vector2, B = blown.value as THREE.Vector2, a = (x * W.x + z * W.y - (B.x * W.x + B.y * W.y)) / 7.5, c = (x * W.y - z * W.x) / 9, t = run.value * 0.35, g = 0.5 + 0.5 * Math.sin(a + 1.3 * Math.sin(a * 0.37 + c)), f = Math.sin(a * 3.1 + c * 1.7) * 0.18 + Math.sin(a * 7.3 - c) * 0.08, s = breeze.value * (0.22 + 0.62 * g * g + f * 0.5), y = f * 1.6, k = Math.cos(y), n = Math.sin(y);
  out.x = (W.x * k - W.y * n) * s; out.z = (W.x * n + W.y * k) * s; out.y = s * 0.10 * Math.sin(a * 5.3); out.w = t; return out;
};
/** How hard it blows here, now: 0 in a lull, 1 in a gust. */
export const gust = (xz: any): any => smoothstep(0.34, 0.86, N(xz.sub(blown.mul(1.5)).div(74)).r).mul(0.75).add(N(xz.sub(blown.mul(2)).div(19)).g.mul(0.25));
/** What hangs in the air at a point, for the finish. */
export const hanging = (p: any): any => { const h = max(p.y, 0), q = p.xz.sub(blown), a = N(q.add(h.mul(1.7)).div(37)).r, b = N(q.sub(blown.mul(0.5)).add(vec2(h.mul(-1.9), h.mul(2.3))).div(11)).g; return (mist.thick as any).mul(exp(h.div(mist.lie).negate())).mul(mix(smoothstep(0.30, 0.86, a.mul(0.52).add(b.mul(0.32)).add(N(q.add(vec2(h.mul(2.7), h.mul(-3.1))).sub(blown.mul(0.8)).div(3.7)).b.mul(0.16))).pow(1.35).mul(2.7).add(0.10), smoothstep(0.38, 0.92, a.mul(0.7).add(b.mul(0.3))).pow(1.6).mul(5.2).add(0.10), wild)); };
/** Grit going past the eye: `turn` round the eye in whole turns, `rise` its slope. Only in a dust storm. */
export const grit = (turn: any, rise: any): any => { const w = (k: number, v: number, s: number) => N(vec2(turn.mul(k).add((time as any).mul(v)), rise.mul(s).add(turn.mul(6.283).sin().mul(0.05)))); return smoothstep(0.45, 1.0, w(2, 0.62, 7.3).b).pow(2).mul(0.42).add(smoothstep(0.35, 0.95, w(1, 0.24, 1.1).g).mul(0.62)).mul(smoothstep(0.75, 0.1, abs(rise.add(0.12)))).mul(wild); }; export const grim = pale, gusty = wild;
/** How far a blade of grass leans, along the wind. */
export const lean = (xz: any): any => gust(xz).mul(breeze.mul(0.085)).add(breeze.mul(0.012)); export const windward = way; /** Grass hides most of what has trodden on it. */ export const soft: any = uniform(0);

/** The light that stands behind a man draws him out of the dark: the four nearest fires, and the sun or the lamp of the place. */
export const fires: any[] = [0, 1, 2, 3].map(() => uniform(new THREE.Vector4())); export const key: any = uniform(new THREE.Vector4(0, 1, 0, 0)), keyHue: any = uniform(new THREE.Vector3()), rimK: any = uniform(1), /** Soft light from beside the eye on men only, for places whose sun or moon stands behind them. */ fill: any = uniform(new THREE.Vector3());
const edge = (lit: any): any => {
  const V: any = (cameraPosition as any).sub(positionWorld).normalize().toVar(), Nw: any = (normalWorld as any).normalize().toVar(), f = pow((dot(Nw, V) as any).max(0).oneMinus(), 2.3).toVar(), sum: any = vec3(0).toVar();
  const from = (d: any, hue: any) => { const L: any = d.normalize().toVar(); sum.addAssign(hue.mul((dot(Nw, L) as any).add(0.15).max(0)).mul((smoothstep(0.35, -0.55, dot(L, V)) as any).mul(f).add(0.07))); };
  from(mix(key.xyz, key.xyz.sub(positionWorld), key.w), keyHue.mul(mix(vec3(1), vec3(0.22, 0.27, 0.34), gloom.mul(key.w.oneMinus())))); for (const q of fires) { const d: any = q.xyz.sub(positionWorld).toVar(); from(d, vec3(1, 0.40, 0.10).mul(q.w.mul(5).div((dot(d, d) as any).add(14)).min(1.1))); }
  /* Under a dark sky the sky itself still draws the upper edge of a man: cool, soft, and only where he turns away from the eye. */
  sum.addAssign(vec3(0.60, 0.76, 1.0).mul(fill.z.mul(0.55).add(gloom.mul(0.34))).mul(f).mul(smoothstep(-0.35, 0.65, Nw.y)));
  const face: any = (dot(Nw, V) as any).max(0); return sum.mul(lit.mul(1.6).add(0.16)).mul(rimK).add(fill.mul(lit.add(0.012)).mul(face.mul(0.75).add(0.25)));
};

// Every surface knows the rain, and everyone who walks is dusty to the knee.
const proto = THREE.MeshStandardNodeMaterial.prototype as any, plain = proto.setupVariants; void property;
proto.setupVariants = function (this: any, b: any) {
  plain.call(this, b); if (this.userData.dry) return; const P: any = positionWorld, up: any = (normalWorld as any).y, k = soaked.mul(smoothstep(-0.7, 0.45, up)).toVar();
  const D: any = diffuseContribution, R: any = roughness; if (b.object?.isSkinnedMesh) { const B: any = positionGeometry, n = N(vec2(B.x.add(B.z.mul(0.8)), B.y.add(B.z.mul(0.6))).mul(1.9)).g.mul(0.55).add(N(vec2(B.z.sub(B.x.mul(0.5)), B.y).mul(3.3)).b.mul(0.45)), g = smoothstep(0.22, -0.03, P.y.sub(n.sub(0.5).mul(0.13))).mul(0.24).add(smoothstep(0.62, 0.0, P.y).mul(smoothstep(0.46, 0.85, n)).mul(0.13)).add(smoothstep(0.55, 0.85, n).mul(0.06)).mul(metalness.mul(0.35).oneMinus()); D.assign(mix(D, dirt.mul(mix(0.75, 1.15, n)), g)); R.assign(mix(R, max(R, 0.72), g)); /* steel that has been handled, rained on and rubbed with sand */ const u = N(vec2(B.x.mul(1.3).add(B.z), B.y.mul(1.7)).mul(4.1)).g, tarn = smoothstep(0.50, 0.92, n.mul(0.5).add(u.mul(0.5))).mul(metalness); D.mulAssign(tarn.mul(0.34).oneMinus()); R.addAssign(tarn.mul(0.20).add(u.sub(0.5).mul(metalness).mul(0.10))); }
  if ((b.object?.isSkinnedMesh || b.object?.userData?.held) && !this.emissiveNode) this.emissiveNode = edge(D);
  D.mulAssign(k.mul(metalness.oneMinus()).mul(0.42).oneMinus()); /* wet stone shines, and steel; wet wool only darkens */ const worn_ = b.object?.isSkinnedMesh || b.object?.userData?.held; R.assign(mix(R, max(R.mul(this.userData.fur ? 0.74 : worn_ ? mix(float(0.86), float(0.55), metalness) : 0.42), 0.07), k.mul(0.85)));
};

/** Rain farther off than single drops can be told apart: curtains of it, streaked along their fall, sweeping across with the gusts. `turn` once round the horizon, `rise` the slope of the look. */
export const curtains = (turn: any, rise: any): any => { const T: any = time, a: any = N(vec2(turn.mul(150), rise.mul(0.30).add(T.mul(0.62)))).b, b: any = N(vec2(turn.mul(19).add(0.31), rise.mul(0.34).add(T.mul(0.47)))).g, great: any = N(vec2(turn.mul(3).add(T.mul(0.011)), rise.mul(0.22).sub(T.mul(0.02)))).r; return smoothstep(0.12, 0.98, a.mul(0.28).add(b.mul(0.72))).mul(smoothstep(0.32, 0.72, great).mul(0.75).add(0.25)); };
/** Rings spreading where drops fall on standing water: how it tilts. */
const rings = (w: any): any => { let s: any = vec2(0); for (const [f, o] of [[3.1, 0], [4.7, 0.37]]) { const q = w.mul(f).add(o * 17), c = q.floor(), h: any = c.x.mul(127.1).add(c.y.mul(311.7)).sin().mul(43758.5).fract(), t = (time as any).mul(1.5).add(h.mul(9)).add(o).fract(), d = q.fract().sub(0.5).sub(vec2(h.sub(0.5), h.mul(7.3).fract().sub(0.5)).mul(0.5)), r = d.length().max(0.001), e = r.sub(t.mul(0.46)); s = s.add(d.div(r).mul((e.mul(46) as any).cos()).mul(exp(e.mul(e).mul(-420))).mul(t.oneMinus())); } return s.mul(rain).mul(0.5); };
/** The marks of all who came this way before: hooves and boots, thick along the ways that men take and few elsewhere. How deep, how much of a rim, and which way the sides lean. */
const trodden = (w: any): any => {
  const D: any = (positionWorld as any).sub(cameraPosition).length(), way_ = N(w.div(41)).r.mul(0.6).add(N(w.div(9.7)).g.mul(0.4)), many = smoothstep(0.42, 0.88, way_).mul(0.52).add(0.008).mul(soft.mul(-0.75).add(1)), crumb = N(w.mul(1.9)).b.sub(0.5).mul(0.55), near = smoothstep(19, 9, D); let pit: any = float(0), rim: any = float(0), tilt: any = vec2(0);
  for (const [f, o, a, b] of [[2.1, 0, 0.060, 0.072], [1.55, 0.41, 0.046, 0.118], [2.9, 0.73, 0.055, 0.066]]) { // hoof, boot, hoof
    const q = w.mul(f).add(o * 23), c = q.floor(), h: any = c.x.mul(127.1).add(c.y.mul(311.7)).add(o * 91).sin().mul(43758.5).fract(), g: any = h.mul(17.31).fract(), t = h.mul(6.283), d = q.fract().sub(0.5).sub(vec2(h.sub(0.5), g.sub(0.5)).mul(0.42)).div(f), e = vec2(d.x.mul(t.cos()).add(d.y.mul(t.sin())), d.y.mul(t.cos()).sub(d.x.mul(t.sin()))).div(vec2(a, b)), r = e.length().add(crumb), on = step(h.mul(7.7).fract(), many);
    pit = max(pit, smoothstep(1.05, 0.72, r).mul(on)); const lip = smoothstep(0.75, 1.02, r).mul(smoothstep(1.55, 1.05, r)).mul(on); rim = max(rim, lip); tilt = tilt.add(d.div(d.length().max(0.004)).mul(smoothstep(0.55, 0.95, r).mul(smoothstep(1.2, 0.95, r)).sub(smoothstep(1.1, 1.3, r).mul(smoothstep(1.6, 1.3, r)).mul(0.6))).mul(on));
  }
  return { pit: pit.mul(near), rim: rim.mul(near), tilt: tilt.mul(near) };
};
/** Rain, and sand or snow on the run, laid over a floor. `m` has its colour, roughness and world-up normal already; `turn` takes the world to the eye. */
export function weathered(m: THREE.MeshStandardNodeMaterial, turn: any, up: any, o: { stone?: boolean; snow?: boolean }) {
  const w: any = positionWorld.xz, a = dot(w, way), c = w.x.mul(way.y).sub(w.y.mul(way.x)); let col: any = m.colorNode, rough: any = m.roughnessNode, n = up, dent: any = float(0);
  if (!o.stone && !o.snow) { const t = trodden(w), g = N(w.div(0.83)).b; dent = t.pit; col = col.mul(t.pit.mul(0.34).oneMinus()).mul(t.rim.mul(0.05).add(1)).mul(mix(0.86, 1.12, g)); n = (up as any).add(vec3(t.tilt.x, 0, t.tilt.y).mul(-0.34)).normalize(); }
  if (!o.stone) { const s = N(vec2(a.sub(run.mul(1.3)).div(17), c.div(2.4))).g.mul(0.6).add(N(vec2(a.sub(run.mul(1.9)).div(6.5), c.div(0.75))).b.mul(0.4)), k = smoothstep(0.52, 0.82, s).mul(gust(w).mul(0.8).add(0.2)).mul(sand).mul(smoothstep(0, 0.4, float(1).sub(soaked))); col = mix(col, pale, k.mul(o.snow ? 0.75 : 0.62)); rough = mix(rough, float(0.95), k); }
  if (!o.snow) { /* Water has no outline: mud darkens and shines for a hand's breadth before it, clods and stalks stand up through the shallows, and only the middle is a mirror. */
    const deepness: any = N(w.div(o.stone ? 9 : 13)).r.mul(0.7).add(N(w.div(3.3)).g.mul(0.3)).add(soaked.sub(1).mul(0.35)).add(N(w.div(0.62)).b.sub(0.5).mul(0.085)).add(N(w.mul(4.7)).g.sub(0.5).mul(o.stone ? 0.03 : 0.055)).toVar(), wetK = step(0.02, soaked), shore: any = smoothstep(0.45, 0.60, deepness).mul(wetK), p = smoothstep(0.565, 0.685, deepness).mul(wetK).max(dent.mul(smoothstep(0.55, 0.95, soaked)).mul(0.9)), damp = soaked.mul(o.stone ? 0.34 : 0.52); col = col.mul(damp.oneMinus()).mul(mix(1, 0.62, shore)).mul(mix(1, 0.60, p)); rough = mix(mix(rough, float(0.30), shore.mul(0.8)), float(0.035), p); n = mix(n, vec3(rings(w), 1).xzy, p.mul(0.97)).normalize(); m.userData.dry = true; rough = mix(rough, max(rough.mul(0.5), 0.05), soaked.mul(0.8)); }
  m.colorNode = col; m.roughnessNode = rough; m.normalNode = turn.mul(n).normalize();
}

const quads = (n: number) => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); return { g, s: instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4') as any }; };
const air = (m: THREE.MeshBasicNodeMaterial) => { m.transparent = true; m.depthWrite = false; m.fog = false; return m; };
/** Everything the weather puts in the air near the eye. It goes wherever the eye goes. */
export class Weather {
  readonly group = new THREE.Group(); private now: Mood = { ...PLAIN }; private want: Mood = { ...PLAIN }; private rainAt = 0; private t = 0; private next = 6; private bolt = -1; private angle = 0.6; private wet = 0; private blow = 0;
  private drops: THREE.Mesh; private splash: THREE.Mesh; private litter: THREE.Mesh; private birds: THREE.Mesh; private pyres: THREE.Mesh; private leaf: any = uniform(new THREE.Vector3()); /** It thunders: how loud, how long after. */ onThunder: ((near: number, wait: number) => void) | null = null;
  /** What the finish should make of it, and how much of the sun is left. */ get mood() { return this.now; } share = 1; get raining() { return this.now.rain * Math.max(0, (this.blow - 0.24) / 0.76); }
  constructor() {
    const box = vec3(22, 12, 22), e: any = positionGeometry, c: any = cameraPosition;
    { // rain: each streak lies along its own fall
      const { g, s } = quads(2600), m = air(new THREE.MeshBasicNodeMaterial()), low = vec3(c.x.sub(11), c.y.sub(5), c.z.sub(11)), p = s.xyz.mul(box).add(fell).sub(low).mod(box).add(low), v = vec3(way.x.mul(breeze).mul(0.62), -9, way.y.mul(breeze).mul(0.62)).normalize(), d = p.sub(c).length(), side = v.cross(p.sub(c)).normalize();
      m.positionNode = p.add(v.mul(e.y.mul(s.w.mul(0.35).add(0.30)))).add(side.mul(e.x.mul(d.mul(0.0016).add(0.0018)))).add(vec3(0, step(rain, s.x.mul(0.999)).mul(-90), 0)); const U: any = uv(); m.colorNode = look.mul(2.6).add(vec3(0.05, 0.055, 0.065)); m.opacityNode = smoothstep(0, 0.4, U.y).mul(smoothstep(1, 0.6, U.y)).mul(smoothstep(0.5, 0.1, abs(U.x.sub(0.5)))).mul(varying(smoothstep(0.7, 2.2, d).mul(smoothstep(11, 6, d)), 'v_rd')).mul(0.55); this.drops = new THREE.Mesh(g, m);
    }
    { // and the little crowns where it strikes
      const { g, s } = quads(1300), m = air(new THREE.MeshBasicNodeMaterial()), k = (time as any).mul(2.6).add(s.w.mul(7)), t = k.fract(), q = k.floor(), h = (a: any, b: number): any => a.add(q.mul(b)).fract(), reach = 18, low = vec2(c.x.sub(reach / 2), c.z.sub(reach / 2)), p = vec2(h(s.x, 0.6180339), h(s.y, 0.7548777)).mul(reach).sub(low).mod(vec2(reach, reach)).add(low), z = t.mul(0.036).add(0.014);
      m.positionNode = vec3(p.x, 0.012, p.y).add(right.mul(e.x.mul(z).mul(1.5))).add(vec3(0, e.y.add(0.5).mul(z), 0)).add(vec3(0, step(rain, s.z.mul(0.999)).mul(-90), 0)); const U: any = uv().sub(vec2(0.5, 0)), r = U.mul(vec2(2, 1.1)).length(); m.colorNode = look.mul(3.0).add(0.06); m.opacityNode = smoothstep(0.55, 0.8, r).mul(smoothstep(1.0, 0.85, r)).mul(varying(t.oneMinus(), 'v_sl')).mul(0.5); this.splash = new THREE.Mesh(g, m);
    }
    { // leaves, petals, straw: whatever the place has to spare
      const { g, s } = quads(150), m = new THREE.MeshStandardNodeMaterial(), bx = vec3(20, 5.2, 20), low = vec3(c.x.sub(10), 0, c.z.sub(10)), T: any = time, sp = s.w.mul(0.7).add(0.6), p = s.xyz.mul(bx).add(vec3(blown.x, T.mul(-0.35), blown.y).mul(sp)).add(vec3(T.mul(sp).add(s.x.mul(40)).sin().mul(0.5), T.mul(sp.mul(1.3)).add(s.y.mul(40)).sin().mul(0.5), T.mul(sp.mul(0.8)).add(s.z.mul(40)).cos().mul(0.5))).sub(low).mod(bx).add(low);
      const a = T.mul(sp.mul(3)).add(s.x.mul(30)), b = T.mul(sp.mul(2.1)).add(s.y.mul(30)), X = vec3(a.cos(), a.sin().mul(b.sin()), a.sin().mul(b.cos())), Y = vec3(0, b.cos(), b.sin().negate()), z = s.z.mul(0.018).add(0.014); m.positionNode = p.add(X.mul(e.x.mul(z))).add(Y.mul(e.y.mul(z).mul(1.8))).add(vec3(0, 0.03, 0)); const U: any = uv().sub(0.5); m.colorNode = this.leaf.mul(varying(s.w.mul(0.8).add(0.5), 'v_lf')); m.opacityNode = (step as any)((abs as any)(U.x.mul(2)).add(U.y.mul(U.y).mul(4)), 0.95); m.alphaTest = 0.5; m.roughnessNode = float(0.8); m.side = THREE.DoubleSide; m.envMapIntensity = 0.8; this.litter = new THREE.Mesh(g, m);
    }
    { // birds that have learnt what an army means
      const g = new THREE.InstancedBufferGeometry(); /* both wings: broad, with parted feathers at the tips; a wedge of tail; a small head */ g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.3, 0.3, 0, -0.3, 0.3, 0, 0.2, 0, 0, -0.3, 0.3, 0, 0.2, 0, 0, 0.22, 0.3, 0, -0.3, 0.72, 0, -0.25, 0.68, 0, 0.17, 0.3, 0, -0.3, 0.68, 0, 0.17, 0.3, 0, 0.2, 0.72, 0, -0.25, 1.16, 0, -0.2, 1.02, 0, -0.09, 0.72, 0, -0.25, 1.02, 0, -0.09, 0.7, 0, -0.06, 0.7, 0, -0.08, 1.22, 0, -0.02, 1.02, 0, 0.05, 0.7, 0, -0.08, 1.02, 0, 0.05, 0.69, 0, 0.06, 0.69, 0, 0.04, 1.14, 0, 0.17, 0.94, 0, 0.2, 0.69, 0, 0.04, 0.94, 0, 0.2, 0.68, 0, 0.17, 0, 0, 0.2, 0.07, 0, 0.2, 0.17, 0, 0.62, 0, 0, 0.2, 0.17, 0, 0.62, 0, 0, 0.68, 0, 0, -0.52, 0.05, 0, -0.3, 0, 0, -0.28, 0, 0, -0.3, -0.3, 0, -0.3, -0.3, 0, 0.2, 0, 0, -0.3, -0.3, 0, 0.2, 0, 0, 0.22, -0.3, 0, -0.3, -0.72, 0, -0.25, -0.68, 0, 0.17, -0.3, 0, -0.3, -0.68, 0, 0.17, -0.3, 0, 0.2, -0.72, 0, -0.25, -1.16, 0, -0.2, -1.02, 0, -0.09, -0.72, 0, -0.25, -1.02, 0, -0.09, -0.7, 0, -0.06, -0.7, 0, -0.08, -1.22, 0, -0.02, -1.02, 0, 0.05, -0.7, 0, -0.08, -1.02, 0, 0.05, -0.69, 0, 0.06, -0.69, 0, 0.04, -1.14, 0, 0.17, -0.94, 0, 0.2, -0.69, 0, 0.04, -0.94, 0, 0.2, -0.68, 0, 0.17, 0, 0, 0.2, -0.07, 0, 0.2, -0.17, 0, 0.62, 0, 0, 0.2, -0.17, 0, 0.62, 0, 0, 0.68, 0, 0, -0.52, -0.05, 0, -0.3, 0, 0, -0.28], 3)); g.setIndex(Array.from({ length: 78 }, (_, k) => k)); const n = 16; g.instanceCount = n; const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
      const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), T: any = time, m = new THREE.MeshBasicNodeMaterial(), R = s.x.mul(44).add(18), w = float(7).div(R), a = T.mul(w).add(s.y.mul(6.283)), ca = a.cos(), sa = a.sin(), flap = T.mul(s.z.mul(2).add(6)).add(s.w.mul(20)).sin().mul(smoothstep(0.1, 0.6, T.mul(0.37).add(s.w.mul(9)).sin())).mul(0.55).add(0.16), q = vec3(e.x, (abs as any)(e.x).mul(flap).add(e.x.mul(0.35)), e.z);
      m.positionNode = vec3(ca.mul(R).add(ca.mul(q.x)).sub(sa.mul(q.z)), s.z.mul(20).add(24).add(q.y).add(T.mul(0.3).add(s.x.mul(9)).sin().mul(1.6)), sa.mul(R).add(sa.mul(q.x)).add(ca.mul(q.z))).add(vec3(0, 0, -34)); m.colorNode = mix(vec3(0.012, 0.011, 0.013), look, 0.10); m.side = THREE.DoubleSide; this.birds = new THREE.Mesh(g, m); void attribute;
    }
    { // smoke on the skyline: something is always burning somewhere
      const per = 26, n = per * 3, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; const r = new Float32Array(n * 4); for (let i = 0; i < n; i++) r.set([[-0.62, 0.35, 1.05][Math.floor(i / per)], (i % per) / per, Math.random(), Math.floor(i / per)], i * 4);
      const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), m = air(new THREE.MeshBasicNodeMaterial()), t = s.y.add((time as any).mul(0.011)).fract(), D = s.w.mul(22).add(128), z = t.pow(0.7).mul(22).add(3.2), x = vec3(s.x.sin().mul(D), t.pow(0.8).mul(62).sub(1), s.x.cos().mul(D).negate()).add(vec3(way.x, 0, way.y).mul(t.mul(t).mul(52))).add(vec3(s.z.sub(0.5).mul(z).mul(0.5), 0, 0));
      m.positionNode = x.add(right.mul(e.x.mul(z))).add(vec3(0, e.y.mul(z), 0)); const U: any = uv().sub(0.5).mul(2), f = N(U.mul(0.13).add(varying(vec2(s.z, s.z.mul(3.7)), 'v_pq')).add((time as any).mul(0.0016))).g, age: any = varying(t, 'v_pt'); m.colorNode = look.mul(mix(0.24, 0.62, smoothstep(0, 0.75, age))); m.opacityNode = smoothstep(1.0, 0.15, U.length().add(f.sub(0.5).mul(1.1))).mul(smoothstep(0, 0.05, age)).mul(smoothstep(1, 0.45, age)).mul(0.42); this.pyres = new THREE.Mesh(g, m);
    }
    for (const o of [this.drops, this.splash, this.litter, this.birds, this.pyres]) { o.frustumCulled = false; o.renderOrder = o === this.birds ? 1 : o === this.pyres ? 0 : 6; this.group.add(o); }
  }
  /** The day begins like this. A storm holds off its rain for a while. */
  set(id: PlaceId, k: Sky | undefined, late = 4 + Math.random() * 13) {
    this.green = id === 'valley' || id === 'garden'; this.want = { ...PLAIN, ...PLACE[id], ...(k ? SKY[k] : {}) }; if (id === 'vault' || id === 'church') Object.assign(this.want, { clouds: 0, rain: 0, sand: 0, birds: 0, litter: 0 }); this.now = { ...this.want }; this.t = 0; this.rainAt = k === 'storm' ? late : 0; this.wet = this.want.rain ? (this.rainAt ? 0.5 : 1) : 0; this.blow = this.wet || (this.rainAt ? 0.22 : 0); this.next = 3 + Math.random() * 6; this.bolt = -1; this.angle = Math.random() * 6.283; flash.value = 0; this.put(0);
  }
  private put(dt: number) {
    const m = this.now, B = blown.value as THREE.Vector2, W = way.value as THREE.Vector2; W.set(Math.cos(this.angle), Math.sin(this.angle)); B.addScaledVector(W, m.wind * dt); run.value += m.wind * dt; fell.value.x = (fell.value.x + W.x * m.wind * 0.62 * dt) % 22; fell.value.y = (fell.value.y - 9 * dt) % 12; fell.value.z = (fell.value.z + W.y * m.wind * 0.62 * dt) % 22;
    const R = m.rain * this.blow, shut = m.rain * Math.min(1, Math.max(0, (this.blow - 0.22) / 0.33)); /* the clouds close first, and only then does it rain */ gloom.value = R; rain.value = m.rain * Math.max(0, (this.blow - 0.45) / 0.55); soaked.value = this.wet; clouds.value = m.clouds + (0.96 - m.clouds) * shut; cover.value = m.cover + (0.93 - m.cover) * shut; sand.value = m.sand; wild.value = this.blows; soft.value = this.green ? 1 : 0; breeze.value = m.wind * (1 + R * 0.3); (mist.thick as any).value = m.mist * (1 + R * 0.7); (mist.lie as any).value = m.lie + R * 5; this.share = 1 - 0.84 * R; this.leaf.value.set(...m.leaf);
    this.splash.visible = R > 0.02; this.drops.visible = this.bare && R > 0.02; this.litter.visible = m.litter > 0; (this.litter.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(150 * m.litter); this.pyres.visible = m.pyres > 0; (this.pyres.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(3 * m.pyres) * 26; this.birds.visible = m.birds > 0; (this.birds.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(16 * m.birds);
  }
  /** Colours the weather borrows from the place: its dust, the light in its air, and where its sun stands. */
  private green = false;
  /** A wall of dust, not a haze. */ private get blows() { return this.now.wind > 12 ? 1 : 0; }
  tone(o: { dust: THREE.Color; air: THREE.Color; sun: THREE.Vector3; ray: THREE.Color; power: number; lamp: boolean; snow: boolean }) {
    sun.value.copy(o.sun); const h = this.now.hue, d = o.dust; dirt.value.set(d.r * 0.62, d.g * 0.58, d.b * 0.54); if (o.snow) dirt.value.set(0.42, 0.45, 0.50); pale.value.set(d.r * 1.15, d.g * 1.12, d.b * 1.05); if (o.snow) pale.value.set(0.74, 0.79, 0.86); look.value.set(o.air.r, o.air.g, o.air.b);
    const wet = 0.75 * this.now.rain * this.blow, grey = (o.air.r * 0.3 + o.air.g * 0.59 + o.air.b * 0.11) * 0.44, dry = 1 - wet; (mist.sky as any).value.set(o.air.r * h[0] * 0.55 * dry + grey * 0.80 * wet, o.air.g * h[1] * 0.55 * dry + grey * 0.93 * wet, o.air.b * h[2] * 0.58 * dry + grey * 1.06 * wet); const p = o.power * (o.lamp ? 0.034 : 0.16) * (1 - 0.85 * this.now.rain) * (this.now.mist > 0.07 ? 0.42 : 1); (mist.sun as any).value.set(o.ray.r * p, o.ray.g * p, o.ray.b * p);
  }
  update(dt: number, cam: THREE.Camera) {
    const e = cam.matrixWorld.elements; right.value.set(e[0], 0, e[2]).normalize(); if (dt <= 0) return; this.t += dt; const R = this.want.rain; if (R) { this.blow += ((this.t > this.rainAt ? 1 : 0.22) - this.blow) * Math.min(1, dt / 5); this.wet += ((this.t > this.rainAt + 1 ? R : 0.5 * R) - this.wet) * Math.min(1, dt / 7); }
    if (this.want.storm) { if ((this.next -= dt) < 0) { this.next = 7 + Math.random() * 15; this.bolt = 0; const near = Math.random(); this.near = near; { const a = Math.random() * 6.283, h = 0.35 + near * 0.45; strike.value.set(Math.cos(a), h, Math.sin(a)).normalize(); } this.onThunder?.(near, 0.5 + (1 - near) * 2.6); } }
    if (this.bolt >= 0) { this.bolt += dt; const t = this.bolt, k = Math.exp(-t * 16) + 0.8 * (t > 0.13 ? Math.exp(-(t - 0.13) * 22) : 0) + 0.55 * (t > 0.3 ? Math.exp(-(t - 0.3) * 7) : 0); flash.value = k * (0.35 + this.near * 0.8) * this.calm; if (t > 1.2) { this.bolt = -1; flash.value = 0; } }
    this.put(dt);
  }
  /** Nobody finishes the picture afterwards, so the rain has to be drawn here. */ bare = false;
  private near = 0; /** Less of a flash for those whom flashes hurt. */ calm = 1;
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
