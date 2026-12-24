/** One man at a time in plain light, for judging heads, clothes and wounds. Served by the dev server at /tools/studio.html; driven by tools/studio.cjs. */
import * as THREE from 'three/webgpu';
import { World } from '../src/sim/world'; import { loadAnatomy } from '../src/sim/anatomy'; import { idleIntent } from '../src/sim/types'; import { FOES } from '../src/game/people'; import { KITS } from '../src/game/kits'; import { dressed } from '../src/game/likeness';
import { Figure, loadFigures } from '../src/game/figure'; import { pack, settled } from '../src/game/assets'; import { HZ } from '../src/sim/world';
const VIEWS: Record<string, number[]> = { face: [1.5, 0, 0, 0.45, 15], front: [1.5, 0, 0, 0, 15], side: [1.5, 0, 0, 1.5, 15], bust: [2.2, 0, -0.2, 0.35, 22], body: [5, -0.3, -0.72, 0.45, 24], back: [5, -0.2, -0.72, 2.8, 24], flank: [5, -0.3, -0.72, 1.4, 24], legs: [3, -0.7, -1.15, 0.4, 24], neck: [1.6, 0, -0.22, 0.4, 20], low: [2.6, 0.6, -1.0, 0.5, 30], hand: [1.6, -0.5, -0.62, 0.3, 14] };
async function main() {
  const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.25; document.body.append(r.domElement); await r.init();
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.1, 50), sun = new THREE.DirectionalLight(0xfff0dc, 3.4), sky = await new THREE.TextureLoader().loadAsync('/assets/sky_valley.webp'); sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
  s.background = new THREE.Color(0x4a4640); s.environment = new THREE.PMREMGenerator(r).fromEquirectangular(sky).texture; s.environmentIntensity = 0.9; sun.position.set(-2.2, 4, -2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -1.4, near: 0.5, far: 12 }); sun.shadow.normalBias = 0.012; s.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: 0x6b6253, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor); let fig: Figure | null = null, w: World | null = null;
  /** who: a foe's name, or kit:name, or kit:name:n */
  (window as any).wear = async (who: string, o: { secs?: number; mood?: string; face?: number; act?: string } = {}) => {
    if (fig) { s.remove(fig.group); fig.dispose(); w!.dispose(); } const [fid, a, kn] = who.startsWith('kit:') ? ['', '', who.slice(4)] : [...who.split(':'), '', ''], F = fid ? FOES[fid] : null, kit = F ? dressed(fid, +(a || 0)) : KITS[kn];
    await loadAnatomy(); await loadFigures([kit]); w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: F?.weapon ?? 'sasanian-sword', shield: F?.shield, x: 0, z: 0, yaw: 0 }] as any, 5); const f = w.fighters[1];
    fig = new Figure(f, { ...kit, person: { ...kit.person, seed: o.face ?? kit.person?.seed ?? 5, ...(o as any).who } }); s.add(fig.group); const secs = o.secs ?? 0.6; for (let i = 0; i < secs * HZ; i++) { w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); if (o.act) Object.assign(f.intent, (window as any).acts[o.act](i / HZ, f)); w.step(); if (i % 4 === 0) fig.sync(1, 4 / HZ); }
    if ((o as any).chop) { // [part, height on the part, tilt, seconds after]
      const [part, y, tilt, after] = (o as any).chop, V3 = THREE.Vector3, r = f.rig.parts[part as 'head'], n = new V3(tilt, 1, 0).normalize(), u = new V3(0, 0, 1), d = new V3().crossVectors(u, n), W = w as any; f.safe = false;
      W.events.length = 0; W.sever({ vic: f, r, part, dir: new V3(1, 0.1, 0), pos: r.p.clone(), att: w.fighters[0], energy: 200 }, { at: new V3(0, y, 0), u, d }); for (const e of W.events) if (e.type === 'sever') fig.sever(e); if (part === 'head') f.die('beheaded', true); for (let i = 0; i < after * HZ; i++) w.step(); fig.stain.flush(1);
    }
    fig.face.mood = o.mood ?? null; for (let i = 0; i < 40; i++) fig.face.run(f, 0.05); fig.sync(1, 0.2); await settled();
  };
  /** A soldier of the crowd as he is stored, unposed. */
  (window as any).stock = async (id: string) => {
    const p = await pack('c_' + id), l = p.meta.lods[0], g = new THREE.BufferGeometry(), P = p.get(l.pos), n = l.count, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), C = p.get(l.col), N = p.get(l.nrm), nrm = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { pos[i] = l.lo[i % 3] + P[i] / 65535 * (l.hi[i % 3] - l.lo[i % 3]); col[i] = (C[i] / 255) ** 2.2; nrm[i] = N[((i / 3) | 0) * 4 + i % 3] / 127; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex([...p.get(l.idx)]); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); m.castShadow = m.receiveShadow = true; if (fig) fig.group.visible = false; const f = w!.fighters[1]; m.position.set(f.rig.parts.head.p.x, f.rig.parts.head.p.y - 1.655, f.rig.parts.head.p.z); (window as any).old && s.remove((window as any).old); (window as any).old = m; s.add(m);
  };
  (window as any).acts = { run: () => ({ moveZ: 1, run: true }), walk: () => ({ moveZ: 1 }), low: () => ({ crouch: true }), cut: (t: number) => ({ attack: t > 0.3 && t < 0.8, dirX: 0.9, dirY: -0.3 }), fall: (t: number, f: any) => { if (t > 0.3 && f.alive) f.die('x'); return {}; } };
  (window as any).shoot = async (v: string) => { const [d, h, y, a, fov] = VIEWS[v], f = w!.fighters[1], hp = f.rig.parts.head.p, q = v === 'neck' ? f.rig.parts.chest.p.clone().setY(f.rig.parts.chest.p.y + 0.42) : hp, g = f.heading; floor.position.set(q.x, 0, q.z); sun.target.position.set(q.x, 0.9, q.z); sun.position.set(q.x - 2.2, 4.6, q.z - 2.8); c.position.set(q.x - Math.sin(g + a) * d, q.y + 0.02 + h, q.z - Math.cos(g + a) * d); c.lookAt(q.x, q.y + y + 0.02, q.z); c.fov = fov; c.updateProjectionMatrix(); await r.renderAsync(s, c); await r.renderAsync(s, c); };
  (window as any).ready = true;
}
main();
