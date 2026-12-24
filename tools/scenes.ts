// Short set scenes for the fight engine: used by tools/scene.ts (numbers) and look.html (pictures).
import { World, type FighterSpec } from '../src/sim/world';
import type { Fighter } from '../src/sim/fighter';

export const SAVAR = ['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'helm_persian'], CLOTH = ['trousers', 'boots', 'tunic'];
export const sword: FighterSpec = { name: 'A', weapon: 'sasanian-sword', armour: SAVAR }, cloth: FighterSpec = { name: 'B', weapon: 'spathion', armour: CLOTH };
export type Scene = { specs?: FighterSpec[]; gap?: number; time: number; act: (w: World, t: number, a: Fighter, b: Fighter) => void };
export const scenes: Record<string, Scene> = {
  behead: { gap: 1.5, time: 4, act: (_, t, a, b) => { if (t > 0.3 && b.able) b.giveUp(); if (t > 1.3 && t < 1.4) a.intent.finish = true; } },
  impale: { gap: 1.4, time: 4.5, act: (_, t, a, b) => { if (t > 0.2 && t < 0.21) b.collapse('test'); if (t > 1.6 && t < 1.7) a.intent.finish = true; } },
  open: { gap: 1.4, time: 4, act: (_, t, a, b) => { if (t > 0.2 && t < 1) { b.vit.shock = 0.8; b.stun(0.5); } if (t > 0.5 && t < 0.6) a.intent.finish = true; } },
  throat: { gap: 1.0, time: 4, act: (_, t, a) => { if (t > 0.2 && t < 0.25) a.intent.grab = true; if (t > 0.9 && t < 1) a.intent.finish = true; } },
  crush: { gap: 1.4, specs: [{ ...sword, weapon: 'mace' }, { ...cloth }], time: 4, act: (_, t, a, b) => { if (t > 0.3 && b.able) b.giveUp(); if (t > 1.3 && t < 1.4) a.intent.finish = true; } },
  arm: { gap: 1.36, time: 3, act: (_, t, a, b) => { a.might = 1.8; a.intent.dirX = 1; a.intent.dirY = 0; a.intent.attack = t > 0.2 && t < 0.9; b.intent.yaw = Math.PI; } },
  leg: { gap: 1.25, time: 4, act: (_, t, a) => { a.might = 2.2; a.intent.pitch = -0.62; a.intent.dirX = -1; a.intent.dirY = -0.2; a.intent.attack = t > 0.2 && t < 0.9; } },
  hurl: { gap: 4, time: 2.5, act: (_, t, a) => { a.intent.hurl = t > 0.2 && t < 0.25; } },
  ward: { gap: 1.4, specs: [{ ...sword, gifts: { ward: 1 } }, { ...cloth }], time: 3, act: (_, t, a) => { if (t > 0.5 && t < 0.505 && a.gifts.ward) a.die('run through the heart'); } },
  trip: { gap: 1.0, time: 3, act: (_, t, a) => { if (t > 0.2 && t < 0.25) a.intent.grab = true; if (t > 0.8 && t < 0.85) a.intent.kick = true; } },
  tackle: { gap: 4, time: 3, act: (_, t, a) => { a.intent.moveZ = 1; a.intent.run = true; a.intent.shove = t > 0.75 && t < 0.8; } },
  jump: { gap: 5, time: 2.2, act: (_, t, a) => { a.intent.jump = t > 0.3 && t < 0.35; a.intent.moveZ = 0.5; } },
  duck: { gap: 1.38, time: 2, act: (_, t, a, b) => { a.intent.dirX = -1; a.intent.dirY = 0; a.intent.pitch = 0.12; a.intent.attack = t > 0.4 && t < 0.5; b.intent.crouch = t > 0.3; b.intent.leanZ = t > 0.3 ? -0.6 : 0; } },
};
