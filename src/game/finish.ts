// How the picture is finished. The scene is drawn once into three sheets: its light, its surfaces
// (which way they face, how rough, how much of their light is the sun's own) and how far each point
// has moved since the last picture. Everything after that is worked out from those sheets:
//   shade   soft darkening where surfaces meet, and the short shadow where a thing touches another   (half size)
//   mirror  what wet and polished surfaces reflect of the scene itself                               (half size)
//   air     mist and dust between the eye and the scene, lit by the sun where no cloud stands before it  (half size)
//   light   all of them put together, with the shadows of the clouds
//   steady  many slightly shifted pictures become one clean one, at the screen's own size
//   glow, shafts, and last: motion blur, film response, grade, grain.
import * as THREE from 'three/webgpu';
import { atan, floor, fract, time,
  Fn, If, Loop, Break, abs, acos, agxToneMapping, clamp, cos, cross, dot, exp, float, int, length, luminance, max, metalness, min, mix, modelViewMatrix, mrt, normalView, normalize, positionLocal, positionPrevious, pow, property, reference, reflect, roughness, screenCoordinate, sign, sin, smoothstep, sqrt, sRGBTransferOETF, step, texture as tex, uniform, uv, vec2, vec3, vec4,
} from 'three/tsl';

import { above } from './air';
import { curtains, fires, soaked, falling, grim, grit, gusty, raining, flash, strike, hanging, mist, toSun, underCloud } from './weather';

/** Moves the grain of every dithered thing from picture to picture, so that `steady` melts it into smoothness. */
export const tick: any = uniform(0);
/** An even, quick grain (Jimenez). */
export const grain = (at: any = (screenCoordinate as any).xy): any => (at.add((tick as any).mul(5.588238)) as any).dot(vec2(0.06711056, 0.00583715)).fract().mul(52.9829189).fract();

/** The sun's shadow: sharp where a thing touches the ground, softer the farther it falls. A few wide looks tell how far off the thing is that stands in the light, and the reach of the closer look follows from that. */
export const penumbra: any = uniform(1);
export const shadowed: any = (Fn as any)(({ depthTexture, shadowCoord, shadow }: any) => {
  const px: any = (reference('mapSize', 'vec2', shadow) as any).x.reciprocal(), look = (o: any, z: any): any => (tex(depthTexture, shadowCoord.xy.add(o)) as any).compare(z), phi: any = grain().mul(6.2831853), at = (k: number, n: number): any => { const r = Math.sqrt((k + 0.5) / n), a = phi.add(k * 2.3999632); return vec2(cos(a) as any, sin(a) as any).mul(r); }, wide: any = float(0).toVar(), lit_: any = float(0).toVar();
  [0.004, 0.009, 0.018, 0.034].forEach((d, k) => { wide.addAssign(float(1).sub(look(at(k, 4).mul(px.mul(7)), shadowCoord.z.sub(d)))); });
  const reach = mix(1.1, 6.5, clamp(wide.div(3), 0, 1)).mul(penumbra).mul(px); for (let k = 0; k < 6; k++) lit_.addAssign(look(at(k, 6).mul(reach), shadowCoord.z)); return lit_.div(6);
});

/** How much of a surface's light comes straight from the sun or a lamp, 0..1: only that part may be cut off by a contact shadow, and only the rest by the closeness of other surfaces. */
const share: any = property('float', 'directShare');
const finishLight = THREE.PhysicalLightingModel.prototype.finish;
THREE.PhysicalLightingModel.prototype.finish = function (this: unknown, b: any) {
  if (b.renderer.getMRT()?.has('data')) { const r = b.context.reflectedLight, d = luminance(r.directDiffuse.add(r.directSpecular)), a = luminance(r.indirectDiffuse.add(r.indirectSpecular)); share.assign((d as any).div((d as any).add(a).add(0.0001))); }
  (finishLight as any).call(this, b);
};

/** Where a point was one picture ago, as an offset on the screen. Things bent by their own rule (grass, a leaning lance) are carried along with their owner; a material may say better with `userData.was`. */
class Motion extends THREE.VelocityNode {
  setup(builder?: any): any {
    const V = this as any, m = builder.material, was = m.userData?.was ?? (m.positionNode ? positionLocal : positionPrevious), now: any = V.currentProjectionMatrix.mul(modelViewMatrix).mul(positionLocal), old: any = V.previousProjectionMatrix.mul(V.previousCameraViewMatrix).mul(V.previousModelWorldMatrix).mul(was);
    const a: any = (now.xyw as any).toVarying('v_now'), b: any = (old.xyw as any).toVarying('v_old'); return a.xy.div(a.z).sub(b.xy.div(b.z));
  }
}
const motion: any = new Motion();
/* Glass, smoke and flame write nothing here (their own blending adds nothing to it), so the surface behind them stays as it was. */
const lit = (m: any) => m.isMeshStandardNodeMaterial === true;
const wrap = (n: any): any => { const p = n.xy.div(abs(n.x).add(abs(n.y)).add(abs(n.z)).max(0.0001)); return mix(p, abs(p.yx).oneMinus().mul(vec2(step(0, p.x).mul(2).sub(1), step(0, p.y).mul(2).sub(1))), step(n.z, 0)); };
const unwrap = (p: any): any => { const z = abs(p.x).add(abs(p.y)).oneMinus(), t = max(z.negate(), 0); return normalize(vec3(p.x.sub(t.mul(step(0, p.x).mul(2).sub(1))), p.y.sub(t.mul(step(0, p.y).mul(2).sub(1))), z)); };
const SHEETS = mrt({
  data: (Fn as any)((b: any) => (b.material.transparent ? vec4(0) : vec4(wrap(normalView), lit(b.material) ? roughness : float(1), lit(b.material) ? share : float(0.5))))(),
  velocity: (Fn as any)((b: any) => (b.material.transparent ? vec4(0) : vec4(motion, lit(b.material) ? metalness : float(0), 1)))(),
} as any);

for (const n of ['data', 'velocity']) (SHEETS as any).setBlendMode(n, new (THREE as any).BlendMode((THREE as any).MaterialBlending));

export interface Finishes { /** Corners and contact. */ shade: boolean; mirror: boolean; /** Mist that has depth and drifts. */ air: boolean; glow: boolean; shafts: boolean; /** 0..1 */ blur: number; /** Share of the screen's size the scene is drawn at. */ scale: number; /** Far things a little out of focus, never the men: 0..1. */ focus: number }
export interface Grade { /** Middle of the contrast curve, its strength, colourfulness. */ contrast: number; rich: number; /** Colour of the dark and of the light parts. */ low: THREE.Vector3; high: THREE.Vector3; bloom: number; exposure: number }
const quad = new THREE.QuadMesh(new THREE.NodeMaterial());
const half = { type: THREE.HalfFloatType, depthBuffer: false };
const sheet = (name: string, o: object = half) => { const t = new THREE.RenderTarget(1, 1, o); t.texture.name = name; t.texture.generateMipmaps = false; return t; };
const paint = (name: string, f: () => any) => { const m = new THREE.NodeMaterial(); m.name = name; m.fragmentNode = (Fn as any)(f)(); m.depthTest = m.depthWrite = false; m.fog = false; return m; };
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const M4 = THREE.Matrix4;
/** The lightness (as a logarithm) at which the eye is at rest. */ const EYE = Math.log(0.15);

