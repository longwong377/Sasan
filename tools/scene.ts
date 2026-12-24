// Plays short set scenes and prints what happened. Run: npx tsx tools/scene.ts [name]
import { World, HZ, type FighterSpec } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import type { Fighter } from '../src/sim/fighter';

export const SAVAR = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'helm_persian'], CLOTH = ['trousers', 'boots', 'tunic'];
const sword: FighterSpec = { name: 'A', weapon: 'sasanian-sword', armour: SAVAR }, cloth: FighterSpec = { name: 'B', weapon: 'spathion', armour: CLOTH };
type Scene = { specs?: FighterSpec[]; gap?: number; time: number; act: (w: World, t: number, a: Fighter, b: Fighter) => void };
const scenes: Record<string, Scene> = {
  behead: { gap: 1.5, time: 4, act: (_, t, a, b) => { if (t > 0.3 && b.able) b.giveUp(); if (t > 1.3 && t < 1.4) a.intent.finish = true; } },
  impale: { gap: 1.4, time: 4.5, act: (_, t, a, b) => { if (t > 0.2 && t < 0.21) b.collapse('test'); if (t > 1.6 && t < 1.7) a.intent.finish = true; } },
  open: { gap: 1.4, time: 4, act: (_, t, a, b) => { if (t > 0.2 && t < 1) { b.vit.shock = 0.8; b.stun(0.5); } if (t > 0.5 && t < 0.6) a.intent.finish = true; } },
  throat: { gap: 1.0, time: 4, act: (_, t, a) => { if (t > 0.2 && t < 0.25) a.intent.grab = true; if (t > 0.9 && t < 1) a.intent.finish = true; } },
  crush: { gap: 1.4, specs: [{ ...sword, weapon: 'mace' }, { ...cloth }], time: 4, act: (_, t, a, b) => { if (t > 0.3 && b.able) b.giveUp(); if (t > 1.3 && t < 1.4) a.intent.finish = true; } },
  arm: { gap: 1.36, time: 3, act: (_, t, a, b) => { a.might = 1.8; a.intent.dirX = 1; a.intent.dirY = 0; a.intent.attack = t > 0.2 && t < 0.9; b.intent.yaw = Math.PI; } },
  leg: { gap: 1.25, time: 4, act: (_, t, a) => { a.might = 2.2; a.intent.pitch = -0.62; a.intent.dirX = -1; a.intent.dirY = -0.2; a.intent.attack = t > 0.2 && t < 0.9; } },
  hurl: { gap: 4, time: 2.5, act: (_, t, a) => { a.intent.hurl = t > 0.2 && t < 0.25; } },
  trip: { gap: 1.0, time: 3, act: (_, t, a) => { if (t > 0.2 && t < 0.25) a.intent.grab = true; if (t > 0.8 && t < 0.85) a.intent.kick = true; } },
  tackle: { gap: 4, time: 3, act: (_, t, a) => { a.intent.moveZ = 1; a.intent.run = true; a.intent.shove = t > 0.75 && t < 0.8; } },
  jump: { gap: 5, time: 2.2, act: (_, t, a) => { a.intent.jump = t > 0.3 && t < 0.35; a.intent.moveZ = 0.5; } },
  duck: { gap: 1.38, time: 2, act: (_, t, a, b) => { a.intent.dirX = -1; a.intent.dirY = 0; a.intent.pitch = 0.12; a.intent.attack = t > 0.4 && t < 0.5; b.intent.crouch = t > 0.3; b.intent.leanZ = t > 0.3 ? -0.6 : 0; } },
};
const only = process.argv[2];
for (const [name, s] of Object.entries(scenes)) {
  if (only && !name.includes(only)) continue;
  const w = await World.create(s.specs ?? [sword, cloth], s.gap ?? 1.4), [a, b] = w.fighters, log: string[] = []; let top = 0, low = 9, worst = 0;
  for (let n = 0; n < s.time * HZ; n++) {
    const t = n / HZ; a.intent = idleIntent(0); b.intent = idleIntent(Math.PI); s.act(w, t, a, b); w.step();
    top = Math.max(top, a.pos.y); low = Math.min(low, b.rig.parts.head.p.y);
    for (const f of w.fighters) for (const r of f.rig.list) worst = Math.max(worst, r.v.length());
    for (const e of w.drain()) {
      const at = t.toFixed(2);
      if (e.type === 'hit') log.push(`${at} ${e.kind} ${e.part} ${e.energy.toFixed(0)}J ${e.severity} harm ${e.harm.toFixed(2)} [${e.notes.join(', ')}] met ${e.met.map((m) => m.word + (m.through ? '!' : '')).join('+') || '-'}${e.gash ? ` gash ${(e.gash.half * 200).toFixed(0)}x${(e.gash.depth * 100).toFixed(0)}cm` : ''}${e.spill ? ' SPILL' : ''}${e.thrown ? ' thrown' : ''}`);
      else if (e.type === 'sever') log.push(`${at} OFF ${e.name} (${e.part}; lost ${e.lost})`);
      else if (e.type !== 'step' && e.type !== 'swing') log.push(`${at} ${e.type}${'cause' in e ? ` ${e.cause}` : ''}${'result' in e ? ` ${e.result}` : ''}${'landed' in e ? ` ${e.landed}` : ''}${'kind' in e ? ` ${e.kind}` : ''}`);
    }
  }
  console.log(`== ${name}: A y ${a.pos.y.toFixed(2)} (top ${top.toFixed(2)}) ${a.phase}; B ${b.phase}${b.dying ? ' dying' : ''} head ${b.rig.parts.head.p.y.toFixed(2)} (low ${low.toFixed(2)}) blood ${b.blood.toFixed(2)} flow ${b.vit.flow.toFixed(3)} chunks ${b.rig.chunks} fastest ${worst.toFixed(1)}m/s\n   ${log.join('\n   ')}`);
  w.dispose();
}
