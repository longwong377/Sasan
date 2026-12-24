/** One man at a time in plain light, for judging heads, clothes and wounds. Served by the dev server at /tools/studio.html; driven by tools/studio.cjs. */
import * as THREE from 'three/webgpu';
import { World } from '../src/sim/world'; import { loadAnatomy } from '../src/sim/anatomy'; import { idleIntent } from '../src/sim/types'; import { FOES } from '../src/game/people'; import { KITS, another } from '../src/game/kits';
import { Figure, loadFigures } from '../src/game/figure'; import { settled } from '../src/game/assets'; import { HZ } from '../src/sim/world';
const VIEWS: Record<string, number[]> = { face: [1.5, 0, 0, 0.45, 15], front: [1.5, 0, 0, 0, 15], side: [1.5, 0, 0, 1.5, 15], bust: [2.2, 0, -0.2, 0.35, 22], body: [5, -0.3, -0.72, 0.45, 24], back: [5, -0.2, -0.72, 2.8, 24], flank: [5, -0.3, -0.72, 1.4, 24], legs: [3, -0.7, -1.15, 0.4, 24], hand: [1.6, -0.5, -0.62, 0.3, 14] };
async function main() {
  const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.25; document.body.append(r.domElement); await r.init();
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.1, 50), sun = new THREE.DirectionalLight(0xfff0dc, 3.4), sky = await new THREE.TextureLoader().loadAsync('/assets/sky_valley.webp'); sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
  s.background = new THREE.Color(0x4a4640); s.environment = new THREE.PMREMGenerator(r).fromEquirectangular(sky).texture; s.environmentIntensity = 0.9; sun.position.set(-2.2, 4, -2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -1.4, near: 0.5, far: 12 }); sun.shadow.normalBias = 0.012; s.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: 0x6b6253, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor); let fig: Figure | null = null, w: World | null = null;
  /** who: a foe's name, or kit:name, or kit:name:n */
  (window as any).wear = async (who: string, o: { secs?: number; mood?: string; face?: number; act?: string } = {}) => {
    if (fig) { s.remove(fig.group); fig.dispose(); w!.dispose(); } const F = who.startsWith('kit:') ? null : FOES[who], [, kn, n] = who.split(':'), kit = F ? (typeof F.kit === 'string' ? KITS[F.kit] : (F.kit as any)) : n ? another(kn, +n) ?? KITS[kn] : KITS[kn];
    await loadAnatomy(); await loadFigures([kit]); w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: F?.weapon ?? 'sasanian-sword', shield: F?.shield, x: 0, z: 0, yaw: 0 }] as any, 5); const f = w.fighters[1];
    fig = new Figure(f, { ...kit, person: { ...kit.person, seed: o.face ?? 5, ...(o as any).who } }); s.add(fig.group); const secs = o.secs ?? 0.6; for (let i = 0; i < secs * HZ; i++) { w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); if (o.act) Object.assign(f.intent, (window as any).acts[o.act](i / HZ, f)); w.step(); if (i % 4 === 0) fig.sync(1, 4 / HZ); }
    fig.face.mood = o.mood ?? null; for (let i = 0; i < 40; i++) fig.face.run(f, 0.05); fig.sync(1, 0.2); await settled();
  };
  (window as any).acts = { run: () => ({ moveZ: 1, run: true }), walk: () => ({ moveZ: 1 }), low: () => ({ crouch: true }), cut: (t: number) => ({ attack: t > 0.3 && t < 0.8, dirX: 0.9, dirY: -0.3 }), fall: (t: number, f: any) => { if (t > 0.3 && f.alive) f.die('x'); return {}; } };
  (window as any).shoot = async (v: string) => { const [d, h, y, a, fov] = VIEWS[v], f = w!.fighters[1], q = f.rig.parts.head.p, g = f.heading; floor.position.set(q.x, 0, q.z); sun.target.position.set(q.x, 0.9, q.z); sun.position.set(q.x - 2.2, 4.6, q.z - 2.8); c.position.set(q.x - Math.sin(g + a) * d, q.y + 0.02 + h, q.z - Math.cos(g + a) * d); c.lookAt(q.x, q.y + y + 0.02, q.z); c.fov = fov; c.updateProjectionMatrix(); await r.renderAsync(s, c); await r.renderAsync(s, c); };
  (window as any).ready = true;
}
main();