export class Finish {
  o: Finishes = { shade: true, mirror: true, air: true, glow: true, shafts: true, blur: 0.5, scale: 1, focus: 0.6 };
  /** The light whose shadows are cast through the mist. */ caster: THREE.DirectionalLight | THREE.SpotLight | null = null; private casts: any = uniform(new THREE.Matrix4()); private cast: any = uniform(0); private focusK: any = uniform(0.6); private blank = Object.assign(new THREE.DepthTexture(1, 1), { compareFunction: THREE.LessEqualCompare });
  /** Does the light reach this point of the air? */
  private reached(P: any): any { const q: any = this.casts.mul(vec4(P, 1)).toVar(), c: any = q.xyz.div(q.w).toVar(), on = step(0.002, c.x).mul(step(c.x, 0.998)).mul(step(0.002, c.y)).mul(step(c.y, 0.998)).mul(step(c.z, 0.9995)).mul(step(0, q.w)).mul(this.cast); return mix(float(1), (this.T.cast.sample(vec2(c.x, c.y.oneMinus())) as any).compare(c.z.sub(0.0006)), on); }
  /** The four nearest fires, where they stand and how strong. */ readonly fires: any[] = fires; /** Less where the scene has lamps of its own. */ readonly fireK: any = uniform(1);
  readonly fade: any = uniform(0); /** Towards the sun or the nearest lamp: a direction when w is 0, a place when it is 1. */ readonly key = new THREE.Vector4(0, 1, 0, 0); /** Colour of the light that hangs in the air. */ readonly beam: any = uniform(new THREE.Vector3());
  private g!: THREE.RenderTarget; private s = sheet('shade'); private r = sheet('mirror'); private l = sheet('light'); private a = sheet('air'); private world: any = uniform(new M4()); private eyeAt: any = uniform(new THREE.Vector3()); private lampAt: any = uniform(new THREE.Vector4()); private h = [sheet('steady a'), sheet('steady b')]; private tiles = sheet('tiles'); private rays = sheet('rays'); private down = Array.from({ length: 5 }, (_, i) => sheet('down' + i)); private up = Array.from({ length: 4 }, (_, i) => sheet('up' + i));
  private w = 1; private hh = 1; private iw = 1; private ih = 1; private k = 0; private fresh = true; private frame = 0; private made = false;
  // What the passes need to know of the lens.
  private size: any = uniform(new THREE.Vector2()); private out: any = uniform(new THREE.Vector2()); private jit: any = uniform(new THREE.Vector2()); private P: any = uniform(new THREE.Vector4()); private range: any = uniform(new THREE.Vector2()); private keyV: any = uniform(new THREE.Vector4()); private back: any = uniform(new M4()); private reset: any = uniform(1); private shutter: any = uniform(0); private sunAt: any = uniform(new THREE.Vector3());
  private exposure: any = uniform(1); private contrast: any = uniform(1); private rich: any = uniform(1); private lowT: any = uniform(new THREE.Vector3(1, 1, 1)); private highT: any = uniform(new THREE.Vector3(1, 1, 1)); private glowK: any = uniform(0.05);
  /** The eye opens in the shade and narrows in the glare, a little and not at once: one point that remembers how light the picture has been. */ private e = [sheet('eye a'), sheet('eye b')]; private lag: any = uniform(1); readonly wideK: any = uniform(1);
  private T: Record<string, any> = {}; private M: Record<string, THREE.NodeMaterial> = {}; private lastVP = new M4(); private lastEye = new THREE.Vector3(); private lastDir = new THREE.Vector3(); private flat = new M4(); private known = '';
  constructor(private renderer: THREE.WebGPURenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) { this.build(); }

  private sheets() {
    this.g?.dispose(); const g = (this.g = new THREE.RenderTarget(Math.max(1, this.iw), Math.max(1, this.ih), { type: THREE.HalfFloatType, count: 3, samples: 0 })); g.depthTexture = new THREE.DepthTexture(1, 1); g.depthTexture.type = THREE.FloatType; ['output', 'data', 'velocity'].forEach((n, i) => { const t = g.textures[i]; t.name = n; t.generateMipmaps = false; t.minFilter = t.magFilter = i ? THREE.NearestFilter : THREE.LinearFilter; });
    const T = this.T; if (T.col) { T.col.value = g.textures[0]; T.data.value = g.textures[1]; T.vel.value = g.textures[2]; T.dep.value = g.depthTexture; }
  }
  /** View-space depth (negative) of a stored depth. */
  private z(d: any): any { const n = this.range.x, f = this.range.y; return n.mul(f).div(f.sub(n).mul(d).sub(f)); }
  private at(u: any, z: any): any { const p: any = vec2(u.x.mul(2).sub(1), u.y.mul(-2).add(1)); return vec3(p.x.mul(z.negate()).sub(this.P.z.mul(z)).div(this.P.x), p.y.mul(z.negate()).sub(this.P.w.mul(z)).div(this.P.y), z); }
  private seen(p: any): any { const c = vec2(this.P.x.mul(p.x).add(this.P.z.mul(p.z)), this.P.y.mul(p.y).add(this.P.w.mul(p.z))).div(p.z.negate()); return vec2(c.x.mul(0.5).add(0.5), c.y.mul(-0.5).add(0.5)); }

