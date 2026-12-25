// Where the fights happen: light, air, ground and buildings.
import * as THREE from 'three/webgpu';
import {
  abs, attribute, cameraPosition, dot, float, instancedBufferAttribute, lights, max, mix, mx_noise_float, normalWorld, pmremTexture, positionGeometry, positionView, positionWorld, pow, reflectVector, smoothstep, step, texture as tex, time, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { above, behind, breathe, haze } from './air';
import { Stones, wreckage } from './dressing';
import { toSun, lean, weathered, windward } from './weather';
import { geometry, pack, shape, texture, type MeshInfo } from './assets';
import { shadowed } from './finish';
import { GroundMap, type Motes } from './gore';
import { bent, DARK, facing, FRESH, lift, wet } from './materials';

export type Quality = 'high' | 'medium' | 'low';
export type PlaceId = 'yard' | 'temple' | 'vault' | 'plain' | 'town' | 'passage' | 'bridge' | 'garden' | 'valley' | 'shore' | 'mill' | 'strait' | 'dara' | 'desert';
export interface GroundLook { soak: number; snow?: boolean }
/** Live lamps. `shadow`: this one throws the fighters' shadows. */
interface Lamp { at: [number, number, number]; tint: number; power: number; reach: number; shadow?: boolean }
export interface PlaceLook {
  name: string; exposure: number; fog: [number, number, number]; ground: GroundLook; dust: THREE.Color; dusty: number; mist: THREE.Color; trail: THREE.Color; /** How far the eye may go from the middle, across and along. */ reach: number | [number, number]; /** Wide ground: light and marks travel with the player. */ wide?: boolean; /** Tufts of grass: how many, their colours. */ grass?: { /** Flowers among it: their colour, and how many of a thousand. */ bloom?: [THREE.Color, number];  n: number; low: THREE.Color; high: THREE.Color; h: number }; lamps: Lamp[]; air: number; bloom: number;
  /** How much to lift the baked soft light and firelight. */
  soft: number; burn: number; fire: number;
  /** Darkens and tints the sky. */ veil?: [number, number, number];
  /** Leans the baked light, and the colour of the darks and lights of the finished picture. */
  cast?: [number, number, number]; low?: [number, number, number]; high?: [number, number, number];
}
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** Open country, where men ride. */
export const OPEN = new Set<string>(['plain', 'valley', 'shore', 'strait', 'dara', 'desert']);
export const PLACES: Record<PlaceId, PlaceLook> = {
  valley: { name: 'The high pastures of Azerbaijan', exposure: 1.0, fog: [0xa9bccb, 130, 1000], ground: { soak: 0.85 }, dust: C(0.40, 0.36, 0.25), dusty: 0.14, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.98, 0.92), reach: 57, wide: true, grass: { bloom: [C(0.62, 0.028, 0.012), 34], n: 26000, low: C(0.060, 0.100, 0.026), high: C(0.31, 0.36, 0.12), h: 0.468 }, lamps: [], air: 0.4, bloom: 0.15, soft: 1.05, burn: 1, fire: 1.4 },
  shore: { name: 'The bank of the Euphrates', exposure: 1.02, fog: [0xc3bca6, 90, 900], ground: { soak: 0.7 }, dust: C(0.42, 0.36, 0.27), dusty: 0.12, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.86), reach: 57, wide: true, grass: { n: 8200, low: C(0.11, 0.16, 0.05), high: C(0.38, 0.44, 0.17), h: 0.32 }, lamps: [], air: 0.5, bloom: 0.17, soft: 1.05, burn: 1, fire: 1.5 },
  dara: { name: 'Under the walls of Dara', exposure: 1.0, fog: [0xb4ac9c, 60, 420], ground: { soak: 0.88 }, dust: C(0.42, 0.37, 0.29), dusty: 0.24, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.96, 0.88), reach: 57, wide: true, grass: { n: 8200, low: C(0.17, 0.165, 0.075), high: C(0.46, 0.43, 0.23), h: 0.28 }, lamps: [], air: 0.5, bloom: 0.16, soft: 1.1, burn: 1, fire: 1.5 },
  desert: { name: 'The edge of the sown at Qadisiyya', exposure: 0.96, fog: [0xd6bd92, 55, 360], ground: { soak: 0.95 }, dust: C(0.54, 0.44, 0.30), dusty: 0.36, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.84), reach: 57, wide: true, grass: { n: 2600, low: C(0.30, 0.25, 0.13), high: C(0.62, 0.55, 0.33), h: 0.22 }, lamps: [], air: 0.5, bloom: 0.17, soft: 1.05, burn: 1, fire: 1.5 },
  strait: { name: 'The beach at Chalcedon', exposure: 1.22, fog: [0xb0705a, 130, 1500], ground: { soak: 0.7 }, dust: C(0.42, 0.37, 0.29), dusty: 0.14, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.86), reach: 57, wide: true, grass: { n: 5200, low: C(0.33, 0.25, 0.12), high: C(0.66, 0.53, 0.28), h: 0.28 }, lamps: [], air: 0.45, bloom: 0.18, soft: 1.05, burn: 1, fire: 1.6 },
  mill: { name: 'A mill outside Merv', exposure: 1.4, fog: [0x18212e, 16, 130], ground: { soak: 0.8 }, dust: C(0.34, 0.32, 0.30), dusty: 0.16, mist: C(0.14, 0.01, 0.012), trail: C(0.75, 0.84, 1), reach: 11.6, lamps: [{ at: [2.6, 2.6, -10.2], tint: 0xffa04c, power: 260, reach: 30, shadow: true }], air: 0.8, bloom: 0.2, soft: 1.5, burn: 1.7, fire: 0.8 },
  yard: { name: 'The family yard', exposure: 1.05, fog: [0xc2ab88, 26, 190], ground: { soak: 0.75 }, dust: C(0.42, 0.34, 0.24), dusty: 0.24, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.85), reach: 11.6, lamps: [], air: 0.5, bloom: 0.16, soft: 1, burn: 1, fire: 1.7 },
  temple: { name: 'The fire temple', exposure: 1.35, fog: [0x1a2433, 14, 120], ground: { soak: 1, snow: true }, dust: C(0.55, 0.62, 0.72), dusty: 0.3, mist: C(0.14, 0.01, 0.012), trail: C(0.7, 0.8, 1), reach: 11.6, lamps: [{ at: [0, 2.9, -16], tint: 0xff8a3a, power: 460, reach: 40, shadow: true }, { at: [7.6, 2.3, 12.2], tint: 0xff9a4c, power: 95, reach: 26 }], air: 1, bloom: 0.2, soft: 1.5, burn: 1.7, fire: 0.85 },
  vault: { name: 'The great vault of Ctesiphon', exposure: 1.05, fog: [0x8a7458, 24, 170], ground: { soak: 0.65 }, dust: C(0.4, 0.34, 0.26), dusty: 0.1, mist: C(0.18, 0.01, 0.01), trail: C(1, 0.95, 0.85), reach: 11.6, lamps: [{ at: [5.5, 5.6, -9.5], tint: 0xffa656, power: 60, reach: 26 }], air: 0.8, bloom: 0.24, soft: 1.7, burn: 4.2, fire: 1.3 },
  plain: { name: 'The plain before Ctesiphon', exposure: 1.02, fog: [0xcbb08a, 45, 330], ground: { soak: 0.9 }, dust: C(0.46, 0.37, 0.25), dusty: 0.3, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.85), reach: 57, wide: true, grass: { n: 9000, low: C(0.24, 0.185, 0.095), high: C(0.60, 0.50, 0.28), h: 0.32 }, lamps: [], air: 0.5, bloom: 0.17, soft: 1.05, burn: 1, fire: 1.5 },
  town: { name: 'The burning town', exposure: 1.45, fog: [0x15151c, 14, 120], veil: [0.12, 0.19, 0.38], ground: { soak: 0.7 }, dust: C(0.30, 0.20, 0.13), dusty: 0.34, mist: C(0.13, 0.008, 0.006), trail: C(1, 0.8, 0.6), reach: [7.6, 21], wide: true, lamps: [{ at: [-10.4, 3.4, -6], tint: 0xff9a52, power: 190, reach: 26, shadow: true }, { at: [10.4, 2.6, 9], tint: 0xffa45e, power: 70, reach: 16 }, { at: [0, 2.6, -24], tint: 0xffa050, power: 120, reach: 18 }], air: 1.6, bloom: 0.26, soft: 1.6, burn: 1.25, fire: 1.05, cast: [0.26, 0.60, 1.40], low: [0.88, 0.99, 1.12], high: [1.03, 1, 0.95] },
  passage: { name: 'A pass in the Zagros', exposure: 1.05, fog: [0xa9a291, 26, 190], ground: { soak: 0.7 }, dust: C(0.40, 0.36, 0.30), dusty: 0.22, mist: C(0.19, 0.012, 0.01), trail: C(1, 0.97, 0.9), reach: [5.9, 27], wide: true, lamps: [], air: 0.7, bloom: 0.16, soft: 1.25, burn: 1, fire: 1.3 },
  bridge: { name: 'The great bridge at Shushtar', exposure: 1.02, fog: [0xc9a37a, 32, 260], ground: { soak: 0.4 }, dust: C(0.42, 0.35, 0.26), dusty: 0.1, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.93, 0.82), reach: [9, 27.5], wide: true, lamps: [], air: 0.4, bloom: 0.2, soft: 1.05, burn: 1, fire: 1.5 },
  garden: { name: 'The garden of the great house', exposure: 0.98, fog: [0xbccbd2, 30, 220], ground: { soak: 0.35 }, dust: C(0.42, 0.40, 0.34), dusty: 0.06, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.98, 0.92), reach: 13, grass: { bloom: [C(0.85, 0.72, 0.42), 26], n: 11000, low: C(0.035, 0.075, 0.014), high: C(0.17, 0.30, 0.065), h: 0.17 }, lamps: [], air: 0.35, bloom: 0.18, soft: 1.05, burn: 1, fire: 1.4 },
};
/** Loose stones: how many, what colour, and how wide a yard is kept swept. */
const STONES: Partial<Record<PlaceId, [number, [number, number, number], number?]>> = { valley: [900, [0.30, 0.30, 0.27]], dara: [1700, [0.34, 0.30, 0.24]], desert: [1300, [0.42, 0.33, 0.22]], plain: [1300, [0.34, 0.27, 0.18]], shore: [900, [0.30, 0.28, 0.23]], strait: [1500, [0.36, 0.30, 0.24]], passage: [1900, [0.26, 0.25, 0.23]], town: [1700, [0.24, 0.18, 0.13]], yard: [500, [0.34, 0.27, 0.18], 5] };
interface Surf { floor?: number; weave?: number; size?: [number, number]; c?: string; span?: number; tint?: [number, number, number]; rough: number; metal?: number; over?: string; overspan?: number; bare?: number; pattern?: number; tints?: [number, number, number][]; flat?: [number, number, number]; glow?: [number, number, number]; gloss?: number; water?: number; thin?: number; picture?: string; mesh: MeshInfo }
/** What the day is like. A place is built for clear weather; these change its light and its air. */
export type Sky = 'fog' | 'dust' | 'dusk' | 'night' | 'storm' | 'mist';
interface Air { fog: [number, number, number]; /** Colour of the sun, and how much of it gets through. */ sun: number; share: number; /** Baked light. */ dim: [number, number, number]; env: number; /** The sky is hidden, or tinted like this. */ sky: [number, number, number] | null; exposure: number; snow?: boolean }
const SKIES: Record<Sky, Air> = {
  fog: { fog: [0x8f999f, 4, 54], sun: 0xd8e4f0, share: 0.035, dim: [0.95, 0.95, 0.95], env: 0.8, sky: null, exposure: 1.08, snow: true }, dust: { fog: [0x85664a, 9, 95], sun: 0xffc48c, share: 0.42, dim: [0.60, 0.50, 0.40], env: 0.7, sky: null, exposure: 1 },
  dusk: { fog: [0x6f6872, 34, 270], sun: 0xffc596, share: 0.66, dim: [0.27, 0.34, 0.50], env: 0.5, sky: [0.80, 0.52, 0.42], exposure: 1.14 }, night: { fog: [0x10151d, 12, 120], sun: 0xb4c8ec, share: 0.30, dim: [0.135, 0.165, 0.22], env: 0.26, sky: [0.030, 0.046, 0.088], exposure: 1.6 },
  // The last sun comes in low under the cloud: slate above, gold below. Then the rain.
  storm: { fog: [0x5c666e, 24, 210], sun: 0xffd8a2, share: 0.95, dim: [0.62, 0.62, 0.625], env: 0.55, sky: [0.34, 0.39, 0.46], exposure: 1.25 }, mist: { fog: [0x98a4ac, 26, 330], sun: 0xffeccb, share: 0.72, dim: [0.62, 0.72, 0.84], env: 0.75, sky: [0.74, 0.86, 0.96], exposure: 1.06 },
};
/** Hours with a sky worked out for them; elsewhere the day's own is dimmed and tinted. */
const HOURS = new Set(['valley_dusk', 'dara_dusk', 'plain_dusk', 'bridge_dusk', 'passage_dusk', 'bridge_night', 'desert_night', 'valley_storm', 'dara_storm', 'plain_storm', 'bridge_storm', 'passage_storm', 'shore_storm', 'garden_storm', 'yard_storm']);
interface Meta { mats: Record<string, Surf>; leaf?: MeshInfo; fires: [number, number, number, number][]; lm: { top: number; fire: number }; light: { from: [number, number, number]; tint: [number, number, number]; power: number } }
const PI = Math.PI, v3 = (a: [number, number, number]): any => vec3(...a);

