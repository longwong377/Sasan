// Development page: poses fighters with the real simulation and renders them for a close look.
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { World, HZ } from '../sim/world';
import { settled } from './assets';
import { Figure, loadFigures } from './figure';
import { KITS } from './kits';

const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 900), H = Number(q.get('h') ?? 900), kits = (q.get('kits') ?? 'savar,boukellarios').split(',');
const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.has('webgl') }); r.setSize(W, H); r.setPixelRatio(1); document.body.append(r.domElement);
await r.init(); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8d949c); const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight(0xfff0d8, 3.6); sun.position.set(-3, 4.5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 14 }); sun.shadow.normalBias = 0.012; scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(8, 48), new THREE.MeshStandardMaterial({ color: 0x8b8375, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const world = await World.create([{ name: 'A', weapon: 'sasanian-sword' }, { name: 'B', weapon: 'spathion' }], Number(q.get('gap') ?? 2.2));
const K = kits.map((k) => KITS[k]); await loadFigures(K);
const steps = Number(q.get('t') ?? 0.8) * HZ; for (let i = 0; i < steps; i++) { const g = q.get('pose'); if (g === 'guard') for (const f of world.fighters) { f.intent.guard = true; f.intent.guardX = 0.6; f.intent.guardY = 0.3; } if (g === 'swing') { world.fighters[0].intent.attack = i < steps - 0.12 * HZ; world.fighters[0].intent.dirX = -0.8; world.fighters[0].intent.dirY = -0.6; } world.step(); }
const figs = world.fighters.map((f, i) => new Figure(f, K[i % K.length])); for (const f of figs) scene.add(f.group);
if (q.has('blood')) { const s = figs[0].stain; for (let i = 0; i < 60; i++) s.dab(0.05 + Math.random() * 0.12, 1.45 - Math.random() * 0.6, -0.16, 0.03, 0.4); s.dab(0.1, 1.2, -0.18, 0.05, 0.9, 1); }
await settled();
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 34), W / H, 0.05, 60), v = (s: string | null, d: number[]) => new THREE.Vector3(...((s ? s.split(',').map(Number) : d) as [number, number, number]));
cam.position.copy(v(q.get('eye'), [-2.6, 1.6, 1.2])); cam.lookAt(v(q.get('at'), [0, 0.95, 0.4]));
for (let i = 0; i < 40; i++) for (const f of figs) f.sync(1, 1 / 60);
await r.compileAsync(scene, cam); r.render(scene, cam); await new Promise((o) => requestAnimationFrame(o)); r.render(scene, cam);
(window as any).ready = true;
