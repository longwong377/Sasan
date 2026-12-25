// Plays the sounds the foundry makes: which take, how far off, through what air, and how many at once.
import { BANK, making, reroll, type Ground } from './foundry';
type P = { x: number; y: number; z: number };
type Air = 'yard' | 'temple' | 'vault' | 'dream' | 'plain' | 'town' | 'passage' | 'bridge' | 'garden' | 'valley' | 'shore' | 'mill' | 'strait' | 'dara' | 'desert';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
interface Look { wet: number; len: number; dull: number; wind: number; fire: number; floor: Ground; hoof: 'earth' | 'stone' | 'wood'; beds?: [string, number][]; /** A bird of prey, now and then. */ kite?: number }
const AIRS: Record<Air, Look> = {
  yard: { wet: 0.16, len: 0.7, dull: 2600, wind: 0.05, fire: 0, floor: 'earth', hoof: 'earth', beds: [['birds', 0.10]] }, temple: { wet: 0.06, len: 0.9, dull: 1800, wind: 0.26, fire: 0.5, floor: 'snow', hoof: 'earth' },
  vault: { wet: 0.4, len: 3.4, dull: 2300, wind: 0.035, fire: 0.22, floor: 'stone', hoof: 'stone' }, plain: { wet: 0.03, len: 0.8, dull: 1800, wind: 0.15, fire: 0, floor: 'sand', hoof: 'earth', kite: 0.05 },
  valley: { wet: 0.10, len: 2.4, dull: 1500, wind: 0.13, fire: 0, floor: 'grass', hoof: 'earth', beds: [['birds', 0.08]], kite: 0.05 }, shore: { wet: 0.04, len: 0.9, dull: 1900, wind: 0.09, fire: 0, floor: 'mud', hoof: 'earth', beds: [['river', 0.08], ['birds', 0.05]] },
  dara: { wet: 0.08, len: 1.6, dull: 1800, wind: 0.14, fire: 0.05, floor: 'earth', hoof: 'earth', kite: 0.05 }, desert: { wet: 0.02, len: 0.6, dull: 1900, wind: 0.19, fire: 0, floor: 'sand', hoof: 'earth', kite: 0.05 },
  strait: { wet: 0.05, len: 1.0, dull: 1900, wind: 0.13, fire: 0, floor: 'sand', hoof: 'earth', beds: [['river', 0.13]], kite: 0.03 },
  mill: { wet: 0.14, len: 0.9, dull: 2400, wind: 0.05, fire: 0.3, floor: 'earth', hoof: 'earth', beds: [['night', 0.10], ['river', 0.14]] }, town: { wet: 0.12, len: 0.9, dull: 2200, wind: 0.10, fire: 1, floor: 'earth', hoof: 'stone' },
  passage: { wet: 0.3, len: 2.2, dull: 2000, wind: 0.13, fire: 0.1, floor: 'stone', hoof: 'stone' }, bridge: { wet: 0.06, len: 0.8, dull: 2200, wind: 0.17, fire: 0.05, floor: 'wood', hoof: 'wood', beds: [['river', 0.30]] },
  garden: { wet: 0.12, len: 0.8, dull: 2800, wind: 0.03, fire: 0.05, floor: 'stone', hoof: 'stone', beds: [['birds', 0.16], ['river', 0.03]] }, dream: { wet: 0.5, len: 3, dull: 3000, wind: 0, fire: 0, floor: 'stone', hoof: 'stone' },
};
export type Tongue = 'persian' | 'roman' | 'arab';
const BLOWS = /^(steel|broad|small|axe|haft|maul|slide|board|helmet|cut|deep|stab|blow|crush|sever|bone|skull|fall|crash)/;
export class Sound {
  ctx: AudioContext | null = null; out!: GainNode; private dry!: GainNode; private room!: ConvolverNode; private wet!: GainNode; noise!: AudioBuffer; volume = 0.8; private air: Air = 'yard';
  private whoosh: { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }[] = []; private inOut = 0; private gasp = false; private echo!: GainNode; private beds = new Map<string, { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode; to: number }>(); private takes = new Map<string, AudioBuffer[]>(); private used = new Map<string, number>(); private live = 0; dark = false; private beatAt = 0; private last = new Map<number, number>();
  ear: (p: P) => { pan: number; near: number; far: number; behind?: number } = () => ({ pan: 0, near: 1, far: 1 });
  onStart: () => void = () => {};

