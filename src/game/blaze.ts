// Everything that burns in a fight: ground set alight, men on fire, pots in the air, and the light they throw.
import * as THREE from 'three/webgpu';
import type { World } from '../sim/world';
import type { Place } from './place';
import { Motes } from './gore';

const SOOT = new THREE.Color(0.035, 0.03, 0.028), EMBER = new THREE.Color(4.2, 1.1, 0.16), t = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), FACE = ['pelvis', 'chest', 'head'] as const;
const rnd = (k: number) => (Math.random() - 0.5) * 2 * k;
export class Blaze {
  readonly group = new THREE.Group(); private pools: THREE.Mesh[]; private men: THREE.Mesh[]; private pots: THREE.Mesh[] = []; private light = new THREE.PointLight(0xff8a3c, 0, 13, 2); /** The black column that stands over burning naphtha. */ private smoke = new Motes(240); private time = 0; private puff = 0; private marks = new Set<number>();
  constructor(place: Place, private motes: Motes, private scorch: (x: number, z: number, r: number) => void) {
    this.pools = place.pools(8); this.men = place.coats(4); this.group.add(...this.pools, ...this.men, this.light, this.smoke.mesh); this.smoke.mesh.renderOrder = 4;
    const clay = new THREE.LatheGeometry([[0, -0.09], [0.05, -0.085], [0.085, -0.04], [0.09, 0], [0.07, 0.05], [0.032, 0.075], [0.03, 0.1], [0.04, 0.108], [0, 0.108]].map(([x, y]) => new THREE.Vector2(x, y)), 14), mat = new THREE.MeshStandardNodeMaterial({ color: 0x8a4f2e, roughness: 0.85 });
    for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(clay, mat); m.castShadow = true; m.visible = false; this.pots.push(m); this.group.add(m); }
  }
  burst(p: { x: number; y: number; z: number }) { for (let k = 0; k < 26; k++) this.motes.emit({ x: p.x + rnd(0.3), y: p.y + 0.1, z: p.z + rnd(0.3) }, { x: rnd(3.4), y: 1 + Math.random() * 3.6, z: rnd(3.4) }, EMBER, 0.05 + Math.random() * 0.12, 0.5, 0.3 + Math.random() * 0.4, 0.8, 2.4, -3); for (let k = 0; k < 9; k++) this.motes.emit({ x: p.x + rnd(0.5), y: p.y + 0.4, z: p.z + rnd(0.5) }, { x: rnd(1), y: 1.6 + Math.random(), z: rnd(1) }, SOOT, 0.4, 0.9, 1.5 + Math.random(), 0.42, 1, 0.5); }
  sync(w: World, dt: number, cam: THREE.Camera) {
    this.time += dt; const F = w.fires; let lx = 0, ly = 0, lz = 0, lk = 0; const me = w.fighters[0].pos, lit = (x: number, y: number, z: number, k: number) => { const g = k / (1 + (x - me.x) ** 2 + (z - me.z) ** 2); if (g > lk) { lk = g; lx = x; ly = y; lz = z; } };
    for (let i = 0; i < 8; i++) { const m = this.pools[i], q = F.patches[i]; m.visible = !!q; if (!q) continue; const k = F.heat(q); m.position.set(q.x, 0, q.z); m.rotation.y = q.id * 2.1; m.scale.set(q.r, 0.25 + 1.15 * k, q.r); lit(q.x, 0.9, q.z, k); if (!this.marks.has(q.id)) { this.marks.add(q.id); this.scorch(q.x, q.z, q.r); } }
    let n = 0; for (const f of w.here) { if (f.aflame <= 0 || n >= 4) continue; const m = this.men[n++], c = f.rig.parts.chest.p, k = Math.min(1, f.aflame * 1.2); m.visible = true; m.position.set(c.x, c.y - 0.95, c.z); m.rotation.y = f.id; m.scale.set(1, 0.3 + 0.7 * k, 1); lit(c.x, c.y, c.z, k * 0.8); }
    for (; n < 4; n++) this.men[n].visible = false;
    this.pots.forEach((m, i) => { const o = F.pots[i]; m.visible = !!o; if (!o) return; m.position.copy(o.p); m.quaternion.setFromAxisAngle(t.set(Math.sin(o.spin), 0.3, Math.cos(o.spin)).normalize(), o.age * 9); m.scale.setScalar(o.big > 1 ? 1.7 : 1); });
    if (dt > 0 && (this.puff += dt) > 0.05) { this.puff = 0; for (const o of F.pots) { this.motes.emit(o.p, { x: rnd(0.2), y: 0.2, z: rnd(0.2) }, EMBER, 0.12 * o.big, -0.1, 0.35, 0.8); this.motes.emit(o.p, { x: rnd(0.2), y: 0.3, z: rnd(0.2) }, SOOT, 0.1, 0.35, 1.1, 0.3); } for (const q of F.patches) if (Math.random() < 0.42) { const k = F.heat(q); this.smoke.emit({ x: q.x + rnd(q.r * 0.5), y: 0.7 + 0.5 * k, z: q.z + rnd(q.r * 0.5) }, { x: 0.5 + rnd(0.25), y: 1.9 + Math.random() * 0.6, z: 0.2 + rnd(0.25) }, SOOT, 0.55 + 0.5 * Math.random(), 0.85, 2.6 + Math.random() * 1.4, 0.62 * k, 0.3, 0.35); } if (F.patches.length) { const q = F.patches[Math.floor(Math.random() * F.patches.length)], k = F.heat(q); this.motes.emit({ x: q.x + rnd(q.r * 0.6), y: 0.8, z: q.z + rnd(q.r * 0.6) }, { x: rnd(0.3), y: 1.3, z: rnd(0.3) }, SOOT, 0.35, 0.6, 1.9, 0.34 * k, 0.6, 0.4); } for (const f of w.here) if (f.aflame > 0 && Math.random() < 0.5) { const c = f.rig.parts[FACE[Math.floor(Math.random() * 3)]].p; this.motes.emit(c, { x: rnd(0.2), y: 1.4, z: rnd(0.2) }, SOOT, 0.2, 0.5, 1.2, 0.3, 0.7, 0.4); } }
    this.smoke.update(dt, cam); this.light.position.set(lx, ly, lz); this.light.intensity = lk > 0 ? 38 * (0.82 + 0.1 * Math.sin(this.time * 17) + 0.08 * Math.sin(this.time * 31 + 1)) * Math.min(1, lk * 40) : 0; void Y;
  }
}
