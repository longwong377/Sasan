// Watches a bout and reports each swing in numbers: what was asked for, what happened, and what the guard was doing.
import type { Fighter } from './fighter';
import type { SimEvent } from './types';
import type { World } from './world';

type Hit = Extract<SimEvent, { type: 'hit' }>;
type Clash = Extract<SimEvent, { type: 'clash' }>['result'];
export interface SwingReport {
  who: number; thrust: boolean; dir: { x: number; y: number };
  /** Fastest the tip moved (m/s) and the largest help (+) or hindrance (-) from turning the body, as a share. */
  top: number; turn: number;
  /** Closest the two fighters stood during the swing, centre to centre. */
  distance: number;
  hits: Hit[]; clash: Clash | null;
  /** The defender's guard when the blow arrived (or ended): seconds up, and degrees from the ideal line (null for a guard held centred). */
  guard: { up: number; off: number | null; covers: boolean } | null;
  done: boolean;
}

export class Measure {
  readonly last: (SwingReport | null)[] = [null, null];
  /** Counts completed changes, so a display knows when to redraw. */
  version = 0;
  private guards: SwingReport['guard'][] = [null, null];
  constructor(private w: World) {}

  /** Call before each step: a guard can be knocked away by the very blow we want to describe. */
  before() {
    const f = this.w.fighters;
    for (const me of f) this.guards[me.id] = guardOf(me, f[1 - me.id]);
  }
  after(events: SimEvent[]) {
    const f = this.w.fighters;
    for (const e of events) {
      if (e.type === 'swing') {
        const a = f[e.who]; this.version++;
        this.last[e.who] = { who: e.who, thrust: e.thrust, dir: { ...a.dir }, top: 0, turn: 0, distance: Math.hypot(a.pos.x - f[1 - e.who].pos.x, a.pos.z - f[1 - e.who].pos.z), hits: [], clash: null, guard: null, done: false };
      } else if (e.type === 'hit') {
        const r = this.last[e.attacker]; if (r && !r.done) { r.hits.push(e); r.guard ??= this.guards[e.victim]; this.version++; }
      } else if (e.type === 'clash' && e.result !== 'bind' && e.result !== 'touch') {
        for (const r of this.last) if (r && !r.done) { r.clash ??= e.result; r.guard ??= this.guards[1 - r.who]; this.version++; }
      }
    }
    for (const r of this.last) {
      if (!r || r.done) continue;
      const a = f[r.who], b = f[1 - r.who];
      if (a.phase === 'release') {
        r.top = Math.max(r.top, a.peakTip); r.distance = Math.min(r.distance, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z));
        const t = Math.max(-0.4, Math.min(0.4, a.bodyTurn * 0.14)); if (Math.abs(t) > Math.abs(r.turn)) r.turn = t;
      } else { r.guard ??= this.guards[1 - r.who]; r.done = true; this.version++; }
    }
  }
}

function guardOf(me: Fighter, foe: Fighter): SwingReport['guard'] {
  if (!me.guarding) return null;
  const l = Math.hypot(me.gx, me.gy);
  const off = l < 0.25 ? null : Math.acos(Math.max(-1, Math.min(1, (me.gx * foe.dir.x - me.gy * foe.dir.y) / l))) * 57.3;
  return { up: me.guardT, off: foe.thrust ? null : off, covers: me.cover > 0.5 };
}
