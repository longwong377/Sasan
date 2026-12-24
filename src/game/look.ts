// Development page: poses fighters with the real simulation and renders them for a close look.
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { World, HZ } from '../sim/world';
import { settled } from './assets';
import { Figure, loadFigures } from './figure';
import { KITS } from './kits';
import { Arm, loadArms } from './arms';
import { idleIntent, type SimEvent } from '../sim/types';
import { cloth, scenes, sword } from '../../tools/scenes';

const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 900), H = Number(q.get('h') ?? 900), kits = (q.get('kits') ?? 'savar,boukellarios').split(',');
const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.has('webgl') }); r.setSize(W, H); r.setPixelRatio(1); document.body.append(r.domElement);
await r.init(); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8d949c); const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight(0xfff0d8, 3.6); sun.position.set(-3, 4.5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 14 }); sun.shadow.normalBias = 0.012; scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(8, 48), new THREE.MeshStandardMaterial({ color: 0x8b8375, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const K = kits.map((k) => KITS[k]), scene2 = q.get('scene') ? scenes[q.get('scene')!] : null;
const specs = (scene2?.specs ?? [sword, cloth]).map((s, i) => ({ ...s, armour: K[i % K.length].pieces.map((p) => p.id) }));
const world = await World.create(specs, scene2?.gap ?? Number(q.get('gap') ?? 2.2)); await Promise.all([loadFigures(K), loadArms([...world.weapons.map((w) => w.def.id), ...(q.get('arms')?.split(',') ?? [])])]);
const figs = world.fighters.map((f, i) => new Figure(f, K[i % K.length])); for (const f of figs) scene.add(f.group);
const arms = world.weapons.map((w) => { const a = new Arm(w.def.id); scene.add(a.mesh); return [w, a] as const; });
if (q.has('arms')) { for (const f of figs) f.group.visible = false; for (const [, a] of arms) a.mesh.visible = false; q.get('arms')!.split(',').forEach((id, i, l) => { const a = new Arm(id); a.mesh.position.set((i - (l.length - 1) / 2) * 0.24, 1, 0); a.mesh.rotation.y = Number(q.get('turn') ?? 0.5); if (q.has('smear')) a.smear(Number(q.get('smear'))); scene.add(a.mesh); }); }
const see = (e: SimEvent) => { if (e.type === 'hit') { figs[e.victim].open(e); if (e.gash && e.gash.depth > 0.004) arms.find(([w]) => w.holder === e.attacker)?.[1].smear(0.35); } if (e.type === 'sever') figs[e.who].sever(e); if (e.type === 'strip') figs[e.who].strip(e.piece); };
const steps = Number(q.get('t') ?? 0.8) * HZ;
for (let i = 0; i < steps; i++) {
  const g = q.get('pose'), [a, b] = world.fighters;
  if (scene2) { a.intent = idleIntent(0); b.intent = idleIntent(Math.PI); scene2.act(world, i / HZ, a, b); }
  if (g === 'guard') for (const f of world.fighters) { f.intent.guard = true; f.intent.guardX = 0.6; f.intent.guardY = 0.3; } if (g === 'swing') { a.intent.attack = i < steps - 0.12 * HZ; a.intent.dirX = -0.8; a.intent.dirY = -0.6; }
  world.step(); for (const e of world.drain()) see(e); if (i % 4 === 0) for (const f of figs) f.sync(1, 1 / 60);
}
if (q.has('blood')) { const s = figs[0].stain; for (let i = 0; i < 60; i++) s.dab(0.05 + Math.random() * 0.12, 1.45 - Math.random() * 0.6, -0.16, 0.03, 0.4); }
for (const [w, a] of arms) a.sync(w, 1);
await settled();
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 34), W / H, 0.05, 60), v = (s: string | null, d: number[]) => new THREE.Vector3(...((s ? s.split(',').map(Number) : d) as [number, number, number]));
cam.position.copy(v(q.get('eye'), [-2.6, 1.6, 1.2])); cam.lookAt(v(q.get('at'), [0, 0.95, 0.4]));
// near=part or near=part:chunk looks at a body part from a set distance and side.
if (q.get('near')) { const [who, part, chunk] = q.get('near')!.split(':'), f = world.fighters[+who], r = f.rig.list.find((k) => k.part === part && k.chunk === +(chunk ?? 0)) ?? f.rig.parts[part as 'head'], o = v(q.get('off'), [0.5, 0.4, 0.5]); cam.position.copy(r.p).add(o); cam.lookAt(r.p); }
for (let i = 0; i < 40; i++) for (const f of figs) f.sync(1, 1 / 60);
await r.compileAsync(scene, cam); r.render(scene, cam); await new Promise((o) => requestAnimationFrame(o)); r.render(scene, cam);
(window as any).ready = true;
