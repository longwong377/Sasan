// The music, written for the game. Nobody wrote down how Sasanian music went, so tunes, modes and rhythms are mine, leaning on the neutral
// steps Persian music still uses and on the instruments carved at Taq-e Bostan: harps, lutes, reed pipes, long horns, kettledrums.
// One tune belongs to the house and comes back everywhere: whole at the start and the end, in pieces when things go badly.
import { makeRng, type Rng } from '../sim/rng';
import type { Sound } from './audio';
import { phrase, string, type Tone, type Wind } from './phrase';

export type Mood = 'title' | 'book' | 'dream' | 'fight' | 'won' | 'lost' | 'off';
/** Which fight, or which part of the story. */
export type Theme = 'duel' | 'war' | 'beast' | 'night' | 'boss' | 'last' | 'part0' | 'part1' | 'part2' | 'part3';
/** Semitones above the tonic, neutral steps included. */
const MODES = { dusk: [0, 1.5, 3, 5, 7, 8, 10], court: [0, 1.6, 4, 5, 7, 8.6, 11], road: [0, 2, 3.5, 5, 7, 9, 10], iron: [0, 1, 3, 5, 6.5, 8, 10] };
type Voice = 'lute' | 'harp' | 'ney' | 'horn' | 'zurna' | 'choir';
interface Line { by: Voice; at: string; g: number; up?: number; /** Only when things are at least this bad. */ heat?: number }
/** `beat` is one eighth in seconds, `bar` how many of them. Drums: K kettledrum, D deep hand stroke, t edge of the skin; small letters softer. Tunes: scale step, a dot, eighths held; `-` rests; `~` trembles. */
interface Piece { mode: keyof typeof MODES; tonic: number; beat: number; bar: number; drums: string[]; /** Drums when it is bad. */ hard?: string[]; low?: string; drone: number; verses: Line[][]; swing?: number }
const HOUSE_A = '4.3 3.2 4.2 5.3 4.3 2.2 3.2 1.3 2.3 1.2 2.2 3.3 1.5~ 0.5', HOUSE_B = '4.3 3.2 4.2 7.3 6.3 5.2 4.2 5.3 4.3 2.2 3.2 1.3 0.10~', HOUSE_C = '7.3 8.2 9.2 8.3 7.3 6.2 5.2 4.3 5.3 4.2 3.2 4.3 2.5 1.5~', HOUSE_END = '2.3 1.2 0.2 -1.3 0.10~';
const PIECES: Record<Theme | 'title' | 'dream' | 'won' | 'lost', Piece> = {
  title: { mode: 'dusk', tonic: 146.8, beat: 0.27, bar: 10, drums: ['..........', 'd...d..t..', 'D.td..d.t.', 'D.tD.d.t.t'], low: '0.10 0.10 -2.10 -3.10 0.10', drone: 0.05, verses: [[{ by: 'harp', at: HOUSE_A, g: 0.5 }], [{ by: 'harp', at: HOUSE_B, g: 0.45 }, { by: 'ney', at: '-.20 ' + HOUSE_END, g: 0.16 }], [{ by: 'ney', at: HOUSE_C, g: 0.20 }, { by: 'harp', at: '0.5 2.5 4.5 2.5 3.5 1.5 -1.5 1.5', g: 0.26 }, { by: 'choir', at: '0.20 -2.20', g: 0.12 }], [{ by: 'lute', at: HOUSE_B, g: 0.45 }, { by: 'choir', at: '0.10 2.10 1.10 0.10', g: 0.15 }, { by: 'horn', at: '-.30 0.10', g: 0.10, up: -7 }], [{ by: 'ney', at: '-.10 4.5 3.5 2.10~ 1.5 0.10', g: 0.14 }]] },
  part0: { mode: 'road', tonic: 146.8, beat: 0.23, bar: 7, drums: ['d..t.t.', 'D..d.t.', 'D.tD.tt'], low: '0.14 4.14 3.14 0.14', drone: 0.03, verses: [[{ by: 'lute', at: '0.3 2.2 4.2 3.3 2.2 3.2 4.3 5.2 4.2 2.7', g: 0.45 }], [{ by: 'lute', at: '4.3 5.2 6.2 7.5 6.2 5.3 4.2 3.2 4.7~', g: 0.45 }, { by: 'harp', at: '0.7 2.7 3.7 1.7', g: 0.22 }], [{ by: 'ney', at: '7.3 6.2 5.2 6.3 4.4 5.3 3.2 2.2 3.7', g: 0.17 }, { by: 'lute', at: '0.3 4.2 4.2 0.3 3.2 3.2 1.3 5.2 5.2 0.7', g: 0.22 }], [{ by: 'lute', at: '2.3 1.2 0.2 1.3 -1.4 0.14~', g: 0.42 }]] },
  part1: { mode: 'court', tonic: 130.8, beat: 0.25, bar: 8, drums: ['K...d.t.', 'K..Dd.tt', 'K.tDK.tt'], low: '0.8 0.8 -2.8 -3.8', drone: 0.04, verses: [[{ by: 'lute', at: '0.3 1.1 2.2 4.2 3.3 2.1 1.4', g: 0.42 }, { by: 'horn', at: '-.16 0.4 4.12', g: 0.08, up: -7 }], [{ by: 'horn', at: '0.4 2.2 4.2 5.6 4.2 3.4 2.4 1.8', g: 0.09 }, { by: 'harp', at: '0.4 4.4 2.4 5.4 3.4 5.4 1.4 4.4', g: 0.22 }], [{ by: 'zurna', at: '7.3 6.1 5.2 4.2 5.4 4.4 3.3 2.1 1.2 2.2 0.8', g: 0.05 }, { by: 'lute', at: '0.2 0.2 4.2 0.2 0.2 0.2 5.2 0.2 -1.2 -1.2 3.2 -1.2 0.8', g: 0.26 }], [{ by: 'choir', at: '0.8 1.8 2.8 0.8', g: 0.13 }, { by: 'lute', at: '-.16 4.2 3.2 2.2 1.2 0.8~', g: 0.4 }]] },
  part2: { mode: 'court', tonic: 138.6, beat: 0.29, bar: 5, drums: ['d....', 'd..t.', '.....', 'D..t.'], low: '0.10 -1.10 -3.10 0.10', drone: 0.06, verses: [[{ by: 'harp', at: '4.2 5.3 3.2 1.3 2.2 4.3 0.5', g: 0.42 }], [{ by: 'harp', at: '6.2 5.3 6.2 3.3 4.2 1.3 1.5~', g: 0.4 }, { by: 'ney', at: '-.10 8.2 7.3 6.5', g: 0.13 }], [{ by: 'ney', at: '7.5 8.2 7.3 5.5 6.2 4.3 3.5', g: 0.16 }], [{ by: 'harp', at: '0.5 1.5 0.5 -1.5 0.10', g: 0.34 }, { by: 'choir', at: '0.10 1.10 0.10', g: 0.10 }]] },
  part3: { mode: 'dusk', tonic: 123.5, beat: 0.36, bar: 10, drums: ['k.........', '..........', 'k.....d...'], low: '0.20 -2.20 -3.20 0.20', drone: 0.075, verses: [[{ by: 'ney', at: '4.6 3.4 2.6 1.4 0.10', g: 0.18 }], [{ by: 'harp', at: '4.3 3.2 4.2 5.3 4.3 2.2 3.2 1.13~', g: 0.36 }, { by: 'choir', at: '0.10 -2.20', g: 0.11 }], [{ by: 'ney', at: '7.6 8.4 7.4 6.2 5.4 4.10', g: 0.17 }, { by: 'harp', at: '0.10 -2.10 1.10', g: 0.24 }], [{ by: 'choir', at: '4.10 3.10 2.10 1.10 0.20', g: 0.15 }]] },
  dream: { mode: 'court', tonic: 164.8, beat: 0.31, bar: 12, drums: ['............'], low: '0.24 4.24 3.24', drone: 0.07, verses: [[{ by: 'harp', at: '0.1 2.1 4.1 6.1 7.2 9.6 8.2 7.4 6.2 4.4', g: 0.36 }, { by: 'choir', at: '0.12 2.12', g: 0.11 }], [{ by: 'harp', at: '1.1 3.1 5.1 7.1 8.2 10.6 9.2 8.2 7.8', g: 0.34 }, { by: 'ney', at: '-.6 9.4 8.2 7.12', g: 0.13 }], [{ by: 'choir', at: '4.12 3.12 2.12', g: 0.13 }, { by: 'harp', at: '0.1 1.1 2.1 3.1 4.1 5.1 6.1 7.1 8.4 7.6 4.6 2.6', g: 0.3 }]] },
  won: { mode: 'road', tonic: 146.8, beat: 0.24, bar: 10, drums: ['K..D..t.tt', 'K..D.D.t.t'], low: '0.10 0.10 -3.10 0.10', drone: 0.05, verses: [[{ by: 'horn', at: HOUSE_B, g: 0.10 }, { by: 'choir', at: '0.10 2.10 1.10 0.10', g: 0.14 }], [{ by: 'lute', at: HOUSE_C, g: 0.42 }, { by: 'ney', at: HOUSE_C, g: 0.10 }], [{ by: 'harp', at: HOUSE_A, g: 0.4 }]] },
  lost: { mode: 'dusk', tonic: 110, beat: 0.46, bar: 10, drums: ['k.........', '..........'], low: '0.20 -2.20 -3.20', drone: 0.08, verses: [[{ by: 'ney', at: '4.6 3.2 4.4 5.8 -.10', g: 0.17, up: 7 }], [{ by: 'choir', at: '2.10 1.10 0.10', g: 0.13 }, { by: 'harp', at: '-.10 4.3 2.2 3.2 1.13', g: 0.3 }], [{ by: 'ney', at: '4.4 2.4 1.4 0.18', g: 0.15, up: 7 }]] },
  duel: { mode: 'dusk', tonic: 110, beat: 0.17, bar: 10, drums: ['D..d....t.', 'D.tD.D.t.t', 'D.tD.D.t.t', 'D.tDtDtttt'], hard: ['K.tDtKtDtt', 'KttDtKtDtt', 'K.tDtKtDtt', 'KtKtKtDDDD'], low: '0.3 0.2 1.2 0.3 0.3 0.2 -1.2 -2.3', drone: 0.04, verses: [[{ by: 'lute', at: '0.1 -.1 0.1 1.1 -.1 0.1 2.2 1.1 0.1 0.1 -.1 0.1 1.1 -.1 3.1 2.2 1.1 0.1', g: 0.26, heat: 0.22 }], [{ by: 'lute', at: '0.1 -.1 0.1 4.1 -.1 3.1 2.2 3.1 1.1 0.1 -.1 0.1 5.1 -.1 4.1 3.2 1.1 2.1', g: 0.28, heat: 0.22 }, { by: 'zurna', at: '-.10 7.5 6.2 5.3', g: 0.05, heat: 0.6 }], [{ by: 'zurna', at: '7.3 8.2 7.2 5.3 6.3 5.2 4.2 5.3', g: 0.055, heat: 0.45 }, { by: 'lute', at: '0.3 0.2 4.2 0.3 0.3 0.2 3.2 1.3', g: 0.26 }], [{ by: 'horn', at: '4.3 3.2 4.2 5.3 4.10', g: 0.11, up: -7, heat: 0.35 }]] },
  war: { mode: 'iron', tonic: 98, beat: 0.155, bar: 12, drums: ['K..K..D..D..', 'K..K.tD..Dtt'], hard: ['K.KK.KD.DDtt', 'K.KKtKD.DDDD'], low: '0.3 0.3 0.3 0.1 1.1 0.1 0.3 0.3 -2.3 -1.3', drone: 0.05, verses: [[{ by: 'horn', at: '0.6 4.6 3.6 4.6', g: 0.12 }], [{ by: 'zurna', at: '7.3 8.3 7.2 6.1 5.3 7.3 5.3 4.2 3.1 4.3', g: 0.055, heat: 0.3 }, { by: 'horn', at: '0.12 -2.12', g: 0.09 }], [{ by: 'choir', at: '0.12 1.12 3.12 0.12', g: 0.20, up: 7, heat: 0.35 }, { by: 'horn', at: '-.24 0.6 4.18', g: 0.12 }], [{ by: 'horn', at: '4.6 5.3 4.3 3.6 1.6 0.12', g: 0.13 }, { by: 'zurna', at: '-.24 4.2 5.2 7.2 8.6', g: 0.05, heat: 0.5 }]] },
  beast: { mode: 'iron', tonic: 82.4, beat: 0.27, bar: 8, drums: ['K...K.d.', 'K...K.DD'], hard: ['K.tKK.DD', 'K.KKK.DD'], low: '0.4 0.4 1.4 0.4', drone: 0.07, verses: [[{ by: 'horn', at: '0.8 1.8', g: 0.15 }], [{ by: 'horn', at: '0.4 1.4 3.6 1.2', g: 0.15 }, { by: 'choir', at: '0.16', g: 0.2, up: 7 }], [{ by: 'zurna', at: '7.2 8.6 7.2 5.6', g: 0.05, up: 7, heat: 0.4 }, { by: 'horn', at: '-1.8 0.8', g: 0.13 }]] },
  night: { mode: 'court', tonic: 116.5, beat: 0.2, bar: 7, drums: ['d......', '.......', 'd..t...', 'd...t.t'], hard: ['K.tD.tt', 'KttD.tt', 'K.tDtDD'], low: '0.14 1.14', drone: 0.07, verses: [[{ by: 'ney', at: '-.7 4.5 5.9 -.7', g: 0.09 }], [{ by: 'lute', at: '0.1 0.1 1.1 0.2 -1.2 0.1 0.1 1.1 0.2 3.2', g: 0.22, heat: 0.3 }], [{ by: 'zurna', at: '5.3 4.2 5.2 7.7', g: 0.045, heat: 0.55 }, { by: 'harp', at: '7.2 -.5 8.2 -.5', g: 0.14 }]] },
  boss: { mode: 'dusk', tonic: 103.8, beat: 0.185, bar: 7, drums: ['K..D.D.', 'K.tD.Dt'], hard: ['KttDtDD', 'KtKDtDD', 'KKKDDDD'], low: '0.3 0.2 1.2 0.3 -2.2 -1.2', drone: 0.06, verses: [[{ by: 'horn', at: '0.7 4.7 3.3 2.2 1.2 0.7', g: 0.12 }], [{ by: 'choir', at: '4.7 5.7 3.7 4.7', g: 0.18 }, { by: 'lute', at: '0.1 0.1 0.1 1.1 0.1 2.1 1.1 0.1 0.1 0.1 1.1 0.1 3.1 2.1', g: 0.28 }], [{ by: 'zurna', at: '7.3 8.2 9.2 8.3 7.2 5.2 6.3 5.2 4.2 5.7', g: 0.06, heat: 0.3 }, { by: 'horn', at: '0.14 -2.14', g: 0.10 }], [{ by: 'choir', at: '7.7 6.7 5.7 4.7', g: 0.18 }, { by: 'horn', at: '4.3 3.2 4.2 5.7 4.3 2.2 3.2 1.7', g: 0.12, up: -7 }]] },
  last: { mode: 'dusk', tonic: 98, beat: 0.24, bar: 10, drums: ['K....k....', 'K....k..d.'], hard: ['K..D.K.D.t', 'K..D.K.DDD'], low: '0.10 -2.10 -3.10 0.10', drone: 0.08, verses: [[{ by: 'choir', at: '4.10 5.10 3.10 4.10', g: 0.17 }], [{ by: 'horn', at: HOUSE_A, g: 0.11 }, { by: 'choir', at: '0.20 -2.20', g: 0.14 }], [{ by: 'ney', at: HOUSE_C, g: 0.13, up: 7 }, { by: 'choir', at: '0.10 2.10 1.10 0.10', g: 0.15 }], [{ by: 'horn', at: HOUSE_B, g: 0.12 }, { by: 'zurna', at: HOUSE_B, g: 0.04, up: 7, heat: 0.4 }]] },
};
interface Note { d: number | null; len: number; roll: boolean }
interface Playing { line: Line; notes: Note[]; i: number; wait: number; /** Blown and sung lines are one breath from end to end, worked out beforehand. */ whole?: AudioBuffer; voice?: GainNode }
/** A verse made ready: its tempo is settled when it is prepared, so that everything in it agrees. */
interface Ready { n: number; unit: number; lines: Playing[]; done: boolean }
const read = (s: string): Note[] => s.split(' ').map((w) => { const roll = w.endsWith('~'), k = w.lastIndexOf('.'), d = w.slice(0, k); return { d: d === '-' ? null : +d, len: parseInt(w.slice(k + 1)), roll }; });
const plucked = (v: Voice): v is 'lute' | 'harp' => v === 'lute' || v === 'harp';
const LOUD: Record<Wind, number> = { ney: 1.05, horn: 1.55, zurna: 1.9, choir: 1.5 };
export class Music {
  private bus: GainNode | null = null; private wet!: GainNode; private droneG!: GainNode; private droneF!: BiquadFilterNode; private oscs: OscillatorNode[] = []; private strings = new Map<string, AudioBuffer>();
  private next = 0; private step = 0; private rng: Rng = makeRng(7); private mood: Mood = 'off'; private theme: Theme = 'duel'; private heat = 0; private P: Piece = PIECES.title; private verse = -1; private lines: Playing[] = []; private low: Playing | null = null; private left = 0; private unit = 0.2; private coming: Ready | null = null; private bench: Generator<void, void> | null = null; private sounding = new Set<GainNode>();
  constructor(private s: Sound) {}

