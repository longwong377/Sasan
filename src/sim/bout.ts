// Plays a duel to its end without graphics. Used by tests, the arena tool and the title screen.
import { World, HZ, type FighterSpec } from './world';
import { Archer, Masher, Rider, SKILLS, Swordsman, type Mind } from './ai';
import { makeRng } from './rng';
import { idleIntent, type SimEvent } from './types';

export type BotName = keyof typeof SKILLS | 'masher' | 'archer' | 'marksman' | 'rider' | 'knight' | 'horsebow' | 'idle';
export function makeMind(bot: BotName, seed: number): Mind {
  const rng = makeRng(seed);
  if (bot === 'idle') return { think: (me) => idleIntent(me.heading) };
  if (bot === 'archer' || bot === 'marksman') return new Archer(SKILLS[bot === 'archer' ? 'soldier' : 'master'], rng);
  if (bot === 'rider' || bot === 'knight' || bot === 'horsebow') return new Rider(SKILLS[bot === 'knight' ? 'master' : 'soldier'], rng, bot === 'horsebow');
  return bot === 'masher' ? new Masher(rng) : new Swordsman(SKILLS[bot], rng);
}

export interface BoutResult { winner: number; time: number; how: string; events: SimEvent[]; tunnels: number; worst: number }

export async function playBout(specs: FighterSpec[], bots: [BotName, BotName], seed: number, maxTime = 90): Promise<BoutResult> {
  const w = await World.create(specs);
  const minds = [makeMind(bots[0], seed * 2 + 1), makeMind(bots[1], seed * 2 + 2)];
  const events: SimEvent[] = [];
  let winner = -1, how = 'time', worst = 0;
  for (let n = 0; n < maxTime * HZ && winner < 0; n++) {
    const [a, b] = w.fighters;
    a.intent = minds[0].think(a, b, w.weapons, w.fighters); b.intent = minds[1].think(b, a, w.weapons, w.fighters);
    w.step();
    for (const e of w.drain()) {
      events.push(e);
      if (e.type === 'death') { winner = 1 - e.who; how = e.cause; }
      if (e.type === 'collapse') { winner = 1 - e.who; how = e.cause; }
      if (e.type === 'yield') { winner = 1 - e.who; how = 'yielded'; }
    }
    for (const f of w.fighters) for (const r of f.rig.list) worst = Math.max(worst, Math.abs(r.p.x), Math.abs(r.p.z), r.p.y * 2.6, Number.isFinite(r.p.x) ? 0 : 1e9);
  }
  const res = { winner, time: w.time, how, events, tunnels: w.tunnels, worst };
  w.dispose();
  return res;
}
