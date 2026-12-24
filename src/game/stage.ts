// Development page: plays a set scene through the real view, then holds the last moment for a close look.
import * as THREE from 'three/webgpu';
import { World, HZ } from '../sim/world';
import { idleIntent } from '../sim/types';
import { makeMind, type BotName } from '../sim/bout';
import { KITS } from './kits';
import type { PlaceId } from './place';
import { gore, View } from './view';
import { cloth, scenes, sword } from '../../tools/scenes';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), host = document.createElement('div'); host.style.cssText = `position:fixed;left:0;top:0;width:${num('w', 900)}px;height:${num('h', 900)}px`; document.body.append(host);
const view = new View(host, q.has('webgl')); await view.init(); if (q.has('mild')) gore.on = false; view.setQuality(q.has('low') ? 'low' : 'high');
const kits = (q.get('kits') ?? 'savar,plain').split(',').map((k) => KITS[k]), sc = q.get('scene') ? scenes[q.get('scene')!] : null, bots = q.get('bots')?.split(',') as BotName[] | undefined, arms = q.get('weapons')?.split(',');
const specs = (sc?.specs ?? [sword, cloth]).map((s, i) => ({ ...s, weapon: arms?.[i] ?? s.weapon, armour: kits[i % kits.length].pieces.map((p) => p.id), mount: q.get('horses')?.split(',')[i] ? { coat: +q.get('horses')!.split(',')[i][0], bard: q.get('horses')!.split(',')[i][1] === 'b' } : undefined }));
const world = await World.create(specs, sc?.gap ?? num('gap', 2.2), num('bound', 9)); world.mild = !gore.on; await Promise.all([view.enter((q.get('place') ?? 'yard') as PlaceId), view.prepare(kits, world.weapons.map((w) => w.def.id), q.has('horses'))]); await view.populate(world, kits);
const minds = bots?.map((b, i) => makeMind(b, num('seed', 1) * 7 + i)), log: string[] = []; let end = 0, i = 0;
const act = (n: number) => { for (; i < n; i++) {
  const [a, b] = world.fighters; if (sc) { a.intent = idleIntent(0); b.intent = idleIntent(Math.PI); sc.act(world, i / HZ, a, b); }
  if (q.has('go')) { const f = world.fighters[0]; if (f.mount) { f.intent = idleIntent(f.mount.heading + num('look', 0)); f.intent.reins = { go: num('go', 0), turn: num('turn', 0) }; f.intent.attack = q.has('attack'); } }
  minds?.forEach((m, k) => { const f = world.fighters[k]; f.intent = f.foe ? m.think(f, f.foe, world.weapons, world.fighters) : idleIntent(f.heading); });
  world.step(); for (const e of world.drain()) { view.on(e); if (e.type === 'sever' || e.type === 'death' || e.type === 'strip' || (e.type === 'hit' && e.severity !== 'graze')) log.push(`${(i / HZ).toFixed(2)} ${e.type} ${'part' in e ? e.part : ''}`); if (e.type === 'death' || e.type === 'yield') end ||= i; }
  if (i % 4 === 3) view.sync(1, 1 / 60); if (bots && end && i > end + num('after', 1) * HZ) break;
} };
const cam = view.camera, v = (s: string | null, d: number[]) => new THREE.Vector3(...((s ? s.split(',').map(Number) : d) as [number, number, number]));
/** Play on to a moment and look. Settings in `more` replace those in the address. */
async function shoot(t: number, more = '') {
  for (const [k, w] of new URLSearchParams(more)) q.set(k, w); act(t * HZ);
  const chest = world.fighters[1].rig.parts.chest.p, base = q.has('world') ? new THREE.Vector3() : new THREE.Vector3((world.fighters[0].pos.x + chest.x) / 2, 0, (world.fighters[0].pos.z + chest.z) / 2); cam.fov = num('fov', 34); cam.updateProjectionMatrix();
  cam.position.copy(v(q.get('eye'), [-2.6, 1.6, 1.6])).add(base); cam.lookAt(v(q.get('at'), [0, 0.95, 0]).add(base));
  if (q.get('near')) { const [who, part, chunk] = q.get('near')!.split(':'), f = world.fighters[+who], r = f.rig.list.find((k) => k.part === part && k.chunk === +(chunk ?? 0)) ?? f.rig.parts[part as 'head'], o = v(q.get('off'), [0.5, 0.4, 0.5]); if (q.has('local')) o.applyQuaternion(r.q); cam.position.copy(r.p).add(o); cam.lookAt(r.p); }
  view.ground.flush(1); view.sync(1, 0); for (let k = 0; k < 2; k++) { view.render(); await new Promise((o) => requestAnimationFrame(o)); }
}
const times = (q.get('t') ?? '1.2').split(',').map(Number); await shoot(times[0]);
Object.assign(window, { ready: true, world, view, shoot, times, log });
