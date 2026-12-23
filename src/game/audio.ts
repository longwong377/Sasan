// All sound is synthesised here, so there is nothing to license.
type P = { x: number; y: number; z: number };
export class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; volume = 0.8;
  private whoosh: { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }[] = []; private breath!: { g: GainNode; f: BiquadFilterNode };
  ear: (p: P) => { pan: number; near: number } = () => ({ pan: 0, near: 1 });

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g); s.start(); return { g, f: b }; };
    for (let i = 0; i < 2; i++) { const l = loop('bandpass', 500, 1.1), p = c.createStereoPanner(); l.g.connect(p).connect(this.out); this.whoosh.push({ ...l, p }); }
    this.breath = loop('bandpass', 900, 0.8); this.breath.g.connect(this.out);
    const wind = loop('lowpass', 240, 0.4); wind.g.connect(this.out); wind.g.gain.value = 0.035;
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  private chain(p: P, gain: number) { const c = this.ctx!, e = this.ear(p), g = c.createGain(), s = c.createStereoPanner(); s.pan.value = e.pan; g.gain.value = gain * e.near; g.connect(s).connect(this.out); return g; }
  private burst(to: AudioNode, type: BiquadFilterType, f: number, q: number, g: number, len: number) {
    const c = this.ctx!, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(), a = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(b).connect(a).connect(to); s.start(t, Math.random() * 1.5, len + 0.05);
  }
  private tone(to: AudioNode, f: number, f2: number, g: number, len: number, type: OscillatorType = 'sine') {
    const c = this.ctx!, t = c.currentTime, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  clash(p: P, power: number, heavy: boolean, glance: boolean) {
    if (!this.ctx) return; const n = this.chain(p, 0.12 + 0.5 * Math.min(1, power)), base = (heavy ? 520 : 860) * (0.85 + Math.random() * 0.35);
    // Struck bars ring at uneven multiples, which is what makes steel sound like steel.
    [1, 2.76, 5.4, 8.93, 1.52, 4.1].forEach((m, i) => this.tone(n, base * m, base * m * 0.997, 0.34 / (1 + i * 0.7), (glance ? 0.5 : 0.24) + Math.random() * 0.5 / (1 + i)));
    this.burst(n, 'highpass', 2600, 0.5, 0.75, 0.035); this.burst(n, 'bandpass', 1100, 1, 0.5, glance ? 0.16 : 0.05);
  }
  flesh(p: P, power: number, blunt: boolean) {
    if (!this.ctx) return; const n = this.chain(p, 0.35 + 0.6 * Math.min(1, power));
    this.tone(n, blunt ? 120 : 165, 42, 0.95, 0.16); this.burst(n, 'lowpass', blunt ? 420 : 1300, 0.7, 0.85, blunt ? 0.12 : 0.09);
    if (!blunt) this.burst(n, 'bandpass', 2300, 1.4, 0.26, 0.13); if (power > 0.6) { this.burst(n, 'bandpass', 1500, 5, 1, 0.03); this.burst(n, 'lowpass', 700, 1, 0.5, 0.22); }
  }
  thud(p: P, g: number) { if (!this.ctx) return; const n = this.chain(p, g); this.tone(n, 90, 34, 1, 0.2); this.burst(n, 'lowpass', 300, 0.6, 0.8, 0.18); }
  step(p: P) { if (!this.ctx) return; const n = this.chain(p, 0.1); this.burst(n, 'lowpass', 480 + Math.random() * 300, 0.7, 0.8, 0.07); this.burst(n, 'highpass', 3200, 0.5, 0.1, 0.05); }
  /** Continuous sounds: blades through air and the player's own breath. */
  frame(blades: { p: P; v: number }[], stamina: number, t: number) {
    if (!this.ctx) return; const now = this.ctx.currentTime;
    blades.forEach((b, i) => { const w = this.whoosh[i], e = this.ear(b.p), k = Math.max(0, Math.min(1.3, (b.v - 6) / 14)); w.g.gain.setTargetAtTime(k * k * 0.4 * e.near, now, 0.012); w.f.frequency.setTargetAtTime(260 + b.v * 48, now, 0.015); w.p.pan.setTargetAtTime(e.pan, now, 0.02); });
    const tired = Math.max(0, 0.6 - stamina) / 0.6, r = Math.sin(t * (2.6 + 3.4 * tired)); this.breath.g.gain.setTargetAtTime(tired * tired * 0.13 * Math.max(0, r) + tired * tired * 0.07 * Math.max(0, -r), now, 0.06); this.breath.f.frequency.setTargetAtTime(r > 0 ? 1250 : 700, now, 0.1);
  }
  hush() { if (!this.ctx) return; const n = this.ctx.currentTime; for (const w of this.whoosh) w.g.gain.setTargetAtTime(0, n, 0.03); this.breath.g.gain.setTargetAtTime(0, n, 0.05); }
}
