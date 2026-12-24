// Where the fights happen: light, air, ground and buildings.
import * as THREE from 'three/webgpu';
import { float, mix, mx_noise_float, positionWorld, smoothstep, step, texture as tex, uniform, vec2, vec3, color } from 'three/tsl';
import { GroundMap, type Motes } from './gore';
import { DARK, FRESH, wet } from './materials';

export type PlaceId = 'yard' | 'temple' | 'vault';
export interface GroundLook { tint: number; rough: number; soak: number; snow?: boolean }
export interface PlaceLook {
  name: string; exposure: number; ambient: number; fog: [number, number, number]; sun: { tint: number; power: number; from: [number, number, number] };
  ground: GroundLook; dust: THREE.Color; dusty: number; mist: THREE.Color; trail: THREE.Color; radius: number;
}
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const PLACES: Record<PlaceId, PlaceLook> = {
  yard: { name: 'The family yard', exposure: 1.1, ambient: 0.6, fog: [0xc9b99c, 18, 90], sun: { tint: 0xffd9a8, power: 4.2, from: [-9, 7.5, 6] }, ground: { tint: 0xa08a66, rough: 0.95, soak: 0.75 }, dust: C(0.42, 0.34, 0.24), dusty: 0.24, mist: C(0.2, 0.012, 0.01), trail: C(1, 0.95, 0.85), radius: 9 },
  temple: { name: 'The fire temple', exposure: 1.2, ambient: 0.5, fog: [0x1a2433, 10, 70], sun: { tint: 0x9db8e8, power: 1.6, from: [7, 9, 5] }, ground: { tint: 0xc4ccd8, rough: 0.8, soak: 1, snow: true }, dust: C(0.55, 0.62, 0.72), dusty: 0.3, mist: C(0.14, 0.01, 0.012), trail: C(0.7, 0.8, 1), radius: 9 },
  vault: { name: 'The great vault of Ctesiphon', exposure: 1.1, ambient: 0.6, fog: [0x6a5a48, 20, 120], sun: { tint: 0xffe2b4, power: 3.6, from: [2, 8, 12] }, ground: { tint: 0x9a8f80, rough: 0.35, soak: 0.1 }, dust: C(0.4, 0.34, 0.26), dusty: 0.1, mist: C(0.18, 0.01, 0.01), trail: C(1, 0.95, 0.85), radius: 9 },
};

/** Ground that keeps the marks of the fight. */
export function groundMaterial(g: GroundMap, o: GroundLook, base?: { color: any; normal: any; rough: any }) {
  const m = new THREE.MeshStandardNodeMaterial(), w: any = positionWorld.xz, at = w.div(GroundMap.SPAN).add(0.5), d: any = tex(g.tex, at), n: any = mx_noise_float(vec3(w.mul(17), 1)).mul(0.6).add(mx_noise_float(vec3(w.mul(61), 4)).mul(0.4));
  const k: any = wet, b = smoothstep(0.24, 0.42, d.r.add(n.mul(0.2).mul(step(0.03, d.r)))).mul(k), thick = smoothstep(0.5, 0.95, d.r), body: any = base?.color ?? color(o.tint).mul(n.mul(0.14).add(1));
  const px = 1.6 / GroundMap.N, s = (x: number, z: number) => (tex(g.tex, at.add(vec2(x * px, z * px))) as any).g, slope = vec2(s(1, 0).sub(s(-1, 0)), s(0, 1).sub(s(0, -1))).mul(o.snow ? 0.9 : 0.22);
  const under = o.snow ? mix(body, body.mul(vec3(0.62, 0.68, 0.78)), d.g.mul(0.7)) : mix(body, body.mul(0.8), d.g.mul(0.6)), red = o.snow ? mix(vec3(0.42, 0.018, 0.016), vec3(0.10, 0.004, 0.005), thick) : mix(mix(FRESH, DARK, thick), (body as any).mul(vec3(0.24, 0.026, 0.018)), o.soak * 0.6);
  m.colorNode = mix(under, red, b.mul(0.96)); m.roughnessNode = mix(base?.rough ?? float(o.rough), mix(float(0.16 + 0.5 * o.soak), float(0.07 + 0.2 * o.soak), thick), b); m.metalnessNode = float(0);
  // The normal here is world up, bent by footprints and by the surface's own relief.
  const up: any = vec3(slope.x.add(base ? base.normal.x : n.mul(0.05)), 1, slope.y.add(base ? base.normal.y : n.mul(0.05))).normalize(); m.normalNode = (cameraView as any).mul(up).normalize(); return m;
}
const cameraView: any = uniform(new THREE.Matrix3()).onRenderUpdate(({ camera }: any, self: any) => { (self.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorldInverse); });

export class Place {
  readonly group = new THREE.Group(); readonly sun: THREE.DirectionalLight; sky: THREE.Color | THREE.Texture; fog: THREE.Fog; private env: THREE.Texture | null = null;
  private constructor(readonly id: PlaceId, readonly look: PlaceLook) { this.sky = new THREE.Color(look.fog[0]); this.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]); const s = (this.sun = new THREE.DirectionalLight(look.sun.tint, look.sun.power)); s.position.set(...look.sun.from).normalize().multiplyScalar(26); s.castShadow = true; Object.assign(s.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 4, far: 52 }); s.shadow.bias = -0.0003; s.shadow.normalBias = 0.018; this.group.add(s, s.target); }
  static async load(id: PlaceId, ground: GroundMap, q: 'high' | 'low') {
    const p = new Place(id, PLACES[id]); p.setQuality(q); const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), groundMaterial(ground, p.look.ground)); g.receiveShadow = true; p.group.add(g); p.shell(); return p;
  }
  /** Plain walls until the real buildings arrive. */
  private shell() {
    const m = new THREE.MeshStandardMaterial({ color: this.look.ground.tint, roughness: 0.95 }); for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(21, 4.4, 0.8), m), a = (i * Math.PI) / 2; w.position.set(Math.sin(a) * 10.2, 2.2, Math.cos(a) * 10.2); w.rotation.y = a; w.castShadow = w.receiveShadow = true; this.group.add(w); }
  }
  reflections(r: THREE.WebGPURenderer) {
    const home = this.group.parent, s = new THREE.Scene(); s.background = this.sky; const pm = new THREE.PMREMGenerator(r), was = this.group.position.clone(), h = new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1.4); this.group.position.y = -1.3; s.add(this.group, h); this.group.updateMatrixWorld(true);
    this.env = pm.fromScene(s, 0.02, 0.1, 80).texture; pm.dispose(); s.remove(this.group); home?.add(this.group); this.group.position.copy(was); this.group.updateMatrixWorld(true); return this.env;
  }
  setQuality(q: 'high' | 'low') { const n = q === 'high' ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } }
  update(_t: number, _dt: number, _cam: THREE.Camera, _motes: Motes) {}
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.sun.dispose(); this.env?.dispose(); }
}
