// Music made on the spot: plucked strings, frame drum, kettledrum, horn and a drone. Nobody wrote down how Sasanian music went,
// so the modes and rhythms are my own, leaning on neutral intervals that Persian music still uses.
import { makeRng, type Rng } from '../sim/rng';
import type { Sound } from './audio';

export type Mood = 'title' | 'book' | 'dream' | 'fight' | 'won' | 'lost' | 'off';
/** Semitones above the tonic, neutral steps included. */
const MODES = { dusk: [0, 1.5, 3, 5, 7, 8, 10], court: [0, 1.6, 4, 5, 7, 8.6, 11], road: [0, 2, 3.5, 5, 7, 9, 10] };
interface Look { mode: keyof typeof MODES; tonic: number; beat: number; drone: number; pluck: number; drum: number }
const LOOKS: Record<Exclude<Mood, 'off'>, Look> = {
  title: { mode: 'dusk', tonic: 146.8, beat: 0.52, drone: 0.05, pluck: 0.5, drum: 0.10 }, book: { mode: 'road', tonic: 146.8, beat: 0.42, drone: 0.03, pluck: 0.45, drum: 0.12 }, dream: { mode: 'court', tonic: 164.8, beat: 0.62, drone: 0.07, pluck: 0.42, drum: 0 },
  fight: { mode: 'dusk', tonic: 110, beat: 0.30, drone: 0.05, pluck: 0.3, drum: 0.7 }, won: { mode: 'road', tonic: 146.8, beat: 0.40, drone: 0.05, pluck: 0.5, drum: 0.25 }, lost: { mode: 'dusk', tonic: 110, beat: 0.8, drone: 0.08, pluck: 0.4, drum: 0 },
};
/** Ten eighths to the bar, 3+2+2+3: D deep stroke, t rim, k kettledrum, lower case quieter. */
const BAR = 'D.tD.D.t.t', HARD = 'KttDtKtDtt';
export class Music {
  private bus: GainNode | null = null; private droneG!: GainNode; private droneF!: BiquadFilterNode; private oscs: OscillatorNode[] = []; private strings = new Map<string, AudioBuffer>();
  private next = 0; private step = 0; private rng: Rng = makeRng(7); private phrase: { deg: number; len: number }[] = []; private at = 0; private wait = 0; private mood: Mood = 'off'; private heat = 0; private motif: { deg: number; len: number }[] = [];
  constructor(private s: Sound) {}

