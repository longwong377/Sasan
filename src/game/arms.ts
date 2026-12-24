// Weapons as the player sees them: one mesh each, with blood that creeps up from where it bit.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { WEAPONS, type WeaponDef } from '../sim/weapons';
import type { Weapon } from '../sim/rig';
import { geometry, pack, shape } from './assets';
import { weaponMaterial } from './materials';

const FILES: Record<string, string> = { 'sasanian-sword': 'sword', spathion: 'spathion', mace: 'mace', oxmace: 'oxmace', axe: 'axe', spear: 'spear', dagger: 'dagger', shield: 'shield', scutum: 'scutum' };
const geos = new Map<string, THREE.BufferGeometry>();
export async function loadArms(ids: Iterable<string>) {
  await Promise.all([...new Set(ids)].filter((id) => !geos.has(id)).map(async (id) => { const p = await pack('w_' + FILES[id]); geos.set(id, geometry(shape(p, p.meta.mesh))); }));
}
export class Arm {
  readonly mesh: THREE.Mesh; private readonly blood: any = uniform(0); readonly def: WeaponDef;
  constructor(readonly id: string, tint = 0xffffff) {
    this.def = WEAPONS[id]; const m = weaponMaterial('w_' + FILES[id], this.def.length, this.blood, tint); m.envMapIntensity = 1.2;
    this.mesh = new THREE.Mesh(geos.get(id)!, m); this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  smear(k: number) { this.blood.value = Math.min(1, this.blood.value + k); }
  get gory() { return this.blood.value as number; }
  sync(w: Weapon, alpha: number) { this.mesh.position.lerpVectors(w.prevP, w.p, alpha); this.mesh.quaternion.slerpQuaternions(w.prevQ, w.q, alpha); }
  dispose() { (this.mesh.material as THREE.Material).dispose(); }
}
