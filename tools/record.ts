// Runs real fighters through set movements and keeps the bones, frame by frame, for the crowd to replay.
// Loaded in a browser page by tools/record.cjs; the result is written to public/assets/crowd.json.
import * as THREE from 'three/webgpu';
import { DT, HZ, World } from '../src/sim/world';
import { idleIntent, type Intent } from '../src/sim/types';
import type { Fighter } from '../src/sim/fighter';
import { AT } from '../src/sim/horse';
import { Figure, loadFigures } from '../src/game/figure';
import { KITS } from '../src/game/kits';
import type { Way } from '../src/sim/ranks';

const { Quaternion: Q, Vector3: V, Matrix4: M4 } = THREE, ONE = new V(1, 1, 1);
/** One moment: per bone, where it is carried from the modelling pose: turn, then shift. */
interface Shot { man: Float32Array; horse: Float32Array | null; feel: number[] }
interface Clip { way: Way; name: string; fps: number; loop: boolean; frames: Shot[]; speed: number }
type Act = (t: number, a: Fighter, i: Intent, w: World) => void;

async function run(way: Way, secs: number, act: Act, warm = 0.8) {
  const mounted = way === 'lance' || way === 'saddlebow', kit = way === 'bow' ? 'archer' : way === 'sword' ? 'roman' : mounted ? 'boukellarios' : way === 'watch' ? 'archer' : 'roman', weapon = { spear: 'spear', sword: 'spathion', bow: 'bow', lance: 'lance', saddlebow: 'bow', watch: 'mace', folk: 'mace' }[way];
  const w = await World.create([{ name: 'a', weapon, armour: KITS[kit].pieces.map((p) => p.id), shield: way === 'spear' || way === 'sword' ? 'scutum' : undefined, x: 0, z: 45, yaw: 0, mount: mounted ? { coat: 0, bard: false } : undefined }, { name: 'b', weapon: 'mace', x: 0, z: -52, yaw: Math.PI }], 9, 'plain'), a = w.fighters[0]; a.auto = false; a.tireless = true; if (way === 'watch' && a.weapon) { w.scrap(a.weapon); a.weapon = null; }
  const fig = new Figure(a, KITS[kit]), /* a crowd keeps its faces still: only the bones before the jaw */ bones = fig.head.body.bones.slice(0, fig.head.body.bones.findIndex((b) => b.name === 'jaw')), inv = fig.head.body.skel.boneInverses, shots: Shot[] = [], m = new M4(), root = new M4(), p = new V(), q = new Q(), s = new V(); let z0 = 0, t0 = 0; const held = [a.weapon, a.shield];
  for (let n = -Math.round(warm * HZ); n < secs * HZ; n++) {
    const i = (a.intent = idleIntent(a.mount?.heading ?? 0)); w.fighters[1].intent = idleIntent(Math.PI); act(n * DT, a, i, w); w.step(); w.drain(); if (n % 4) continue; fig.sync(1, 1 / 60); if (n === 0) { z0 = a.pos.z; t0 = w.time; } if (n < 0 || n % 8) continue;
    const h = w.horses[0], c = h ? h.p : a.pos, yaw = h ? h.heading : 0; root.compose(p.set(c.x, 0, c.z), q.setFromAxisAngle(new V(0, 1, 0), yaw), ONE).invert();
    const put = (o: Float32Array, k: number, M: THREE.Matrix4) => { M.decompose(p, q, s); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); o.set([q.x, q.y, q.z, q.w, p.x, p.y, p.z, 1], k * 8); };
    const man = new Float32Array((bones.length + 2) * 8), feel: number[] = []; bones.forEach((b, k) => { m.copy(root).multiply(b.matrixWorld); if (k < 13) { p.setFromMatrixPosition(m); feel.push(p.x, p.y, p.z); } put(man, k, m.multiply(inv[k])); });
    held.forEach((x, k) => { if (x) put(man, bones.length + k, m.copy(root).multiply(new M4().compose(x.p, x.q, ONE))); else if (shots.length) man.set(shots[shots.length - 1].man.subarray((bones.length + k) * 8, (bones.length + k + 1) * 8), (bones.length + k) * 8); });
    let horse: Float32Array | null = null; if (h) { horse = new Float32Array(AT.length * 8); h.pose(1).forEach((b, k) => { m.compose(b.p, b.q, ONE); m.premultiply(root); if (k > 5) { p.setFromMatrixPosition(m); feel.push(p.x, p.y, p.z); } put(horse!, k, m.multiply(new M4().makeTranslation(-AT[k].x, -AT[k].y, -AT[k].z))); }); }
    shots.push({ man, horse, feel });
  }
  const speed = Math.abs(a.pos.z - z0) / Math.max(0.1, w.time - t0); fig.dispose(); w.dispose(); return { shots, speed };
}
const far = (a: Shot, b: Shot) => { let d = 0; for (let k = 0; k < a.feel.length; k++) d += (a.feel[k] - b.feel[k]) ** 2; return d; };
const mix = (a: Float32Array, b: Float32Array, k: number) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 8) { let dot = 0; for (let j = 0; j < 4; j++) dot += a[i + j] * b[i + j]; const s = dot < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { o[i + j] = a[i + j] * (1 - k) + s * b[i + j] * k; l += o[i + j] ** 2; } l = Math.sqrt(l) || 1; for (let j = 0; j < 4; j++) o[i + j] /= l; for (let j = 4; j < 8; j++) o[i + j] = a[i + j] * (1 - k) + b[i + j] * k; } return o; };
const between = (f: Shot[], x: number): Shot => { const i = Math.min(f.length - 1, Math.max(0, Math.floor(x))), j = Math.min(f.length - 1, i + 1), k = x - i; return { man: mix(f[i].man, f[j].man, k), horse: f[i].horse ? mix(f[i].horse!, f[j].horse!, k) : null, feel: f[i].feel }; };
/** The stretch that closes on itself best, eased together at the seam and cut into `n` frames. */
function loop(f: Shot[], n: number, lo: number, hi: number): { frames: Shot[]; secs: number } {
  let best = 1e9, at = 0, len = lo; for (let i = 0; i + hi + 6 < f.length; i += 2) for (let l = lo; l <= hi; l++) { const d = far(f[i], f[i + l]) + far(f[i + 5], f[i + l + 5]); if (d < best) { best = d; at = i; len = l; } }
  const out: Shot[] = []; for (let k = 0; k < n; k++) { const x = (k / n) * len, a = between(f, at + x), e = Math.max(0, 1 - x / (len * 0.35)), b = between(f, at + len + x); out.push(e > 0 ? { man: mix(a.man, b.man, e * 0.5 + 0.5 * e * e), horse: a.horse ? mix(a.horse, b.horse!, e * 0.5 + 0.5 * e * e) : null, feel: a.feel } : a); }
  return { frames: out, secs: len / 30 };
}
export async function record() {
  await loadFigures(Object.values(KITS)); const clips: Clip[] = [];
  const cyc = async (way: Way, name: string, n: number, lo: number, hi: number, act: Act, secs = 4, warm = 1.6) => { const r = await run(way, secs, act, warm), l = loop(r.shots, n, lo, hi); clips.push({ way, name, fps: n / l.secs, loop: true, frames: l.frames, speed: name === 'idle' || name === 'cheer' || name === 'ready' || way === 'watch' ? 0 : r.speed }); };
  const once = async (way: Way, name: string, secs: number, fps: number, act: Act, warm = 0.8) => { const r = await run(way, secs, act, warm), n = Math.round(secs * fps); clips.push({ way, name, fps, loop: false, frames: Array.from({ length: n }, (_, k) => between(r.shots, (k / fps) * 30)), speed: 0 }); };
  const kill = (dx: number, dz: number): Act => { let done = false; return (t, a) => { if (t < 0.06 || done) return; done = true; a.rig.parts.chest.impulse(new V(dx * 130, 0, dz * 130)); a.die('x'); }; };
  for (const way of ['spear', 'sword', 'bow'] as Way[]) {
    await cyc(way, 'idle', 20, 40, 75, (_t, a, i) => { a.atEase = way !== 'bow'; i.guard = way !== 'bow'; }); await cyc(way, 'ready', 16, 30, 60, (_t, _a, i) => { i.guard = way !== 'bow'; i.guardX = 0.4; i.guardY = 0.3; });
    await cyc(way, 'walk', 20, 22, 48, (_t, _a, i) => { i.moveZ = 0.8; }); await cyc(way, 'run', 18, 14, 34, (_t, _a, i) => { i.moveZ = 1; i.run = true; }, 4, 2.4);
    await cyc(way, 'cheer', 14, 18, 40, (t, _a, i) => { i.attack = way !== 'bow' && (t + 9) % 0.9 < 0.55; i.feint = (t + 9) % 0.9 > 0.55; i.dirX = 0; i.dirY = -1; i.jump = Math.floor(t * 2) % 4 === 3; });
    if (way === 'bow') await once(way, 'swing', 2, 15, (t, a, i) => { i.attack = t < 1.15; i.aim = { x: 0, y: 14, z: a.pos.z - 40 }; });
    else { await once(way, 'swing', 1.2, 20, (t, _a, i) => { i.attack = t < 0.42; i.thrust = way === 'spear'; i.dirX = -0.7; i.dirY = -0.7; }); await once(way, 'swing2', 1.2, 20, (t, _a, i) => { i.attack = t < 0.42; i.dirX = way === 'spear' ? -0.2 : 0.9; i.dirY = way === 'spear' ? -1 : -0.35; }); await once(way, 'block', 0.7, 20, (_t, _a, i) => { i.guard = true; i.guardX = -0.3; i.guardY = 0.6; }); }
    await once(way, 'hit', 0.7, 20, (() => { let d = false; return (t: number, a: Fighter) => { if (t > 0.03 && !d) { d = true; a.rig.parts.chest.impulse(new V(40, 0, 95)); a.stun(0.45); a.shake(0.2); } }; })());
    await once(way, 'die', 2.2, 14, kill(0.2, 1.2)); await once(way, 'die2', 2.2, 14, kill(-0.7, -0.6)); await once(way, 'die3', 2.2, 14, kill(1.1, 0.3));
  }
  for (const [name, act, n, lo, hi] of [['idle', 'stand', 20, 40, 75], ['fold', 'fold', 20, 40, 75], ['belt', 'belt', 20, 40, 75], ['talk', 'talk', 24, 40, 80], ['clap', 'clap', 14, 12, 30], ['cheer', 'cheer', 14, 14, 40]] as const) await cyc('watch', name, n, lo, hi, (_t, a) => a.as(act), 4, 2);
  for (const way of ['lance', 'saddlebow'] as Way[]) {
    const go = (g: number, level = false): Act => (_t, _a, i) => { i.reins = { go: g, turn: 0 }; i.attack = level; };
    await cyc(way, 'idle', 12, 30, 60, go(0)); await cyc(way, 'walk', 20, 24, 44, go(0.22), 4, 3); await cyc(way, 'run', 16, 11, 22, go(0.8), 3.4, 5); if (way === 'lance') await cyc(way, 'charge', 16, 11, 22, go(0.85, true), 3, 5);
    if (way === 'saddlebow') await once(way, 'swing', 2, 15, (t, a, i) => { i.reins = { go: 0.8, turn: 0 }; i.attack = t < 1.15; i.aim = { x: 0, y: 14, z: a.pos.z - 40 }; }, 4); else await once(way, 'swing', 1.2, 20, (t, _a, i) => { i.reins = { go: 0.2, turn: 0 }; i.attack = t < 0.42; i.thrust = true; i.dirY = -0.6; i.pitch = -0.3; }, 2);
    await once(way, 'hit', 0.7, 20, (() => { let d = false; return (t: number, a: Fighter, i: Intent) => { i.reins = { go: 0.2, turn: 0 }; if (t > 0.03 && !d) { d = true; a.rig.parts.chest.impulse(new V(30, 0, 50)); a.stun(0.4); } }; })(), 2);
    await once(way, 'die', 2.6, 14, (() => { let d = false; return (t: number, a: Fighter, i: Intent, w: World) => { i.reins = { go: 0.35, turn: 0 }; if (t > 0.03 && !d) { d = true; w.horses[0].die(); a.die('x'); } }; })(), 2);
  }
  // A man on the march carries spear and shield as he does when he stands: arms and what they hold ride on the chest just as they did there.
  const names = new Figure((await World.create([{ name: 'a', weapon: 'spear', x: 0, z: 0 }], 9, 'plain')).fighters[0], KITS.roman).head.body.bones.map((b) => b.name), chest = names.indexOf('chest'), arms = [...names.slice(0, names.indexOf('jaw')).flatMap((n, k) => (/^(upperArm|foreArm|shoulder|elbow|twist|hand|index|middle|ring|little|thumb)/.test(n) ? [k] : [])), clips[0].frames[0].man.length / 8 - 2, clips[0].frames[0].man.length / 8 - 1];
  const at = (f: Float32Array, k: number) => new M4().compose(new V(f[k * 8 + 4], f[k * 8 + 5], f[k * 8 + 6]), new Q(f[k * 8], f[k * 8 + 1], f[k * 8 + 2], f[k * 8 + 3]), ONE), p1 = new V(), q1 = new Q(), s1 = new V();
  // Standing, the shield is held before him and the weapon rests at his other side: a spear on its butt, a sword by the leg.
  const right = arms.filter((k) => k === arms.at(-2) || /R$/.test(names[k] ?? '') && k < arms.at(-2)!); for (const way of ['spear', 'sword'] as Way[]) { const idle = clips.find((c) => c.way === way && c.name === 'idle')!, r = loop((await run(way, 4, () => {}, 2.2)).shots, idle.frames.length, 40, 75); idle.frames.forEach((f, i) => { const o = r.frames[i].man, g = f.man.slice(), on = at(f.man, chest).multiply(at(o, chest).invert()); for (const b of right) { on.clone().multiply(at(o, b)).decompose(p1, q1, s1); g.set([q1.x, q1.y, q1.z, q1.w, p1.x, p1.y, p1.z, 1], b * 8); } f.man = g; }); }
  for (const way of ['spear', 'sword'] as Way[]) { const idle = clips.find((c) => c.way === way && c.name === 'idle')!; for (const [name, k] of [['walk', 1], ['run', 0.8]] as const) for (const [i, f] of clips.find((c) => c.way === way && c.name === name)!.frames.entries()) { const o = idle.frames[i % idle.frames.length].man, g = f.man.slice(), on = at(f.man, chest).multiply(at(o, chest).invert()); for (const b of arms) { on.clone().multiply(at(o, b)).decompose(p1, q1, s1); g.set([q1.x, q1.y, q1.z, q1.w, p1.x, p1.y, p1.z, 1], b * 8); } f.man = mix(f.man, g, k); } }
  // Flatten: turns and shifts as 16-bit numbers.
  const B = clips[0].frames[0].man.length / 8, H = AT.length, rows = clips.reduce((n, c) => n + c.frames.length, 0), man = new Int16Array(rows * B * 7), rides = clips.filter((c) => c.frames[0].horse), hr = rides.reduce((n, c) => n + c.frames.length, 0), horse = new Int16Array(hr * H * 7), meta: any[] = []; let r = 0, k = 0;
  const lay = (o: Int16Array, at: number, f: Float32Array, n: number) => { for (let b = 0; b < n; b++) { for (let j = 0; j < 4; j++) o[at + b * 7 + j] = Math.round(f[b * 8 + j] * 32767); for (let j = 0; j < 3; j++) o[at + b * 7 + 4 + j] = Math.round(Math.max(-7.99, Math.min(7.99, f[b * 8 + 4 + j])) * 4096); } };
  for (const c of clips) { meta.push({ way: c.way, name: c.name, fps: +c.fps.toFixed(3), loop: c.loop, n: c.frames.length, row: r, horse: c.frames[0].horse ? k : -1, speed: +c.speed.toFixed(3) }); for (const f of c.frames) { lay(man, r * B * 7, f.man, B); r++; if (f.horse) { lay(horse, k * H * 7, f.horse, H); k++; } } }
  const b64 = (a: Int16Array) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  return { meta: { bones: B, hoofed: H, rows, hrows: hr, clips: meta }, man: b64(man), horse: b64(horse) };
}
