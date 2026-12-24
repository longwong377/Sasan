// Where the fights happen: light, air, ground and buildings.
import * as THREE from 'three/webgpu';
import {
  abs, attribute, cameraPosition, dot, float, instancedBufferAttribute, lights, max, mix, mx_noise_float, normalWorld, pmremTexture, positionGeometry, positionWorld, pow, reflectVector, smoothstep, step, texture as tex, time, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { geometry, pack, shape, texture, type MeshInfo } from './assets';
import { GroundMap, type Motes } from './gore';
import { bent, DARK, facing, FRESH, lift, wet } from './materials';

export type PlaceId = 'yard' | 'temple' | 'vault';
export interface GroundLook { soak: number; snow?: boolean }
/** Live lamps. `shadow`: this one throws the fighters' shadows. */
interface Lamp { at: [number, number, number]; tint: number; power: number; reach: number; shadow?: boolean }
export interface PlaceLook {
  name: string; exposure: number; fog: [number, number, number]; ground: GroundLook; dust: THREE.Color; dusty: number; mist: THREE.Color; trail: THREE.Color; reach: number; lamps: Lamp[]; air: number; bloom: number;
  /** How much to lift the baked soft light and firelight. */
  soft: number; burn: number; fire: number;
}
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const PLACES: Record<PlaceId, PlaceLook> = {
  yard: { name: 'The family yard', exposure: 1.05, fog: [0xc2ab88, 26, 190], ground: { soak: 0.75 }, dust: C(0.42, 0.34, 0.24), dusty: 0.24, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.85), reach: 11.6, lamps: [], air: 0.5, bloom: 0.16, soft: 1, burn: 1, fire: 1.7 },
  temple: { name: 'The fire temple', exposure: 1.35, fog: [0x1a2433, 14, 120], ground: { soak: 1, snow: true }, dust: C(0.55, 0.62, 0.72), dusty: 0.3, mist: C(0.14, 0.01, 0.012), trail: C(0.7, 0.8, 1), reach: 11.6, lamps: [{ at: [0, 2.9, -16], tint: 0xff8a3a, power: 460, reach: 40, shadow: true }, { at: [7.6, 2.3, 12.2], tint: 0xff9a4c, power: 95, reach: 26 }], air: 1, bloom: 0.2, soft: 1.5, burn: 1.7, fire: 0.85 },
  vault: { name: 'The great vault of Ctesiphon', exposure: 1.05, fog: [0x8a7458, 24, 170], ground: { soak: 0.65 }, dust: C(0.4, 0.34, 0.26), dusty: 0.1, mist: C(0.18, 0.01, 0.01), trail: C(1, 0.95, 0.85), reach: 11.6, lamps: [{ at: [5.5, 5.6, -9.5], tint: 0xffa656, power: 60, reach: 26 }], air: 0.8, bloom: 0.24, soft: 1.7, burn: 4.2, fire: 1.3 },
};
interface Surf { floor?: number; weave?: number; size?: [number, number]; c?: string; span?: number; tint?: [number, number, number]; rough: number; metal?: number; over?: string; overspan?: number; bare?: number; pattern?: number; tints?: [number, number, number][]; flat?: [number, number, number]; glow?: [number, number, number]; gloss?: number; thin?: number; picture?: string; mesh: MeshInfo }
interface Meta { mats: Record<string, Surf>; leaf?: MeshInfo; fires: [number, number, number, number][]; lm: { top: number; fire: number }; light: { from: [number, number, number]; tint: [number, number, number]; power: number } }
const PI = Math.PI, v3 = (a: [number, number, number]): any => vec3(...a);