  private wake() {
    const c = this.s.ctx; if (!c || this.bus) return !!c; const n = Math.floor(c.sampleRate * 2.8), b = c.createBuffer(2, n, c.sampleRate);
    // A room of its own for the players: a few early walls, then a long soft tail that loses its edge as it goes.
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.55 * Math.exp(-3 * u) + 0.04); d[i] = lp * Math.exp(-5.4 * u) * Math.min(1, i / (0.02 * c.sampleRate)) * 0.42; } for (const [ms, g] of [[11, 0.5], [19, -0.4], [27, 0.33], [41, -0.26], [58, 0.2]]) d[Math.floor(((ms + ch * 3.1) / 1000) * c.sampleRate)] += g * 0.5; }
    const room = c.createConvolver(), wet = this.wet = c.createGain(); room.buffer = b; wet.gain.value = 0.5; this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(this.s.out); this.bus.connect(room).connect(wet).connect(this.s.out);
    this.droneF = c.createBiquadFilter(); this.droneF.type = 'lowpass'; this.droneF.frequency.value = 340; this.droneG = c.createGain(); this.droneG.gain.value = 0; this.droneF.connect(this.droneG).connect(this.bus);
    for (const k of [0.5, 0.5015, 0.75, 1.0008]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110 * k; const g = c.createGain(); g.gain.value = k === 0.75 ? 0.35 : 0.6; o.connect(g).connect(this.droneF); o.start(); this.oscs.push(o); } return true;
  }
  private hold(k: { l: Float32Array; r?: Float32Array }) { const b = new AudioBuffer({ length: k.l.length, numberOfChannels: k.r ? 2 : 1, sampleRate: 44100 }); b.copyToChannel(k.l as Float32Array<ArrayBuffer>, 0); if (k.r) b.copyToChannel(k.r as Float32Array<ArrayBuffer>, 1); return b; }
  private hz(P: Piece, d: number) { return P.tonic * 2 ** (Math.floor(d / 7) + MODES[P.mode][((d % 7) + 7) % 7] / 12); }
  private key(by: 'lute' | 'harp' | 'bass', f: number) { return `${by}${f.toFixed(1)}`; }
  private *strung(by: 'lute' | 'harp' | 'bass', f: number): Generator<void, void> { const key = this.key(by, f); if (!this.strings.has(key)) this.strings.set(key, this.hold(yield* string(f, by === 'harp' ? 0.36 : by === 'bass' ? 0.2 : 0.62, by === 'harp'))); }
  /** Work out the next verse a sliver at a time, while the one before it plays. */
  private *prepare(P: Piece, R: Ready): Generator<void, void> {
    if (P.low) for (const n of read(P.low)) if (n.d !== null) yield* this.strung('bass', this.hz(P, n.d - 7));
    for (const l of R.lines) {
      const up = l.line.up ?? 0, by = l.line.by; if (plucked(by)) { for (const n of l.notes) if (n.d !== null) { yield* this.strung(by, this.hz(P, n.d + up)); if (by === 'harp' && n.len > 5) yield* this.strung(by, this.hz(P, n.d + up) * 2); } continue; }
      const oct = by === 'zurna' && P.tonic < 125 ? 7 : 0, tones: Tone[] = l.notes.map((n) => ({ f: n.d === null ? null : this.hz(P, n.d + up + oct), up: n.d === null ? 1 : this.hz(P, n.d + up + oct + 1), s: n.len * R.unit, roll: n.roll })); l.whole = this.hold(yield* phrase(Math.floor(Math.random() * 1e9), by, tones));
    }
    R.done = true;
  }
  private plan(n: number) { const P = this.P, fight = this.mood === 'fight', R: Ready = { n, unit: P.beat * (fight ? 1.08 - 0.18 * this.heat : 1), done: false, lines: P.verses[n].map((line) => ({ line, notes: read(line.at), i: 0, wait: 0 })) }; this.coming = R; this.bench = this.prepare(P, R); }
  private play(b: AudioBuffer | null | undefined, t: number, rate: number, g: number, pan = 0, hold = 0) {
    if (!b) return; const c = this.s.ctx!, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; p.pan.value = pan; a.gain.setValueAtTime(g, t); if (hold && hold < b.duration / rate) { a.gain.setValueAtTime(g, t + hold); a.gain.linearRampToValueAtTime(0, t + hold + 0.12); } s.connect(a).connect(p).connect(this.bus!); s.start(t); if (hold) s.stop(t + hold + 0.14); s.onended = () => p.disconnect();
  }
  /** A whole phrase, whose loudness can still follow the fight while it sounds. */
  private blow(l: Playing, t: number, g: number) {
    const c = this.s.ctx!, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(), by = l.line.by; s.buffer = l.whole!; p.pan.value = by === 'horn' ? 0.1 : by === 'zurna' ? 0.35 : by === 'ney' ? -0.15 : 0; a.gain.value = g; s.connect(a).connect(p).connect(this.bus!); s.start(t); l.voice = a; this.sounding.add(a); s.onended = () => { this.sounding.delete(a); p.disconnect(); };
  }
  private pluck(by: 'lute' | 'harp', t: number, f: number, len: number, steps: number, g: number, roll: boolean, above: number) {
    const r = this.rng, k = g * (0.82 + 0.3 * r()), b = this.strings.get(this.key(by, f)), harp = by === 'harp', pan = harp ? 0.25 : -0.2; if (!b) return; const pull = 1 + (r() - 0.5) * 0.0016; this.play(b, t, pull, k, pan);
    if (harp && steps > 5) this.play(this.strings.get(this.key(by, f * 2)), t + 0.03, 1, k * 0.25, pan); if (roll) for (let q = 0.13, m = 0; q < len; q += 0.098 + 0.014 * r(), m++) this.play(b, t + q, pull, k * (0.16 + 0.30 * Math.sin((q / len) * Math.PI)) * (m % 2 ? 0.8 : 1), pan);
    else if (!harp && r() < 0.18) this.play(b, t - 0.055, above / f, k * 0.3, pan); /* the note above, touched on the way */ else if (harp && steps > 3 && r() < 0.25) this.play(b, t + len * 0.5, pull, k * 0.35, pan);
  }
  private hit(ch: string, t: number, g: number) { const s = this.s, k = Math.floor(this.rng() * 3), q = ch === ch.toLowerCase() && ch !== 't' ? 0.45 : 1, C = ch.toUpperCase(); const n = C === 'K' ? 'kettle' : C === 'D' ? 'dum' : 'tek'; this.play(s.take(n, k), t, 0.97 + this.rng() * 0.06, g * q * (C === 'K' ? 0.62 : C === 'D' ? 0.42 : 0.2) * (0.8 + 0.3 * this.rng()), C === 'K' ? 0 : C === 'D' ? -0.25 : 0.3); }
  private call(t: number, f: number, len: number, g: number) { const b = this.s.take('karnay', len > 0.9 ? 0 : 1); this.play(b, t, f / 110, g, 0.1, len * 0.96); }

  set(m: Mood, theme: Theme = this.theme) {
    if (m === this.mood && theme === this.theme) return; if (!this.wake()) return; const c = this.s.ctx!, t = c.currentTime; for (const a of this.sounding) a.gain.setTargetAtTime(0, t, 0.35); this.sounding.clear(); this.mood = m; this.theme = theme; this.verse = -1; this.lines = []; this.low = null; this.left = 0; this.step = 0; this.next = t + 0.25; this.coming = this.bench = null; this.rng = makeRng(Math.floor(Math.random() * 1e6)); if (m === 'off') return;
    this.P = PIECES[m === 'fight' || (m === 'book' && theme.startsWith('part')) ? theme : m === 'book' ? 'part0' : m]; this.oscs.forEach((o, i) => o.frequency.setTargetAtTime(this.P.tonic * [0.5, 0.5015, 0.75, 1.0008][i], t, 0.4)); const T = this.P.tonic; if (this.strings.size > 90) this.strings.clear(); this.plan(0); this.unit = this.coming!.unit; this.wet.gain.setTargetAtTime(m === 'fight' ? 0.22 : 0.5, t, 0.5);
    if (m === 'fight') { this.call(t + 0.2, T, 1.7, 0.16); if (theme !== 'night') this.call(t + 1.5, T * 1.5, 1.9, 0.14); this.hit('K', t + 0.2, 0.8); this.next = t + 2.2; } else if (m === 'won') { this.call(t, T, 0.6, 0.13); this.call(t + 0.6, T * 1.5, 1.8, 0.15); this.next = t + 2.4; } else if (m === 'lost') { this.hit('K', t, 1); this.next = t + 2.6; }
  }
  /** Called every frame. `heat` 0 to 1: how bad things are. */
  frame(heat: number, dt: number) {
    const c = this.s.ctx; if (!c || !this.bus) return; this.heat += (heat - this.heat) * Math.min(1, dt * (heat > this.heat ? 1.6 : 0.35)); const t = c.currentTime, on = this.mood !== 'off'; this.bus.gain.setTargetAtTime(on ? this.s.tune * (this.mood === 'fight' ? 1.1 : 1.7) : 0, t, on ? 0.5 : 0.8); if (!on) { this.droneG.gain.setTargetAtTime(0, t, 0.5); return; }
    // The bench: never more than a sliver of a frame, a larger one while nothing is moving on the screen.
    if (this.bench) { const until = performance.now() + (this.mood === 'fight' ? 0.9 : 3); while (this.bench && performance.now() < until) if (this.bench.next().done) this.bench = null; }
    const P = this.P, fight = this.mood === 'fight', h = this.heat; this.droneG.gain.setTargetAtTime(P.drone * (fight ? 0.35 + 0.6 * h : 0.55), t, 0.6); this.droneF.frequency.setTargetAtTime(280 + 90 * Math.sin(t * 0.21) + (fight ? 600 * h : 0), t, 0.3);
    if (fight) for (const l of this.lines) if (l.voice && this.sounding.has(l.voice)) l.voice.gain.setTargetAtTime(this.weight(l.line, true, h), t, 0.4);
    if (this.next < t - 0.5) this.next = t + 0.05; // the page was asleep
    while (this.next < t + 0.24) { this.beat(this.next, P, fight, h); this.next += this.unit * (1 + (this.rng() - 0.5) * 0.004); this.step++; }
  }
  private weight(l: Line, fight: boolean, h: number) { const g = l.g * LOUD[l.by as Wind]; return !fight ? g : (l.heat ?? 0) > h + 0.05 ? 0 : g * (0.75 + 0.45 * h); }
  private beat(t: number, P: Piece, fight: boolean, h: number) {
    const i = this.step % P.bar, bar = Math.floor(this.step / P.bar);
    // Verse by verse. When a verse has run out there is a bar or two of drums alone, and then the next.
    if (i === 0 && this.lines.every((l) => l.i >= l.notes.length && l.wait <= 0)) { if (this.left-- <= 0 && this.coming?.done) { const R = this.coming; this.verse = R.n; this.lines = R.lines; this.unit = R.unit; this.left = fight ? (h < 0.3 ? 2 : 0) : this.verse === P.verses.length - 1 ? 3 : 1; this.plan((this.verse + 1) % P.verses.length); } }
    const set = fight && h > 0.5 && P.hard ? P.hard : P.drums, ch = set[bar % 4 === 3 ? set.length - 1 : bar % Math.max(1, set.length - 1)][i]; if (ch !== '.' && !(fight && h < 0.12 && ch === 't')) this.hit(ch, t + 0.006 * this.rng(), (fight ? 0.45 + 0.6 * h : 0.4) * (i === 0 ? 1.08 : 1));
    if (P.low) { this.low ??= { line: { by: 'lute', at: P.low, g: 0 }, notes: read(P.low), i: 0, wait: 0 }; const l = this.low; if (l.wait-- <= 0) { const n = l.notes[l.i++ % l.notes.length]; l.wait = n.len - 1; if (n.d !== null && !(fight && h < 0.15)) this.play(this.strings.get(this.key('bass', this.hz(P, n.d - 7))), t, 1, fight ? 0.18 + 0.24 * h : 0.2, 0); } }
    for (const l of this.lines) {
      if (l.whole && l.i === 0) this.blow(l, t, this.weight(l.line, fight, h)); if (l.wait-- > 0 || l.i >= l.notes.length) continue; const n = l.notes[l.i++], by = l.line.by; l.wait = n.len - 1; if (!plucked(by) || n.d === null || (l.line.heat ?? 0) > h) continue; const d = n.d + (l.line.up ?? 0);
      this.pluck(by, t + 0.004 + 0.012 * this.rng(), this.hz(P, d), n.len * this.unit, n.len, l.line.g * (fight ? 0.75 + 0.45 * h : 1) * (i === 0 ? 1.12 : i % 2 ? 0.92 : 1), n.roll, this.hz(P, d + 1));
    }
  }
}
