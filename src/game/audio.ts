// Plays the sounds the foundry makes: which take, how far off, through what air, and how many at once.
import { BANK, making, type Ground } from './foundry';
type P = { x: number; y: number; z: number };
type Air = 'yard' | 'temple' | 'vault' | 'dream' | 'plain' | 'town' | 'passage' | 'bridge' | 'garden' | 'valley' | 'shore' | 'mill' | 'strait';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
interface Look { wet: number; len: number; dull: number; wind: number; fire: number; floor: Ground; hoof: 'earth' | 'stone' | 'wood'; beds?: [string, number][] }
const AIRS: Record<Air, Look> = {
  yard: { wet: 0.16, len: 0.7, dull: 2600, wind: 0.05, fire: 0, floor: 'earth', hoof: 'earth', beds: [['birds', 0.10]] }, temple: { wet: 0.06, len: 0.9, dull: 1800, wind: 0.26, fire: 0.5, floor: 'snow', hoof: 'earth' },
  vault: { wet: 0.4, len: 3.4, dull: 2300, wind: 0.035, fire: 0.22, floor: 'stone', hoof: 'stone' }, plain: { wet: 0.03, len: 0.8, dull: 1800, wind: 0.15, fire: 0, floor: 'sand', hoof: 'earth', beds: [['kite', 0.05]] },
  valley: { wet: 0.10, len: 2.4, dull: 1500, wind: 0.13, fire: 0, floor: 'grass', hoof: 'earth', beds: [['birds', 0.08], ['kite', 0.05]] }, shore: { wet: 0.04, len: 0.9, dull: 1900, wind: 0.09, fire: 0, floor: 'mud', hoof: 'earth', beds: [['river', 0.08], ['birds', 0.05]] },
  strait: { wet: 0.05, len: 1.0, dull: 1900, wind: 0.13, fire: 0, floor: 'sand', hoof: 'earth', beds: [['river', 0.13], ['kite', 0.03]] },
  mill: { wet: 0.14, len: 0.9, dull: 2400, wind: 0.05, fire: 0.3, floor: 'earth', hoof: 'earth', beds: [['night', 0.10], ['river', 0.14]] }, town: { wet: 0.12, len: 0.9, dull: 2200, wind: 0.10, fire: 1, floor: 'earth', hoof: 'stone' },
  passage: { wet: 0.3, len: 2.2, dull: 2000, wind: 0.13, fire: 0.1, floor: 'stone', hoof: 'stone' }, bridge: { wet: 0.06, len: 0.8, dull: 2200, wind: 0.17, fire: 0.05, floor: 'wood', hoof: 'wood', beds: [['river', 0.30]] },
  garden: { wet: 0.12, len: 0.8, dull: 2800, wind: 0.03, fire: 0.05, floor: 'stone', hoof: 'stone', beds: [['birds', 0.16], ['river', 0.03]] }, dream: { wet: 0.5, len: 3, dull: 3000, wind: 0, fire: 0, floor: 'stone', hoof: 'stone' },
};
export type Tongue = 'persian' | 'roman' | 'arab';
export class Sound {
  ctx: AudioContext | null = null; out!: GainNode; private dry!: GainNode; private room!: ConvolverNode; private wet!: GainNode; noise!: AudioBuffer; volume = 0.8; private air: Air = 'yard';
  private whoosh: { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }[] = []; private breath!: { g: GainNode; f: BiquadFilterNode }; private echo!: GainNode; private beds = new Map<string, { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode; to: number }>(); private takes = new Map<string, AudioBuffer[]>(); private used = new Map<string, number>(); private live = 0; dark = false; private beatAt = 0; private last = new Map<number, number>();
  ear: (p: P) => { pan: number; near: number; far: number } = () => ({ pan: 0, near: 1, far: 1 });
  onStart: () => void = () => {};

