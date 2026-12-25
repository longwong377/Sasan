import { beforeAll, describe, expect, it } from 'vitest';
import { loadAnatomy } from '../src/sim/anatomy';
import { changes } from '../src/game/compare';
import { toothed } from '../src/game/hud';
import { ACTIONS, firstKey, keyName } from '../src/game/input';
import { buttonIcon, buttonName, iconFor, makeOf, PAD_FIRST } from '../src/game/pad';
import { ARMOUR_NAMES, newSaga, WEAPON_NAMES, type Good } from '../src/game/saga';
import { divide, HERE, SETTINGS, type Store } from '../src/game/settings';

beforeAll(async () => { await loadAnatomy(); });
const good = (kind: Good['kind'], what?: string, n?: number): Good => ({ id: 'q', kind, what, n, title: '', text: '', price: 0 });
const shelf = () => { const m = new Map<string, string>(); return { m, get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => void m.set(k, v) } satisfies Store & { m: Map<string, string> }; };

describe('the market says what would change', () => {
  it('every piece of armour stops more where it lies, and weighs something', () => {
    for (const p of Object.keys(ARMOUR_NAMES)) {
      const s = newSaga(3, 'burzen'); s.hero.harness = s.hero.harness.filter((q) => q !== p); const [cut, stab, kg] = changes(s, good('armour', p));
      expect(Number(cut.next), p).toBeGreaterThan(Number(cut.now)); expect(Number(stab.next), p).toBeGreaterThan(Number(stab.now)); expect(cut.up).toBe(1); expect(kg.up).toBe(-1); expect(parseFloat(kg.next)).toBeGreaterThan(parseFloat(kg.now));
    }
  });
  it('the weight counts the helmet he chose, not the first one', () => {
    const s = newSaga(3, 'burzen'), worn = () => parseFloat(changes(s, good('armour', 'cuirass'))[2].now), ridged = worn(); s.livery.helm = 'helm_guard'; expect(worn() - ridged).toBeCloseTo(0.3, 5);
  });
  it('weapons and shields are set against the one in hand', () => {
    const s = newSaga(3, 'burzen'); s.hero.weapon = 'sasanian-sword'; s.hero.shield = null;
    for (const w of Object.keys(WEAPON_NAMES)) { const L = changes(s, good(w === 'shield' || w === 'scutum' ? 'shield' : 'weapon', w)); expect(L.length, w).toBeGreaterThan(0); for (const c of L) expect(`${c.now}${c.next}`).not.toMatch(/NaN|undefined/); }
    expect(changes(s, good('weapon', 'mace')).find((c) => c.what === 'Can thrust')).toMatchObject({ now: 'yes', next: 'no', up: -1 }); expect(changes(s, good('shield', 'shield'))[0].now).toBe('none');
    expect(changes(s, good('linen', undefined, 2))[0].next).toBe(String(Number(changes(s, good('linen', undefined, 2))[0].now) + 2));
  });
});
describe('keys and buttons are called what they are', () => {
  it('no key is called a wheel, and every action has a name', () => { expect(keyName('Mouse1')).toBe('Middle mouse'); for (const [k] of ACTIONS) { expect(keyName(firstKey(k))).not.toMatch(/wheel|^$/i); } });
  it('knows the common pads and draws every button on them', () => {
    expect(makeOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('sony'); expect(makeOf('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('nintendo'); expect(makeOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox'); expect(makeOf('Some other pad')).toBe('xbox');
    for (const m of ['xbox', 'sony', 'nintendo'] as const) { const seen = new Set<string>(); for (let n = 0; n < 17; n++) { const i = buttonIcon(n, m); expect(i).not.toMatch(/undefined|NaN/); expect(iconFor(buttonName(n, m), m)).toBe(i); seen.add(i); } expect(seen.size).toBe(17); }
    expect(buttonName(PAD_FIRST.cut, 'sony')).toBe('R2'); expect(iconFor('E', 'xbox')).toBe('');
  });
});
describe('what belongs to a machine stays on it', () => {
  it('the picture never reaches the file that travels', () => {
    const cloud = shelf(), here = shelf(), s = divide(cloud, here); cloud.m.set('picture', 'high'); expect(s.get('picture')).toBe(null);
    for (const q of SETTINGS) s.set(q.id, 'x'); s.set('auto', 'low'); s.set('saga', '{}'); for (const k of HERE) if (k !== 'picture') expect(cloud.m.has(k), k).toBe(false); expect(cloud.m.get('picture')).toBe('high');
    for (const k of ['saga', 'keys', 'size', 'flash', 'gore', 'mark']) expect(HERE.has(k), k).toBe(false); expect(cloud.m.get('saga')).toBe('{}'); expect(here.m.has('saga')).toBe(false); for (const k of HERE) if (k !== 'auto') expect(SETTINGS.some((q) => q.id === k), k).toBe(true);
  });
});
it('the danger mark is an arc with three teeth pointing inward', () => {
  const p = [...toothed(-1, 0, 70, 0.6).matchAll(/(-?\d+\.\d) (-?\d+\.\d)/g)].map((m) => Math.hypot(+m[1], +m[2])); const far = p.filter((r) => r > 69), tips = p.filter((r) => r < 56); expect(far.length).toBe(2); expect(tips.length).toBe(3); expect(Math.min(...tips)).toBeGreaterThan(40); /* the guard arc is drawn at 34 */
});
