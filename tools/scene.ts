// Plays short set scenes and prints what happened. Run: npx tsx tools/scene.ts [name]
import { World, HZ } from '../src/sim/world';
import { idleIntent } from '../src/sim/types';
import { cloth, scenes, sword } from './scenes';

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
      if (e.type === 'hit') log.push(`${at} ${e.kind} ${e.part} ${e.energy.toFixed(0)}J ${e.severity} harm ${e.harm.toFixed(2)} [${e.notes.join(', ')}] met ${e.met.map((m) => m.word + (m.through ? '!' : '')).join('+') || '-'}${e.gash?.depth ? ` gash ${(e.gash.half * 200).toFixed(0)}x${(e.gash.depth * 100).toFixed(0)}cm` : ''}${e.spill ? ' SPILL' : ''}${e.thrown ? ' thrown' : ''}`);
      else if (e.type === 'sever') log.push(`${at} OFF ${e.name} (${e.part}; lost ${e.lost})`);
      else if (e.type !== 'step' && e.type !== 'swing') log.push(`${at} ${e.type}${'cause' in e ? ` ${e.cause}` : ''}${'result' in e ? ` ${e.result}` : ''}${'landed' in e ? ` ${e.landed}` : ''}${'kind' in e ? ` ${e.kind}` : ''}`);
    }
  }
  console.log(`== ${name}: A y ${a.pos.y.toFixed(2)} (top ${top.toFixed(2)}) ${a.phase}; B ${b.phase}${b.dying ? ' dying' : ''} head ${b.rig.parts.head.p.y.toFixed(2)} (low ${low.toFixed(2)}) blood ${b.blood.toFixed(2)} flow ${b.vit.flow.toFixed(3)} chunks ${b.rig.chunks} fastest ${worst.toFixed(1)}m/s\n   ${log.join('\n   ')}`);
  w.dispose();
}
