// @ts-nocheck
import * as THREE from '/home/user/Sasan/node_modules/three/build/three.webgpu.js';
import { HEM, hemRest, Net, STUFFS } from '/home/user/Sasan/src/game/drape';
import { HZ, World } from '/home/user/Sasan/src/sim/world';
import { DIM } from '/home/user/Sasan/src/sim/rig';
import { idleIntent } from '/home/user/Sasan/src/sim/types';
const V = THREE.Vector3 as any, LEGS = ['thighR', 'thighL', 'shinR', 'shinL'] as const;
const BONES = Array.from({ length: HEM.n * HEM.m }, () => new THREE.Bone());
async function rough(stuff: any, step: number, seed: number) {
  const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0 }], 5), f = w.fighters[1], N = new Net(HEM.n, HEM.m, true, hemRest(), (_, j) => j === 0, STUFFS[stuff]), last = new V(), a = new V(), b = new V(), M = new THREE.Matrix4(), off = STUFFS[stuff].off; let bad = 0, most = 0, when = 0, high = -9, frames = 0;
  for (let i = 0; i < 12 * HZ; i++) {
    w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); const t = i / HZ; { const k = Math.floor(t * 1.6) + seed * 17, r = (n: number) => { const v = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; if (t > 0.5) Object.assign(f.intent, { moveX: Math.round(r(1) * 2 - 1), moveZ: Math.round(r(2) * 2 - 1), run: r(3) > 0.5, yaw: (r(4) - 0.5) * 5, crouch: r(5) > 0.7, kick: r(6) > 0.75, dodge: r(7) > 0.75, attack: r(8) > 0.4 && t * 1.6 % 1 < 0.5, dirX: r(9) * 2 - 1, dirY: r(10) * 2 - 1, leanX: r(11) * 2 - 1 }); } w.step(); w.drain(); if (i % step) continue;
    const x = f.rig.parts, P = x.pelvis, dt = step / HZ, go = i ? P.p.clone().sub(last).multiplyScalar(0.6 / dt) : new V(); last.copy(P.p); M.compose(P.p, P.q, new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -DIM.pelvisY, 0));
    for (let k = 0; k < HEM.n; k++) { a.fromArray(N.rest, k * 3).applyMatrix4(M).toArray(N.pin, k * 3); const u = (k / HEM.n) * Math.PI * 2; a.set(Math.sin(u), 0, -Math.cos(u)).applyQuaternion(P.q).toArray(N.out, k * 3); }
    const R = N.rods; R.begin(); for (const n of LEGS) { const T = x[n], up = n[0] === 't', l = (up ? DIM.thigh : DIM.shin) / 2; R.add(a.set(0, l, 0).applyQuaternion(T.q).add(T.p), b.set(0, -l, 0).applyQuaternion(T.q).add(T.p), (up ? 0.106 : 0.090) + off, (up ? 0.090 : 0.074) + off); } N.inside = 4; N.up.set(0, 1, 0).applyQuaternion(P.q); R.end();
    if (N.fresh) N.settle(M, R.at.slice(0, R.n * 8), new V()); else N.run(dt, go, 3); N.give(BONES, 0);
    if (t > 1) { const up = new V(0, 1, 0).applyQuaternion(P.q); let n = 0; for (let y = 1; y < HEM.m; y++) for (let c = 0; c < HEM.n; c++) { const o = (y * HEM.n + c) * 3, h = (N.p[o] - N.pin[c * 3]) * up.x + (N.p[o + 1] - N.pin[c * 3 + 1]) * up.y + (N.p[o + 2] - N.pin[c * 3 + 2]) * up.z; if (h > 0.03 && up.y > 0.55) n++; high = Math.max(high, h); } frames++; if (n > 3) bad++; if (n > most) { most = n; when = t; } }
  }
  console.log(stuff, 'step', step, 'seed', seed, 'frames', frames, 'with cloth above the belt', bad, 'most threads', most, 'at', when.toFixed(2), 'highest', high.toFixed(2)); w.dispose();
}
for (const [m, st, sd] of [['mail', 4, 1], ['mail', 8, 1], ['linen', 4, 2], ['linen', 12, 2], ['plates', 4, 3]] as const) await rough(m, st, sd);
