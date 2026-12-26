// Weapons as the player sees them: one mesh each, with blood that creeps up from where it bit.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { WEAPONS, type WeaponDef } from '../sim/weapons';
import type { Weapon } from '../sim/rig';
import { geometry, pack, shape } from './assets';
import { weaponMaterial } from './materials';
import { arrowMesh, loadArrow } from './arrows';

const FILES: Record<string, string> = { 'sasanian-sword': 'sword', spathion: 'spathion', mace: 'mace', oxmace: 'oxmace', axe: 'axe', spear: 'spear', dagger: 'dagger', shield: 'shield', scutum: 'scutum', bow: 'bow', lance: 'lance' };
const geos = new Map<string, THREE.BufferGeometry>();
export async function loadArms(ids: Iterable<string>) {
  /* a bowman may come in later, or stand on a tower */ await loadArrow();
  await Promise.all([...new Set(ids)].filter((id) => !geos.has(id)).map(async (id) => { const p = await pack('w_' + FILES[id]); geos.set(id, geometry(shape(p, p.meta.mesh))); }));
}
/** Shields painted for one army or another; the plain one carries the rosette of the house. */
const BOARDS = { shield: ['hills', 'rebel', 'wings', 'desert'], scutum: ['chirho'] } as Record<string, string[]>;
export const boardOf = (id: string, board = '') => (BOARDS[id]?.includes(board) ? board : ''), boardFile = (id: string, board = '') => (boardOf(id, board) ? `w_${FILES[id]}_${board}_c` : undefined);
const N = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export class Arm {
  readonly mesh: THREE.Mesh; private readonly blood: any = uniform(0); readonly def: WeaponDef;
  constructor(readonly id: string, readonly board = '', tint = 0xffffff) {
    this.def = WEAPONS[id]; const m = weaponMaterial('w_' + FILES[id], this.def.length, this.blood, tint, this.def.bow ? this.bend : null, boardFile(id, board)); m.envMapIntensity = 1.2;
    this.mesh = new THREE.Mesh(geos.get(id)!, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.held = true;
    if (this.def.bow) { this.mesh.frustumCulled = false; const g = new THREE.CylinderGeometry(0.0016, 0.0016, 1, 5).translate(0, 0.5, 0), s = new THREE.MeshStandardMaterial({ color: 0xcbbf9e, roughness: 0.8 }); for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(g, s); this.cord.push(c); this.mesh.add(c); } this.nocked = arrowMesh(); this.mesh.add(this.nocked); }
  }
  private readonly bend: any = uniform(0); private cord: THREE.Mesh[] = []; private nocked: THREE.Mesh | null = null; private snap = 0;
  /** String and arrow: `at` is where the drawing hand is, in the bow's own frame, or null when nobody pulls. */
  string(pull: number, at: THREE.Vector3 | null, dt: number, nock: boolean) {
    const was = this.bend.value as number; if (pull <= 0 && was > 0.3) this.snap = 1; this.snap *= Math.exp(-14 * dt); this.bend.value = pull > 0 ? pull : was * Math.exp(-70 * dt); const b = this.bend.value as number, tx = -0.066 - b * 0.144, ty = 0.588 * (1 - 0.144 * b);
    N.set(tx + 0.03 * this.snap * Math.sin(performance.now() * 0.4), 0, 0); if (at && pull > 0.02) N.copy(at);
    this.cord.forEach((c, k) => { T.set(tx, k ? -ty : ty, 0); D.subVectors(T, N); const l = D.length(); c.position.copy(N); c.scale.set(1, l, 1); c.quaternion.setFromUnitVectors(Y, D.divideScalar(l)); });
    const a = this.nocked!; a.visible = nock; if (nock) { T.set(0.016, 0.03, 0.017); D.subVectors(T, N).normalize(); a.quaternion.setFromUnitVectors(Y, D); a.position.copy(N).addScaledVector(D, 0.42); }
  }
  smear(k: number) { this.blood.value = Math.min(1, this.blood.value + k); }
  clean() { this.blood.value = 0; }
  get gory() { return this.blood.value as number; }
  sync(w: Weapon, alpha: number) { this.mesh.position.lerpVectors(w.prevP, w.p, alpha); this.mesh.quaternion.slerpQuaternions(w.prevQ, w.q, alpha); }
  dispose() { (this.mesh.material as THREE.Material).dispose(); }
}
