// The music while you play: finished pieces (tools/score.ts writes and plays them, tools/score.py puts them in a hall), each fight piece in two
// layers that run side by side. The second one, with the big drums, the horns and the singers, comes in as things go badly.
import { textOf } from './assets';
import type { Sound } from './audio';

export type Mood = 'title' | 'book' | 'dream' | 'fight' | 'won' | 'lost' | 'off';
/** Which fight, or which part of the story. */
export type Theme = 'duel' | 'war' | 'beast' | 'night' | 'boss' | 'last' | 'part0' | 'part1' | 'part2' | 'part3' | Land;
/** What is played in the different parts of the world, and over a town that is being sacked. */
export type Land = 'iran' | 'rome' | 'desert' | 'steppe' | 'fire' | 'sack';
const LANDS = ['iran', 'rome', 'desert', 'steppe', 'fire', 'sack'];
interface Piece { from: number; to: number; layers: AudioBuffer[] }
interface Playing { name: string; piece: Piece; srcs: AudioBufferSourceNode[]; gains: GainNode[]; all: GainNode; /** When its first note sounded, less what was skipped. */ zero: number; rate: number }
const bytes = (s: string) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b.buffer; };
const ease = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export class Music {
  private bus: GainNode | null = null; private shade!: BiquadFilterNode; private mood: Mood = 'off'; private theme: Theme = 'duel'; private want = ''; private now: Playing | null = null; private heat = 0; private pieces = new Map<string, Promise<Piece>>(); /** Where each piece of the story had got to. */ private at = new Map<string, number>(); private due = 0;
  constructor(private s: Sound) {}

  private wake() { const c = this.s.ctx; if (!c || this.bus) return !!c; this.shade = c.createBiquadFilter(); this.shade.type = 'lowpass'; this.shade.frequency.value = 18000; this.shade.Q.value = 0.4; this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(this.shade).connect(this.s.score); return true; }
  /** Fetched and unpacked once; the last few are kept, because a piece of music is some thirty megabytes when it is laid out to be played. */
  private piece(name: string) {
    let p = this.pieces.get(name); if (p) { this.pieces.delete(name); this.pieces.set(name, p); return p; }
    const c = this.s.ctx!; p = textOf(`m_${name}`).then(async (t) => { const j = JSON.parse(t) as { from: number; to: number; a: string; b?: string }; return { from: j.from, to: j.to, layers: await Promise.all([j.a, j.b].filter((x) => x).map((x) => c.decodeAudioData(bytes(x!)))) }; });
    this.pieces.set(name, p); p.catch(() => this.pieces.delete(name)); for (const k of this.pieces.keys()) { if (this.pieces.size <= 3) break; if (k !== this.now?.name) this.pieces.delete(k); } return p;
  }
  private stop(slow: number) {
    const q = this.now, c = this.s.ctx; this.now = null; if (!q || !c) return; const t = c.currentTime, span = q.piece.to - q.piece.from; let u = (t - q.zero) * q.rate; if (u > q.piece.to) u = q.piece.from + ((u - q.piece.from) % span); this.at.set(q.name, Math.max(0, u)); q.all.gain.setTargetAtTime(0, t, slow); for (const s of q.srcs) s.stop(t + slow * 6);
    const all = q.all; q.srcs[0].onended = () => all.disconnect();
  }
  private start(name: string, p: Piece) {
    const c = this.s.ctx!, fight = this.mood === 'fight', t = Math.max(c.currentTime + 0.05, this.due), all = c.createGain(), rate = fight ? 0.97 + Math.random() * 0.06 : 1; /* no two fights at quite the same pitch and pace */ all.connect(this.bus!);
    // The story's music goes on from where it was; a fight, a victory and a burial begin at the beginning.
    const told = /^(part|title|iran|rome|desert|steppe|fire)/.test(name) ? this.at.get(name) ?? 0 : 0, off = told > 8 ? told - 1.5 : 0; all.gain.setValueAtTime(off ? 0 : 1, t); if (off) all.gain.linearRampToValueAtTime(1, t + 1.6);
    const gains = p.layers.map((_, i) => { const g = c.createGain(); g.gain.value = i ? 0 : 1; g.connect(all); return g; }), srcs = p.layers.map((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = p.from; s.loopEnd = Math.min(p.to, b.duration); s.playbackRate.value = rate; s.connect(gains[i]); s.start(t, off); return s; });
    this.now = { name, piece: p, srcs, gains, all, zero: t - off / rate, rate };
  }
  private call(t: number, up: number, len: number, g: number) { const c = this.s.ctx!, b = this.s.take('karnay', len > 0.9 ? 0 : 1); if (!b) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = up; a.gain.setValueAtTime(g, t); a.gain.setValueAtTime(g, t + len * 0.96); a.gain.linearRampToValueAtTime(0, t + len * 0.96 + 0.12); s.connect(a).connect(this.bus!); s.start(t); s.stop(t + len + 0.3); }

  set(m: Mood, theme: Theme = this.theme) {
    if (m === this.mood && theme === this.theme) return; if (!this.wake()) return; const c = this.s.ctx!, t = c.currentTime, from = this.mood; this.mood = m; this.theme = theme;
    const name = m === 'off' ? '' : m === 'fight' ? theme : m === 'book' ? (theme.startsWith('part') || LANDS.includes(theme) ? theme : 'part0') : m; if (name === this.want && m !== 'fight') return; this.want = name; this.stop(m === 'fight' ? 0.12 : from === 'fight' ? 0.25 : 0.5); this.due = t + (m === 'fight' ? 2.0 : m === 'lost' ? 1.6 : m === 'won' ? 0.9 : 0.4); if (!name) return;
    if (m === 'fight') { this.heat = 0; this.call(t + 0.15, 1, 1.7, 0.16); if (theme !== 'night') this.call(t + 1.2, 1.5, 1.6, 0.13); }
    this.piece(name).then((p) => { if (this.want === name && !this.now) this.start(name, p); }, () => { /* no music, then: the game goes on without it */ });
  }
  /** Turned down while the game is stopped, and never started again from the top. */ hush = false;
  /** Called every frame. `heat` 0 to 1: how bad things are. */
  frame(heat: number, dt: number) {
    const c = this.s.ctx; if (!c || !this.bus) return; const t = c.currentTime, on = this.mood !== 'off', fight = this.mood === 'fight'; this.heat += (heat - this.heat) * Math.min(1, dt * (heat > this.heat ? 1.4 : 0.3));
    this.bus.gain.setTargetAtTime(on ? this.s.tune * (fight ? 0.92 : 1.45) * (this.hush ? 0.3 : 1) : 0, t, on ? (this.hush ? 0.12 : 0.4) : 0.6); this.shade.frequency.setTargetAtTime(this.hush ? 900 : 18000, t, 0.12);
    const q = this.now; if (q && q.gains.length > 1) { const h = this.heat; q.gains[0].gain.setTargetAtTime(0.82 + 0.18 * ease(0, 0.3, h) - 0.16 * ease(0.5, 1, h), t, 0.5); q.gains[1].gain.setTargetAtTime(ease(0.16, 0.62, h), t, 0.45); }
  }
}
