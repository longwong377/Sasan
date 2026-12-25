// @ts-nocheck
import * as THREE from '/home/user/Sasan/node_modules/three/build/three.webgpu.js';
import { Net, HEM, STUFFS, hemRest } from '/home/user/Sasan/src/game/drape';
import { World, HZ } from '/home/user/Sasan/src/sim/world';
import { idleIntent } from '/home/user/Sasan/src/sim/types';
import { DIM } from '/home/user/Sasan/src/sim/rig';
const V = THREE.Vector3 as any, LEGS = ['thighR', 'thighL', 'shinR', 'shinL'];
for (const [stuff, act] of [['linen', 'run'], ['linen', 'walk'], ['quilt', 'run'], ['mail', 'run'], ['linen', 'back']] as const) {
  const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', x: 0, z: 60 }, { name: 'b', weapon: 'sasanian-sword', x: 0, z: 0, yaw: 0 }] as any, 5), f = w.fighters[1], N = new Net(HEM.n, HEM.m, true, hemRest(), (_: number, j: number) => j === 0, STUFFS[stuff]); const last = new V(), out: string[] = []; let worst = 9;
  const t1 = new V(), t2 = new V(), M = new THREE.Matrix4();
  for (let i = 0; i < 4 * HZ; i++) { w.fighters[0].intent = idleIntent(Math.PI); f.intent = idleIntent(0); const t = i / HZ; if (t > 1) Object.assign(f.intent, act === 'run' ? { moveZ: 1, run: true } : act === 'walk' ? { moveZ: 1 } : { moveZ: -1 }); w.step(); if (i % 4) continue; const dt = 4 / HZ;
    const x = f.rig.parts as any, P = x.pelvis, go = P.p.clone().sub(last).multiplyScalar(0.6 / dt); if (go.lengthSq() > 90) go.set(0, 0, 0); last.copy(P.p); M.compose(P.p, P.q, new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -DIM.pelvisY, 0)); const e = M.elements, r = N.rest;
    for (let k = 0; k < HEM.n * 3; k += 3) for (let c = 0; c < 3; c++) N.pin[k + c] = e[c] * r[k] + e[4 + c] * r[k + 1] + e[8 + c] * r[k + 2] + e[12 + c];
    const R = N.rods, off = (STUFFS[stuff] as any).off ?? 0; R.begin(); let limbs = 0; for (const n of LEGS) { const T = x[n], up = n[0] === 't', l = up ? DIM.thigh : DIM.shin; t1.set(0, l / 2, 0).applyQuaternion(T.q).add(T.p); t2.set(0, -l / 2, 0).applyQuaternion(T.q).add(T.p); R.add(t1, t2, (up ? 0.106 : 0.090) + off, (up ? 0.090 : 0.074) + off); limbs++; }
    N.inside = limbs; for (let k = 0; k < HEM.n; k++) { const a = (k / HEM.n) * Math.PI * 2; t1.set(Math.sin(a), 0, -Math.cos(a)).applyQuaternion(P.q); N.out[k * 3] = t1.x; N.out[k * 3 + 1] = t1.y; N.out[k * 3 + 2] = t1.z; }
    t1.set(-0.055, 0.93 - DIM.pelvisY, 0.004).applyQuaternion(P.q).add(P.p); t2.set(0.055, 0.93 - DIM.pelvisY, 0.004).applyQuaternion(P.q).add(P.p); R.add(t1, t2, 0.112, 0.112); R.end(); if (N.fresh) { N.lay(M); R.was.set(R.at); N.pin && (N as any).pinWas.set(N.pin); N.fresh = false; for (let k = 0; k < 40; k++) N.run(0.02, new V(), 3); } else N.run(dt, go, 3); (N as any).frame(N.p, (N as any).F1.length ? (N as any).F1 : ((N as any).F1 = Float64Array.from((N as any).F0)));
    const row = (HEM.m - 1) * HEM.n; let hi = -9, mean = 0; for (let k = 0; k < HEM.n; k++) { const y = N.p[(row + k) * 3 + 1] - P.p.y; hi = Math.max(hi, y); mean += y / HEM.n; } if (i % 24 === 0 && t > 0.9) out.push(mean.toFixed(2) + '/' + hi.toFixed(2)); if (t > 1.5) worst = Math.min(worst, -mean); }
  console.log(stuff, act, 'mean hem below hips at worst', worst.toFixed(2), '|', out.filter((_, i) => i % 2 === 0).join(' ')); w.dispose();
}