  private build() {
    this.sheets(); const T = this.T, g = this.g; T.col = tex(g.textures[0]); T.data = tex(g.textures[1]); T.vel = tex(g.textures[2]); T.dep = tex(g.depthTexture!); T.cast = tex(this.blank); T.s = tex(this.s.texture); T.r = tex(this.r.texture); T.l = tex(this.l.texture); T.air = tex(this.a.texture); T.old = tex(this.h[0].texture); T.now = tex(this.h[1].texture); T.eyeOld = tex(this.e[0].texture); T.eye = tex(this.e[1].texture); T.tiles = tex(this.tiles.texture); T.rays = tex(this.rays.texture); T.d = this.down.map((d) => tex(d.texture)); T.u = this.up.map((d) => tex(d.texture));
    const M = this.M, S = (t: any, u: any): any => t.sample(u).level(0), depth = (u: any): any => S(T.dep, u).r;

    // --- shade: ground-truth style occlusion in two slices, and a short march towards the light
    M.shade = paint('shade', () => {
      const u: any = uv(), d = depth(u).toVar(), res: any = vec4(1, 1, -1000, 0).toVar();
      If(d.lessThan(0.99999), () => {
        const z = this.z(d).toVar(), p = this.at(u, z).toVar(), n = unwrap(S(T.data, u).xy).toVar(), V = normalize(p.negate()).toVar(), ig = grain().toVar(), ig2 = (ig.mul(7.13).add(0.37) as any).fract().toVar(); res.z.assign(z);
        const R = 0.75, reach: any = (clamp((this.P.y.mul(R * 0.5)).div(z.negate()), 0.004, 0.16) as any).toVar(), asp = this.size.y.div(this.size.x), vis: any = float(0).toVar();
        for (let s = 0; s < 2; s++) {
          const phi = ig.add(s).mul(Math.PI / 2), dir: any = vec3((cos(phi) as any), (sin(phi) as any), 0).toVar(), ort: any = dir.sub(V.mul(dot(dir, V))), ax: any = (normalize(cross(ort, V as any)) as any).toVar(), pn = n.sub(ax.mul(dot(n, ax))).toVar(), ln = (length(pn) as any).max(0.0001).toVar(), sg = (sign(dot(ort, pn)) as any), cn = ((dot(pn, V) as any).div(ln).clamp(-1, 1) as any).toVar(), na = sg.mul(acos(cn)).toVar(), sn = (sin(na) as any).toVar();
          for (const side of [-1, 1]) {
            const base = (cos(na.add((side * Math.PI) / 2)) as any).toVar(), hc = base.toVar();
            for (let k = 0; k < 3; k++) { const t = (ig2.add(k).div(3) as any), o = vec2(dir.x.mul(asp), dir.y.negate()).mul(t.mul(t).mul(reach).mul(side).add(0)).add(vec2(dir.x, dir.y.negate()).mul(side * 1.5).div(this.size)), u2 = u.add(o), q = this.at(u2, this.z(depth(u2))).sub(p).toVar(), l2 = (dot(q, q) as any), l = (sqrt(l2) as any).max(0.0001), c = (dot(q, V) as any).div(l), w = clamp(float(1).sub(l2.div(R * R)), 0, 1); hc.assign(max(hc, mix(base, c, w))); }
            const h = (acos(clamp(hc, -1, 1)) as any).mul(side); vis.addAssign(ln.mul(cn.add(h.mul(2).mul(sn)).sub((cos(h.mul(2).sub(na)) as any))).mul(0.25));
          }
        }
        // Far things are too small on the screen for this to mean anything.
        const far = smoothstep(26, 60, z.negate()); res.x.assign(mix(clamp(vis.div(2), 0, 1), 1, far));
        const L: any = (mix(this.keyV.xyz, this.keyV.xyz.sub(p), this.keyV.w) as any).toVar(), D = normalize(L).toVar(), nl = dot(n, D), len: any = clamp(z.negate().mul(0.05), 0.16, 0.6).toVar(), on: any = float(0).toVar(), off = z.negate().mul(0.0016).add(0.006);
        If(nl.greaterThan(0.02).and(z.greaterThan(-55)), () => {
          for (let k = 0; k < 8; k++) { const t = ig.add(k).div(8), q = p.add(n.mul(off)).add(D.mul(t.mul(len))).toVar(), u2 = this.seen(q), dz = this.z(depth(u2)).sub(q.z); on.assign(max(on, step(off, dz).mul(step(dz, len.mul(0.55).add(0.05))).mul(float(1).sub(t.mul(t))))); }
          res.y.assign(float(1).sub(on.mul(smoothstep(55, 35, z.negate())).mul(smoothstep(0.02, 0.18, nl)))); 
        });
      });
      return res;
    });

    // --- mirror: a ray through the picture from every smooth surface
    M.mirror = paint('mirror', () => {
      const u: any = uv(), d = depth(u).toVar(), res: any = vec4(0).toVar(), q: any = S(T.data, u).toVar();
      If(d.lessThan(0.99999).and(q.z.lessThan(0.42)), () => {
        const z = this.z(d).toVar(), p = this.at(u, z).toVar(), n = unwrap(q.xy), ig = grain().toVar(), j = (ig.mul(3.71).fract() as any).sub(0.5).mul(q.z.mul(q.z).mul(0.5)), R: any = (normalize((reflect(normalize(p), n) as any).add(vec3(j, j.negate().mul(0.6), j.mul(0.4)))) as any).toVar(), t: any = z.negate().mul(0.012).add(0.03).mul(ig.add(0.5)).toVar(), last: any = float(0).toVar(), hit: any = float(0).toVar();
        Loop({ start: int(0), end: int(22), type: 'int', condition: '<' }, () => {
          const a = p.add(R.mul(t)).toVar(); If(a.z.greaterThan(-0.1), () => { Break(); }); const u2 = this.seen(a).toVar(); If(u2.x.lessThan(0).or(u2.x.greaterThan(1)).or(u2.y.lessThan(0)).or(u2.y.greaterThan(1)), () => { Break(); });
          const dz = this.z(depth(u2)).sub(a.z).toVar(); If(dz.greaterThan(0.004).and(dz.lessThan(t.sub(last).mul(1.6).add(0.12))), () => { hit.assign(1); Break(); }); last.assign(t); t.assign(t.mul(1.24).add(0.02));
        });
        If(hit.greaterThan(0.5), () => {
          for (let k = 0; k < 4; k++) { const m = (last.add(t).mul(0.5) as any).toVar(), a = p.add(R.mul(m)), dz = this.z(depth(this.seen(a))).sub(a.z), in_ = step(0, dz); t.assign(mix(t, m, in_)); last.assign(mix(m, last, in_)); }
          const u2 = this.seen(p.add(R.mul(t))).toVar(), e = min(min(u2.x, u2.x.oneMinus()), min(u2.y, u2.y.oneMinus())), face = smoothstep(0.15, -0.05, dot(unwrap(S(T.data, u2).xy), R)); res.assign(vec4((S(T.col, u2).rgb as any).min(vec3(8)), smoothstep(0, 0.09, e).mul(face).mul(smoothstep(0.42, 0.28, q.z)).mul(smoothstep(0.35, 0.05, R.z)))); // rays that come back at the lens know nothing
        });
      });
      return res;
    });

    // --- light: shade and reflections laid over the scene, evened out only across one surface; a thing too thin to have a sample of its own stays as it is
    const light = (shade: boolean, mirror: boolean, veil: boolean) => paint('light', () => {
      const u: any = uv(), c: any = S(T.col, u).rgb.toVar(), d = depth(u).toVar(), q: any = S(T.data, u).toVar(), z = this.z(d).toVar(), p = this.at(u, z).toVar(), here = d.lessThan(0.99999), px = vec2(2).div(this.size);
      If(here, () => {
        const sun: any = underCloud(this.world.mul(vec4(p, 1)).xyz).toVar(); // clouds cross the land, and take only the sun's own light
        // Fires warm whatever stands near them, by what can be told of its colour from here.
        const Pw: any = this.world.mul(vec4(p, 1)).xyz.toVar(), Nw: any = this.world.mul(vec4(unwrap(q.xy), 0)).xyz.toVar(), warm = () => { const e: any = float(0).toVar(); for (const f of this.fires) { const d: any = f.xyz.sub(Pw).toVar(), r: any = dot(d, d).add(0.12).toVar(); e.addAssign(f.w.div(r).mul((dot(Nw, d) as any).div(sqrt(r)).mul(0.8).add(0.2).max(0)).mul(smoothstep(110, 30, r))); } const top: any = max(max(c.r, c.g), c.b).add(0.02); c.addAssign(c.div(top).mul(0.42).add(0.05).mul(vec3(1, 0.47, 0.15)).mul(e).mul(this.fireK)); };
        if (!shade) { c.mulAssign(mix(1, sun, q.w)); warm(); return; }
        const sum: any = vec2(0.0001).toVar(), W: any = float(0.0001).toVar(), R: any = vec4(0).toVar();
        for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { const o = vec2(x, y).mul(px), s: any = S(T.s, u.add(o)), w = (exp(abs(s.z.sub(z)).mul(-22).div(z.negate().mul(0.35).add(1))) as any).mul(x && y ? 0.7 : 1).toVar(); sum.addAssign(s.xy.mul(w)); W.addAssign(w); if (mirror) { const r: any = S(T.r, u.add(o.mul(q.z.mul(4).add(0.35)))).toVar(); R.addAssign(vec4(r.rgb.mul(r.a), r.a).mul(w)); } }
        const s: any = sum.div(W).toVar(), ao: any = pow(s.x, 1.35); c.mulAssign(mix(ao, 1, q.w.mul(0.86)).mul(mix(1, s.y.mul(sun), q.w)));
        warm();
        if (mirror) { const nv = clamp((dot(unwrap(q.xy), normalize(p.negate())) as any), 0, 1), m: any = S(T.vel, u).z, pool: any = smoothstep(0.20, 0.07, q.z).mul(m.oneMinus()).mul(smoothstep(0.75, 0.92, Nw.y)).mul(soaked).toVar(), F = mix(mix(float(0.035).add(pow(nv.oneMinus(), 5).mul(0.965)), float(0.55), m), float(0.05).add(pow(nv.oneMinus(), 2.6).mul(0.9)), pool), k = R.a.div(W).mul(F).mul(smoothstep(0.46, 0.08, q.z).mul(0.5).add(0.5)); const Rw: any = reflect(normalize(Pw.sub(this.eyeAt)), Nw); c.assign(mix(c, above(Rw).min(vec3(4)), pool.mul(F).mul(R.a.div(W).oneMinus().max(0)).mul(0.8))); c.assign(mix(c, R.rgb.div(R.a.max(0.0001)), clamp(k, 0, 0.95))); }
      });
      // Lightning is a lamp in one place in the sky: it cuts out every edge that faces it, leaves the rest dark, and lights the cloud it came from.
      { const D: any = normalize(this.world.mul(vec4(this.at(u, float(-1)), 0)).xyz), N: any = this.world.mul(vec4(unwrap(q.xy), 0)).xyz, lit: any = here.select((dot(N, strike) as any).max(0).pow(0.8).mul(5.5).add(0.25), exp((dot(D, strike) as any).sub(1).mul(5) as any).mul(3.5).add(0.5)), top: any = max(max(c.r, c.g), c.b).add(0.03); c.addAssign(mix(c, vec3(top), 0.35).mul(vec3(0.72, 0.88, 1.25)).mul(lit).mul(flash)); }
      if (veil) { const sum: any = vec3(0, 0, 0.0001).toVar(), W: any = float(0.0001).toVar(), far = min(z.negate(), 90); for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { const a: any = S(T.air, u.add(vec2(x, y).mul(px))), w = exp(abs(a.w.sub(far)).mul(-3).div(far.mul(0.25).add(1))) as any; sum.addAssign(a.xyz.mul(w)); W.addAssign(w); } const a: any = sum.div(W); c.assign(c.mul(a.z).add(mist.sun.mul(a.x)).add(mist.sky.mul(a.y).mul(flash.mul(0.7).add(1)))); }
      // and light the mist that hangs round them
      const D: any = this.world.mul(vec4(this.at(u, float(-1)), 0)).xyz.toVar(), dl: any = length(D).toVar(), len: any = min(z.negate(), 90).mul(dl).toVar(), way_: any = D.div(dl).toVar(), halo: any = float(0).toVar(); for (const f of this.fires) { const q2: any = f.xyz.sub(this.eyeAt).toVar(), b: any = dot(q2, way_).toVar(), h: any = sqrt(max(dot(q2, q2).sub(b.mul(b)), 0.03)).toVar(); halo.addAssign(atan(len.sub(b), h).add(atan(b, h)).div(h).mul(f.w)); }
      c.addAssign(vec3(1, 0.50, 0.17).mul(halo).mul(mist.thick.mul(0.16).add(0.0008)).min(vec3(3)));
      return vec4(c.min(vec3(60)), 1);
    });
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) if (a || !b) M[`light${a}${b}${c}`] = light(!!a, !!b, !!c);

