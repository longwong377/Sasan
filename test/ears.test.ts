import { describe, expect, it, vi } from 'vitest'; import { afar, answers, Sound, wash } from '../src/game/audio';
const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
describe('what reaches the ear', () => {
  it('gives a walled place a left and a right, and open ground next to nothing', () => {
    const wide = (a: Parameters<typeof answers>[0]) => { const [l, r] = answers(a, 44100, () => 0.5); return rms(l.map((v, i) => v - r[i])); };
    expect(wide('passage')).toBeGreaterThan(wide('yard')); expect(wide('yard')).toBeGreaterThan(wide('desert') * 5); expect(wide('vault')).toBeGreaterThan(wide('plain') * 5);
    /* the first answer comes after the blow, and later in the bigger place */ const first = (a: Parameters<typeof answers>[0]) => answers(a, 44100, () => 0.5)[0].findIndex((v) => v !== 0); expect(first('passage')).toBeGreaterThan(400); expect(first('vault')).toBeGreaterThan(first('passage'));
    /* the walls do not move between two visits, and they never give back as much as the blow itself */ for (const a of ['yard', 'vault', 'dream', 'passage', 'town', 'mill', 'plain'] as const) { const one = answers(a, 44100), two = answers(a, 44100); expect(two[0]).toEqual(one[0]); expect(two[1]).toEqual(one[1]); for (const x of one) expect(x.reduce((e, v) => e + v * v, 0)).toBeLessThan(0.15); }
  });
  it('lets the noise of a battle rise with the fighting and fall silent with it', () => {
    let was = -1; for (const f of [0, 0.1, 0.3, 0.6, 1]) { const w = wash(f, 0, 0.3); expect(w.far).toBeGreaterThan(was); was = w.far; } expect(wash(0, 0, 1)).toMatchObject({ host: 0, far: 0, tramp: 0 }); expect(wash(9, 9, 9).far).toBeLessThan(0.5); expect(wash(0.5, 0, 1).hostCut).toBeGreaterThan(wash(0.5, 0, 0.1).hostCut);
  });
  it('makes a far field that is two-sided, does not clip and has no seam', () => {
    const g = afar(11025, 13); let s = g.next(); while (!s.done) s = g.next(); const [l, r] = s.value; let top = 0, lr = 0, step = 0; for (let i = 0; i < l.length; i++) { top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); lr += l[i] * r[i]; if (i) step = Math.max(step, Math.abs(l[i] - l[i - 1])); }
    expect(top).toBeLessThanOrEqual(0.801); expect(rms(l)).toBeGreaterThan(0.03); expect(lr / l.length / rms(l) / rms(r)).toBeLessThan(0.7); expect(Math.abs(l[0] - l[l.length - 1])).toBeLessThanOrEqual(step);
  });
  it('says nothing and breaks nothing where the browser gives no sound', () => {
    const s = new Sound(), p = { x: 0, y: 0, z: 0 }; vi.stubGlobal('AudioContext', class { constructor() { throw new Error('blocked'); } }); s.start(); expect(s.ctx).toBeNull();
    s.field(1, 1, 1); s.armour(p, 1, true); s.clash(p, 1, true, false, true); s.flesh(p, 1, false, 'head'); s.horn(true); s.step(p); s.page(); s.frame([], 0, 0, 1); s.enter('vault'); s.setVolume(0); s.setFx(0); s.hush(); vi.unstubAllGlobals();
  });
  it('sets a hundred men around the listener without asking too much, through one tap that shuts', () => {
    /* A sound card made of card: it keeps count of what is asked for and what is plugged into what. */ const made: any[] = [], par = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; }, cancelScheduledValues() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    class Node { to: Node[] = []; gain = par(); pan = par(); frequency = par(); Q = par(); playbackRate = par(); positionX = par(); positionY = par(); positionZ = par(); threshold = par(); knee = par(); ratio = par(); attack = par(); release = par(); buffer: any = null; normalize = true; constructor(public kind = '') { made.push(this); } connect(n: Node) { this.to.push(n); return n; } disconnect() {} start() {} stop() {} }
    class PannerNode extends Node {} class Ctx { currentTime = 1; sampleRate = 8000; state = 'running'; destination = new Node('out'); resume() { return Promise.reject(new Error('blocked')); } createPanner() { return new PannerNode('hrtf'); } createBuffer(ch: number, length: number) { const d = Array.from({ length: ch }, () => new Float32Array(length)); return { length, duration: length / 8000, getChannelData: (c: number) => d[c], copyToChannel: (x: Float32Array, c: number) => d[c].set(x) }; } }
    for (const k of ['BufferSource', 'Gain', 'StereoPanner', 'BiquadFilter', 'Convolver', 'DynamicsCompressor', 'Oscillator']) (Ctx.prototype as any)['create' + k] = () => new Node(k); vi.stubGlobal('AudioContext', Ctx); vi.stubGlobal('PannerNode', PannerNode);
    const s = new Sound(); s.start(); s.start(); const takes = (s as any).takes as Map<string, any[]>; for (const n of ['host', 'tramp', 'afar', 'steel1', 'steel2', 'mail', 'small', 'blow', 'pant', 'gasp', 'step_sand']) takes.set(n, [{ duration: 1, numberOfChannels: n === 'tramp' ? 1 : 2 }]);
    s.ear = (p) => ({ pan: Math.max(-0.8, Math.min(0.8, p.x / 10)), near: 2.6 / Math.max(2.6, Math.hypot(p.x, p.z)), far: Math.hypot(p.x, p.z), behind: 0 }); s.enter('plain'); const before = made.length;
    for (let i = 0; i < 100; i++) { const a = i * 2.4, p = { x: 9 * Math.sin(a) + 6, y: 1, z: 9 * Math.cos(a) }; s.clash(p, 0.7, false, false); s.armour(p, 0.6, false, true); s.step(p); } s.field(0.8, 0.3, 0.4);
    const fresh = made.slice(before); expect(fresh.filter((n) => n.kind === 'hrtf').length).toBeLessThanOrEqual(12); expect(fresh.filter((n) => n.kind === 'BufferSource').length).toBeLessThanOrEqual(64); expect(fresh.filter((n) => n.kind === 'StereoPanner' && Math.abs(n.pan.value) > 0.3).length).toBeGreaterThan(5);
    /* a panner takes 3 dB off a loop with one channel, so that one is played louder by as much */ const level = (n: string) => (s as any).beds.get(n).g.gain.value, w = wash(0.8, 0.3, 0.4); expect(level('tramp')).toBeCloseTo(w.tramp * Math.SQRT2, 6); expect(level('host')).toBeCloseTo(w.host, 6); expect(level('afar')).toBeCloseTo(w.far, 6);
    /* the noise of the field leans to where the blows are (they stand to the right here) */ expect((s as any).beds.get('afar').p.pan.value).toBeGreaterThan(0.02); expect((s as any).beds.get('afar').g.gain.value).toBeGreaterThan(0.2); s.hush(); expect((s as any).beds.get('afar').g.gain.value).toBe(0);
    /* everything but the music goes through the tap for sounds, and everything through the main one */ const sfx = (s as any).sfx, out = s.out, reaches = (n: Node, shut: any, seen = new Set<Node>()): boolean => { if (n === shut || seen.has(n)) return false; if (n.kind === 'out') return true; seen.add(n); return n.to.some((m) => reaches(m, shut, seen)); };
    for (const n of made.filter((n) => n.kind === 'BufferSource')) { expect(reaches(n, sfx)).toBe(false); expect(reaches(n, out)).toBe(false); } s.setFx(0); s.setVolume(0); expect(sfx.gain.value + out.gain.value).toBe(0);
    /* a tired man hears himself wherever on the field he is */ const n0 = made.length; s.ear = () => ({ pan: 0, near: 0.02, far: 130 }); (s as any).live = 0; s.frame([], 0.1, 1, 5); expect(made.slice(n0).some((n) => n.kind === 'Gain' && n.gain.value > 0.1)).toBe(true); vi.unstubAllGlobals();
  });
  it('tells the captions of one blow once, not of every layer in it', () => { const s = new Sound(), told: string[] = []; s.heard = (n) => told.push(n); s.armour({ x: 0, y: 0, z: 0 }, 0.6, false, true); expect(told).toEqual(['mail']); });
});
