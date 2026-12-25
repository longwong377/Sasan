import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { HEM, hemRest, Net, STUFFS } from '../src/game/drape';
import { HZ, World } from '../src/sim/world';
import { DIM } from '../src/sim/rig';
import { idleIntent } from '../src/sim/types';

const V = THREE.Vector3, LEGS = ['thighR', 'thighL', 'shinR', 'shinL'] as const;
/** How far below the hips the hem of a coat hangs, on average, at the worst moment of a run. */
async function hem(stuff: keyof typeof STUFFS) {
  const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0 }], 5), f = w.fighters[1], N = new Net(HEM.n, HEM.m, true, hemRest(), (_, j) => j === 0, STUFFS[stuff]), last = new V(), a = new V(), b = new V(), M = new THREE.Matrix4(), off = STUFFS[stuff].off; let worst = 9;
  for (let i = 0; i < 3 * HZ; i++) {
    w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); const t = i / HZ; if (t > 0.6) Object.assign(f.intent, { moveZ: 1, run: true }); w.step(); w.drain(); if (i % 4) continue;
    const x = f.rig.parts, P = x.pelvis, dt = 4 / HZ, go = i ? P.p.clone().sub(last).multiplyScalar(0.6 / dt) : new V(); last.copy(P.p); M.compose(P.p, P.q, new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -DIM.pelvisY, 0));
    for (let k = 0; k < HEM.n; k++) { a.fromArray(N.rest, k * 3).applyMatrix4(M).toArray(N.pin, k * 3); const u = (k / HEM.n) * Math.PI * 2; a.set(Math.sin(u), 0, -Math.cos(u)).applyQuaternion(P.q).toArray(N.out, k * 3); }
    const R = N.rods; R.begin(); for (const n of LEGS) { const T = x[n], up = n[0] === 't', l = (up ? DIM.thigh : DIM.shin) / 2; R.add(a.set(0, l, 0).applyQuaternion(T.q).add(T.p), b.set(0, -l, 0).applyQuaternion(T.q).add(T.p), (up ? 0.106 : 0.090) + off, (up ? 0.090 : 0.074) + off); } N.inside = 4; R.end();
    if (N.fresh) N.settle(M, R.at.slice(0, R.n * 8), new V()); else N.run(dt, go, 3); N.give(BONES, 0);
    if (t > 1) { let y = 0; for (let k = 0; k < HEM.n; k++) y += (P.p.y - N.p[((HEM.m - 1) * HEM.n + k) * 3 + 1]) / HEM.n; worst = Math.min(worst, y); }
  }
  expect(Number.isFinite(N.p[0])).toBe(true); w.dispose(); return worst;
}
const BONES = Array.from({ length: HEM.n * HEM.m }, () => new THREE.Bone());
describe('cloth', () => {
  for (const s of ['linen', 'quilt', 'mail'] as const) it(`the skirt of a ${s} coat stays down on a running man`, async () => { expect(await hem(s)).toBeGreaterThan(0.25); }, 60000);
});