  private wake() {
    const c = this.s.ctx; if (!c || this.bus) return !!c; const n = Math.floor(c.sampleRate * 2.2), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.32; d[i] = lp * Math.exp((-5 * i) / n) * 0.5; } }
    const room = c.createConvolver(), wet = c.createGain(); room.buffer = b; wet.gain.value = 0.5; this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(this.s.out); this.bus.connect(room).connect(wet).connect(this.s.out);
    this.droneF = c.createBiquadFilter(); this.droneF.type = 'lowpass'; this.droneF.frequency.value = 340; this.droneG = c.createGain(); this.droneG.gain.value = 0; this.droneF.connect(this.droneG).connect(this.bus);
    for (const k of [0.5, 0.5015, 0.75, 1.0008]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110 * k; const g = c.createGain(); g.gain.value = k === 0.75 ? 0.35 : 0.6; o.connect(g).connect(this.droneF); o.start(); this.oscs.push(o); } return true;
  }
  /** A string plucked near the bridge: a burst of noise going round and round, losing its edge (Karplus and Strong's method). */
  private string(f: number, bright: number) {
    const c = this.s.ctx!, key = `${f.toFixed(1)}${bright}`, had = this.strings.get(key); if (had) return had; const sr = c.sampleRate, len = Math.floor(sr * Math.min(2.6, 1.0 + 160 / f)), b = c.createBuffer(1, len, sr), out = b.getChannelData(0);
    for (const cents of [0, 5]) { // two strings to a course, never quite agreeing
      const P = sr / (f * 2 ** (cents / 1200)), n = Math.floor(P - 0.5), frac = P - 0.5 - n, line = new Float32Array(n + 2), al = (1 - frac) / (1 + frac), r = makeRng(cents + 3); let lp = 0, ax = 0, ay = 0, prev = 0; for (let i = 0; i < n; i++) { lp += (r() * 2 - 1 - lp) * bright; line[i] = lp; }
      const pick = Math.floor(n * 0.17), raw = line.slice(0, n); for (let i = 0; i < n; i++) line[i] = raw[i] - raw[(i + n - pick) % n]; const loss = 0.5 ** (P / sr / (0.42 + 70 / f));
      for (let i = 0, k = 0; i < len; i++, k = (k + 1) % n) { const v = line[k]; out[i] += v * 0.5; const a = (v + prev) * 0.5 * loss; prev = v; const y = al * a + ax - al * ay; ax = a; ay = y; line[k] = y; }
    }
    let m = 0; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(out[i])); for (let i = 0; i < len; i++) out[i] *= (0.8 / (m || 1)) * Math.min(1, (len - i) / (sr * 0.1)); this.strings.set(key, b); return b;
  }
  private pluck(t: number, f: number, g: number, bright = 0.5) { const c = this.s.ctx!, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.string(f, bright); a.gain.value = g; s.connect(a).connect(this.bus!); s.start(t); }
  private drum(t: number, f: number, g: number, len: number, skin: number) {
    const c = this.s.ctx!, o = c.createOscillator(), a = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), na = c.createGain(); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(a).connect(this.bus!); o.start(t); o.stop(t + len + 0.02);
    n.buffer = this.s.noise; nf.type = 'bandpass'; nf.frequency.value = skin; nf.Q.value = 0.8; na.gain.setValueAtTime(g * 0.5, t); na.gain.exponentialRampToValueAtTime(0.0006, t + 0.06); n.connect(nf).connect(na).connect(this.bus!); n.start(t, this.rng() * 1.5, 0.09);
  }
  private rim(t: number, g: number) { this.drum(t, 330, g * 0.35, 0.05, 2600); }
  /** A long bronze war horn: starts low, finds its note, cracks a little. */
  private horn(t: number, f: number, len: number, g: number) {
    const c = this.s.ctx!, lp = c.createBiquadFilter(), a = c.createGain(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(220, t); lp.frequency.linearRampToValueAtTime(1500, t + 0.35); lp.frequency.linearRampToValueAtTime(500, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.16); a.gain.setValueAtTime(g, t + len * 0.6); a.gain.linearRampToValueAtTime(0, t + len); lp.connect(a).connect(this.bus!);
    for (const d of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.setValueAtTime(f * 0.92, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.14); o.connect(lp); o.start(t); o.stop(t + len + 0.05); }
  }

  set(m: Mood) {
    if (m === this.mood) return; this.mood = m; if (!this.wake()) { this.mood = 'off'; return; } const c = this.s.ctx!, t = c.currentTime; this.phrase = []; this.motif = []; this.at = 0; this.wait = 0; this.step = 0; this.next = t + 0.15; this.rng = makeRng(Math.floor(Math.random() * 1e6)); if (m === 'off') return;
    const l = LOOKS[m]; this.oscs.forEach((o, i) => o.frequency.setTargetAtTime(l.tonic * [0.5, 0.5015, 0.75, 1.0008][i], t, 0.4));
    if (m === 'fight') { this.horn(t + 0.2, 110, 1.9, 0.16); this.horn(t + 1.5, 165, 2.2, 0.14); this.next = t + 2.2; } else if (m === 'won') { this.horn(t, 146.8, 0.7, 0.13); this.horn(t + 0.6, 220, 2, 0.15); this.next = t + 2.6; } else if (m === 'lost') { this.drum(t, 52, 0.8, 1.6, 200); this.horn(t + 0.9, 110, 3, 0.10); this.next = t + 4; }
  }
  /** Called every frame. `heat` 0 to 1: how bad things are. */
  frame(heat: number, dt: number) {
    const c = this.s.ctx; if (!c || !this.bus) return; this.heat += (heat - this.heat) * Math.min(1, dt * (heat > this.heat ? 1.6 : 0.35)); const t = c.currentTime, on = this.mood !== 'off'; this.bus.gain.setTargetAtTime(on ? this.s.tune * 1.1 : 0, t, on ? 0.5 : 0.8); if (!on || this.mood === 'off') { this.droneG.gain.setTargetAtTime(0, t, 0.5); return; }
    const l = LOOKS[this.mood], fight = this.mood === 'fight', h = this.heat; this.droneG.gain.setTargetAtTime(l.drone * (fight ? 0.6 + h : 1), t, 0.6); this.droneF.frequency.setTargetAtTime(260 + 90 * Math.sin(t * 0.21) + (fight ? 500 * h : 0), t, 0.3);
    if (this.next < t - 0.5) this.next = t + 0.05; // the page was asleep
    while (this.next < t + 0.22) { this.beat(this.next, l, fight, h); this.next += (l.beat / 2) * (fight ? 1.12 - 0.3 * h : 1) * (1 + (this.rng() - 0.5) * 0.02); this.step++; }
  }
  private beat(t: number, l: Look, fight: boolean, h: number) {
    const i = this.step % 10, bar = Math.floor(this.step / 10), r = this.rng;
    if (l.drum) {
      const p = fight && h > 0.55 ? HARD : BAR, ch = p[i], g = l.drum * (fight ? 0.35 + 0.65 * h : 1), thin = fight && h < 0.2; if (thin ? i === 0 && bar % 2 === 0 : true) { if (ch === 'K') this.drum(t, 50, g, 0.7, 300); else if (ch === 'D') this.drum(t, 78, g * 0.75, 0.32, 420); else if (ch === 't' && (!fight || h > 0.3)) this.rim(t, g * (0.5 + 0.4 * r())); }
      if (fight && h > 0.55 && r() < 0.35) this.rim(t + l.beat * 0.25, g * 0.3);
    }
    const scale = MODES[l.mode], hz = (d: number) => l.tonic * 2 ** (Math.floor(d / 7) + scale[((d % 7) + 7) % 7] / 12);
    if (fight) { // a low figure that only comes in when it gets close
      if (h > 0.38 && 'x.xx.x.xx.'[i] === 'x') this.pluck(t, hz([0, 0, 1, 0, 0, 2, 0, 1, 0, 0][i] + (bar % 4 === 3 ? 1 : 0)), l.pluck * (0.35 + 0.4 * h), 0.75); return;
    }
    if (this.wait-- > 0) return; if (this.at >= this.phrase.length) this.compose();
    const n = this.phrase[this.at++]; this.wait = n.len - 1; if (n.deg < -20) return; const g = l.pluck * (0.7 + 0.3 * r()); if (r() < 0.22) this.pluck(t - 0.0, hz(n.deg + 1), g * 0.35, 0.5); this.pluck(t + (r() < 0.22 ? 0.07 : 0.004), hz(n.deg), g, 0.5);
    if (n.len >= 5) for (let k = 1; k < n.len * 2 - 2; k++) this.pluck(t + (k * l.beat) / 4, hz(n.deg), g * (0.16 + 0.2 * Math.sin((k / (n.len * 2 - 2)) * Math.PI)), 0.4); // long notes are kept alive by trembling
    if (this.at === 1) this.pluck(t, hz(-7), g * 0.7, 0.35);
  }
  /** Say something, say it again a little differently, then answer it and come home. */
  private compose() {
    const r = this.rng, walk = (from: number, n: number) => { let d = from; return Array.from({ length: n }, () => { const o = { deg: d, len: [1, 1, 2, 2, 3][Math.floor(r() * 5)] }; d = Math.max(-2, Math.min(9, d + [-2, -1, -1, 1, 1, 2, 3][Math.floor(r() * 7)])); return o; }); };
    if (!this.motif.length || r() < 0.3) this.motif = walk(Math.floor(r() * 3) * 2, 4 + Math.floor(r() * 3)); const m = this.motif, shift = [1, -1, 2][Math.floor(r() * 3)], end = walk(m[m.length - 1].deg, 3);
    this.phrase = [...m, { deg: m[m.length - 1].deg, len: 4 }, ...m.map((n) => ({ deg: n.deg + shift, len: n.len })), { deg: -99, len: 2 }, ...end, { deg: 1, len: 2 }, { deg: 0, len: 7 }, { deg: -99, len: 5 + Math.floor(r() * 8) }]; this.at = 0;
  }
}