/** Ground that keeps the marks of the fight. */
function marked(g: GroundMap, o: GroundLook, base: { color: any; normal: any; rough: any }, m: THREE.MeshStandardNodeMaterial) {
  const w: any = positionWorld.xz, A: any = g.at_, at = w.div(A.z), off: any = abs(w.sub(A.xy)), here = step(max(off.x, off.y), A.z.mul(0.495)), d: any = (tex(g.tex, at) as any).mul(here), n: any = mx_noise_float(vec3(w.mul(17), 1)).mul(0.6).add(mx_noise_float(vec3(w.mul(61), 4)).mul(0.4));
  const k: any = wet, b = smoothstep(0.24, 0.42, d.r.add(n.mul(0.2).mul(step(0.03, d.r)))).mul(k), thick = smoothstep(0.5, 0.95, d.r), body: any = base.color;
  const px = 1.6 / GroundMap.N, s = (x: number, z: number) => (tex(g.tex, at.add(vec2(x * px, z * px))) as any).g.mul(here), slope = vec2(s(1, 0).sub(s(-1, 0)), s(0, 1).sub(s(0, -1))).mul(o.snow ? 0.9 : 0.22);
  const under = o.snow ? mix(body, body.mul(vec3(0.62, 0.68, 0.78)), d.g.mul(0.7)) : mix(body, body.mul(0.8), d.g.mul(0.6)), red = o.snow ? mix(vec3(0.42, 0.018, 0.016), vec3(0.10, 0.004, 0.005), thick) : mix(mix(FRESH, DARK, thick), body.mul(vec3(0.24, 0.026, 0.018)), o.soak * 0.6);
  const damp = smoothstep(0.03, 0.26, d.r.add(n.mul(0.06).mul(step(0.02, d.r)))).mul(k), rim = smoothstep(0.26, 0.36, d.r).mul(smoothstep(0.52, 0.38, d.r)); m.colorNode = mix(mix(under, under.mul(o.snow ? vec3(0.86, 0.36, 0.34) : vec3(0.55, 0.26, 0.21)), damp.mul(0.8)), red.mul(rim.mul(0.45).oneMinus()), b.mul(0.94)); m.roughnessNode = mix(base.rough, mix(float(0.16 + 0.5 * o.soak), float(0.07 + 0.2 * o.soak), thick), b); m.metalnessNode = float(0);
  // The normal here is world up, bent by footprints and by the surface's own relief.
  const up: any = vec3(slope.x.add(base.normal.x.mul(b.mul(0.6).oneMinus())), 1, slope.y.add(base.normal.y.mul(b.mul(0.6).oneMinus()))).normalize(); m.normalNode = (viewTurn as any).mul(up).normalize(); weathered(m, viewTurn, up, { snow: o.snow, stone: o.soak < 0.2 });
}
const viewTurn: any = uniform(new THREE.Matrix3()).onRenderUpdate(({ camera }: any, self: any) => { (self.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorldInverse); });

