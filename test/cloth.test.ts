import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { HEM, hemRest, Net, STUFFS } from '../src/game/drape';
import { HZ, World } from '../src/sim/world';
import { DIM } from '../src/sim/rig';
import { idleIntent } from '../src/sim/types';

const V = THREE.Vector3, LEGS = ['thighR', 'thighL', 'shinR', 'shinL'] as const;
/** Kicks, dodges, crouches and cuts, one after another, the same every time. */
const pranks = (k: number) => { const r = (n: number) => { const v = Math.sin((k + 17) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; return { moveX: Math.round(r(1) * 2 - 1), moveZ: Math.round(r(2) * 2 - 1), run: r(3) > 0.5, yaw: (r(4) - 0.5) * 5, crouch: r(5) > 0.7, kick: r(6) > 0.75, dodge: r(7) > 0.75 }; };
/** How far below the hips the hem of a coat hangs, on average, at the worst moment of a run. */
async function hem(stuff: keyof typeof STUFFS, wild = false) {
  const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0 }], 5), f = w.fighters[1], N = new Net(HEM.n, HEM.m, true, hemRest(), (_, j) => j === 0, STUFFS[stuff]), last = new V(), a = new V(), b = new V(), M = new THREE.Matrix4(), off = STUFFS[stuff].off; let worst = 9, risen = 0;
  for (let i = 0; i < (wild ? 8 : 3) * HZ; i++) {
    w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); const t = i / HZ; if (t > 0.6) Object.assign(f.intent, wild ? pranks(Math.floor(t * 1.6)) : { moveZ: 1, run: true }); w.step(); w.drain(); if (i % 4) continue;
    const x = f.rig.parts, P = x.pelvis, dt = 4 / HZ, go = i ? P.p.clone().sub(last).multiplyScalar(0.6 / dt) : new V(); last.copy(P.p); M.compose(P.p, P.q, new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -DIM.pelvisY, 0));
    for (let k = 0; k < HEM.n; k++) { a.fromArray(N.rest, k * 3).applyMatrix4(M).toArray(N.pin, k * 3); const u = (k / HEM.n) * Math.PI * 2; a.set(Math.sin(u), 0, -Math.cos(u)).applyQuaternion(P.q).toArray(N.out, k * 3); }
    const R = N.rods; R.begin(); for (const n of LEGS) { const T = x[n], up = n[0] === 't', l = (up ? DIM.thigh : DIM.shin) / 2; R.add(a.set(0, l, 0).applyQuaternion(T.q).add(T.p), b.set(0, -l, 0).applyQuaternion(T.q).add(T.p), (up ? 0.106 : 0.090) + off, (up ? 0.090 : 0.074) + off); } N.inside = 4; N.up.set(0, 1, 0).applyQuaternion(P.q); R.end();
    if (N.fresh) N.settle(M, R.at.slice(0, R.n * 8), new V()); else N.run(dt, go, 3); N.give(BONES, 0);
    if (t > 1) { let y = 0; for (let k = 0; k < HEM.n; k++) y += (P.p.y - N.p[((HEM.m - 1) * HEM.n + k) * 3 + 1]) / HEM.n; worst = Math.min(worst, y); if (N.up.y > 0.55) for (let k = HEM.n; k < HEM.n * HEM.m; k++) risen = Math.max(risen, a.fromArray(N.p, k * 3).sub(b.fromArray(N.pin, (k % HEM.n) * 3)).dot(N.up)); }
  }
  expect(Number.isFinite(N.p[0])).toBe(true); w.dispose(); return { worst, risen };
}
const BONES = Array.from({ length: HEM.n * HEM.m }, () => new THREE.Bone());
describe('cloth', () => {
  for (const s of ['linen', 'quilt', 'mail'] as const) it(`the skirt of a ${s} coat stays down on a running man`, async () => { expect((await hem(s)).worst).toBeGreaterThan(0.25); }, 60000);
  for (const s of ['linen', 'mail'] as const) it(`a ${s} coat never rises past the belt, whatever its wearer does`, async () => { expect((await hem(s, true)).risen).toBeLessThan(0.05); }, 60000);
});