    // --- air: a walk from the eye to whatever stands there, gathering the light that hangs in the mist on the way
    M.air = paint('air', () => {
      const u: any = uv(), z = this.z(depth(u)), v: any = this.at(u, float(-1)).toVar(), l: any = length(v).toVar(), far: any = min(z.negate(), 90).toVar(), reach = far.mul(l), dir: any = this.world.mul(vec4(v.div(l), 0)).xyz.toVar(), eye: any = this.eyeAt, ig = grain().toVar(), T_: any = float(1).toVar(), a: any = float(0).toVar(), b: any = float(0).toVar(), mu: any = dot(dir, toSun), n = 12;
      const phase = float(0.36).div(pow(float(1.41).sub(mu.mul(1.28)).max(0.02), 1.5)).add(0.25).toVar();
      for (let k = 0; k < n; k++) {
        const s = ig.add(k).div(n), t: any = reach.mul(pow(s, 1.7)).toVar(), dt = reach.mul(pow(s, 0.7)).mul(1.7 / n), P: any = eye.add(dir.mul(t)).toVar(), rho = hanging(P).mul(smoothstep(0.6, 3.5, t)), g: any = exp(rho.mul(dt).negate()).toVar(), got = T_.mul(g.oneMinus()).toVar(), q = P.sub(this.lampAt.xyz);
        a.addAssign(got.mul(mix(underCloud(P).mul(phase), float(9).div(dot(q, q).add(2.5) as any), this.lampAt.w)).mul(this.reached(P))); b.addAssign(got); T_.mulAssign(g);
      }
      return vec4(a, b, T_, far);
    });