  /** Make the bank ready, a little at a time, while the player reads the title. */
  async forge() {
    reroll(); const rest = () => new Promise<void>((n) => setTimeout(n, 0)); let t = performance.now(); for (const [name, [n]] of Object.entries(BANK)) { const l: AudioBuffer[] = []; for (let k = 0; k < n; k++) { const g = making(name, k); for (;;) { const s = g.next(); if (performance.now() - t > 6) { await rest(); t = performance.now(); } if (!s.done) continue; const q = s.value, b = new AudioBuffer({ length: q.l.length, numberOfChannels: q.r ? 2 : 1, sampleRate: 44100 }); b.copyToChannel(q.l as Float32Array<ArrayBuffer>, 0); if (q.r) b.copyToChannel(q.r as Float32Array<ArrayBuffer>, 1); l.push(b); break; } this.takes.set(name, l); } }
    if (this.ctx) this.enter(this.air);
  }
  /** One take of a sound, somewhere. Far things are quieter, duller, later, and more echo than blow. */
  /** For those who read what others hear. */ heard: ((name: string, p: P) => void) | null = null;
  play(name: string, p: P, gain: number, o: { rate?: number; wait?: number; vary?: number } = {}) {
    this.heard?.(name, p);
    const c = this.ctx, l = this.takes.get(name); if (!c || !l?.length) return; const e = this.ear(p), g0 = gain * e.near; if (g0 < 0.004 || (this.live > 36 && g0 < 0.12) || this.live > 60) return; const was = this.used.get(name) ?? 0, k = l.length > 1 ? (was + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length : 0; this.used.set(name, k);
    const s = c.createBufferSource(), g = c.createGain(), n = this.place(e), v = o.vary ?? 0.06; if (g0 > 0.3 && BLOWS.test(name)) this.duck(Math.min(1, g0)); s.buffer = l[k]; s.playbackRate.value = (o.rate ?? 1) * rnd(1 - v, 1 + v); g.gain.value = g0; s.connect(g); let out: AudioNode = g; if (e.far > 5 || (e.behind ?? 0) > 0.2) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.max(700, 17000 * Math.exp(-Math.max(0, e.far - 5) / 17) * (1 - 0.72 * (e.behind ?? 0))); g.connect(f); out = f; } /* ears face forward: what is behind you is duller */ out.connect(n); n.connect(this.dry);
    if (e.far > 9) { const w = c.createGain(); w.gain.value = Math.min(1.5, (e.far - 9) / 20); n.connect(w).connect(this.echo); } this.live++; s.onended = () => { this.live--; n.disconnect(); }; s.start(c.currentTime + (o.wait ?? 0) + (e.far > 8 ? e.far / 340 : 0));
  }
  /** A place in the air around the head: what is beside you reaches the near ear first. */
  private place(e: { pan: number; behind?: number }): AudioNode { const c = this.ctx!; if (Math.abs(e.pan) < 0.12 && !(e.behind! > 0.3)) { const n = c.createStereoPanner(); n.pan.value = e.pan; return n; } const n = c.createPanner(), x = Math.max(-1, Math.min(1, e.pan * 1.25)), z = Math.sqrt(Math.max(0.02, 1 - x * x)) * ((e.behind ?? 0) > 0.3 ? 1 : -1); n.panningModel = 'HRTF'; n.distanceModel = 'linear'; n.rolloffFactor = 0; n.positionX.value = x; n.positionY.value = 0; n.positionZ.value = z; return n; }
  /** The music stands back for a blow. */ private ducked = 0; private duck(k: number) { const c = this.ctx!, t = c.currentTime; if (t < this.ducked) return; this.ducked = t + 0.09; const g = this.score.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - 0.62 * k, t, 0.012); g.setTargetAtTime(1, t + 0.16, 0.3); }
  private bed(name: string, to: number, cut = 18000) { const c = this.ctx!; let b = this.beds.get(name); if (!b) { const l = this.takes.get(name); if (!l || to <= 0) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = l[0]; s.loop = true; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; s.connect(f).connect(g).connect(this.sfx); s.start(0, Math.random() * l[0].duration); b = { g, f, s, to: -1 }; this.beds.set(name, b); } if (Math.abs(b.to - to) > 0.002) { b.to = to; b.g.gain.setTargetAtTime(to, c.currentTime, 0.7); } b.f.frequency.setTargetAtTime(cut, c.currentTime, 0.5); }
  take(name: string, k: number) { const l = this.takes.get(name); return l?.length ? l[k % l.length] : null; }
  /** The noise of an army: how hard it is fighting around you, 0 to 1, and how much of it is on the move. */
  field(fury: number, march: number, near = 1) { if (!this.ctx) return; this.bed('host', fury * 0.55, 1200 + 9000 * near * fury); this.bed('tramp', march * 0.34, 700 + 3500 * near); }
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(), last = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 9; comp.ratio.value = 4; comp.attack.value = 0.006; comp.release.value = 0.14; last.threshold.value = -2.5; last.knee.value = 0; last.ratio.value = 20; last.attack.value = 0.001; last.release.value = 0.08;
    this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(last).connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = this.fx; this.sfx.connect(comp).connect(this.out); this.score = c.createGain(); this.score.connect(this.out); this.dry = c.createGain(); this.dry.connect(this.sfx); this.room = c.createConvolver(); this.wet = c.createGain(); this.echo = c.createGain(); this.dry.connect(this.room).connect(this.wet).connect(this.sfx); this.echo.connect(this.room);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g); s.start(); return { f: b, g }; };
    for (let i = 0; i < 4; i++) { const l = loop('bandpass', 500, 1.1), p = c.createStereoPanner(); l.g.connect(p).connect(this.dry); this.whoosh.push({ ...l, p }); }
    this.enter(this.air); this.onStart();
  }
  /** Each place answers a blow in its own way: mud walls, snow, or a hall forty metres deep. */
  enter(a: Air, dark = this.dark) {
    this.air = a; this.dark = dark; if (!this.ctx) return; const c = this.ctx, o = AIRS[a], n = Math.floor(c.sampleRate * o.len), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; const k = 1 - Math.exp((-6.283 * o.dull) / c.sampleRate); for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * k * (1 - 0.7 * t); d[i] = lp * Math.exp(-5.2 * t) * (i < 400 ? i / 400 : 1); } for (let e = 0; e < 5; e++) d[Math.floor(rnd(0.008, 0.06) * c.sampleRate)] += rnd(-0.6, 0.6); }
    this.room.buffer = b; this.wet.gain.value = o.wet; const want = new Map<string, number>([['wind', o.wind * 1.6], ['fire', o.fire * 0.42], ...(o.beds ?? []).map(([n, g]) => [this.dark && n === 'birds' ? 'night' : n, g * 1.6] as [string, number])]); for (const n of new Set([...this.beds.keys(), ...want.keys()])) this.bed(n, want.get(n) ?? 0);
  }
  /** The music comes in here, past the blows and not through them. */ score!: GainNode;
  /** Everything but the music. */ private fx = 1; private sfx!: GainNode; setFx(v: number) { this.fx = v; if (this.ctx) this.sfx.gain.value = v; }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  private chain(p: P, gain: number) { const c = this.ctx!, e = this.ear(p), g = c.createGain(), s = c.createStereoPanner(); s.pan.value = e.pan; g.gain.value = gain * e.near; if (e.far > 5) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.max(800, 17000 * Math.exp(-(e.far - 5) / 17)); g.connect(f).connect(s); } else g.connect(s); s.connect(this.dry); return g; }
  private tone(to: AudioNode, f: number, f2: number, g: number, len: number, type: OscillatorType = 'sine', wait = 0) {
    const c = this.ctx!, t = c.currentTime + wait, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  /** Two things meet, and each answers for itself: `by` struck, `on` was struck. */
  clash(p: P, power: number, heavy: boolean, glance: boolean, wood = false, by = 'sword', on = 'sword') {
    const k = Math.min(1, power), own = (id: string) => (/mace/.test(id) ? 'maul' : id === 'axe' ? 'axe' : /spear|lance|bow/.test(id) ? 'haft' : id === 'dagger' ? 'small' : id === 'spathion' ? 'broad' : k > 0.42 ? 'steel2' : 'steel1'), a = own(by), b = own(on);
    if (wood) { this.play(heavy || k > 0.6 ? 'boards' : 'board', p, 0.6 + 1.1 * k, { rate: heavy ? 0.9 : 1, vary: 0.1 }); if (k > 0.35) this.play(a, p, 0.14 + 0.22 * k); return; }
    if (glance) { this.play(a === 'haft' || b === 'haft' ? 'haft' : 'slide', p, 0.4 + 0.7 * k, { vary: 0.1 }); return; }
    this.play(a, p, 0.45 + 1.15 * k); if (b !== a) this.play(b, p, 0.25 + 0.6 * k, { wait: 0.002 }); if (heavy && a !== 'maul' && b !== 'maul') this.play('maul', p, 0.3 * k); if (k > 0.8) this.play('board', p, 0.22, { rate: 0.75 });
  }
  /** Mail chinks, scales rattle, a helmet rings under its padding. */
  armour(p: P, power: number, bell: boolean, mail = Math.random() < 0.5) { this.play(bell ? 'helmet' : mail ? 'mail' : 'plates', p, 0.6 + 1.0 * Math.min(1, power)); if (power > 0.7) this.play('blow', p, 0.55, { rate: 0.9 }); }
  /** What was struck says as much as what struck it: a skull knocks, a shin cracks, a belly is wet. */
  flesh(p: P, power: number, how: boolean | 'stab', part = '') {
    const k = Math.min(1, power); this.play(how === 'stab' ? 'stab' : how ? (k > 0.55 ? 'crush' : 'blow') : k > 0.55 ? 'deep' : 'cut', p, 1.0 + 0.9 * k, { rate: /hand|foot|forearm|neck/i.test(part) ? 1.14 : /belly|pelvis|chest/i.test(part) ? 0.9 : 1, vary: 0.09 });
    if (/head/i.test(part)) this.play('skull', p, 0.25 + 0.5 * k); else if (k > 0.5 && !/belly/i.test(part)) this.play('bone', p, 0.5 * k); if (/belly/i.test(part) && k > 0.5) this.play('stab', p, 0.4 * k, { rate: 0.75 });
  }
  /** A blade going right through a limb. */
  chop(p: P) { this.play('sever', p, 1.9); }
  thud(p: P, g: number) { this.play('fall', p, Math.min(1.2, g), { rate: g > 1.2 ? 0.7 : 1 }); }
  step(p: P) { this.play('step_' + AIRS[this.air].floor, p, 0.17, { vary: 0.12 }); if (Math.random() < 0.3) this.play('mail', p, 0.025, { rate: 1.15, vary: 0.2 }); }
  private may(who: number, gap: number) { const t = this.ctx!.currentTime; if (t - (this.last.get(who) ?? -9) < gap) return false; this.last.set(who, t); return true; }
  /** Each man keeps his own throat for the whole fight. */ readonly throat = new Map<number, number>();
  private pitch(who: number) { return this.throat.get(who) ?? 0.88 + ((who * 47) % 41) / 164; }
  cry(p: P, power: number, who: number) { if (!this.ctx || !this.may(who, 0.7)) return; this.play(power > 0.85 ? 'scream' : 'pain', p, 0.24 + 0.2 * Math.min(1, power), { rate: this.pitch(who), vary: 0.03 }); }
  effort(p: P, who: number, k = 1) { if (!this.ctx || !this.may(who, 0.9)) return; this.play('effort', p, 0.2 * k, { rate: this.pitch(who), vary: 0.04 }); }
  groan(p: P, who: number) { this.play('death', p, 0.4, { rate: this.pitch(who), vary: 0.03 }); }
  gurgle(p: P) { this.play('gurgle', p, 0.6); }
  /** Words, more or less, in his own tongue. */
  shout(p: P, who: number, tongue: Tongue, k = 1) { if (!this.ctx || !this.may(who, 1.5)) return; this.play(tongue, p, 0.42 * k, { rate: this.pitch(who), vary: 0.03 }); }
  /** A line of men going in. */
  roar(ps: P[]) { ps.slice(0, 9).forEach((p, i) => this.play(i % 3 ? 'roar' : 'persian', p, 0.5, { rate: 0.88 + ((i * 29) % 17) / 68, wait: Math.random() * 0.5 })); }
  /** How loud the music is, 0 to 1. */
  tune = 0.6;
  /** A leaf of heavy paper turned over. */
  /** Beads on a counting board: the small sounds of a page being used. */
  private ticked = 0; tick(k: number) {
    const c = this.ctx; if (!c || c.state !== 'running' || c.currentTime - this.ticked < 0.035) return; this.ticked = c.currentTime; const g = c.createGain(); g.gain.value = 0.05 * k; g.connect(this.sfx); setTimeout(() => g.disconnect(), 400);
    this.tone(g, rnd(1500, 1750), 1150, 0.7, 0.035, 'triangle'); this.tone(g, rnd(3300, 3700), 2900, 0.25, 0.018); if (k >= 1) { this.tone(g, 210, 120, 1.6, 0.09, 'triangle'); this.tone(g, 1240, 980, 0.5, 0.05, 'triangle', 0.03); }
  }
  page() { this.play('leaf', { x: 0, y: 0, z: 0 }, 0.3); }
  /** A great breath of fire. */
  blaze(p: P) { this.play('blaze', p, 1.15); }
  cloth(p: P) { this.play('cloth', p, 0.14, { vary: 0.15 }); }
  /** Horn and sinew under strain, the string let go, and an arrow going home. */
  creak(p: P) { this.play('creak', p, 0.22, { vary: 0.1 }); }
  private hoofAt = 0;
  hoof(p: P, hard: number) { if (!this.ctx) return; const now = this.ctx.currentTime; if (now - this.hoofAt < 0.018) return; this.hoofAt = now; this.play('hoof_' + AIRS[this.air].hoof, p, 0.18 + 0.6 * hard, { rate: 1.1 - 0.2 * hard }); if (hard > 0.5 && Math.random() < 0.25) this.play('plates', p, 0.07, { vary: 0.2 }); }
  /** An elephant: a brassy scream over a rumble felt more than heard. */
  trumpet(p: P, k: number) { if (this.ctx && this.may(901, 0.6)) this.play('trumpet', p, 1.0 * k, { rate: 0.8 + 0.2 * k }); }
  /** Tons of flesh or timber hitting the ground. */
  crash(p: P) { this.play('crash', p, 1.3); }
  /** The weather: how hard it rains, and thunder some seconds after its flash. */
  rain(k: number) { if (this.ctx) this.bed('rain', k * 0.42); }
  thunder(near: number, wait: number) { if (!this.ctx) return; const t = this.takes.get('thunder'); if (!t?.length) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = t[near > 0.6 ? 0 : 1 + Math.floor(Math.random() * (t.length - 1))] ?? t[0]; s.playbackRate.value = 0.85 + Math.random() * 0.25; g.gain.value = 0.35 + 0.75 * near; s.connect(g).connect(this.sfx); s.start(c.currentTime + wait); }
  /** Something heavy coming down out of the sky. */
  whistle(p: P, t: number) { this.thud({ ...p, y: 1 }, 0.2); this.play('falling', p, 0.7, { rate: Math.max(0.5, Math.min(2.5, 2 / Math.max(0.4, t))), vary: 0 }); }
  /** A horse's scream: a high broken note that falls and shakes. */
  neigh(p: P, k: number) { if (this.ctx && this.may(900, 0.8)) this.play(k < 0.4 ? 'snort' : 'neigh', p, 0.25 + 0.75 * k); }
  /** A war horn, or two notes rising for the charge. */
  horn(up: boolean) { const p = { x: 0, y: 2, z: 0 }, c = this.ctx; if (!c) return; [0, ...(up ? [0.5] : [])].forEach((d, i) => { const b = this.take('karnay', up && !i ? 1 : 0); if (!b) return; const s = c.createBufferSource(), n = this.chain(p, 1); s.buffer = b; s.playbackRate.value = (up ? [1.78, 2.67] : [1.5])[i]; s.connect(n); s.start(c.currentTime + d); }); }
  splash(p: P) { this.play('splash', { x: p.x, y: 0, z: p.z }, 1.1); }
  twang(p: P) { this.play('twang', p, 0.6); }
  stick(p: P) { this.play('stuck', p, 0.55); }
  drop(p: P) { this.play('steel1', p, 0.3, { rate: 1.1 }); this.play('steel1', p, 0.15, { rate: 1.25, wait: 0.12 }); this.play('plates', p, 0.15); }
  /** Continuous sounds: blades through air, wind and fire, the player's own breath and heart. */
  frame(blades: { p: P; v: number }[], stamina: number, blood: number, t: number) {
    if (!this.ctx) return; const c = this.ctx, now = c.currentTime;
    this.whoosh.forEach((w, i) => { const b = blades[i]; if (!b) { w.g.gain.setTargetAtTime(0, now, 0.03); return; } const e = this.ear(b.p), k = Math.max(0, Math.min(1.3, (b.v - 6) / 14)); w.g.gain.setTargetAtTime(k * k * 0.4 * e.near, now, 0.012); w.f.frequency.setTargetAtTime(260 + b.v * 48, now, 0.015); w.p.pan.setTargetAtTime(e.pan, now, 0.02); });
    const kite = AIRS[this.air].kite; if (kite && !this.dark && now > this.nextKite) { if (this.nextKite) this.play('kite', this.high(), kite * 7, { vary: 0.12 }); this.nextKite = now + rnd(14, 55); }
    const tired = Math.max(0, 0.6 - stamina) / 0.6; if (tired > 0.12 && t > this.inOut) { const out = (this.gasp = !this.gasp); this.play(out ? 'pant' : 'gasp', { x: 0, y: 0, z: 0 }, (out ? 0.16 : 0.10) * (0.3 + tired), { rate: 0.95 + 0.2 * tired, vary: 0.05 }); this.inOut = t + (out ? 0.62 : 0.5) - 0.26 * tired; } else if (t < this.inOut - 2) this.inOut = t;
    if (blood < 0.75 && t > this.beatAt) { const g = c.createGain(); g.gain.value = 0.75 * (0.85 - blood); g.connect(this.sfx); this.tone(g, 62, 38, 1, 0.13); this.tone(g, 54, 34, 0.7, 0.13, 'sine', 0.17); this.beatAt = t + 0.5 + 0.35 * blood; }
  }
  private nextKite = 0; /** Somewhere far up. */ private high: () => P = () => ({ x: rnd(-11, 11), y: 9, z: rnd(-11, 11) });
  hush() { if (!this.ctx) return; this.field(0, 0); this.rain(0); const n = this.ctx.currentTime; for (const w of this.whoosh) w.g.gain.setTargetAtTime(0, n, 0.03); }
}
