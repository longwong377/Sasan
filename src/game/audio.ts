// All sound is synthesised here, so there is nothing to license.
type P = { x: number; y: number; z: number };
type Air = 'yard' | 'temple' | 'vault' | 'dream' | 'plain' | 'town' | 'passage' | 'bridge' | 'garden' | 'valley' | 'shore' | 'mill';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Mouth shapes as resonances (Hz). */
const VOWELS = { a: [760, 1180, 2600], o: [470, 830, 2400], e: [520, 1700, 2500], u: [330, 720, 2250] };
const AIRS: Record<Air, { wet: number; len: number; dull: number; wind: number; tone: number; fire: number }> = {
  yard: { wet: 0.16, len: 0.7, dull: 2600, wind: 0.03, tone: 260, fire: 0 }, temple: { wet: 0.06, len: 0.9, dull: 1800, wind: 0.075, tone: 420, fire: 0.5 },
  vault: { wet: 0.4, len: 3.4, dull: 2300, wind: 0.018, tone: 180, fire: 0.16 }, plain: { wet: 0.03, len: 0.8, dull: 1800, wind: 0.05, tone: 330, fire: 0 }, valley: { wet: 0.10, len: 2.4, dull: 1500, wind: 0.045, tone: 460, fire: 0 }, shore: { wet: 0.04, len: 0.9, dull: 1900, wind: 0.055, tone: 420, fire: 0 }, mill: { wet: 0.14, len: 0.9, dull: 2400, wind: 0.03, tone: 300, fire: 0.3 }, town: { wet: 0.12, len: 0.9, dull: 2200, wind: 0.05, tone: 210, fire: 1 }, passage: { wet: 0.3, len: 2.2, dull: 2000, wind: 0.05, tone: 380, fire: 0.1 }, bridge: { wet: 0.06, len: 0.8, dull: 2200, wind: 0.085, tone: 520, fire: 0.05 }, garden: { wet: 0.12, len: 0.8, dull: 2800, wind: 0.02, tone: 420, fire: 0.05 },
  dream: { wet: 0.5, len: 3, dull: 3000, wind: 0, tone: 200, fire: 0 },
};
export class Sound {
  ctx: AudioContext | null = null; out!: GainNode; private dry!: GainNode; private room!: ConvolverNode; private wet!: GainNode; noise!: AudioBuffer; volume = 0.8; private air: Air = 'yard';
  private whoosh: { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }[] = []; private breath!: { g: GainNode; f: BiquadFilterNode }; private wind!: { g: GainNode; f: BiquadFilterNode }; private beatAt = 0; private popAt = 0; private last = new Map<number, number>();
  ear: (p: P) => { pan: number; near: number } = () => ({ pan: 0, near: 1 });
  onStart: () => void = () => {};

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16;
    this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(comp).connect(c.destination); this.dry = c.createGain(); this.dry.connect(this.out); this.room = c.createConvolver(); this.wet = c.createGain(); this.dry.connect(this.room).connect(this.wet).connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g); s.start(); return { f: b, g }; };
    for (let i = 0; i < 4; i++) { const l = loop('bandpass', 500, 1.1), p = c.createStereoPanner(); l.g.connect(p).connect(this.dry); this.whoosh.push({ ...l, p }); }
    this.breath = loop('bandpass', 900, 0.8); this.breath.g.connect(this.dry); this.wind = loop('lowpass', 240, 0.4); this.wind.g.connect(this.out); this.enter(this.air); this.onStart();
  }
  /** Each place answers a blow in its own way: mud walls, snow, or a hall forty metres deep. */
  enter(a: Air) {
    this.air = a; if (!this.ctx) return; const c = this.ctx, o = AIRS[a], n = Math.floor(c.sampleRate * o.len), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; const k = 1 - Math.exp((-6.283 * o.dull) / c.sampleRate); for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * k * (1 - 0.7 * t); d[i] = lp * Math.exp(-5.2 * t) * (i < 400 ? i / 400 : 1); } for (let e = 0; e < 5; e++) d[Math.floor(rnd(0.008, 0.06) * c.sampleRate)] += rnd(-0.6, 0.6); }
    this.room.buffer = b; this.wet.gain.value = o.wet; this.wind.g.gain.setTargetAtTime(o.wind, c.currentTime, 1); this.wind.f.frequency.value = o.tone;
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  private chain(p: P, gain: number) { const c = this.ctx!, e = this.ear(p), g = c.createGain(), s = c.createStereoPanner(); s.pan.value = e.pan; g.gain.value = gain * e.near; g.connect(s).connect(this.dry); return g; }
  private burst(to: AudioNode, type: BiquadFilterType, f: number, q: number, g: number, len: number, wait = 0, f2 = f) {
    const c = this.ctx!, t = c.currentTime + wait, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(), a = c.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + len); b.Q.value = q;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(b).connect(a).connect(to); s.start(t, Math.random() * 1.5, len + 0.05);
  }
  private tone(to: AudioNode, f: number, f2: number, g: number, len: number, type: OscillatorType = 'sine', wait = 0) {
    const c = this.ctx!, t = c.currentTime + wait, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  /** Iron into painted boards. */
  private boards(p: P, power: number, heavy: boolean) { const n = this.chain(p, 0.18 + 0.4 * Math.min(1, power)), f = (heavy ? 118 : 165) * rnd(0.88, 1.15); [1, 1.59, 2.14, 2.92].forEach((m, i) => this.tone(n, f * m, f * m * 0.8, 0.9 / (1 + i * 0.8), 0.13 / (1 + i * 0.35), i ? 'triangle' : 'sine')); this.burst(n, 'lowpass', 900, 0.8, 1, 0.07); this.burst(n, 'bandpass', 2100, 2, 0.4, 0.03); if (power > 0.6) this.crack(n); }
  clash(p: P, power: number, heavy: boolean, glance: boolean, wood = false) {
    if (!this.ctx) return; if (wood) { this.boards(p, power, heavy); return; } const n = this.chain(p, 0.2 + 0.8 * Math.min(1, power)), base = (heavy ? 470 : 860) * rnd(0.85, 1.2);
    // Struck bars ring at uneven multiples, which is what makes steel sound like steel.
    [1, 2.76, 5.4, 8.93, 1.52, 4.1].forEach((m, i) => this.tone(n, base * m, base * m * 0.997, 0.34 / (1 + i * 0.7), (glance ? 0.6 : 0.26) + rnd(0, 0.5) / (1 + i)));
    this.burst(n, 'highpass', 2600, 0.5, 0.75, 0.035); if (glance) this.burst(n, 'bandpass', 5200, 2.5, 0.5, 0.24, 0.01, 2600); else this.burst(n, 'bandpass', 1100, 1, 0.5, 0.05); if (heavy) this.tone(n, 130, 60, 0.6, 0.12);
  }
  /** Mail chinks, scales rattle, a helmet rings like a bell. */
  armour(p: P, power: number, bell: boolean) {
    if (!this.ctx) return; const n = this.chain(p, bell ? 0.2 + 0.5 * power : 0.35 + 0.8 * power);
    if (bell) { const f = rnd(640, 820); [1, 1.51, 2.32, 3.7].forEach((m, i) => this.tone(n, f * m, f * m * 0.99, 0.4 / (1 + i), 0.5 / (1 + i * 0.6))); this.tone(n, 210, 90, 0.8, 0.09, 'triangle'); this.burst(n, 'highpass', 2200, 0.7, 0.6, 0.03); }
    else { for (let k = 0; k < 7; k++) { const w = k * rnd(0.006, 0.02), f = rnd(2300, 5200); this.tone(n, f, f * 0.98, 0.16 * (1 - k / 9), rnd(0.03, 0.09), 'sine', w); this.burst(n, 'bandpass', f * 0.8, 4, 0.3 * (1 - k / 9), 0.03, w); } this.tone(n, 170, 70, 0.6, 0.1, 'triangle'); }
  }
  flesh(p: P, power: number, blunt: boolean) {
    if (!this.ctx) return; const n = this.chain(p, 0.35 + 0.6 * Math.min(1, power)); this.tone(n, blunt ? 120 : 165, 42, 0.95, 0.16); this.burst(n, 'lowpass', blunt ? 420 : 1300, 0.7, 0.85, blunt ? 0.12 : 0.09);
    if (!blunt) this.burst(n, 'bandpass', 2300, 1.4, 0.26, 0.13); if (power > 0.6) { this.crack(n); this.burst(n, 'lowpass', 700, 1, 0.5, 0.22); this.wetness(n, 0.35); }
  }
  private crack(n: AudioNode) { for (let k = 0; k < 3; k++) this.burst(n, 'bandpass', rnd(1100, 2300), 5, 1.1 - k * 0.3, 0.02, k * rnd(0.004, 0.02)); this.tone(n, 340, 120, 0.4, 0.05, 'triangle'); }
  private wetness(n: AudioNode, len: number) { for (let k = 0; k < 6; k++) this.burst(n, 'bandpass', rnd(300, 1100), 6, rnd(0.2, 0.5), rnd(0.03, 0.07), 0.05 + rnd(0, len), rnd(200, 700)); }
  /** A blade going right through a limb. */
  chop(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.95); this.burst(n, 'lowpass', 1500, 0.8, 1, 0.1, 0, 300); this.tone(n, 190, 38, 1, 0.22); this.crack(n); this.wetness(n, 0.6); }
  thud(p: P, g: number) { if (!this.ctx) return; const n = this.chain(p, g); this.tone(n, 90, 34, 1, 0.2); this.burst(n, 'lowpass', 300, 0.6, 0.8, 0.18); if (g > 0.6) for (let k = 0; k < 5; k++) this.burst(n, 'bandpass', rnd(2400, 4800), 5, 0.16, 0.05, rnd(0, 0.18)); }
  step(p: P) {
    if (!this.ctx) return; const n = this.chain(p, 0.13); if (this.air === 'temple') { for (let k = 0; k < 5; k++) this.burst(n, 'bandpass', rnd(900, 2300), 1.6, 0.5, 0.045, k * 0.02); return; }
    this.burst(n, 'lowpass', rnd(480, 780), 0.7, 0.8, 0.07); this.burst(n, 'highpass', 3200, 0.5, 0.1, 0.05); if (Math.random() < 0.5) this.burst(n, 'bandpass', rnd(3500, 6000), 6, 0.12, 0.04, 0.02);
  }
  /** A human voice: a buzzing throat behind three mouth resonances. */
  private voice(to: AudioNode, base: number, contour: number[], len: number, vowel: keyof typeof VOWELS, rough: number, g: number) {
    const c = this.ctx!, t = c.currentTime + 0.01, o = c.createOscillator(), sum = c.createGain(), env = c.createGain(); o.type = 'sawtooth'; contour.forEach((k, i) => (i ? o.frequency.linearRampToValueAtTime(base * k, t + (len * i) / (contour.length - 1)) : o.frequency.setValueAtTime(base * k, t)));
    const wob = c.createOscillator(), wg = c.createGain(); wob.frequency.value = rnd(22, 34); wg.gain.value = base * 0.05 * rough; wob.connect(wg).connect(o.frequency); const s = c.createBufferSource(); s.buffer = this.noise; const ng = c.createGain(); ng.gain.value = 0.35 * rough; s.connect(ng).connect(sum); o.connect(sum);
    VOWELS[vowel].forEach((f, i) => { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * rnd(0.94, 1.06); b.Q.value = 6 + i * 2; a.gain.value = [1, 0.7, 0.35][i] * 3; sum.connect(b).connect(a).connect(env); });
    env.gain.setValueAtTime(0.0005, t); env.gain.exponentialRampToValueAtTime(g, t + Math.min(0.05, len * 0.2)); env.gain.setValueAtTime(g * 0.85, t + len * 0.55); env.gain.exponentialRampToValueAtTime(0.0005, t + len); env.connect(to); for (const n of [o, wob]) { n.start(t); n.stop(t + len + 0.05); } s.start(t, Math.random(), len + 0.05);
  }
  private may(who: number, gap: number) { const t = this.ctx!.currentTime; if (t - (this.last.get(who) ?? -9) < gap) return false; this.last.set(who, t); return true; }
  private pitch(who: number) { return 118 + ((who * 47) % 41); }
  cry(p: P, power: number, who: number) { if (!this.ctx || !this.may(who, 0.7)) return; const n = this.chain(p, 0.6 + 0.6 * Math.min(1, power)), b = this.pitch(who); if (power > 0.9) this.voice(n, b, [1.5, 2.5, 2.3, 1.7, 1.2], rnd(0.75, 1.1), 'a', 1, 0.6); else this.voice(n, b, [1.3, 1.9, 1.2], rnd(0.3, 0.45), Math.random() < 0.5 ? 'a' : 'e', 0.7, 0.5); }
  effort(p: P, who: number, k = 1) { if (!this.ctx || !this.may(who, 0.9)) return; this.voice(this.chain(p, 0.2 * k), this.pitch(who), [1.25, 1.4, 0.95], rnd(0.13, 0.22), Math.random() < 0.6 ? 'u' : 'o', 0.9, 0.5); }
  groan(p: P, who: number) { if (!this.ctx) return; const n = this.chain(p, 0.35); this.voice(n, this.pitch(who), [1.3, 1.1, 0.8, 0.62], rnd(1.1, 1.7), 'o', 1, 0.45); }
  gurgle(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.6); for (let k = 0; k < 16; k++) this.burst(n, 'bandpass', rnd(260, 820), 9, rnd(0.2, 0.7), 0.05, k * rnd(0.05, 0.09)); }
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
  /** A hoof: a hollow knock, a thump, and at speed the spray of what it throws up. */
  hoof(p: P, hard: number) { if (!this.ctx) return; const now = this.ctx.currentTime; if (now - this.hoofAt < 0.022) return; this.hoofAt = now; const n = this.chain(p, 0.16 + 0.55 * hard), soft = !['yard', 'vault', 'town', 'passage', 'bridge'].includes(this.air), f = rnd(130, 175); this.tone(n, f, f * 0.45, 0.9, 0.09, 'triangle'); this.burst(n, 'lowpass', soft ? 420 : 900, 0.8, 0.7, 0.07); if (!soft) this.tone(n, rnd(760, 1000), 480, 0.35, 0.035); if (hard > 0.35) this.burst(n, 'bandpass', 1500, 0.7, 0.16 * hard, 0.14, 0.02); }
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
  horn(up: boolean) { if (!this.ctx) return; const p = { x: 0, y: 2, z: 0 }, c = this.ctx; [0, ...(up ? [0.55] : [])].forEach((d, i) => { const n = this.chain(p, 2), t = c.currentTime + d, len = up && !i ? 0.6 : 1.7, f = (up ? [196, 294] : [165])[i]; for (const [h, g] of [[1, 0.5], [2, 0.34], [3, 0.24], [4, 0.13], [5, 0.08]]) { const o = c.createOscillator(), a = c.createGain(); o.type = h === 1 ? 'sawtooth' : 'sine'; o.frequency.setValueAtTime(f * h * 0.94, t); o.frequency.linearRampToValueAtTime(f * h, t + 0.12); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g * 0.3, t + 0.12); a.gain.setValueAtTime(g * 0.3, t + len * 0.7); a.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(a).connect(n); o.start(t); o.stop(t + len + 0.05); } }); }
  splash(p: P) { if (!this.ctx) return; const n = this.chain({ x: p.x, y: 0, z: p.z }, 0.9); this.burst(n, 'lowpass', 300, 0.7, 1.2, 0.35, 0, 1600); this.burst(n, 'bandpass', 1400, 0.6, 0.6, 1.1, 0.06, 500); for (let k = 0; k < 8; k++) this.tone(n, rnd(300, 700), rnd(700, 1300), 0.12, 0.06, 'sine', 0.25 + Math.random() * 0.7); }
  twang(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.55), f = rnd(135, 160); this.tone(n, f, f * 0.93, 0.7, 0.22, 'triangle'); this.tone(n, f * 2.02, f * 1.9, 0.3, 0.12, 'sawtooth'); this.burst(n, 'bandpass', 1500, 1.2, 0.7, 0.05); this.burst(n, 'highpass', 3000, 0.7, 0.25, 0.22, 0.02, 1200); }
  stick(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.5); this.tone(n, 230, 110, 0.7, 0.07, 'triangle'); this.burst(n, 'lowpass', 1400, 0.8, 0.8, 0.04); this.tone(n, 64, 58, 0.3, 0.3, 'sawtooth'); }
  drop(p: P) { this.armour(p, 0.5, false); this.clash(p, 0.12, false, false); }
  /** Continuous sounds: blades through air, wind and fire, the player's own breath and heart. */
  frame(blades: { p: P; v: number }[], stamina: number, blood: number, t: number) {
    if (!this.ctx) return; const c = this.ctx, now = c.currentTime;
    this.whoosh.forEach((w, i) => { const b = blades[i]; if (!b) { w.g.gain.setTargetAtTime(0, now, 0.03); return; } const e = this.ear(b.p), k = Math.max(0, Math.min(1.3, (b.v - 6) / 14)); w.g.gain.setTargetAtTime(k * k * 0.4 * e.near, now, 0.012); w.f.frequency.setTargetAtTime(260 + b.v * 48, now, 0.015); w.p.pan.setTargetAtTime(e.pan, now, 0.02); });
    const tired = Math.max(0, 0.6 - stamina) / 0.6, r = Math.sin(t * (2.6 + 3.4 * tired)); this.breath.g.gain.setTargetAtTime(tired * tired * 0.13 * Math.max(0, r) + tired * tired * 0.07 * Math.max(0, -r), now, 0.06); this.breath.f.frequency.setTargetAtTime(r > 0 ? 1100 : 620, now, 0.05);
    if (blood < 0.75 && t > this.beatAt) { const g = c.createGain(); g.gain.value = 0.75 * (0.85 - blood); g.connect(this.out); this.tone(g, 62, 38, 1, 0.13); this.tone(g, 54, 34, 0.7, 0.13, 'sine', 0.17); this.beatAt = t + 0.5 + 0.35 * blood; }
    const o = AIRS[this.air]; this.wind.g.gain.setTargetAtTime(o.wind * (1 + 0.55 * Math.sin(t * 0.31) + 0.35 * Math.sin(t * 0.83)), now, 0.4);
    if (o.fire && t > this.popAt) { const g = c.createGain(); g.gain.value = o.fire * rnd(0.03, 0.16); g.connect(this.dry); this.burst(g, 'bandpass', rnd(900, 4200), 3, 1, rnd(0.008, 0.04)); this.popAt = t + rnd(0.03, 0.26); }
  }
  hush() { if (!this.ctx) return; const n = this.ctx.currentTime; for (const w of this.whoosh) w.g.gain.setTargetAtTime(0, n, 0.03); this.breath.g.gain.setTargetAtTime(0, n, 0.05); }
}
