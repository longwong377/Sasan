// The song of the week: for seven days everybody who opens the book is given the same house, the same road and the same oath, with nothing from their own fathers.
import { HOUSES, newSaga, VOWS, WEAPON_NAMES, type Saga } from './saga';
import { makeRng } from '../sim/rng';

export interface Week { /** Weeks since the first Monday of 1970. */ n: number; seed: number; house: string; weapon: string; vow: string | null; /** The Monday it began on. */ from: string }
const DAY = 864e5, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ARMS = ['sasanian-sword', 'mace', 'axe', 'spear'];
export function weekOf(now = Date.now()): Week {
  const n = Math.floor((Math.floor(now / DAY) + 3) / 7), g = makeRng(n * 7919 + 17), pick = <T>(a: T[]) => a[Math.floor(g() * a.length)], d = new Date((n * 7 - 3) * DAY); g();
  return { n, seed: 100000 + Math.floor(g() * 9e5), house: pick(HOUSES).id, weapon: pick(ARMS), vow: g() < 0.6 ? pick(Object.keys(VOWS)) : null, from: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` };
}
export function weekSaga(w: Week): Saga { const s = newSaga(w.seed, w.house, 0, undefined, w.weapon, [], null, w.vow); s.flags.push('veteran', `week:${w.n}`); if (w.vow === 'last') s.heirs = 0; if (w.vow === 'alone') s.men = {}; return s; }
export const weekIn = (s: Saga): number | null => { const f = s.flags.find((q) => q.startsWith('week:')); return f ? +f.slice(5) : null; };
export const weekText = (w: Week) => `The House of ${HOUSES.find((h) => h.id === w.house)!.name}, with ${/^[aeiou]/i.test(WEAPON_NAMES[w.weapon]) ? 'an' : 'a'} ${WEAPON_NAMES[w.weapon].toLowerCase()}${w.vow ? `, sworn to this: ${VOWS[w.vow].name.toLowerCase()}` : ', and no oath'}. Until Monday everyone who opens this book is given the same road. Nothing that your own houses have earned comes with you.`;
/** One line to send to somebody else. */
export const weekLine = (w: Week, best: number) => `Mard ō Mard, the song of the week of ${w.from}: House of ${HOUSES.find((h) => h.id === w.house)!.name}, ${best}.`;
