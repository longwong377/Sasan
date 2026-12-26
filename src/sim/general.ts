// Somebody commands the other side. He sees what you are doing, sends men to stop it, spends his reserve when his line shakes, and walks up and down behind it calling people by their names.
import type { Battle, Squad } from './battle';

export class General {
  private tick = 0; private rested = 6; private seen = new Set<number>();
  constructor(private b: Battle) {}
  /** Squads that have been told to wait, and are still waiting. */
  private waiting(): Squad[] { return this.b.squads.filter((q) => q.team === 1 && !q.k.meek && q.come && !q.broken && (q.order === 'hold' || q.t < (q.plan.wait ?? 0)) && q.men.some((m) => m.st === 'stand' || m.st === 'move')); }
  private send(q: Squad, what: 'sent' | 'reserve') { q.t = 1e3; q.order = 'charge'; this.b.cries.push({ type: what, x: q.x, z: q.z, team: 1, squad: q }); }
  step(dt: number) {
    const b = this.b; this.rested -= dt; if (b.over || (this.tick -= dt) > 0) return; this.tick = 0.7;
    // Whoever puts his hand on what is theirs brings the nearest of them down on himself.
    if (b.aim) for (const [i, s] of b.aim.spots.entries()) { const key = b.stage * 10 + i; if (s.done || this.seen.has(key) || !(s.busy && s.k > 0.12)) continue; this.seen.add(key); const l = this.waiting().map((q) => ({ q, d: Math.hypot(q.x - s.x, q.z - s.z) })).filter((v) => v.d < 45).sort((p, q) => p.d - q.d); if (l[0]) this.send(l[0].q, 'sent'); }
    if (b.stage !== this.was) { this.was = b.stage; this.spent = false; }
    const line = b.squads.filter((q) => q.team === 1 && !q.k.meek && q.come && !q.broken);
    if (!this.spent && line.some((q) => q.morale < 0.5 && !this.waiting().includes(q))) { const r = this.waiting().sort((p, q) => q.men.length - p.men.length)[0]; if (r) { this.spent = true; this.send(r, 'reserve'); } }
    // A leader who is still on his feet steadies those who can see him. It does not work twice in a hurry.
    if (this.rested <= 0) for (const q of line) { const c = q.men.find((m) => m.chief); if (!c || (c.st === 'real' ? !c.f?.able : c.st === 'down' || c.st === 'flee' || c.st === 'gone')) continue; const x = c.f ? c.f.pos.x : c.x, z = c.f ? c.f.pos.z : c.z, shaken = line.filter((o) => o.morale < 0.62 && Math.hypot(o.x - x, o.z - z) < 24); if (!shaken.length) continue; for (const o of shaken) o.morale = Math.min(0.85, o.morale + 0.2); this.rested = 20; b.cries.push({ type: 'rally', x, z, team: 1, squad: q }); break; }
  }
  private was = 0; private spent = false;
}