export class Place {
  readonly group = new THREE.Group(); readonly sun: THREE.DirectionalLight; sky!: THREE.Texture; fog: THREE.Fog; private env: THREE.Texture | null = null; private lamps: THREE.Light[] = [];
  private flick: any = uniform(1); private right: any = uniform(new THREE.Vector3(1, 0, 0)); private glossy: { m: THREE.MeshStandardNodeMaterial; n: any; k: any }[] = []; /** Everything else gives back a little of the sky too, most at a low angle and where the sky can reach it. */ private matt: { m: THREE.MeshStandardNodeMaterial; open: any }[] = []; private fine = true; private meta!: Meta; private wait = 0; private mid: any = uniform(new THREE.Vector2()); private box = 12;
  /** For whatever must know the sun: which way, how strong, and how far its live shadows reach. */ get daylight() { return { at: this.sun.position.clone().sub(this.sun.target.position).normalize(), power: this.sun.intensity, box: this.box }; }
  /** The lamp that throws the shadows, where a lamp does. */ get torch() { const l = this.lamps.find((q) => q.castShadow); return l ? l.position : null; }
  /** This weather has a sky of its own here. */ own = false; air: Air | null = null; private dim: any = uniform(new THREE.Vector3(1, 1, 1)); private flakes: THREE.Mesh | null = null; private clear: { sun: THREE.Color; power: number } | null = null; back: THREE.Color | null = null;
  /** The White Palace stands behind the plain only when the plain is that of Ctesiphon. */
  capital(on: boolean) { if (this.id === 'plain') for (const m of this.group.children) if (m.name === 'white' || m.name === 'brick') m.visible = on; }
  weather(k?: Sky) {
    this.own = !!k && HOURS.has(`${this.id}_${k}`); this.sky = texture(`sky_${this.id}${this.own ? '_' + k : ''}`, true); this.sky.mapping = THREE.EquirectangularReflectionMapping;
    const a = (this.air = k ? SKIES[k] : null), L = this.look, c = (this.clear ??= { sun: this.sun.color.clone(), power: this.sun.intensity }), f = a?.fog ?? L.fog; this.fog.color.set(f[0]); this.fog.near = f[1]; this.fog.far = f[2]; { const d = a?.dim ?? [1, 1, 1], c = L.cast ?? [1, 1, 1]; this.dim.value.set(d[0] * c[0], d[1] * c[1], d[2] * c[2]); }
    this.sun.color.copy(c.sun); if (a) this.sun.color.set(a.sun); this.strength = this.sun.intensity = c.power * (a?.share ?? 1); this.back = a && a.sky === null ? this.fog.color : null; if (a?.snow && !this.flakes) { this.snowfall(1000); this.flakes = this.group.children.at(-1) as THREE.Mesh; } if (this.flakes) this.flakes.visible = !!a?.snow;
  }
  /** The sun at its full strength in this weather; clouds may take some of it. */ strength = 1; /** Colour of the open air here. */ get breath() { return this.fog.color; }
  private burning: [number, number, number, number][] = []; private order: { f: [number, number, number, number]; d: number }[] = [];
  /** The fires nearest to `p`, for the finish to light their surroundings by. */
  hearths(p: THREE.Vector3, to: { value: THREE.Vector4 }[], t: number) {
    if (!this.order.length) this.order = this.burning.map((f) => ({ f, d: 0 })); for (const o of this.order) o.d = ((o.f[0] - p.x) ** 2 + (o.f[2] - p.z) ** 2) / o.f[3]; this.order.sort((a, b) => a.d - b.d);
    to.forEach((u, i) => { const o = this.order[i]; if (!o) { u.value.set(0, -50, 0, 0); return; } const [x, y, z, s] = o.f, q = x * 3.1 + z; u.value.set(x + 0.05 * Math.sin(t * 5.3 + q), y + s * 0.75, z, s * s * 5.5 * (1 + 0.16 * Math.sin(t * 11.3 + q) * Math.sin(t * 4.1 + q * 2) + 0.10 * Math.sin(t * 23.7 + q))); });
  }
  /** The brightest lamp, where lamps light the place. */ get lamp() { return this.lamps[0] ?? null; }
  private constructor(readonly id: PlaceId, readonly look: PlaceLook) { this.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]); this.sun = new THREE.DirectionalLight(); }

  static async load(id: PlaceId, ground: GroundMap, q: Quality) {
    const p = new Place(id, PLACES[id]); ground.setup(p.look.wide ? 40 : 20); p.box = OPEN.has(id) ? 17 : 12; const k = await pack('p_' + id), M = (p.meta = k.meta as Meta), s = p.sun;
    p.sky = texture('sky_' + id, true); p.sky.mapping = THREE.EquirectangularReflectionMapping; s.color.setRGB(...M.light.tint); s.intensity = M.light.power; s.position.set(...M.light.from).normalize().multiplyScalar(46); s.castShadow = true;
    Object.assign(s.shadow.camera, { left: -p.box, right: p.box, top: p.box, bottom: -p.box, near: 2, far: 76 }); s.shadow.bias = -0.0003; s.shadow.normalBias = 0.018; (s.shadow as unknown as { filterNode: unknown }).filterNode = shadowed; p.group.add(s, s.target); p.setQuality(q); p.fine = q !== 'low';
    for (const l of p.look.lamps) {
      const L = l.shadow ? new THREE.SpotLight(l.tint, l.power, l.reach, 0.95, 0.5, 2) : new THREE.PointLight(l.tint, l.power, l.reach, 2); L.position.set(...l.at); L.userData.power = l.power;
      if (l.shadow) { const S = L as THREE.SpotLight; S.target.position.set(0, 0.6, 0); S.castShadow = true; S.shadow.mapSize.set(1024, 1024); S.shadow.camera.near = 3; S.shadow.camera.far = 32; S.shadow.bias = -0.002; S.shadow.normalBias = 0.02; p.group.add(S.target); } p.lamps.push(L); p.group.add(L);
    }
    const lm = texture(`p_${id}_l`, true), lx = texture(`p_${id}_x`), still: any = lights([s] as any), all: any = lights([s, ...p.lamps] as any);
    for (const [name, o] of Object.entries(M.mats)) { const g = geometry(shape(k, o.mesh)), m = p.surface(o, lm, lx, o.floor ? ground : null); m.lightsNode = o.floor ? all : still; const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = !o.floor && !o.glow; mesh.name = name; mesh.matrixAutoUpdate = false; p.group.add(mesh); }
    if (M.leaf) p.leaves(geometry(shape(k, M.leaf))); p.burning = M.fires; if (M.fires.length) p.flames(id === 'town' ? M.fires.map(([x, y, z, s]) => (s === 1.5 ? [x + Math.sign(x) * 0.9, 0.05, z, 1.15] : s === 0.9 ? [x + Math.sign(x) * 1.6, 0.05, z, 0.8] : [x, y, z, s])) : M.fires); if (p.look.ground.snow) p.snowfall(); if (id === 'town') { p.ashfall(); p.alight(M.fires); p.group.add(wreckage(M.fires)); } if (p.look.grass) p.meadow(p.look.grass, ground); const st = STONES[id]; if (st) { p.stones = [new Stones(Math.round(st[0] * 3.2), p.look.wide ? 34 : 28, st[1], st[2] ?? 0), new Stones(Math.round(st[0] * 0.16), p.look.wide ? 60 : 30, st[1], st[2] ?? 0, true)]; p.group.add(...p.stones.map((q) => q.mesh)); } p.setQuality(q); return p;
  }

  private charred: THREE.DataTexture | null = null;
  /** How black each stretch of the street is, west side and east side. */
  private char() {
    if (this.charred) return this.charred; const N = 256, d = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const z = (i / (N - 1)) * 50 - 25, v = [0.10, 0.10]; for (const [x, , c, s] of this.meta.fires) { if (s !== 1.5) continue; const e = Math.sign(x), g = (at: number, w: number) => Math.exp(-(((z - at) / w) ** 2)), q = e < 0 ? 0 : 1; v[q] = Math.max(v[q], g(c - e, 0.85), 0.85 * g(c + e * 1.3, 0.6), 0.48 * g(c, 3)); } d.set([v[0] * 255, v[1] * 255, 0, 255], i * 4); }
    const t = (this.charred = new THREE.DataTexture(d, N, 1)); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  private surface(o: Surf, lm: THREE.Texture, lx: THREE.Texture, ground: GroundMap | null) {
    if (o.water) return this.river(o);
    const m = new THREE.MeshStandardNodeMaterial(), T: any = varying(attribute('tile', 'vec2'), 'v_metre'), L: any = uv(), x: any = tex(lx, L), K = this.meta.lm; let nm: any = null, col: any, rough: any = float(o.rough), ao: any = float(1);
    if (o.size) { col = (tex(texture(o.c!, true), T.div(vec2(...o.size))) as any).rgb; if (o.weave) { const w: any = tex(texture('t_linen_n', false, true), T.mul(9)); nm = w; col = col.mul(w.b.mul(0.7).add(0.42)); } }
    else if (o.c) { const q = T.div(o.span!), t: any = tex(texture(o.c + '_c', true, true), q); nm = tex(texture(o.c + '_n', false, true), q); col = t.rgb.mul(v3(o.tint ?? [1, 1, 1]));
      if (OPEN.has(this.id) && o.c === 't_steppe') { // no two stretches alike: the same earth at other sizes and angles, and slow changes from dry to damp
        const w: any = positionWorld.xz, T2 = texture(o.c + '_c', true, true), avg: any = (tex(T2, q) as any).level(9).g.max(0.02), far = (a: number, c: number, s: number) => (tex(T2, vec2(w.x.mul(c).add(w.y.mul(s)), w.y.mul(c).sub(w.x.mul(s))).div(a)) as any).level(2).g.div(avg).sub(1), big = far(71, 0.83, 0.56), mid = far(19, 0.42, -0.91), k: any = big.mul(1.7).add(mid.mul(0.9)).clamp(-1, 1), dist = smoothstep(9, 45, (positionView as any).length());
        const t2: any = tex(T2, vec2(q.x.mul(0.52).sub(q.y.mul(0.31)), q.x.mul(0.31).add(q.y.mul(0.52)))); col = mix(col, t2.rgb.mul(v3(o.tint ?? [1, 1, 1])), dist.mul(0.5).add(0.18)).mul(mix(vec3(0.56, 0.60, 0.55), vec3(1.34, 1.25, 1.10), k.mul(0.5).add(0.5)).mul(mix(1, 0.80, smoothstep(0.10, 0.42, mx_noise_float(vec3(w.mul(0.115), 5)).add(mx_noise_float(vec3(w.mul(0.47), 9)).mul(0.45))))));
        // Beyond the field: bare rock where it is steep, and scrub seen from too far off to be leaves.
        const out = smoothstep(58, 70, max(abs(w.x), abs(w.y))), r2: any = tex(texture('t_rock_c', true, true), vec2(w.x.add(w.y), positionWorld.y.mul(1.4).add(w.x.mul(0.35))).div(13)), steep = smoothstep(0.93, 0.74, normalWorld.y.add(big.mul(0.10))).mul(out), sc: any = mx_noise_float(vec3(w.mul(0.42), 2)).add(mx_noise_float(vec3(w.mul(1.1), 6)).mul(0.6)), scrub = smoothstep(0.28, 0.46, sc.add(k.mul(-0.22))).mul(out).mul(steep.oneMinus());
        col = mix(mix(col, r2.rgb.mul(v3(this.id === 'desert' ? [1.35, 1.12, 0.85] : [1.05, 0.98, 0.88])), steep.mul(0.9)), v3(this.id === 'valley' ? [0.050, 0.078, 0.022] : this.id === 'desert' ? [0.21, 0.165, 0.085] : [0.115, 0.108, 0.052]), scrub.mul(0.8));
      } }
    else if (o.pattern) { const q = T.div(o.span!), t: any = tex(texture('t_roundel', false, true), q), c = o.tints!, w: any = tex(texture('t_linen_n', false, true), T.mul(24)); nm = w; col = mix(mix(v3(c[0]), v3(c[1]), t.r), v3(c[2]), t.g).mul(w.b.mul(0.5).add(0.5)); rough = rough.sub(t.r.mul(0.15)); }
    else col = v3(o.flat!);
    if (o.over) { // plaster fallen away from the masonry behind it, more so near the ground
      const q = T.div(o.overspan!), t: any = tex(texture(o.over + '_c', true, true), q), n2: any = tex(texture(o.over + '_n', false, true), q), lim = 0.80 - (o.bare ?? 0), v = x.b.add(smoothstep(1.3, 0, positionWorld.y).mul(0.12)).add(nm.b.sub(0.8).mul(0.22)).add(n2.b.sub(0.7).mul(0.10)), gone = smoothstep(lim, lim + 0.02, v), lip = smoothstep(lim - 0.045, lim, v).mul(gone.oneMinus());
      col = mix(col.mul(lip.mul(0.28).oneMinus()), t.rgb.mul(smoothstep(lim, lim + 0.07, v).mul(0.42).add(0.55)), gone); nm = mix(nm, n2, gone);
    }
    if (OPEN.has(this.id) && o.c === 't_steppe') col = col.mul(this.id === 'valley' ? vec3(0.80, 0.86, 0.62) : this.id === 'desert' ? vec3(0.88, 0.84, 0.80) : vec3(0.76, 0.72, 0.68)); /* deep pasture, and bare earth darker than straw */
    if (nm) { ao = nm.b; col = col.mul(ao.mul(0.35).add(0.65)); }
    const snowy = this.look.ground.snow && !o.floor && !o.metal && !o.glow && o.c !== 't_snow';
    if (snowy) { // snow settles on whatever faces the open sky
      const sky = (tex(lm, L) as any).g, k = smoothstep(0.46, 0.66, normalWorld.y.add(mx_noise_float(positionWorld.mul(2.3)).mul(0.24)).add(nm ? nm.b.sub(0.7).mul(0.3) : 0)).mul(smoothstep(0.16, 0.34, sky)); col = mix(col.mul(0.86), vec3(0.74, 0.79, 0.86), k); rough = mix(rough, float(0.8), k); if (nm) nm = mix(nm, vec3(0.5, 0.5, 0.95), k.mul(0.8));
    }
    if (this.id === 'town' && !o.glow) { // smoke has climbed the walls above every burning door, and ash lies in front of them
      const W: any = positionWorld, side = step(0, W.x), wob = mx_noise_float(vec3(W.z.mul(1.3), W.y.mul(0.8), 3)), s2: any = tex(this.char(), vec2(W.z.add(wob.mul(0.5)).add(25).div(50), 0.5)), k: any = mix(s2.r, s2.g, side), fine = mx_noise_float(vec3(W.z.mul(5), W.y.mul(1.2), 8)).mul(0.5).add(0.5);
      const up: any = ground ? smoothstep(5.8, 9.2, abs(W.x)).mul(0.85) : smoothstep(0.9, 2.5, W.y.add(wob.mul(0.6))).mul(smoothstep(7.5, 3.2, W.y).mul(0.55).add(0.45)).add(smoothstep(0.7, 0.0, W.y).mul(0.4)), d = k.mul(up).mul(fine.mul(0.55).add(0.62)).min(0.93); col = mix(col, col.mul(vec3(0.10, 0.085, 0.075)), d); rough = mix(rough, float(0.95), d);
    }
    if (!ground) col = mix(col, col.mul(vec3(0.60, 0.49, 0.37)), smoothstep(1.5, 0, positionWorld.y.add(x.b.mul(0.9))).mul(o.metal || o.gloss || snowy ? 0 : 0.6)).mul(x.b.sub(0.5).mul(0.22).add(1));
    // Soft light from the baked picture; sun and fire are live, with standing shadows from the second picture.
    const soft = (tex(lm, L) as any).rgb.mul(K.top * PI * this.look.soft).mul(this.dim), burn = x.g.mul(x.g).mul(K.fire * PI * this.look.burn).mul(this.flick).mul(vec3(1, 0.52, 0.22)), rel: any = positionWorld.xz.sub(this.mid), far = this.look.wide ? this.box * 0.62 : this.look.lamps.length ? 6.5 : 9.6, near = smoothstep(this.look.wide ? this.box * 0.8 : 11, far, max(abs(rel.x), abs(rel.y))); m.lightMapNode = soft.add(ground ? burn.mul(mix(float(1), float(0.35), near)) : burn).mul(ao.mul(0.6).add(0.4));
    (m as any).receivedShadowNode = (s: any) => s.mul(mix(x.r, float(1), near)); // close by, the live shadow is sharper and enough on its own
     (m as any).setupEnvironment = () => null;
    if (ground) marked(ground, o.gloss ? { soak: 0.1 } : this.look.ground, { color: col, normal: vec2(nm.x.mul(2).sub(1), nm.y.mul(-2).add(1)).mul(o.gloss ? 0.25 : 1), rough }, m);
    else { m.colorNode = col; m.roughnessNode = rough; m.metalnessNode = float(o.metal ?? 0); if (nm) m.normalNode = facing(lift(bent(nm))); }
    if (o.metal || o.gloss) this.glossy.push({ m, n: col, k: o.metal ?? 0 }); else if (!o.glow && this.fine) this.matt.push({ m, open: (tex(lm, L) as any).rgb.dot(vec3(0.3, 0.6, 0.1)).mul(K.top * PI * 1.5).min(1).mul(ao) }); if (o.glow) m.emissiveNode = v3(o.glow).mul(this.flick).mul(2.2); if (o.thin) m.side = THREE.DoubleSide; return m;
  }
  private leaves(g: THREE.BufferGeometry) {
    const m = new THREE.MeshStandardNodeMaterial(), t: any = tex(texture('t_leaf', true)), c: any = attribute('color', 'vec3'), L: any = uv(), blur: any = max((L.dFdx().mul(vec2(1024, 512)) as any).length(), (L.dFdy().mul(vec2(1024, 512)) as any).length()).max(1).log2(), alpha = t.a.mul(blur.mul(0.34).add(1)); /* far off the small pictures of the leaves are thin, so they are made up for */ m.colorNode = vec4(mix(mix(t.rgb.mul(vec3(0.54, 0.62, 0.40)), vec3(0.185, 0.150, 0.072).mul(t.g.mul(2.6).add(0.25)), step(c.b, c.r.mul(0.4)).mul(step(c.r.mul(0.6), c.g))), t.rgb.mul(mix(vec3(1, 1, 1), vec3(0.72, 0.05, 0.07), c.b.div(c.r.max(0.01)))), step(c.g, c.r.mul(0.4))).mul(c.r.mul(c.r)), alpha); m.alphaTest = 0.45; m.roughnessNode = float(1); m.side = THREE.DoubleSide; m.envMapIntensity = 0.75; m.normalNode = (viewTurn as any).mul(varying(attribute('normal', 'vec3'), 'v_leafn')).normalize(); m.alphaToCoverage = true;
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; this.group.add(mesh);
  }
  /** Fire: overlapping sheets that always face the eye, torn upward by rising noise, with sparks above. */
  /** A ring of fire to stand in, hidden until it is wanted. */
  ring() { const r = this.flames(Array.from({ length: 8 }, (_, k) => { const a = k * 2.4, d = 0.34 + 0.32 * ((k * 0.618) % 1); return [Math.sin(a) * d, 0, Math.cos(a) * d, 0.30 + 0.34 * ((k * 0.37) % 1)] as [number, number, number, number]; }), 2) as THREE.Mesh; r.visible = false; return r; }
  /** Patches of burning ground, kept ready. */
  /** Flames that clothe a man, at life size. */
  coats(n: number) { return Array.from({ length: n }, (_, q) => { const r = this.flames(Array.from({ length: 13 }, (_, k) => { const a = (k + q * 0.37) * 2.4, y = (k / 13) * 1.25; return [Math.sin(a) * 0.17, y, Math.cos(a) * 0.17, 0.42 + 0.22 * ((k * 0.618) % 1)] as [number, number, number, number]; }), 2) as THREE.Mesh; r.visible = false; return r; }); }
  pools(n: number) {
    // Burning oil lies on the ground: a bed of it glows and crawls, with many low tongues and a few tall ones standing in it.
    const g = new THREE.CircleGeometry(1.12, 28).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial(), P: any = positionWorld, t: any = time, d: any = positionGeometry.xz.length(), a = mx_noise_float(vec3(P.x.mul(3.1), P.z.mul(3.1), t.mul(0.9))), b = mx_noise_float(vec3(P.x.mul(9).add(a.mul(2)), P.z.mul(9), t.mul(2.2))), rim = smoothstep(1.0, 0.55, d.add(a.mul(0.22))), hot = rim.mul(smoothstep(-0.35, 0.65, a.add(b.mul(0.7))));
    m.colorNode = mix(vec3(0.55, 0.05, 0.004), vec3(1.0, 0.50, 0.10), hot).mul(hot).mul(this.look.fire * 0.8); m.opacityNode = rim.mul(0.55); m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.depthWrite = false; m.fog = false;
    return Array.from({ length: n }, (_, q) => {
      const r = this.flames(Array.from({ length: 34 }, (_, k) => { const a = (k + q * 0.37) * 2.4, d = Math.sqrt((k + 0.4) / 34) * 0.97, luck = (k * 0.37) % 1, tall = k % 5 === 0 ? 0.52 + 0.34 * luck : k % 2 ? 0.17 + 0.10 * luck : 0.27 + 0.14 * luck; return [Math.sin(a) * d, -tall * 0.05, Math.cos(a) * d, tall * (1.1 - d * 0.35)] as [number, number, number, number]; }), 2) as THREE.Mesh;
      const bed = new THREE.Mesh(g, m); bed.position.y = 0.035; bed.renderOrder = 5; r.add(bed); r.visible = false; return r;
    });
  }
  private flames(list: [number, number, number, number][], sheets = 4): THREE.Mesh {
    const all: number[] = []; for (const [x, y, z, s] of list) { /* a fire is a crowd of tongues of every height round one or two tall ones, not one flame */ const n = sheets < 4 ? sheets : s > 0.6 ? 9 : 5; for (let k = 0; k < n; k++) { const d = k ? s * (0.10 + 0.30 * Math.sqrt(k / n)) : 0; all.push(x + Math.cos(k * 2.4) * d, y - s * 0.06, z + Math.sin(k * 2.4) * d, k ? -s * (0.34 + 0.52 * ((k * 0.618) % 1)) : s * 0.94); } }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = all.length / 4;
    const at: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(all), 4), 'vec4'), m = new THREE.MeshBasicNodeMaterial(), p: any = positionGeometry, s = abs(at.w), own: any = at.x.mul(12.9).add(at.z.mul(78.2)).add(at.w.mul(37.7)), luck: any = vec2((own.sin() as any).mul(437.585).fract(), ((own.add(4.1) as any).sin() as any).mul(231.13).fract()), leap: any = luck.x.mul(0.55).add(0.72).add((time.mul(luck.y.mul(1.6).add(1.3)).add(own) as any).sin().mul(0.13)); m.positionNode = at.xyz.add((this.right as any).mul(p.x.mul(s).mul(1.7))).add(vec3(0, 1, 0).mul(p.y.mul(s).mul(1.9).mul(leap)));
    // No two flames alike: each has its own height, width, lean and second tongue.
    const V: any = varying(luck, 'v_fluck'), U: any = uv().sub(vec2(0.5, 0)).mul(vec2(2.7, 1)), h = U.y, seed: any = varying(at.x.mul(3.1).add(at.z.mul(1.7)).add(at.w.mul(9)), 'v_seed'), t: any = time;
    const n1 = mx_noise_float(vec3(U.x.mul(1.3), h.mul(1.7).sub(t.mul(1.7)), seed.add(t.mul(0.35)))), n2 = mx_noise_float(vec3(U.x.mul(3.3).add(n1), h.mul(3.0).sub(t.mul(3.1)), seed.add(5))), n3 = mx_noise_float(vec3(U.x.mul(8), h.mul(5.5).sub(t.mul(5.2)), seed.add(11)));
    const x = U.x.sub(V.y.sub(0.5).mul(0.9).mul(h.mul(h))).div(V.x.mul(0.55).add(0.68)).add(n1.mul(0.55).mul(h)).add(n2.mul(0.30).mul(h.mul(0.8).add(0.08))), foot = smoothstep(0, 0.20, h.sub(U.x.mul(U.x).mul(0.42)).add(n2.mul(0.05))), lobe = V.y.mul(0.35).add(0.42), h2 = h.div(lobe), x2 = U.x.add(V.y.sub(0.5).mul(1.5)).add(n1.mul(0.4).mul(h2)).add(n2.mul(0.22).mul(h2)), w2 = foot.mul(pow(h2.oneMinus().max(0), 0.8)).mul(0.36), w = foot.mul(pow(h.mul(0.92).oneMinus().max(0), 0.72)).mul(0.60), tear = n2.mul(0.62).add(n3.mul(0.46)).mul(h.mul(1.15).add(0.10)), body = max(smoothstep(0, 0.30, w.sub(abs(x)).sub(tear.max(-0.2).mul(0.55))), smoothstep(0, 0.26, w2.sub(abs(x2)).sub(tear.max(-0.2).mul(0.4)))), heat = body.mul(h.mul(0.92).oneMinus()).mul(smoothstep(-0.05, 0.30, h).mul(0.4).add(0.6)).add(n3.mul(0.09)).add(n2.mul(0.05));
    // Burning things stand partly in the way of what is behind them: in daylight a flame that only added light would go white where it is thick.
    m.colorNode = mix(mix(vec3(0.42, 0.030, 0.003), vec3(0.95, 0.235, 0.018), smoothstep(0.05, 0.40, heat)), vec3(1.0, 0.62, 0.17), smoothstep(0.52, 0.98, heat)).mul(body.mul(body)).mul(this.look.fire); m.opacityNode = body.mul(body).mul(0.50); m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.depthWrite = false; m.fog = false; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; this.group.add(mesh); return mesh;
    const big = list.filter((f) => f[3] > 0.6); if (!big.length || sheets < 4) return mesh; const per = 14, e: number[] = []; for (const f of big) for (let k = 0; k < per; k++) e.push(f[0], f[1] + 0.2, f[2], f[3], Math.random(), Math.random(), Math.random(), Math.random());
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(e), 8), c = new THREE.InstancedBufferGeometry(), r = new THREE.PlaneGeometry(1, 1); c.index = r.index; c.setAttribute('position', r.attributes.position); c.setAttribute('uv', r.attributes.uv); c.setAttribute('home', new THREE.InterleavedBufferAttribute(ib, 4, 0)); c.setAttribute('luck', new THREE.InterleavedBufferAttribute(ib, 4, 4)); c.instanceCount = e.length / 8;
    const H: any = attribute('home', 'vec4'), L: any = attribute('luck', 'vec4'), age: any = t.mul(L.x.mul(0.25).add(0.22)).add(L.y).fract(), wob = vec3((age.mul(9).add(L.z.mul(20)) as any).sin(), 0, (age.mul(8).add(L.w.mul(20)) as any).cos()).mul(age.mul(0.32).add(0.05)), k = new THREE.MeshBasicNodeMaterial(), sz = H.w.mul(0.011).mul(L.z.add(0.6));
    k.positionNode = H.xyz.add(vec3(L.z.sub(0.5).mul(0.3), age.mul(age.mul(0.5).add(1)).mul(2.1), L.w.sub(0.5).mul(0.3)).mul(H.w)).add(wob.mul(H.w)).add((this.right as any).mul(p.x.mul(sz))).add(vec3(0, 1, 0).mul(p.y.mul(sz).mul(1.6))); k.colorNode = vec3(1, 0.36, 0.06).mul(5); k.opacityNode = smoothstep(0.5, 0.1, uv().sub(0.5).length()).mul(varying(smoothstep(1, 0.4, age).mul(step(0.35, L.w)), 'v_life')); k.transparent = true; k.blending = THREE.AdditiveBlending; k.depthWrite = false; k.fog = false; const s2 = new THREE.Mesh(c, k); s2.frustumCulled = false; s2.renderOrder = 6; this.group.add(s2);
  }

  /** Wind-stirred grass around the eye. Each tuft keeps its place in the world; the patch travels with the player. */
  private meadow(o: NonNullable<PlaceLook['grass']>, ground: GroundMap) {
    const V: number[] = [], U: number[] = [], ix: number[] = []; for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.05 + 0.02 * k, x = Math.sin(a) * r, z = Math.cos(a) * r, w = 0.012 + 0.003 * (k % 3), h = 0.6 + 0.4 * ((k * 0.618) % 1), c = Math.cos(a * 1.7) * w, s = Math.sin(a * 1.7) * w, b = V.length / 3, bx = Math.sin(a) * 0.16, bz = Math.cos(a) * 0.16; V.push(x - c, 0, z - s, x + c, 0, z + s, x + bx * 0.35 - c * 0.7, h * 0.55, z + bz * 0.35 - s * 0.7, x + bx * 0.35 + c * 0.7, h * 0.55, z + bz * 0.35 + s * 0.7, x + bx, h, z + bz); U.push(0, 0, 0.55, 0.55, 1); ix.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('up', new THREE.Float32BufferAttribute(U, 1)); g.setIndex(ix); g.instanceCount = o.n; const r = new Float32Array(o.n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); this.tufts = g;
    const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), span = this.look.wide ? 46 : 30, c: any = this.look.wide ? this.mid : vec2(0, 0), low = c.sub(span / 2), p: any = s.xy.mul(span).sub(low).mod(vec2(span, span)).add(low), up: any = attribute('up', 'float'), P: any = positionGeometry, d = p.sub(c).length();
    const clump = smoothstep(-0.25, 0.35, mx_noise_float(vec3(p.mul(0.16), 3)).add(mx_noise_float(vec3(p.mul(0.6), 8)).mul(0.4))), lane = this.look.wide ? float(1) : step(2.75, abs(p.x)).mul(step(2.75, abs(p.y))).mul(step(6.6, max(abs(p.x), abs(p.y)))).mul(step(max(abs(p.x), abs(p.y)), 14.5)), edge = this.look.wide ? smoothstep(span / 2, span / 2 - 5, d) : float(1);
    const tall = step(0.89, s.w.mul(7.3).fract()).mul(0.75).add(1), flat: any = (tex(ground.tex, p.div((ground.at_ as any).z)) as any).level(0), trod = smoothstep(0.75, 0.2, flat.g.add(flat.r)), size = s.z.mul(0.7).add(0.5).mul(tall).mul(o.h).mul(clump).mul(lane).mul(edge).mul(trod.mul(0.75).add(0.25)), turn: any = s.w.mul(6.283), ca = turn.cos(), sa = turn.sin(), blow: any = lean(p), wind = blow.mul((time.mul(5.1).add(s.w.mul(20)) as any).sin().mul(0.16).add(1)), dip: any = up.mul(up).mul(wind.mul(wind)).mul(0.35).min(0.6).oneMinus();
    const q = vec3(P.x.mul(ca).add(P.z.mul(sa)).mul(o.h * 2.4).add(windward.x.mul(wind).mul(up.mul(up)).mul(size).mul(1.1)), P.y.mul(size).mul(dip), P.z.mul(ca).sub(P.x.mul(sa)).mul(o.h * 2.4).add(windward.y.mul(wind).mul(up.mul(up)).mul(size).mul(1.1))), m = new THREE.MeshStandardNodeMaterial(); m.positionNode = vec3(p.x, 0, p.y).add(q.mul(vec3(step(0.02, size), 1, step(0.02, size)))); m.normalNode = (viewTurn as any).mul(vec3(0.15, 1, 0.1)).normalize(); const k: any = varying(up.mul(s.z.mul(0.5).add(0.6)), 'v_up'), hue: any = varying(s.w, 'v_hue');
    m.colorNode = mix(vec3(o.low.r, o.low.g, o.low.b), vec3(o.high.r, o.high.g, o.high.b).mul(hue.mul(0.5).add(0.7)), k.clamp(0, 1)); if (o.bloom) { const [f, n2] = o.bloom; m.colorNode = mix(m.colorNode as any, vec3(f.r, f.g, f.b), step(1 - n2 / 1000, hue).mul(step(0.72, varying(up, 'v_tip')))); } { // the sun shines through a blade seen against it, and one tuft in nine has gone to straw
      const see: any = varying((vec3(p.x, 0.4, p.y) as any).sub(cameraPosition).normalize(), 'v_see'), back = (see as any).normalize().dot(toSun).max(0).pow(5).mul(k.clamp(0, 1)), straw: any = varying(step(0.89, s.w.mul(7.3).fract()), 'v_straw'); m.colorNode = mix(m.colorNode as any, vec3(0.30, 0.225, 0.10).mul(k.mul(0.7).add(0.3)), straw.mul(0.8)).mul(back.mul(vec3(3.2, 2.9, 1.2)).add(1)); }
    m.roughnessNode = float(0.9); m.side = THREE.DoubleSide; m.envMapIntensity = 0.3; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; this.group.add(mesh); this.grass = mesh;
  }
  private stones: Stones[] = []; private tufts: THREE.InstancedBufferGeometry | null = null; private grass: THREE.Mesh | null = null;
  /** Sparks and ash on the hot wind of the burning town. */
  /** Fire where it can be seen: along the broken wall tops and out of the burnt doorways, with smoke standing over the roofs. */
  private alight(inside: [number, number, number, number][]) {
    const out: [number, number, number, number][] = [], up: [number, number, number, number][] = [];
    inside.filter((f) => f[3] === 1.5).forEach(([x, y, z], i) => {
      const s = Math.sign(x), wall = x - s * 1.9, H = y / 0.28, r = (k: number) => (Math.sin((i + 1) * 12.9 + k * 78.2) * 43758.5453) % 1, a = (k: number) => Math.abs(r(k));
      for (let k = 0; k < 4; k++) out.push([wall + s * 0.28, H * 0.5 + a(k) * 0.25, z - 2.1 + k * 1.4 + r(k + 5) * 0.4, 0.7 + a(k + 9) * 0.9]);
      out.push([wall - s * 0.16, 0.05, z - s, 1.05], [wall - s * 0.22, 0.02, z - s + 0.45, 0.6]); if (i % 2) out.push([wall - s * 0.9, 0.02, z + r(20) * 2, 0.45]); up.push([wall + s * 2.2, H * 0.62, z, 5.5 + a(30) * 3]);
    });
    this.flames(out, 3); this.smoke(up);
  }
  /** Columns of smoke, each a few soft sheets that climb, spread and lean with the wind; lit red from below. */
  private smoke(list: [number, number, number, number][], sheets = 5) {
    const all: number[] = [], b: number[] = []; for (const [x, y, z, s] of list) for (let k = 0; k < sheets; k++) { all.push(x, y, z, s); b.push(k / sheets, (x * 0.37 + z * 0.71 + k * 0.618) % 1); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = all.length / 4;
    const at: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(all), 4), 'vec4'), l: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(b), 2), 'vec2'), t: any = time, age: any = l.x.add(t.mul(0.045)).fract(), e: any = positionGeometry, size = at.w.mul(age.mul(1.25).add(0.45)), m = new THREE.MeshBasicNodeMaterial();
    m.positionNode = at.xyz.add(vec3(age.mul(age).mul(6), age.mul(13), age.mul(2))).add((this.right as any).mul(e.x.mul(size))).add(vec3(0, 1, 0).mul(e.y.mul(size)));
    const a: any = varying(age, 'v_sage'), sd: any = varying(l.y.mul(31).add(l.x.mul(7)), 'v_sseed'), U: any = uv().sub(0.5).mul(2), n = mx_noise_float(vec3(U.mul(1.5), sd.add(t.mul(0.12)))).add(mx_noise_float(vec3(U.mul(3.6), sd.add(t.mul(0.2)))).mul(0.5)), body = smoothstep(1.0, 0.25, U.length().add(n.mul(0.45)));
    m.colorNode = mix(vec3(0.34, 0.085, 0.022), vec3(0.030, 0.020, 0.017), smoothstep(0.0, 0.42, a.add(U.y.mul(0.10)).add(n.mul(0.08)))); m.opacityNode = body.mul(smoothstep(1, 0.72, max(abs(U.x), abs(U.y)))).mul(smoothstep(0, 0.10, a)).mul(smoothstep(1, 0.45, a)).mul(0.62); m.transparent = true; m.depthWrite = false; m.fog = false; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; this.group.add(mesh);
  }
  private ashfall(n = 420) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
    const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), t: any = time, box = vec3(26, 9, 26), m = new THREE.MeshBasicNodeMaterial(), at = s.xyz.mul(box).add(vec3(0.9, 0.55, 0.4).mul(t.mul(s.w.mul(0.8).add(0.5)))).add(vec3((t.mul(s.w.add(1)).add(s.x.mul(40)) as any).sin().mul(0.4), 0, (t.mul(s.x.add(1.2)).add(s.z.mul(40)) as any).sin().mul(0.4))), c: any = cameraPosition, low = vec3(c.x.sub(13), 0, c.z.sub(13)), p: any = at.sub(low).mod(box).add(low), size = s.w.mul(0.008).add(0.004), e: any = positionGeometry, hot: any = varying(step(0.45, s.y), 'v_hot');
    m.positionNode = p.add((this.right as any).mul(e.x.mul(size).mul(2))).add(vec3(0, 1, 0).mul(e.y.mul(size).mul(2))); m.colorNode = mix(vec3(0.10, 0.08, 0.07), vec3(2.6, 0.75, 0.12), hot); m.opacityNode = smoothstep(0.5, 0.2, uv().sub(0.5).length()).mul(smoothstep(0.6, 1.8, varying(p.sub(c).length(), 'v_af'))).mul(0.8); m.transparent = true; m.depthWrite = false; m.fog = false; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; this.group.add(mesh);
  }
  /** Moving water: ripples that bend the reflection, darker where you look straight down. */
  private river(o: Surf) {
    const m = new THREE.MeshStandardNodeMaterial(), w: any = positionWorld.xz, t: any = time, big = this.id === 'bridge' || this.id === 'shore' || this.id === 'strait', f = big ? 0.9 : 5, h = (q: any) => mx_noise_float(vec3(q.x.mul(f).add(t.mul(big ? 0.9 : 0.25)), q.y.mul(f * 1.4), t.mul(0.5))).add(mx_noise_float(vec3(q.x.mul(f * 2.7).add(t.mul(1.1)), q.y.mul(f * 3.3), t.mul(0.8))).mul(0.45)), e = 0.08 / f, a = h(w), n = vec3(h(w.add(vec2(e, 0))).sub(a).mul(big ? -0.8 : -0.35), 1, h(w.add(vec2(0, e))).sub(a).mul(big ? -0.8 : -0.35)).normalize();
    const V: any = cameraPosition.sub(positionWorld).normalize(), F = pow(float(1).sub(max(dot(n, V), 0)), 5).mul(0.96).add(0.03), R: any = V.negate().sub(n.mul(dot(V.negate(), n).mul(2))), sky: any = above(R);
    if (this.id === 'bridge') m.positionNode = (positionGeometry as any).mul(vec3(6, 1, 1)); /* wind lies on wide water in lanes: here ruffled and dull, there smooth and full of sky */ const lanes: any = big ? smoothstep(-0.30, 0.34, mx_noise_float(vec3(w.x.mul(0.020).add(t.mul(0.012)), w.y.mul(0.085), 2)).add(mx_noise_float(vec3(w.x.mul(0.07), w.y.mul(0.26).add(t.mul(0.03)), 6)).mul(0.45))) : float(0.5); m.colorNode = v3(o.flat!).mul(a.mul(0.25).add(1)).mul(lanes.mul(-0.5).add(1.25)); m.roughnessNode = lanes.mul(-0.22).add(big ? 0.38 : 0.41); m.normalNode = (viewTurn as any).mul(n).normalize(); m.emissiveNode = sky.rgb.min(vec3(6)).mul(F).mul(lanes.mul(0.75).add(0.55)); m.lightsNode = lights([this.sun] as any); (m as any).setupEnvironment = () => null; m.lightMapNode = vec3(0.5, 0.55, 0.6).mul(this.dim) as any; return m;
  }
  /** On wide ground the live shadows, the grass and the marks underfoot travel with whoever is watched. */
  follow(p: THREE.Vector3, ground: GroundMap) {
    if (!this.look.wide) return; ground.follow(p.x, p.z); const texel = (this.box * 2) / this.sun.shadow.mapSize.x, d = this.sun.position.clone().sub(this.sun.target.position), r = new THREE.Vector3(0, 1, 0).cross(d).normalize(), u = d.clone().normalize().cross(r), a = Math.round(p.dot(r) / texel) * texel, b = Math.round(p.dot(u) / texel) * texel, f = p.dot(d.clone().normalize());
    this.sun.target.position.copy(r.multiplyScalar(a)).addScaledVector(u, b).addScaledVector(d.clone().normalize(), f); this.sun.position.copy(this.sun.target.position).add(d); this.mid.value.set(p.x, p.z); for (const s of this.stones) s.mid.value.set(p.x, p.z);
  }
  /** Snow coming down: every flake's path is worked out on the graphics card. */
  private snowfall(n = 1400) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
    const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(r, 4), 'vec4'), t: any = time, box = vec3(24, 11, 24), m = new THREE.MeshBasicNodeMaterial(), sway = vec3((t.mul(s.w.add(0.6)).add(s.x.mul(40)) as any).sin().mul(0.22), 0, (t.mul(s.x.add(0.5)).add(s.w.mul(40)) as any).sin().mul(0.22));
    const at = s.xyz.mul(box).add(vec3(0.55, -1, 0.25).mul(t.mul(s.w.mul(0.5).add(0.75)))).add(sway), c: any = cameraPosition, low = vec3(c.x.sub(12), 0, c.z.sub(12)), p: any = at.sub(low).mod(box).add(low), size = s.w.mul(0.010).add(0.007), d = p.sub(c).length(), e: any = positionGeometry;
    m.positionNode = p.add((this.right as any).mul(e.x.mul(size).mul(2))).add(vec3(0, 1, 0).mul(e.y.mul(size).mul(2.4))); m.colorNode = vec3(0.55, 0.62, 0.75).mul(this.flick.mul(0.2).add(0.8)); m.opacityNode = smoothstep(0.5, 0.18, uv().sub(0.5).length()).mul(smoothstep(0.5, 1.8, varying(d, 'v_far'))).mul(0.75); m.transparent = true; m.depthWrite = false; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; this.group.add(mesh);
  }
  /** What polished things see: the place itself, from where the fight is. */
  reflections(r: THREE.WebGPURenderer) {
    const home = this.group.parent, s = new THREE.Scene(); breathe(this); if (this.back) s.background = this.back; else (s as unknown as { backgroundNode: unknown }).backgroundNode = behind; (s as unknown as { fogNode: unknown }).fogNode = haze; const pm = new THREE.PMREMGenerator(r), was = this.group.position.clone(); this.group.position.y = -1.3; if (this.grass) this.grass.visible = false; s.add(this.group); this.group.updateMatrixWorld(true);
    this.env = pm.fromScene(s, 0.02, 0.1, 160).texture; pm.dispose(); s.remove(this.group); if (this.grass) this.grass.visible = true; home?.add(this.group); this.group.position.copy(was); this.group.updateMatrixWorld(true);
    for (const { m, n, k } of this.glossy) { const f = pow(float(1).sub(max(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()), 0)), 5), see: any = pmremTexture(this.env!, reflectVector, m.roughnessNode as any); m.emissiveNode = see.rgb.mul(k ? n : f.mul(0.9).add(0.035)).mul(this.dim); m.needsUpdate = true; } for (const { m, open } of this.matt) { const R: any = m.roughnessNode, v: any = cameraPosition.sub(positionWorld).normalize(), N: any = normalWorld, f = pow(float(1).sub(max(dot(N, v), 0)), 5).mul(max(float(1).sub(R), 0.04).sub(0.04)).add(0.04), see: any = pmremTexture(this.env!, reflectVector, R); m.emissiveNode = see.rgb.mul(f).mul(open).mul(this.dim); m.needsUpdate = true; } return this.env;
  }
  setQuality(q: Quality) { if (this.tufts) this.tufts.instanceCount = Math.round(this.look.grass!.n * { high: 1, medium: 0.65, low: 0.35 }[q]); for (const s of this.stones) s.share({ high: 1, medium: 0.7, low: 0.4 }[q]); }
  setShade(q: Quality) { const n = q === 'low' ? 768 : q === 'high' ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } }
  update(t: number, dt: number, cam: THREE.Camera, motes: Motes) {
    const f = 1 + 0.13 * Math.sin(t * 11.3) * Math.sin(t * 4.1) + 0.09 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 2.3); this.flick.value = f; for (const l of this.lamps) l.intensity = l.userData.power * f; const e = cam.matrixWorld.elements; this.right.value.set(e[0], 0, e[2]).normalize();
    // Dust hanging in the light.
    if (dt > 0 && (this.wait -= dt) < 0 && this.look.air > 0) { this.wait = 0.16 / this.look.air; const a = Math.random() * 6.28, r = 1 + Math.random() * 6; motes.emit({ x: cam.position.x * 0.4 + Math.sin(a) * r, y: 0.3 + Math.random() * 2.6, z: cam.position.z * 0.4 + Math.cos(a) * r }, { x: 0.05, y: 0.02, z: 0.03 }, this.look.dust, 0.5 + Math.random() * 0.9, 0.05, 5 + Math.random() * 4, 0.02 * this.look.air, 0.1, 0); }
  }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.sun.dispose(); for (const l of this.lamps) l.dispose(); this.env?.dispose(); }
}

