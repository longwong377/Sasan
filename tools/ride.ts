// Horsemen measured: does the rider stay up, how fast does he go, what does a charge do. npx tsx tools/ride.ts
import { World, HZ } from '../src/sim/world';
import { makeMind, type BotName } from '../src/sim/bout';
import { idleIntent } from '../src/sim/types';
const mail = ['quilted', 'mail', 'helm_persian'], horse = { coat: 0, bard: false };
async function plain() {
  const w = await World.create([{ name: 'a', weapon: 'sasanian-sword', mount: horse, z: 40, x: 0, yaw: 0, armour: mail }, { name: 'b', weapon: 'mace', x: 30, z: -50, yaw: 0 }], 9, 60), a = w.fighters[0]; let worst = 0, t0 = performance.now();
  for (let n = 0; n < 9 * HZ; n++) { const t = n / HZ; a.intent = idleIntent(a.mount?.heading ?? 0); a.intent.reins = { go: t < 0.5 ? 0 : t < 6 ? 1 : 0, turn: t > 3 && t < 4 ? 1 : 0 }; w.step(); w.drain(); const h = w.horses[0], s = h.seat(a.pos.clone()); worst = Math.max(worst, s.distanceTo(a.pos)); if (n % HZ === 0) console.log(t.toFixed(0), 'speed', h.speed.toFixed(1), 'y', h.p.y.toFixed(2), 'seat off', s.distanceTo(a.pos).toFixed(3), 'chest up', a.rig.parts.chest.p.y.toFixed(2), a.phase, 'at', h.p.x.toFixed(1), h.p.z.toFixed(1)); }
  console.log('worst seat error', worst.toFixed(3), 'cost per second', ((performance.now() - t0) / 9).toFixed(0), 'ms'); w.dispose();
}
async function bout(na: string, A: any, ba: BotName, nb: string, B: any, bb: BotName, N = +(process.argv[3] ?? 3)) {
  const c = { a: 0, b: 0, none: 0, t: 0, hits: 0, horsehits: 0, trample: 0, falls: 0, deadhorse: 0, snap: 0 }, why: string[] = [];
  for (let k = 0; k < N; k++) { const w = await World.create([{ name: 'a', armour: mail, z: 16, yaw: 0, ...A }, { name: 'b', armour: mail, z: -16, yaw: Math.PI, ...B }], 9, 45), m = [makeMind(ba, k + 1), makeMind(bb, k + 40)]; let i = 0;
    for (; i < 30 * HZ; i++) { w.fighters.forEach((f, q) => { f.intent = f.foe ? m[q].think(f, f.foe, w.weapons, w.fighters) : idleIntent(f.heading); }); w.step(); for (const e of w.drain()) { if (e.type === 'hit') { c.hits++; if (e.severity === 'fatal' || e.severity === 'deep') why.push(`${e.weapon} ${e.part} ${e.energy.toFixed(0)}J`); } if (e.type === 'beast') { if (e.dead) c.deadhorse++; else c.horsehits++; } if (e.type === 'trample') c.trample++; if (e.type === 'mount' && e.thrown) c.falls++; } if (w.fighters.some((f) => !f.able && f.phase !== 'down')) break; }
    const [a, b] = w.fighters; if (a.able && !b.able) c.a++; else if (b.able && !a.able) c.b++; else c.none++; c.t += i / HZ / N; w.dispose(); }
  console.log(na, 'v', nb, JSON.stringify({ ...c, t: +c.t.toFixed(1) }), why.slice(0, 5).join('; '));
}
async function main() {
  const which = process.argv[2] ?? 'plain'; if (which === 'plain') await plain();
  if (which === 'lance') await bout('lancer', { weapon: 'lance', spare: ['mace'], mount: horse }, 'rider', 'footman', { weapon: 'spathion', shield: 'scutum' }, 'soldier');
  if (which === 'sword') await bout('swordsman on horse', { weapon: 'sasanian-sword', mount: horse }, 'rider', 'footman', { weapon: 'spathion' }, 'soldier');
  if (which === 'joust') await bout('lancer', { weapon: 'lance', spare: ['mace'], mount: { coat: 0, bard: true } }, 'knight', 'lancer', { weapon: 'lance', spare: ['sasanian-sword'], mount: horse }, 'rider');
  if (which === 'bow') await bout('horse archer', { weapon: 'bow', spare: ['sasanian-sword'], mount: horse }, 'horsebow', 'footman', { weapon: 'spathion', shield: 'scutum' }, 'soldier');
}
void main();