  /** Make the bank ready, a little at a time, while the player reads the title. */
  async forge() {
    const rest = () => new Promise<void>((n) => setTimeout(n, 0)); let t = performance.now(); for (const [name, [n]] of Object.entries(BANK)) { const l: AudioBuffer[] = []; for (let k = 0; k < n; k++) { const g = making(name, k); for (;;) { const s = g.next(); if (performance.now() - t > 6) { await rest(); t = performance.now(); } if (!s.done) continue; const q = s.value, b = new AudioBuffer({ length: q.l.length, numberOfChannels: q.r ? 2 : 1, sampleRate: 44100 }); b.copyToChannel(q.l as Float32Array<ArrayBuffer>, 0); if (q.r) b.copyToChannel(q.r as Float32Array<ArrayBuffer>, 1); l.push(b); break; } this.takes.set(name, l); } }
    if (this.ctx) this.enter(this.air);
  }
  /** One take of a sound, somewhere. Far things are quieter, duller, later, and more echo than blow. */
  play(name: string, p: P, gain: number, o: { rate?: number; wait?: number; vary?: number } = {}) {
    const c = this.ctx, l = this.takes.get(name); if (!c || !l?.length) return; const e = this.ear(p), g0 = gain * e.near; if (g0 < 0.004 || (this.live > 36 && g0 < 0.12) || this.live > 60) return; const was = this.used.get(name) ?? 0, k = l.length > 1 ? (was + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length : 0; this.used.set(name, k);
    const s = c.createBufferSource(), g = c.createGain(), n = c.createStereoPanner(), v = o.vary ?? 0.06; s.buffer = l[k]; s.playbackRate.value = (o.rate ?? 1) * rnd(1 - v, 1 + v); g.gain.value = g0; n.pan.value = e.pan; s.connect(g); let out: AudioNode = g; if (e.far > 5) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.max(700, 17000 * Math.exp(-(e.far - 5) / 17)); g.connect(f); out = f; } out.connect(n); n.connect(this.dry);
    if (e.far > 9) { const w = c.createGain(); w.gain.value = Math.min(1.5, (e.far - 9) / 20); n.connect(w).connect(this.echo); } this.live++; s.onended = () => { this.live--; n.disconnect(); }; s.start(c.currentTime + (o.wait ?? 0) + (e.far > 8 ? e.far / 340 : 0));
  }
  private bed(name: string, to: number, cut = 18000) { const c = this.ctx!; let b = this.beds.get(name); if (!b) { const l = this.takes.get(name); if (!l || to <= 0) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = l[0]; s.loop = true; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; s.connect(f).connect(g).connect(this.sfx); s.start(0, Math.random() * l[0].duration); b = { g, f, s, to: -1 }; this.beds.set(name, b); } if (Math.abs(b.to - to) > 0.002) { b.to = to; b.g.gain.setTargetAtTime(to, c.currentTime, 0.7); } b.f.frequency.setTargetAtTime(cut, c.currentTime, 0.5); }
  take(name: string, k: number) { const l = this.takes.get(name); return l?.length ? l[k % l.length] : null; }
  /** The noise of an army: how hard it is fighting around you, 0 to 1, and how much of it is on the move. */
  field(fury: number, march: number, near = 1) { if (!this.ctx) return; this.bed('host', fury * 0.55, 1200 + 9000 * near * fury); this.bed('tramp', march * 0.34, 700 + 3500 * near); }
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16;
    this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(comp).connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = this.fx; this.sfx.connect(this.out); this.dry = c.createGain(); this.dry.connect(this.sfx); this.room = c.createConvolver(); this.wet = c.createGain(); this.echo = c.createGain(); this.dry.connect(this.room).connect(this.wet).connect(this.sfx); this.echo.connect(this.room);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g); s.start(); return { f: b, g }; };
    for (let i = 0; i < 4; i++) { const l = loop('bandpass', 500, 1.1), p = c.createStereoPanner(); l.g.connect(p).connect(this.dry); this.whoosh.push({ ...l, p }); }
    this.breath = loop('bandpass', 900, 0.8); this.breath.g.connect(this.dry); this.enter(this.air); this.onStart();
  }
  /** Each place answers a blow in its own way: mud walls, snow, or a hall forty metres deep. */
  enter(a: Air, dark = this.dark) {
    this.air = a; this.dark = dark; if (!this.ctx) return; const c = this.ctx, o = AIRS[a], n = Math.floor(c.sampleRate * o.len), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; const k = 1 - Math.exp((-6.283 * o.dull) / c.sampleRate); for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * k * (1 - 0.7 * t); d[i] = lp * Math.exp(-5.2 * t) * (i < 400 ? i / 400 : 1); } for (let e = 0; e < 5; e++) d[Math.floor(rnd(0.008, 0.06) * c.sampleRate)] += rnd(-0.6, 0.6); }
    this.room.buffer = b; this.wet.gain.value = o.wet; const want = new Map<string, number>([['wind', o.wind * 1.6], ['fire', o.fire * 0.42], ...(o.beds ?? []).map(([n, g]) => [this.dark && n === 'birds' ? 'night' : n, g * 1.6] as [string, number])]); for (const n of new Set([...this.beds.keys(), ...want.keys()])) this.bed(n, want.get(n) ?? 0);
  }
  /** Everything but the music. */ private fx = 1; private sfx!: GainNode; setFx(v: number) { this.fx = v; if (this.ctx) this.sfx.gain.value = v; }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  private chain(p: P, gain: number) { const c = this.ctx!, e = this.ear(p), g = c.createGain(), s = c.createStereoPanner(); s.pan.value = e.pan; g.gain.value = gain * e.near; if (e.far > 5) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.max(800, 17000 * Math.exp(-(e.far - 5) / 17)); g.connect(f).connect(s); } else g.connect(s); s.connect(this.dry); return g; }
  private burst(to: AudioNode, type: BiquadFilterType, f: number, q: number, g: number, len: number, wait = 0, f2 = f) {
    const c = this.ctx!, t = c.currentTime + wait, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(), a = c.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + len); b.Q.value = q;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(b).connect(a).connect(to); s.start(t, Math.random() * 1.5, len + 0.05);
  }
  private tone(to: AudioNode, f: number, f2: number, g: number, len: number, type: OscillatorType = 'sine', wait = 0) {
    const c = this.ctx!, t = c.currentTime + wait, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  clash(p: P, power: number, heavy: boolean, glance: boolean, wood = false) {
    const k = Math.min(1, power); if (wood) { this.play(heavy || k > 0.6 ? 'boards' : 'board', p, 0.35 + 0.65 * k, { rate: heavy ? 0.9 : 1 }); if (k > 0.75) this.play('steel1', p, 0.12); return; }
    if (glance) { this.play('slide', p, 0.25 + 0.45 * k); return; } if (heavy) { this.play('maul', p, 0.35 + 0.65 * k); this.play('steel1', p, 0.2 + 0.2 * k, { rate: 0.85 }); } else this.play(k > 0.42 ? 'steel2' : 'steel1', p, 0.25 + 0.75 * k); if (k > 0.8) this.play('board', p, 0.22, { rate: 0.75 });
  }
  /** Mail chinks, scales rattle, a helmet rings under its padding. */
  armour(p: P, power: number, bell: boolean, mail = Math.random() < 0.5) { this.play(bell ? 'helmet' : mail ? 'mail' : 'plates', p, 0.35 + 0.65 * Math.min(1, power)); if (power > 0.7) this.play('blow', p, 0.35, { rate: 0.9 }); }
  flesh(p: P, power: number, blunt: boolean) { const k = Math.min(1, power); this.play(blunt ? (k > 0.55 ? 'crush' : 'blow') : k > 0.55 ? 'deep' : 'cut', p, 0.6 + 0.6 * k); }
  /** A blade going right through a limb. */
  chop(p: P) { this.play('sever', p, 1.35); }
  thud(p: P, g: number) { this.play('fall', p, Math.min(1.2, g), { rate: g > 1.2 ? 0.7 : 1 }); }
  step(p: P) { this.play('step_' + AIRS[this.air].floor, p, 0.17, { vary: 0.12 }); if (Math.random() < 0.3) this.play('mail', p, 0.025, { rate: 1.15, vary: 0.2 }); }
  private may(who: number, gap: number) { const t = this.ctx!.currentTime; if (t - (this.last.get(who) ?? -9) < gap) return false; this.last.set(who, t); return true; }
  /** Each man keeps his own throat for the whole fight. */ readonly throat = new Map<number, number>();
  private pitch(who: number) { return this.throat.get(who) ?? 0.88 + ((who * 47) % 41) / 164; }
  cry(p: P, power: number, who: number) { if (!this.ctx || !this.may(who, 0.7)) return; this.play(power > 0.85 ? 'scream' : 'pain', p, 0.32 + 0.3 * Math.min(1, power), { rate: this.pitch(who), vary: 0.03 }); }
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
  page() { if (!this.ctx) return; const n = this.chain({ x: 0, y: 0, z: 0 }, 0.4); this.burst(n, 'bandpass', 900, 0.7, 0.35, 0.28, 0, 3600); this.burst(n, 'highpass', 3200, 0.8, 0.2, 0.09, 0.24); }
  /** A great breath of fire. */
  blaze(p: P) { if (!this.ctx) return; const n = this.chain(p, 1.1); this.burst(n, 'lowpass', 90, 1, 1.4, 1.1, 0, 420); this.burst(n, 'bandpass', 500, 0.7, 0.9, 1.3, 0.04, 2400); for (let k = 0; k < 9; k++) this.burst(n, 'highpass', 2600, 1, rnd(0.1, 0.35), 0.03, rnd(0.2, 1.3)); }
  cloth(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.12); this.burst(n, 'bandpass', 1900, 0.8, 0.5, 0.16, 0, 900); }
  /** Horn and sinew under strain, the string let go, and an arrow going home. */
  creak(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.16); for (let k = 0; k < 9; k++) this.burst(n, 'bandpass', rnd(420, 900), 14, rnd(0.3, 0.9), 0.05, 0.1 + k * rnd(0.05, 0.085)); }
  private hoofAt = 0;
  hoof(p: P, hard: number) { if (!this.ctx) return; const now = this.ctx.currentTime; if (now - this.hoofAt < 0.018) return; this.hoofAt = now; this.play('hoof_' + AIRS[this.air].hoof, p, 0.18 + 0.6 * hard, { rate: 1.1 - 0.2 * hard }); if (hard > 0.5 && Math.random() < 0.25) this.play('plates', p, 0.07, { vary: 0.2 }); }
  /** An elephant: a brassy scream over a rumble felt more than heard. */
  trumpet(p: P, k: number) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = this.chain(p, 1.1 * k), len = 1.1 + 0.9 * k, a = c.createGain(), sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 4); sh.curve = cv;
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.42, t + 0.07); a.gain.setValueAtTime(0.42, t + len * 0.6); a.gain.exponentialRampToValueAtTime(0.0005, t + len); for (const [m, g] of [[1, 0.5], [1.503, 0.3], [2.01, 0.2]]) { const o = c.createOscillator(), h = c.createGain(), f = rnd(330, 390) * m; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.55, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.16); o.frequency.linearRampToValueAtTime(f * 1.32, t + len * 0.55); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + len); h.gain.value = g; o.connect(h).connect(sh); o.start(t); o.stop(t + len + 0.05); }
    for (const [f, q, g] of [[900, 2.2, 1], [1900, 3, 0.8], [3300, 3, 0.4]]) { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; h.gain.value = g; sh.connect(b).connect(h).connect(a); } a.connect(n); this.burst(n, 'bandpass', 2100, 0.8, 0.22, len, 0, 1200); this.tone(n, 46, 34, 0.8, len + 0.4);
  }
  /** Tons of flesh or timber hitting the ground. */
  crash(p: P) { if (!this.ctx) return; const n = this.chain(p, 1.2); this.tone(n, 58, 24, 1.2, 0.7); this.burst(n, 'lowpass', 160, 0.7, 1.4, 0.8); this.burst(n, 'lowpass', 900, 0.7, 0.6, 0.35); for (let k = 0; k < 9; k++) { this.burst(n, 'bandpass', rnd(300, 1500), 3, rnd(0.2, 0.6), 0.07, rnd(0.02, 0.6)); } }
  /** Something heavy coming down out of the sky. */
  whistle(p: P, t: number) { if (!this.ctx) return; const c = this.ctx, at = c.currentTime, n = this.chain(p, 0.4), o = c.createOscillator(), a = c.createGain(); this.thud({ ...p, y: 1 }, 0.2); o.type = 'sine'; o.frequency.setValueAtTime(1250, at + t * 0.35); o.frequency.exponentialRampToValueAtTime(420, at + t); a.gain.setValueAtTime(0.0001, at); a.gain.setValueAtTime(0.0002, at + t * 0.35); a.gain.exponentialRampToValueAtTime(0.16, at + t * 0.95); a.gain.linearRampToValueAtTime(0, at + t); o.connect(a).connect(n); o.start(at); o.stop(at + t + 0.05); this.burst(n, 'bandpass', 900, 1, 0.14, t * 0.6, t * 0.4, 300); }
  /** A horse's scream: a high broken note that falls and shakes. */
  neigh(p: P, k: number) {
    if (!this.ctx || !this.may(900, 0.8)) return; const c = this.ctx, t = c.currentTime, n = this.chain(p, 1.9 * k), o = c.createOscillator(), a = c.createGain(), v = c.createOscillator(), vg = c.createGain(), len = rnd(0.9, 1.4), f0 = rnd(850, 1050); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 0.6, t); o.frequency.linearRampToValueAtTime(f0, t + 0.12); o.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + len); v.frequency.setValueAtTime(15, t); v.frequency.linearRampToValueAtTime(9, t + len); vg.gain.value = f0 * 0.09; v.connect(vg).connect(o.frequency);
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.5, t + 0.08); a.gain.setValueAtTime(0.45, t + len * 0.5); a.gain.exponentialRampToValueAtTime(0.0005, t + len); for (const [f, q, g] of [[1100, 3, 1], [2300, 4, 0.7], [3600, 5, 0.35]]) { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; h.gain.value = g; o.connect(b).connect(h).connect(a); } a.connect(n); o.start(t); v.start(t); o.stop(t + len + 0.05); v.stop(t + len + 0.05); this.burst(n, 'bandpass', 1800, 1, 0.12, len, 0, 900);
  }
  /** A war horn, or two notes rising for the charge. */
  horn(up: boolean) { const p = { x: 0, y: 2, z: 0 }, c = this.ctx; if (!c) return; [0, ...(up ? [0.5] : [])].forEach((d, i) => { const b = this.take('karnay', up && !i ? 1 : 0); if (!b) return; const s = c.createBufferSource(), n = this.chain(p, 1); s.buffer = b; s.playbackRate.value = (up ? [1.78, 2.67] : [1.5])[i]; s.connect(n); s.start(c.currentTime + d); }); }
  splash(p: P) { if (!this.ctx) return; const n = this.chain({ x: p.x, y: 0, z: p.z }, 0.9); this.burst(n, 'lowpass', 300, 0.7, 1.2, 0.35, 0, 1600); this.burst(n, 'bandpass', 1400, 0.6, 0.6, 1.1, 0.06, 500); for (let k = 0; k < 8; k++) this.tone(n, rnd(300, 700), rnd(700, 1300), 0.12, 0.06, 'sine', 0.25 + Math.random() * 0.7); }
  twang(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.55), f = rnd(135, 160); this.tone(n, f, f * 0.93, 0.7, 0.22, 'triangle'); this.tone(n, f * 2.02, f * 1.9, 0.3, 0.12, 'sawtooth'); this.burst(n, 'bandpass', 1500, 1.2, 0.7, 0.05); this.burst(n, 'highpass', 3000, 0.7, 0.25, 0.22, 0.02, 1200); }
  stick(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.5); this.tone(n, 230, 110, 0.7, 0.07, 'triangle'); this.burst(n, 'lowpass', 1400, 0.8, 0.8, 0.04); this.tone(n, 64, 58, 0.3, 0.3, 'sawtooth'); }
  drop(p: P) { this.play('steel1', p, 0.3, { rate: 1.1 }); this.play('steel1', p, 0.15, { rate: 1.25, wait: 0.12 }); this.play('plates', p, 0.15); }
  /** Continuous sounds: blades through air, wind and fire, the player's own breath and heart. */
  frame(blades: { p: P; v: number }[], stamina: number, blood: number, t: number) {
    if (!this.ctx) return; const c = this.ctx, now = c.currentTime;
    this.whoosh.forEach((w, i) => { const b = blades[i]; if (!b) { w.g.gain.setTargetAtTime(0, now, 0.03); return; } const e = this.ear(b.p), k = Math.max(0, Math.min(1.3, (b.v - 6) / 14)); w.g.gain.setTargetAtTime(k * k * 0.4 * e.near, now, 0.012); w.f.frequency.setTargetAtTime(260 + b.v * 48, now, 0.015); w.p.pan.setTargetAtTime(e.pan, now, 0.02); });
    const tired = Math.max(0, 0.6 - stamina) / 0.6, r = Math.sin(t * (2.6 + 3.4 * tired)); this.breath.g.gain.setTargetAtTime(tired * tired * 0.13 * Math.max(0, r) + tired * tired * 0.07 * Math.max(0, -r), now, 0.06); this.breath.f.frequency.setTargetAtTime(r > 0 ? 1100 : 620, now, 0.05);
    if (blood < 0.75 && t > this.beatAt) { const g = c.createGain(); g.gain.value = 0.75 * (0.85 - blood); g.connect(this.sfx); this.tone(g, 62, 38, 1, 0.13); this.tone(g, 54, 34, 0.7, 0.13, 'sine', 0.17); this.beatAt = t + 0.5 + 0.35 * blood; }
  }
  hush() { if (!this.ctx) return; this.field(0, 0); const n = this.ctx.currentTime; for (const w of this.whoosh) w.g.gain.setTargetAtTime(0, n, 0.03); this.breath.g.gain.setTargetAtTime(0, n, 0.05); }
}