    // --- steady: this picture's few samples and all the ones before it
    const lum = (c: any): any => dot(c, vec3(0.25, 0.5, 0.25)), ycc = (c: any): any => vec3(lum(c), c.x.sub(c.z).mul(0.5), c.y.mul(0.5).sub(c.x.add(c.z).mul(0.25))), rgb = (c: any): any => vec3(c.x.add(c.y).sub(c.z), c.x.add(c.z), c.x.sub(c.y).sub(c.z)), tame = (c: any): any => c.div(max(max(c.r, c.g), c.b).add(1)), wild = (c: any): any => c.div(float(1).sub(max(max(c.r, c.g), c.b)).max(0.012));
    M.steady = paint('steady', () => {
      const u: any = uv(), ip = u.mul(this.size).toVar(), base = ip.floor().add(0.5).toVar(), sum: any = vec3(0).toVar(), W: any = float(0).toVar(), m1: any = vec3(0).toVar(), m2: any = vec3(0).toVar(), near: any = float(2).toVar(), nu: any = u.toVar(), best: any = float(0).toVar(), lo: any = vec3(9).toVar(), hi: any = vec3(-9).toVar();
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
        const a = base.add(vec2(x, y)), au = clamp(a.div(this.size), vec2(0), vec2(1)), c = ycc(tame(S(T.l, au).rgb.max(0))).toVar(), r = a.sub(ip).sub(this.jit).toVar(), w = (exp((dot(r, r) as any).mul(-2.9)) as any).toVar(); sum.addAssign(c.mul(w)); W.addAssign(w); best.assign(max(best, w)); m1.addAssign(c); m2.addAssign(c.mul(c)); lo.assign(min(lo, c)); hi.assign(max(hi, c));
        const d = depth(au).toVar(); If(d.lessThan(near), () => { near.assign(d); nu.assign(au); });
      }
      const now: any = sum.div(W.max(0.0001)).toVar(), mean = m1.div(9).toVar(), dev = (sqrt((m2.div(9).sub(mean.mul(mean)) as any).max(0)) as any).toVar(); void lo; void hi;
      const vm: any = S(T.vel, nu).xy.toVar(); If(near.greaterThan(0.99999), () => { vm.assign(this.drift(u, near)); }); const hu = u.sub(vm.mul(vec2(0.5, -0.5))).toVar(), speed = (length(vm.mul(vec2(0.5, 0.5)).mul(this.out)) as any).toVar();
      // The old picture, read with a sharp-edged filter so that it does not soften a little every time.
      const hp = hu.mul(this.out), c0 = hp.sub(0.5).floor().add(0.5).toVar(), f = hp.sub(c0).toVar(), w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)), w12: any = w1.add(w2).toVar(), t0 = c0.sub(1).div(this.out), t3 = c0.add(2).div(this.out), t12 = c0.add(w2.div(w12)).div(this.out);
      const H = (x: any, y: any, w: any): any => vec4(tame(S(T.old, vec2(x, y)).rgb.max(0)), 1).mul(w), hs: any = H(t12.x, t12.y, w12.x.mul(w12.y)).add(H(t0.x, t12.y, w0.x.mul(w12.y))).add(H(t3.x, t12.y, w3.x.mul(w12.y))).add(H(t12.x, t0.y, w12.x.mul(w0.y))).add(H(t12.x, t3.y, w12.x.mul(w3.y))).toVar();
      const old: any = ycc(clamp(hs.rgb.div(hs.a), vec3(0), vec3(1))).toVar(), n0: any = S(T.old, hu).a, inside: any = step(0, hu.x).mul(step(hu.x, 1)).mul(step(0, hu.y)).mul(step(hu.y, 1)).mul(this.reset.oneMinus()).toVar();
      const g1 = mix(1.5, 0.9, clamp(speed.div(24), 0, 1)), off: any = old.sub(mean).toVar(), t: any = abs(off).div(dev.mul(g1).max(0.0012)), over: any = max(max(t.x, t.y), t.z), kept = mean.add(off.div(over.max(1))).toVar();
      const N: any = min(n0.mul(inside), mix(18, 7, clamp(speed.div(40), 0, 1))).toVar(), a: any = clamp(float(1).div(N.add(1)).mul(mix(0.45, 1, clamp(best.mul(1.3), 0, 1))), 0.02, 1).toVar(); a.assign(mix(1, a, inside.mul(step(0.5, n0)))); return vec4(wild(clamp(rgb(mix(kept, now, a)), vec3(0), vec3(0.988))), N.add(1));
    });

    // --- how fast the fastest thing in each patch of the screen moves
    const moved = (u: any): any => { const v: any = S(T.vel, u).xy, cam: any = this.drift(u, depth(u)); return mix(v.sub(cam).add(cam.mul(0.14)), cam.mul(0.14), step(0.99999, depth(u))); };
    M.tiles = paint('tiles', () => { const u: any = uv(), px = vec2(1).div(this.size.div(24)), m: any = vec2(0).toVar(), b: any = float(0).toVar(); for (let x = -2; x < 3; x++) for (let y = -2; y < 3; y++) { const v = moved(clamp(u.add(vec2(x, y).add(grain().sub(0.5)).mul(0.3).mul(px)), vec2(0.001), vec2(0.999))).toVar(), l = dot(v, v); If(l.greaterThan(b), () => { b.assign(l); m.assign(v); }); } return vec4(m, 0, 1); });

    // --- glow: light spilling inside the lens
    const D13 = (t: any, px: any) => { const u: any = uv(), o = (x: number, y: number): any => S(t, u.add(vec2(x, y).mul(px))).rgb; return { mid: o(-1, -1).add(o(1, -1)).add(o(-1, 1)).add(o(1, 1)), ring: o(-2, -2).add(o(2, -2)).add(o(-2, 2)).add(o(2, 2)), cross_: o(0, -2).add(o(0, 2)).add(o(-2, 0)).add(o(2, 0)), at: o(0, 0) }; };
    this.down.forEach((_, i) => { const src = i ? T.d[i - 1] : T.now, px: any = i ? uniform(new THREE.Vector2()) : null; if (px) T['dpx' + i] = px; M['down' + i] = paint('down', () => { const q = D13(src, i ? px : vec2(1).div(this.out)), c = q.mid.mul(0.125).add(q.ring.mul(0.03125)).add(q.cross_.mul(0.0625)).add(q.at.mul(0.125)); return vec4(i ? c : c.div((luminance(c) as any).mul(0.06).add(1)), 1); }); });
    this.up.forEach((_, i) => { const px: any = (T['upx' + i] = uniform(new THREE.Vector2())), low = i === this.up.length - 1 ? T.d[i + 1] : T.u[i + 1]; M['up' + i] = paint('up', () => { const u: any = uv(), o = (x: number, y: number): any => S(low, u.add(vec2(x, y).mul(px))).rgb, t = o(0, 0).mul(4).add(o(-1, 0).add(o(1, 0)).add(o(0, -1)).add(o(0, 1)).mul(2)).add(o(-1, -1)).add(o(1, -1)).add(o(-1, 1)).add(o(1, 1)).div(16); return vec4((mix as any)(S(T.d[i], u).rgb, t, [0.80, 0.66, 0.58, 0.5][i]), 1); }); });

    // --- shafts: the sun seen past whatever stands before it
    M.rays = paint('rays', () => { const u: any = uv(), to = this.sunAt.xy.sub(u).toVar(), ig = grain(), s: any = float(0).toVar(); for (let k = 0; k < 16; k++) { const q = u.add(to.mul(ig.add(k).div(16).mul(0.85))), w = 1 - k / 20, r = this.sunAt.xy.sub(q).mul(vec2(this.size.x.div(this.size.y), 1)); s.addAssign(step(0.99999, depth(q)).mul(exp((dot(r, r) as any).mul(-14)).add(0.02)).mul(w).mul(step(0, q.x)).mul(step(q.x, 1)).mul(step(0, q.y)).mul(step(q.y, 1))); } const e: any = to.mul(vec2(this.size.x.div(this.size.y), 1)); return vec4(vec3(s.div(16).mul(this.sunAt.z).mul(exp((dot(e, e) as any).mul(-1.5)))), 1); });

    // --- eye: how light the picture is, most of all the ground and the men in the middle of it
    M.eye = paint('eye', () => {
      const sum: any = float(0).toVar(); let W = 0, i = 0;
      for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++, i++) { const u = (x + 0.5 + 0.7 * (halton(i + 1, 2) - 0.5)) / 8, v = (y + 0.5 + 0.7 * (halton(i + 1, 3) - 0.5)) / 6, w = Math.exp(-(((u - 0.5) / 0.42) ** 2)) * (v < 0.36 ? 0.12 : 1); W += w; sum.addAssign(((luminance(S(T.now, vec2(u, v)).rgb) as any).mul(this.exposure).add(0.002) as any).log().mul(w)); }
      return vec4(mix(S(T.eyeOld, vec2(0.5)).r, sum.div(W), this.lag), 0, 0, 1);
    });
    // --- last: blur, film, grade
    const last = (glow: boolean, blur: boolean, rays: boolean) => paint('last', () => {
      const u: any = uv(), px = vec2(1).div(this.out), c: any = S(T.now, u).rgb.toVar(), ig: any = grain().toVar();
      const e = S(T.now, u.add(vec2(px.x, 0))).rgb.toVar(), w = S(T.now, u.sub(vec2(px.x, 0))).rgb.toVar(), n = S(T.now, u.sub(vec2(0, px.y))).rgb.toVar(), s = S(T.now, u.add(vec2(0, px.y))).rgb.toVar(), lo = min(min(min(e, w), min(n, s)), c), hi = max(max(max(e, w), max(n, s)), c);
      c.assign(clamp(c.add(c.sub(e.add(w).add(n).add(s).mul(0.25)).mul(0.62)), mix(lo, c, 0.35), mix(hi, c, 0.35)));
      if (blur) {
        const tile: any = S(T.tiles, u.add(vec2(ig, ig.mul(5.3).fract()).sub(0.5).mul(vec2(20).div(this.size)))).xy.mul(vec2(0.5, -0.5)).mul(this.shutter).toVar(), l: any = (length(tile.mul(this.out)) as any).toVar(), cap = this.out.x.mul(0.035); { const past: any = (max(l.sub(this.out.x.mul(0.0085)), 0) as any).toVar(); tile.mulAssign(past.div(l.max(0.001))); l.assign(past); } /* only what is really fast smears: a blade, a thrown spear. A man walking stays sharp */ tile.mulAssign(min(cap.div(l.max(0.001)), 1));
        If(l.greaterThan(1.2), () => {
          const z0 = this.z(depth(u)).toVar(), cam = this.drift(u, depth(u)).mul(0.86).toVar(), own = (v: any): any => (length(v.sub(cam).mul(vec2(0.5, 0.5)).mul(this.shutter).mul(this.out)) as any), v0 = own(S(T.vel, u).xy).toVar(), L = min(l, cap), sum: any = c.toVar(), W: any = float(1).toVar();
          for (let k = 0; k < 13; k++) { const t = ig.add(k).div(13).sub(0.5), q = u.add(tile.mul(t)), z1 = this.z(depth(q)).toVar(), v1 = own(S(T.vel, q).xy), dist = abs(t).mul(L), front = clamp(z1.sub(z0).mul(8).add(0.5), 0, 1), wt = front.mul(smoothstep(dist.mul(0.7).sub(1), dist.add(1), v1)).add(front.oneMinus().mul(smoothstep(dist.mul(0.7).sub(1), dist.add(1), v0))).toVar(); sum.addAssign(S(T.now, q).rgb.min(vec3(12)).mul(wt)); W.addAssign(wt); }
          c.assign(sum.div(W));
        });
      }
      If(this.focusK.greaterThan(0.01), () => { // the lens is set on the men: hills, towers and sky beyond them soften, bright points open into discs
        const soft_ = (d: any): any => (smoothstep(26, 150, this.z(d).negate()) as any).mul(this.focusK), here: any = soft_(depth(u)).toVar();
        If(here.greaterThan(0.03), () => { const R = this.out.y.mul(0.0052).mul(here).toVar(), sum: any = c.mul(0.6).toVar(), W: any = float(0.6).toVar(), turn = ig.mul(6.2831853); for (let k = 0; k < 14; k++) { const r = Math.sqrt((k + 0.6) / 14), a = turn.add(k * 2.3999632), q = clamp(u.add(vec2(cos(a) as any, sin(a) as any).mul(R.mul(r)).mul(px)), vec2(0.001), vec2(0.999)), o: any = S(T.now, q).rgb.min(vec3(9)).toVar(), w: any = smoothstep(0.0, 0.5, soft_(depth(q)).div(here)).mul((luminance(o) as any).mul(0.35).add(1)).toVar(); sum.addAssign(o.mul(w)); W.addAssign(w); } c.assign(sum.div(W)); });
      });
      if (glow) c.assign(mix(c, S(T.u[0], u).rgb, this.glowK)); if (rays) c.addAssign(this.beam.mul(S(T.rays, u).r));
      If((gusty as any).greaterThan(0.5), () => { const v: any = this.at(u, float(-1)).toVar(), d: any = normalize(this.world.mul(vec4(v, 0)).xyz).toVar(), far: any = this.z(depth(u)).negate(); c.assign(mix(c, mist.sky.mul(1.9).add(mist.sun.mul(0.5)).mul(grim.mul(0.5).add(0.6)), grit(atan(d.x, d.z).div(6.283185), d.y.div(length(d.xz).max(0.05))).mul(smoothstep(1.2, 5, far)).mul(0.55))); });
      // Rain goes on last: the steadying before this takes anything so thin and fast for a mistake.
      If((raining as any).greaterThan(0.01), () => {
        const v: any = this.at(u, float(-1)).toVar(), l: any = length(v).toVar(), far: any = this.z(depth(u)).negate().mul(l).toVar(), dir: any = this.world.mul(vec4(v.div(l), 0)).xyz.toVar(), U: any = falling().negate().toVar(), X: any = normalize(cross(U, vec3(0, 0, 1))).toVar(), Z: any = cross(X, U).toVar(), x: any = dot(dir, X), y: any = dot(dir, U), z: any = dot(dir, Z), flat_: any = length(vec2(x, z)).max(0.05).toVar(), turn: any = atan(x, z).div(6.283185).add(0.5).toVar(), rise: any = y.div(flat_).toVar(), sum: any = float(0).toVar();
        for (const [D, wide, bright] of [[1.5, 0.105, 0.26], [2.7, 0.085, 0.42], [4.6, 0.085, 0.50], [7.8, 0.095, 0.50], [13, 0.13, 0.44]]) {
          const n = Math.round((6.283185 * D) / wide), a: any = turn.mul(n).toVar(), col: any = floor(a).toVar(), h: any = fract((col.add(D * 7.1) as any).mul(12.9898).sin().mul(43758.547)).toVar(), pace = h.mul(0.3).add(0.85), t: any = rise.mul(D).add(dot(this.eyeAt, U)).add((time as any).mul(9.5).mul(pace)).div(1.25).add(h.mul(31)).toVar(), row: any = floor(t).toVar(), k: any = fract((row.mul(78.233).add(col.mul(3.7)) as any).sin().mul(24634.63)).toVar(), at = k.mul(0.8).add(0.1), off = abs(fract(a).sub(at)).mul(wide), one: any = float(2 * D).div(this.P.y.mul(this.out.y)), w: any = max(one.mul(0.62), 0.0009).toVar(), e = fract(t), len = float(0.30);
          sum.addAssign(smoothstep(w.mul(1.5), w.mul(0.3), off).mul(smoothstep(0, 0.1, e)).mul(smoothstep(len, len.mul(0.5), e)).mul(step(fract(k.mul(17.3)), raining.mul(0.85))).mul(min(float(0.0021).div(w), 1).mul(0.7).add(0.3)).mul(smoothstep(float(D), float(D * 1.12), far)).mul(bright));
        }
        const back = pow((dot(dir, toSun) as any).max(0), 6); c.assign(mix(c, mist.sky.mul(2.6).add(mist.sun.mul(back.mul(3).add(0.25)).mul(this.lampAt.w.mul(-0.8).add(1))).add(vec3(0.012, 0.014, 0.017)), max(min(sum, 1).mul(0.60), curtains(turn, rise).mul(smoothstep(7, 46, far)).mul(raining).mul(0.24)).mul(smoothstep(0.96, 0.6, abs(y)))));
      });
      const open: any = (mix(float(1), clamp((float(EYE).sub(S(T.eye, vec2(0.5)).r) as any).mul(0.46).exp(), 0.88, 1.6), this.wideK) as any).toVar(), bite: any = this.contrast.mul(open.sub(1).clamp(0, 0.75).mul(-0.38).add(1)); // what is dark already is not pressed darker still
      const film: any = (sRGBTransferOETF(clamp((agxToneMapping as any)(c, this.exposure.mul(open)), vec3(0), vec3(1)) as any) as any).toVar(), grey: any = luminance(film).toVar();
      // Print: colour that AgX takes out is given back, darks and lights lean apart, and the corners fall off.
      const r1: any = mix(vec3(grey), film, this.rich.sub(this.fade)).toVar(), curve = r1.mul(r1.mul(r1.mul(-1.05).add(1.6)).add(0.45)).max(0), body: any = mix(r1, curve, bite), tone = mix(this.lowT, this.highT, smoothstep(0.08, 0.75, grey)), d = (u.sub(0.5) as any).length();
      return vec4(clamp((body as any).mul(tone).mul(smoothstep(1.0, 0.30, d).mul(0.24).add(0.76)).add(ig.sub(0.5).mul(mix(0.018, 0.008, grey))), vec3(0), vec3(1)), 1);
    });
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) M[`last${a}${b}${c}`] = last(!!a, !!b, !!c);
  }
  /** How far a still point has moved on the screen because the lens did. */
  private drift(u: any, d: any): any { const z = this.z(d), p = this.at(u, z), o: any = this.back.mul(vec4(p, 1)), n: any = vec2(u.x.mul(2).sub(1).add(this.jitNdc().x), u.y.mul(-2).add(1).add(this.jitNdc().y)); return n.sub(o.xy.div(o.w)); }
  /** What to add to a jittered screen place to have the unshifted one. */
  private jitNdc(): any { return vec2(this.P.z.sub(this.P0.x), this.P.w.sub(this.P0.y)); }
  private P0: any = uniform(new THREE.Vector2());

  setSize(w: number, h: number) { this.w = Math.max(1, Math.floor(w)); this.hh = Math.max(1, Math.floor(h)); this.fit(); }
  setGrade(g: Partial<Grade>) { if (g.contrast !== undefined) this.contrast.value = g.contrast; if (g.rich !== undefined) this.rich.value = g.rich; if (g.low) this.lowT.value.copy(g.low); if (g.high) this.highT.value.copy(g.high); if (g.bloom !== undefined) this.glowK.value = g.bloom; if (g.exposure !== undefined) this.exposure.value = g.exposure; }
  /** The next picture has nothing to do with the last one. */
  cut() { this.fresh = true; }
  private fit() {
    const k = this.o.scale, iw = Math.max(16, Math.round(this.w * k)), ih = Math.max(16, Math.round(this.hh * k)), key = [this.w, this.hh, iw, ih].join(); if (key === this.known) return; const same = this.known.startsWith(`${this.w},${this.hh},`); this.known = key; this.iw = iw; this.ih = ih; this.g.setSize(iw, ih); this.l.setSize(iw, ih); this.s.setSize(iw >> 1, ih >> 1); this.r.setSize(iw >> 1, ih >> 1); this.a.setSize(iw >> 1, ih >> 1); this.tiles.setSize(Math.max(1, Math.round(iw / 24)), Math.max(1, Math.round(ih / 24))); this.rays.setSize(iw >> 2, ih >> 2); this.size.value.set(iw, ih); this.out.value.set(this.w, this.hh);
    if (!same) { for (const h of this.h) h.setSize(this.w, this.hh); let a = this.w, b = this.hh; this.down.forEach((d, i) => { if (i) this.T['dpx' + i].value.set(1 / a, 1 / b); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); d.setSize(a, b); }); a = this.w; b = this.hh; this.up.forEach((d, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); d.setSize(a, b); this.T['upx' + i].value.set(1 / Math.max(1, a >> 1), 1 / Math.max(1, b >> 1)); }); this.fresh = true; }
  }
  /** For tuning: what the eye sees now. */ async lightness() { return (await this.renderer.readRenderTargetPixelsAsync(this.e[this.k], 0, 0, 1, 1))[0]; }
  /** Runs `f` with the scene's sheets as the page to draw on, so that shaders are prepared for them. */
  async within(f: () => Promise<unknown>) { const r = this.renderer; this.begin(); try { r.setRenderTarget(this.g); r.setMRT(SHEETS); await f(); } finally { r.setMRT(null); r.setRenderTarget(null); this.end(); } }
  private kept: [THREE.ToneMapping, string] = [THREE.NoToneMapping, '']; private begin() { const r = this.renderer; this.kept = [r.toneMapping, r.outputColorSpace]; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; } private end() { const r = this.renderer; r.toneMapping = this.kept[0]; r.outputColorSpace = this.kept[1]; }
  private pass(m: THREE.NodeMaterial, to: THREE.RenderTarget | null) { quad.material = m; quad.name = m.name; this.renderer.setRenderTarget(to); quad.render(this.renderer); }

  /** While getting ready: draw every version of a step that a turn of the head could ask for. */ whole = false;
  render(dt: number) {
    const r = this.renderer, c = this.camera, o = this.o, M = this.M, T = this.T; this.fit(); c.updateMatrixWorld(); this.frame++; tick.value = this.frame % 64;
    // A jump of the lens is a cut.
    const dir = t1.setFromMatrixColumn(c.matrixWorld, 2).negate(), eye = t2.setFromMatrixPosition(c.matrixWorld); if (this.made && (eye.distanceTo(this.lastEye) > 1.6 || dir.dot(this.lastDir) < 0.86)) this.fresh = true; this.lastEye.copy(eye); this.lastDir.copy(dir);
    this.flat.copy(c.projectionMatrix); const P = this.flat.elements, n = Math.max(8, Math.round(8 / (o.scale * o.scale))), i = (this.frame % n) + 1, jx = halton(i, 2) - 0.5, jy = halton(i, 3) - 0.5, inv = t4.copy(c.projectionMatrixInverse);
    motion.setProjectionMatrix(this.flat); c.projectionMatrix.premultiply(t5.makeTranslation((2 * jx) / this.iw, (-2 * jy) / this.ih, 0)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); const J = c.projectionMatrix.elements; this.jit.value.set(jx, jy); this.P.value.set(J[0], J[5], J[8], J[9]); this.P0.value.set(P[8], P[9]); this.range.value.set(c.near, c.far);
    const vp = t3.multiplyMatrices(this.flat, c.matrixWorldInverse); if (!this.made) this.lastVP.copy(vp); this.back.value.multiplyMatrices(this.lastVP, c.matrixWorld); this.lastVP.copy(vp); this.world.value.copy(c.matrixWorld); this.eyeAt.value.setFromMatrixPosition(c.matrixWorld); this.lampAt.value.copy(this.key); this.reset.value = this.fresh || !this.made ? 1 : 0; if (this.fresh || !this.made) this.shutter.value = 0; else this.shutter.value = (o.blur * (1 / 60)) / Math.min(0.05, Math.max(0.004, dt || 1 / 60));
    if (this.key.w) this.keyV.value.set(this.key.x, this.key.y, this.key.z, 1).applyMatrix4(c.matrixWorldInverse).setW(1); else { t1.set(this.key.x, this.key.y, this.key.z).transformDirection(c.matrixWorldInverse); this.keyV.value.set(t1.x, t1.y, t1.z, 0); }
    let rays = o.shafts && !this.key.w; if (rays) { const z = -t1.z; if (z < 0.05) rays = false; else { const x = (P[0] * t1.x) / z, y = (P[5] * t1.y) / z, edge = Math.max(Math.abs(x), Math.abs(y)), k = Math.min(1, Math.max(0, (1.9 - edge) / 0.9)); if (k <= 0) rays = false; this.sunAt.value.set(x * 0.5 + 0.5, 0.5 - y * 0.5, k); } }
    this.focusK.value = o.focus;
    this.begin();
    try {
      r.setRenderTarget(this.g); r.setMRT(SHEETS); r.render(this.scene, c); r.setMRT(null);
      const S_ = this.caster?.castShadow ? this.caster.shadow : null, D_ = S_?.map?.depthTexture as THREE.DepthTexture | undefined; T.cast.value = D_ && D_.compareFunction ? D_ : this.blank; this.cast.value = T.cast.value === this.blank ? 0 : 1; if (S_) this.casts.value.copy(S_.matrix);
      if (o.shade) this.pass(M.shade, this.s); const mir = o.mirror && o.shade, veil = o.air && mist.thick.value > 0.0005; if (mir) this.pass(M.mirror, this.r); if (veil) this.pass(M.air, this.a); if (this.whole && o.air) { this.pass(M.air, this.a); this.pass(M[`light${o.shade ? 1 : 0}${mir ? 1 : 0}${veil ? 0 : 1}`], this.l); } this.pass(M[`light${o.shade ? 1 : 0}${mir ? 1 : 0}${veil ? 1 : 0}`], this.l);
      this.k ^= 1; T.old.value = this.h[this.k ^ 1].texture; T.now.value = this.h[this.k].texture; this.pass(M.steady, this.h[this.k]); this.lag.value = this.reset.value ? 1 : 1 - Math.exp(-Math.min(0.1, dt || 1 / 60) * 1.6); T.eyeOld.value = this.e[this.k ^ 1].texture; T.eye.value = this.e[this.k].texture; this.pass(M.eye, this.e[this.k]);
      if (o.glow) { this.down.forEach((d, i) => this.pass(M['down' + i], d)); for (let i = this.up.length - 1; i >= 0; i--) this.pass(M['up' + i], this.up[i]); }
      const blur = o.blur > 0.01 && this.shutter.value > 0; if (blur) this.pass(M.tiles, this.tiles); if (rays) this.pass(M.rays, this.rays);
      if (this.whole) { if (o.blur > 0.01) this.pass(M.tiles, this.tiles); if (o.shafts) this.pass(M.rays, this.rays); for (const a of o.blur > 0.01 ? [0, 1] : [0]) for (const z of o.shafts ? [0, 1] : [0]) this.pass(M[`last${o.glow ? 1 : 0}${a}${z}`], null); }
      this.pass(M[`last${o.glow ? 1 : 0}${blur ? 1 : 0}${rays ? 1 : 0}`], null);
    } finally { r.setMRT(null); r.setRenderTarget(null); this.end(); c.projectionMatrix.copy(this.flat); c.projectionMatrixInverse.copy(inv); this.made = true; this.fresh = false; }
  }
  dispose() { for (const t of [this.g, this.s, this.r, this.a, this.l, ...this.h, this.tiles, this.rays, ...this.e, ...this.down, ...this.up]) t.dispose(); for (const m of Object.values(this.M)) m.dispose(); }
}
const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new M4(), t4 = new M4(), t5 = new M4();