/** Ground that keeps the marks of the fight. */
function marked(g: GroundMap, o: GroundLook, base: { color: any; normal: any; rough: any }, m: THREE.MeshStandardNodeMaterial) {
  const w: any = positionWorld.xz, at = w.div(GroundMap.SPAN).add(0.5), d: any = tex(g.tex, at), n: any = mx_noise_float(vec3(w.mul(17), 1)).mul(0.6).add(mx_noise_float(vec3(w.mul(61), 4)).mul(0.4));
  const k: any = wet, b = smoothstep(0.24, 0.42, d.r.add(n.mul(0.2).mul(step(0.03, d.r)))).mul(k), thick = smoothstep(0.5, 0.95, d.r), body: any = base.color;
  const px = 1.6 / GroundMap.N, s = (x: number, z: number) => (tex(g.tex, at.add(vec2(x * px, z * px))) as any).g, slope = vec2(s(1, 0).sub(s(-1, 0)), s(0, 1).sub(s(0, -1))).mul(o.snow ? 0.9 : 0.22);
  const under = o.snow ? mix(body, body.mul(vec3(0.62, 0.68, 0.78)), d.g.mul(0.7)) : mix(body, body.mul(0.8), d.g.mul(0.6)), red = o.snow ? mix(vec3(0.42, 0.018, 0.016), vec3(0.10, 0.004, 0.005), thick) : mix(mix(FRESH, DARK, thick), body.mul(vec3(0.24, 0.026, 0.018)), o.soak * 0.6);
  m.colorNode = mix(under, red, b.mul(0.96)); m.roughnessNode = mix(base.rough, mix(float(0.16 + 0.5 * o.soak), float(0.07 + 0.2 * o.soak), thick), b); m.metalnessNode = float(0);
  // The normal here is world up, bent by footprints and by the surface's own relief.
  const up: any = vec3(slope.x.add(base.normal.x.mul(b.mul(0.6).oneMinus())), 1, slope.y.add(base.normal.y.mul(b.mul(0.6).oneMinus()))).normalize(); m.normalNode = (viewTurn as any).mul(up).normalize();
}
const viewTurn: any = uniform(new THREE.Matrix3()).onRenderUpdate(({ camera }: any, self: any) => { (self.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorldInverse); });

export class Place {
  readonly group = new THREE.Group(); readonly sun: THREE.DirectionalLight; sky!: THREE.Texture; fog: THREE.Fog; private env: THREE.Texture | null = null; private lamps: THREE.Light[] = [];
  private flick: any = uniform(1); private right: any = uniform(new THREE.Vector3(1, 0, 0)); private glossy: { m: THREE.MeshStandardNodeMaterial; n: any; k: any }[] = []; private meta!: Meta; private wait = 0;
  private constructor(readonly id: PlaceId, readonly look: PlaceLook) { this.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]); this.sun = new THREE.DirectionalLight(); }

  static async load(id: PlaceId, ground: GroundMap, q: 'high' | 'low') {
    const p = new Place(id, PLACES[id]), k = await pack('p_' + id), M = (p.meta = k.meta as Meta), s = p.sun;
    p.sky = texture('sky_' + id, true); p.sky.mapping = THREE.EquirectangularReflectionMapping; s.color.setRGB(...M.light.tint); s.intensity = M.light.power; s.position.set(...M.light.from).normalize().multiplyScalar(46); s.castShadow = true;
    Object.assign(s.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 2, far: 76 }); s.shadow.bias = -0.0003; s.shadow.normalBias = 0.018; p.group.add(s, s.target); p.setQuality(q);
    for (const l of p.look.lamps) {
      const L = l.shadow ? new THREE.SpotLight(l.tint, l.power, l.reach, 0.95, 0.5, 2) : new THREE.PointLight(l.tint, l.power, l.reach, 2); L.position.set(...l.at); L.userData.power = l.power;
      if (l.shadow) { const S = L as THREE.SpotLight; S.target.position.set(0, 0.6, 0); S.castShadow = true; S.shadow.mapSize.set(1024, 1024); S.shadow.camera.near = 3; S.shadow.camera.far = 32; S.shadow.bias = -0.002; S.shadow.normalBias = 0.02; p.group.add(S.target); } p.lamps.push(L); p.group.add(L);
    }
    const lm = texture(`p_${id}_l`, true), lx = texture(`p_${id}_x`), still: any = lights([s] as any), all: any = lights([s, ...p.lamps] as any);
    for (const [name, o] of Object.entries(M.mats)) { const g = geometry(shape(k, o.mesh)), m = p.surface(o, lm, lx, o.floor ? ground : null); m.lightsNode = o.floor ? all : still; const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = !o.floor && !o.glow; mesh.name = name; mesh.matrixAutoUpdate = false; p.group.add(mesh); }
    if (M.leaf) p.leaves(geometry(shape(k, M.leaf))); if (M.fires.length) p.flames(M.fires); if (p.look.ground.snow) p.snowfall(); return p;
  }

  private surface(o: Surf, lm: THREE.Texture, lx: THREE.Texture, ground: GroundMap | null) {
    const m = new THREE.MeshStandardNodeMaterial(), T: any = varying(attribute('tile', 'vec2'), 'v_metre'), L: any = uv(), x: any = tex(lx, L), K = this.meta.lm; let nm: any = null, col: any, rough: any = float(o.rough), ao: any = float(1);
    if (o.size) { col = (tex(texture(o.c!, true), T.div(vec2(...o.size))) as any).rgb; if (o.weave) { const w: any = tex(texture('t_linen_n', false, true), T.mul(9)); nm = w; col = col.mul(w.b.mul(0.7).add(0.42)); } }
    else if (o.c) { const q = T.div(o.span!), t: any = tex(texture(o.c + '_c', true, true), q); nm = tex(texture(o.c + '_n', false, true), q); col = t.rgb.mul(v3(o.tint ?? [1, 1, 1])); }
    else if (o.pattern) { const q = T.div(o.span!), t: any = tex(texture('t_roundel', false, true), q), c = o.tints!, w: any = tex(texture('t_linen_n', false, true), T.mul(24)); nm = w; col = mix(mix(v3(c[0]), v3(c[1]), t.r), v3(c[2]), t.g).mul(w.b.mul(0.5).add(0.5)); rough = rough.sub(t.r.mul(0.15)); }
    else col = v3(o.flat!);
    if (o.over) { // plaster fallen away from the masonry behind it, more so near the ground
      const q = T.div(o.overspan!), t: any = tex(texture(o.over + '_c', true, true), q), n2: any = tex(texture(o.over + '_n', false, true), q), lim = 0.80 - (o.bare ?? 0), v = x.b.add(smoothstep(1.3, 0, positionWorld.y).mul(0.12)).add(nm.b.sub(0.8).mul(0.22)).add(n2.b.sub(0.7).mul(0.10)), gone = smoothstep(lim, lim + 0.02, v), lip = smoothstep(lim - 0.045, lim, v).mul(gone.oneMinus());
      col = mix(col.mul(lip.mul(0.28).oneMinus()), t.rgb.mul(smoothstep(lim, lim + 0.07, v).mul(0.42).add(0.55)), gone); nm = mix(nm, n2, gone);
    }
    if (nm) { ao = nm.b; col = col.mul(ao.mul(0.35).add(0.65)); }
    const snowy = this.look.ground.snow && !o.floor && !o.metal && !o.glow && o.c !== 't_snow';
    if (snowy) { // snow settles on whatever faces the open sky
      const sky = (tex(lm, L) as any).g, k = smoothstep(0.46, 0.66, normalWorld.y.add(mx_noise_float(positionWorld.mul(2.3)).mul(0.24)).add(nm ? nm.b.sub(0.7).mul(0.3) : 0)).mul(smoothstep(0.16, 0.34, sky)); col = mix(col.mul(0.86), vec3(0.74, 0.79, 0.86), k); rough = mix(rough, float(0.8), k); if (nm) nm = mix(nm, vec3(0.5, 0.5, 0.95), k.mul(0.8));
    }
    if (!ground) col = mix(col, col.mul(vec3(0.60, 0.49, 0.37)), smoothstep(1.5, 0, positionWorld.y.add(x.b.mul(0.9))).mul(o.metal || o.gloss || snowy ? 0 : 0.6)).mul(x.b.sub(0.5).mul(0.22).add(1));
    // Soft light from the baked picture; sun and fire are live, with standing shadows from the second picture.
    const soft = (tex(lm, L) as any).rgb.mul(K.top * PI * this.look.soft), burn = x.g.mul(x.g).mul(K.fire * PI * this.look.burn).mul(this.flick).mul(vec3(1, 0.52, 0.22)), far = this.look.lamps.length ? 6.5 : 9.6, near = smoothstep(11, far, max(abs(positionWorld.x), abs(positionWorld.z))); m.lightMapNode = soft.add(ground ? burn.mul(mix(float(1), float(0.35), near)) : burn).mul(ao.mul(0.6).add(0.4));
    (m as any).receivedShadowNode = (s: any) => s.mul(mix(x.r, float(1), near)); // close by, the live shadow is sharper and enough on its own
     (m as any).setupEnvironment = () => null;
    if (ground) marked(ground, o.gloss ? { soak: 0.1 } : this.look.ground, { color: col, normal: vec2(nm.x.mul(2).sub(1), nm.y.mul(-2).add(1)).mul(o.gloss ? 0.25 : 1), rough }, m);
    else { m.colorNode = col; m.roughnessNode = rough; m.metalnessNode = float(o.metal ?? 0); if (nm) m.normalNode = facing(lift(bent(nm))); }
    if (o.metal || o.gloss) this.glossy.push({ m, n: col, k: o.metal ?? 0 }); if (o.glow) m.emissiveNode = v3(o.glow).mul(this.flick).mul(2.2); if (o.thin) m.side = THREE.DoubleSide; return m;
  }
  private leaves(g: THREE.BufferGeometry) {
    const m = new THREE.MeshStandardNodeMaterial(), t: any = tex(texture('t_leaf', true)), c: any = attribute('color', 'vec3'); m.colorNode = vec4(t.rgb.mul(c.r.mul(c.r)).mul(0.62), t.a); m.alphaTest = 0.45; m.roughnessNode = float(0.85); m.side = THREE.DoubleSide; m.normalNode = (viewTurn as any).mul(varying(attribute('normal', 'vec3'), 'v_leafn')).normalize(); m.alphaToCoverage = true;
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; this.group.add(mesh);
  }
  /** Fire: overlapping sheets that always face the eye, torn upward by rising noise, with sparks above. */
  /** A ring of fire to stand in, hidden until it is wanted. */
  ring() { const r = this.flames(Array.from({ length: 8 }, (_, k) => { const a = k * 2.4, d = 0.34 + 0.32 * ((k * 0.618) % 1); return [Math.sin(a) * d, 0, Math.cos(a) * d, 0.30 + 0.34 * ((k * 0.37) % 1)] as [number, number, number, number]; }), 2) as THREE.Mesh; r.visible = false; return r; }
  private flames(list: [number, number, number, number][], sheets = 4): THREE.Mesh {
    const all: number[] = []; for (const [x, y, z, s] of list) for (let k = 0; k < sheets; k++) all.push(x + (k ? Math.cos(k * 2.1) * s * 0.10 : 0), y - s * 0.06, z + (k ? Math.sin(k * 2.1) * s * 0.10 : 0), k ? -s * (0.62 + 0.1 * k) : s);
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = all.length / 4;
    const at: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(all), 4), 'vec4'), m = new THREE.MeshBasicNodeMaterial(), p: any = positionGeometry, s = abs(at.w); m.positionNode = at.xyz.add((this.right as any).mul(p.x.mul(s).mul(1.5))).add(vec3(0, 1, 0).mul(p.y.mul(s).mul(1.9)));
    const U: any = uv().sub(vec2(0.5, 0)).mul(vec2(2.4, 1)), h = U.y, seed: any = varying(at.x.mul(3.1).add(at.z.mul(1.7)).add(at.w.mul(9)), 'v_seed'), t: any = time;
    const n1 = mx_noise_float(vec3(U.x.mul(1.3), h.mul(1.7).sub(t.mul(1.7)), seed.add(t.mul(0.35)))), n2 = mx_noise_float(vec3(U.x.mul(3.3).add(n1), h.mul(3.0).sub(t.mul(3.1)), seed.add(5))), n3 = mx_noise_float(vec3(U.x.mul(8), h.mul(5.5).sub(t.mul(5.2)), seed.add(11)));
    const x = U.x.add(n1.mul(0.55).mul(h)).add(n2.mul(0.30).mul(h.mul(0.8).add(0.08))), w = smoothstep(-0.10, 0.10, h).mul(pow(h.mul(0.92).oneMinus().max(0), 0.72)).mul(0.60), tear = n2.mul(0.42).add(n3.mul(0.24)).mul(h.mul(0.9).add(0.12)), body = smoothstep(0, 0.30, w.sub(abs(x)).sub(tear.max(-0.2).mul(0.55))), heat = body.mul(h.mul(0.92).oneMinus()).add(n3.mul(0.05));
    m.colorNode = mix(mix(vec3(0.55, 0.045, 0.004), vec3(1.0, 0.30, 0.030), smoothstep(0.05, 0.42, heat)), vec3(1.0, 0.74, 0.30), smoothstep(0.48, 1.0, heat)).mul(body.mul(body)).mul(this.look.fire); m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; m.fog = false; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; this.group.add(mesh); return mesh;
    const big = list.filter((f) => f[3] > 0.6); if (!big.length || sheets < 4) return mesh; const per = 14, e: number[] = []; for (const f of big) for (let k = 0; k < per; k++) e.push(f[0], f[1] + 0.2, f[2], f[3], Math.random(), Math.random(), Math.random(), Math.random());
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(e), 8), c = new THREE.InstancedBufferGeometry(), r = new THREE.PlaneGeometry(1, 1); c.index = r.index; c.setAttribute('position', r.attributes.position); c.setAttribute('uv', r.attributes.uv); c.setAttribute('home', new THREE.InterleavedBufferAttribute(ib, 4, 0)); c.setAttribute('luck', new THREE.InterleavedBufferAttribute(ib, 4, 4)); c.instanceCount = e.length / 8;
    const H: any = attribute('home', 'vec4'), L: any = attribute('luck', 'vec4'), age: any = t.mul(L.x.mul(0.25).add(0.22)).add(L.y).fract(), wob = vec3((age.mul(9).add(L.z.mul(20)) as any).sin(), 0, (age.mul(8).add(L.w.mul(20)) as any).cos()).mul(age.mul(0.32).add(0.05)), k = new THREE.MeshBasicNodeMaterial(), sz = H.w.mul(0.011).mul(L.z.add(0.6));
    k.positionNode = H.xyz.add(vec3(L.z.sub(0.5).mul(0.3), age.mul(age.mul(0.5).add(1)).mul(2.1), L.w.sub(0.5).mul(0.3)).mul(H.w)).add(wob.mul(H.w)).add((this.right as any).mul(p.x.mul(sz))).add(vec3(0, 1, 0).mul(p.y.mul(sz).mul(1.6))); k.colorNode = vec3(1, 0.36, 0.06).mul(5); k.opacityNode = smoothstep(0.5, 0.1, uv().sub(0.5).length()).mul(varying(smoothstep(1, 0.4, age).mul(step(0.35, L.w)), 'v_life')); k.transparent = true; k.blending = THREE.AdditiveBlending; k.depthWrite = false; k.fog = false; const s2 = new THREE.Mesh(c, k); s2.frustumCulled = false; s2.renderOrder = 6; this.group.add(s2);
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
    const home = this.group.parent, s = new THREE.Scene(); s.background = this.sky; s.fog = this.fog; const pm = new THREE.PMREMGenerator(r), was = this.group.position.clone(); this.group.position.y = -1.3; s.add(this.group); this.group.updateMatrixWorld(true);
    this.env = pm.fromScene(s, 0.02, 0.1, 160).texture; pm.dispose(); s.remove(this.group); home?.add(this.group); this.group.position.copy(was); this.group.updateMatrixWorld(true);
    for (const { m, n, k } of this.glossy) { const f = pow(float(1).sub(max(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()), 0)), 5), see: any = pmremTexture(this.env!, reflectVector, m.roughnessNode as any); m.emissiveNode = see.rgb.mul(k ? n : f.mul(0.9).add(0.035)); m.needsUpdate = true; } return this.env;
  }
  setQuality(q: 'high' | 'low') { const n = q === 'high' ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } }
  update(t: number, dt: number, cam: THREE.Camera, motes: Motes) {
    const f = 1 + 0.13 * Math.sin(t * 11.3) * Math.sin(t * 4.1) + 0.09 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 2.3); this.flick.value = f; for (const l of this.lamps) l.intensity = l.userData.power * f; const e = cam.matrixWorld.elements; this.right.value.set(e[0], 0, e[2]).normalize();
    // Dust hanging in the light.
    if (dt > 0 && (this.wait -= dt) < 0 && this.look.air > 0) { this.wait = 0.16 / this.look.air; const a = Math.random() * 6.28, r = 1 + Math.random() * 6; motes.emit({ x: cam.position.x * 0.4 + Math.sin(a) * r, y: 0.3 + Math.random() * 2.6, z: cam.position.z * 0.4 + Math.cos(a) * r }, { x: 0.05, y: 0.02, z: 0.03 }, this.look.dust, 0.5 + Math.random() * 0.9, 0.05, 5 + Math.random() * 4, 0.02 * this.look.air, 0.1, 0); }
  }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.sun.dispose(); for (const l of this.lamps) l.dispose(); this.env?.dispose(); }
}

