// The score, written out in full and played by a band of my own instruments (src/game/phrase.ts, src/game/foundry.ts), one piece to a run:
//   npx tsx tools/score.ts <piece> <out dir>   then   score.py <out dir> <piece>   puts it in a room and packs it for the game.
// Nobody wrote down how Sasanian music went. The tunes, modes and rhythms are mine; harps, lutes, reed pipes, long horns, kettledrums and
// singers are the ones carved at Taq-e Bostan and named in the Middle Persian tale of Khusro and his page.
import { mkdirSync, writeFileSync } from 'node:fs';
import { phrase, string, type Tone, type Wind } from '../src/game/phrase';
import { make, SR } from '../src/game/foundry';
import { makeRng } from '../src/sim/rng';

/** Semitones above the tonic, neutral steps included. */
const MODES = { dusk: [0, 1.5, 3, 5, 7, 8, 10], court: [0, 1.6, 4, 5, 7, 8.6, 11], road: [0, 2, 3.5, 5, 7, 9, 10], iron: [0, 1, 3, 5, 7, 8, 10], /** For the desert, and for the grass. */ sand: [0, 1, 4, 5, 7, 8, 10], grass: [0, 2, 3, 5, 7, 9, 10], chant: [0, 2, 3, 5, 7, 8, 10] };
type By = Wind | 'lute' | 'harp' | 'bass';
/** One player or one desk of players. Tunes: scale step, a dot, eighths held; `-` rests; `~` trembles. A tune shorter than its section comes round again. */
interface Part { by: By; at: string; g: number; up?: number; /** How many play it. */ n?: number; /** Belongs to the layer that comes in when the fight goes badly. */ hot?: true; from?: number }
/** `ch` is the ground under a section: root steps with their lengths. The rest are how loudly each kind of player fills it in. */
interface Sec { bars: number; ch: string; parts: Part[]; drums?: string[]; hot?: string[]; bass?: number; arp?: number; strum?: number; pad?: number; brass?: number; /** Loudness at the start and the end. */ dyn?: [number, number]; fill?: number }
interface Piece { mode: keyof typeof MODES; tonic: number; beat: number; bar: number; /** Which eighths lean. */ lean: number[]; intro: number; wet: number; long: number; drone: number; secs: Sec[] }
const L = (at: string, g = 0.5, o: Partial<Part> = {}): Part => ({ by: 'lute', at, g, n: 3, ...o }), H = (at: string, g = 0.4, o: Partial<Part> = {}): Part => ({ by: 'harp', at, g, up: 7, n: 1, ...o }), N = (at: string, g = 0.3, o: Partial<Part> = {}): Part => ({ by: 'ney', at, g, up: 7, n: 1, ...o }), B = (at: string, g = 0.4, o: Partial<Part> = {}): Part => ({ by: 'horn', at, g, n: 3, ...o }), Z = (at: string, g = 0.2, o: Partial<Part> = {}): Part => ({ by: 'zurna', at, g, up: 7, n: 2, ...o }), C = (at: string, g = 0.4, o: Partial<Part> = {}): Part => ({ by: 'choir', at, g, n: 1, ...o });
const hot = (p: Part): Part => ({ ...p, hot: true });
// The tune of the house. It opens the game, comes back in pieces in every part, and is whole again in the last fight.
const A = '4.3 3.2 4.2 5.3 4.3 2.2 3.2 1.3 2.3 1.2 2.2 3.3 1.5~ 0.5', Bb = '4.3 3.2 4.2 7.3 6.3 5.2 4.2 5.3 4.3 2.2 3.2 1.3 0.10~', Cc = '7.3 8.2 9.2 8.3 7.3 6.2 5.2 4.3 5.3 4.2 3.2 4.3 2.5 1.5~', End = '2.3 1.2 0.2 -1.3 0.10~';
// Tunes for the parts of the world: the Persian towns, the Roman ones, the desert, the grass, the fires; and what is sung over a town that has been taken.
const Ia = '0.2 1.1 2.2 4.1 3.2 2.1 1.2 2.1 3.2 4.1 5.2 4.1 4.6~', Ib = '7.2 6.1 5.2 4.1 5.2 4.1 3.2 2.1 3.2 2.1 1.2 -1.1 0.6~', Ic = '4.3 5.3 7.6 6.2 5.1 4.3 5.6 4.3 3.3 2.6 1.2 2.1 3.3 4.6';
const Ra = '0.4 1.2 2.2 3.4 2.4 1.2 2.2 1.2 0.2 0.8', Rb = '4.4 3.2 4.2 5.4 4.4 3.2 2.2 1.2 2.2 0.8', Rc = '7.6 6.2 5.4 4.4 5.2 4.2 3.2 2.2 4.8';
const Sa = '0.3 1.2 2.3 3.2 4.4 3.1 2.2 1.3 2.2 3.1 2.2 1.3 -1.2 0.10~', Sb = '4.3 5.2 4.3 7.2 6.2 5.3 4.5 5.2 4.1 3.2 2.3 1.2 2.2 1.2 0.6~';
const Ga = '0.2 0.1 2.1 3.2 4.2 4.4 3.2 2.2 3.2 3.1 4.1 6.2 4.2 4.8', Gb = '7.4 6.2 4.2 6.2 4.2 3.4 2.2 3.2 4.2 3.2 0.8';
const Fa = '0.3 2.3 4.6 5.3 4.3 3.6 4.3 2.3 1.6 0.12~', Fb = '7.6 6.3 5.3 4.12 5.6 4.3 3.3 2.6 1.6';
const Wa = '4.6 5.2 4.3 3.1 2.4 3.4 1.4 0.8~', Wb = '7.4 8.2 7.2 5.4 4.4 5.3 4.1 3.2 2.2 1.8~';
const PIECES: Record<string, Piece> = {
  iran: { mode: 'court', tonic: 146.8, beat: 0.205, bar: 6, lean: [0, 3], intro: 2, wet: 0.26, long: 1.9, drone: 0.05, secs: [
    { bars: 2, ch: '0.12', strum: 0.3, parts: [], drums: ['D.tD.t'], dyn: [0.6, 0.75] },
    { bars: 8, ch: '0.12 3.6 4.6 3.12 4.6 0.6', bass: 0.3, strum: 0.16, parts: [L(`${Ia} ${Ib}`, 0.55, { n: 1 })], drums: ['D.td.t', 'D.tdtt'], dyn: [0.8, 0.9] },
    { bars: 8, ch: '4.12 0.12 3.12 4.12', bass: 0.3, arp: 0.24, parts: [N(Ic, 0.36), H('0.6 4.6 2.6 4.6', 0.2)], drums: ['d..d.t'], dyn: [0.85, 0.9] },
    { bars: 8, ch: '0.12 3.6 4.6 3.12 4.6 0.6', bass: 0.36, strum: 0.24, pad: 0.12, parts: [L(`${Ia} ${Ib}`, 0.5, { up: 7 }), N(`${Ia} ${Ib}`, 0.26), Z(`${Ia} ${Ib}`, 0.07)], drums: ['K.tD.t', 'KttDtt'], dyn: [1, 1.1], fill: 0.6 },
    { bars: 8, ch: '4.12 0.12 3.12 0.12', bass: 0.24, arp: 0.2, parts: [H(`${Ib} ${Ia}`, 0.5)], drums: ['d....t'], dyn: [0.8, 0.65] } ] },
  rome: { mode: 'chant', tonic: 110, beat: 0.37, bar: 8, lean: [0, 4], intro: 2, wet: 0.62, long: 5.4, drone: 0.16, secs: [
    { bars: 2, ch: '0.16', pad: 0.1, parts: [], dyn: [0.5, 0.7] },
    { bars: 4, ch: '0.16 3.8 0.8', pad: 0.12, parts: [C(Ra, 0.5)], dyn: [0.8, 0.9] },
    { bars: 4, ch: '0.8 3.8 4.8 0.8', pad: 0.16, parts: [C(Rb, 0.5), C(Rb, 0.3, { up: -7 })], dyn: [0.9, 1] },
    { bars: 4, ch: '0.16 -2.8 -1.8', pad: 0.12, arp: 0.14, parts: [H(Ra, 0.4), N(Rb, 0.24)], dyn: [0.8, 0.85] },
    { bars: 4, ch: '0.8 5.8 3.8 4.8', pad: 0.24, bass: 0.2, parts: [C(Rc, 0.5), C(Rc, 0.34, { up: -7 }), B(Rc, 0.14, { up: -7 })], dyn: [1, 1.1] },
    { bars: 4, ch: '0.8 3.8 4.8 0.8', pad: 0.12, parts: [C(Rb, 0.45)], dyn: [0.9, 0.7] } ] },
  desert: { mode: 'sand', tonic: 130.8, beat: 0.225, bar: 10, lean: [0, 3, 5, 8], intro: 1, wet: 0.2, long: 1.6, drone: 0.08, secs: [
    { bars: 1, ch: '0.10', strum: 0.2, parts: [], dyn: [0.6, 0.7] },
    { bars: 4, ch: '0.40', bass: 0.14, parts: [L(Sa, 0.6, { n: 1 })], dyn: [0.75, 0.85] },
    { bars: 4, ch: '0.20 3.10 0.10', bass: 0.24, parts: [N(Sb, 0.38), L('0.5 0.5', 0.16, { n: 1 })], drums: ['D..t.D.t..'], dyn: [0.85, 0.9] },
    { bars: 8, ch: '0.30 1.10 0.20 3.10 0.10', bass: 0.32, strum: 0.2, parts: [L(`${Sa} ${Sb}`, 0.55, { n: 2 }), N(`${Sa} ${Sb}`, 0.2)], drums: ['D..t.D.t..', 'D.tt.D.tt.'], dyn: [0.95, 1.05], fill: 0.4 },
    { bars: 4, ch: '0.40', parts: [N(Sa, 0.4, { up: 0 })], drums: ['d.........'], dyn: [0.8, 0.6] } ] },
  steppe: { mode: 'grass', tonic: 123.5, beat: 0.172, bar: 8, lean: [0, 3, 5], intro: 2, wet: 0.24, long: 2.2, drone: 0.14, secs: [
    { bars: 2, ch: '0.16', strum: 0.34, parts: [], drums: ['D..dD.d.'], dyn: [0.7, 0.8] },
    { bars: 8, ch: '0.32 -1.16 0.16', bass: 0.36, strum: 0.24, parts: [L(`${Ga} ${Ga}`, 0.5, { n: 2 }), C('0.32 -1.16 0.16', 0.2, { up: -7 })], drums: ['D..dD.d.', 'D..dD.dt'], dyn: [0.85, 0.95] },
    { bars: 8, ch: '3.16 -1.16 0.32', bass: 0.34, strum: 0.2, pad: 0.14, parts: [N(`${Gb} ${Gb}`, 0.38, { up: 0 }), C('3.16 -1.16 0.32', 0.24, { up: -7 })], drums: ['D..dD.d.'], dyn: [0.95, 1] },
    { bars: 8, ch: '0.32 -1.16 0.16', bass: 0.42, strum: 0.3, pad: 0.2, brass: 0.1, parts: [L(`${Ga} ${Gb}`, 0.55, { up: 7 }), B(`${Ga} ${Gb}`, 0.2)], drums: ['K..dK.dt', 'K.tdK.dt'], dyn: [1.05, 1.15], fill: 0.6 },
    { bars: 4, ch: '0.32', bass: 0.2, parts: [N(Ga, 0.34, { up: 0 })], drums: ['d..d....'], dyn: [0.85, 0.7] } ] },
  fire: { mode: 'dusk', tonic: 116.5, beat: 0.32, bar: 12, lean: [0, 6], intro: 1, wet: 0.5, long: 4.6, drone: 0.12, secs: [
    { bars: 1, ch: '0.12', arp: 0.2, parts: [], dyn: [0.5, 0.6] },
    { bars: 4, ch: '0.12 3.12 1.12 0.12', arp: 0.14, parts: [H(Fa, 0.5)], dyn: [0.75, 0.85] },
    { bars: 4, ch: '0.12 -3.12 -2.12 1.12', arp: 0.16, pad: 0.14, parts: [C(Fb, 0.36, { up: 0 }), N(Fb, 0.2, { up: 0 })], dyn: [0.85, 0.95] },
    { bars: 4, ch: '0.12 3.12 1.12 0.12', arp: 0.2, pad: 0.2, bass: 0.24, parts: [N(Fa, 0.38), C(Fa, 0.24, { up: 0 })], drums: ['d.....t.....'], dyn: [0.95, 1.05] },
    { bars: 4, ch: '0.12 -3.12 -2.12 0.12', arp: 0.18, parts: [H(Fb, 0.42, { up: 0 })], dyn: [0.8, 0.6] } ] },
  sack: { mode: 'iron', tonic: 110, beat: 0.31, bar: 8, lean: [0, 4], intro: 2, wet: 0.48, long: 4.2, drone: 0.18, secs: [
    { bars: 2, ch: '0.16', parts: [], drums: ['K.......', 'K.....d.'], dyn: [0.8, 0.9] },
    { bars: 4, ch: '0.16 1.8 0.8', pad: 0.12, parts: [N(Wa, 0.44)], drums: ['K.......', 'K.....d.'], dyn: [0.9, 0.95] },
    { bars: 4, ch: '0.16 1.8 0.8', pad: 0.16, bass: 0.24, parts: [C(Wa, 0.5), N(Wa, 0.2)], drums: ['K...d...', 'K...d.d.'], dyn: [1, 1.05] },
    { bars: 4, ch: '3.8 0.8 -2.8 1.8', pad: 0.24, bass: 0.3, brass: 0.1, parts: [C(Wb, 0.52), C(Wb, 0.3, { up: -7 }), Z(Wb, 0.08, { up: 0 })], drums: ['K..dK...', 'K..dK.DD'], dyn: [1.1, 1.2], fill: 0.5 },
    { bars: 4, ch: '0.16 1.8 0.8', pad: 0.1, parts: [C(Wa, 0.36), H('0.16 1.8 0.8', 0.2, { up: 0 })], drums: ['K.......'], dyn: [0.95, 0.8] } ] },
  title: { mode: 'dusk', tonic: 146.8, beat: 0.262, bar: 10, lean: [0, 3, 5, 7], intro: 2, wet: 0.34, long: 2.9, drone: 0.10, secs: [
    { bars: 2, ch: '0.10', arp: 0.3, parts: [], dyn: [0.5, 0.7] },
    { bars: 4, ch: '0.10 -3.10 1.10 0.10', arp: 0.16, parts: [H(A, 0.55, { up: 0 })], dyn: [0.7, 0.8] },
    { bars: 4, ch: '0.10 -2.10 -3.10 0.10', arp: 0.2, bass: 0.3, parts: [H(Bb, 0.45, { up: 0 }), N(Bb, 0.30)], drums: ['d.........', 'd.....t...'], dyn: [0.75, 0.85] },
    { bars: 4, ch: '0.10 3.10 -2.10 1.10', arp: 0.24, bass: 0.36, pad: 0.24, parts: [N(Cc, 0.36), L('0.3 2.2 4.5 5.3 3.2 0.5 3.3 2.2 -2.5 1.5 3.5', 0.24)], drums: ['D..d...t..', 'D..d..t.t.'], dyn: [0.8, 0.95], fill: 0.5 },
    { bars: 4, ch: '0.10 3.10 -2.10 0.10', arp: 0.2, bass: 0.45, pad: 0.42, strum: 0.2, parts: [B(Bb, 0.42), C(Bb, 0.34), L(Bb, 0.42, { up: 7 })], drums: ['K..D..tDt.', 'K..D.tD.tt'], dyn: [1, 1.05] },
    { bars: 4, ch: '3.10 0.10 -2.10 1.10', arp: 0.2, bass: 0.45, pad: 0.45, brass: 0.25, strum: 0.24, parts: [B(Cc, 0.45, { up: -7 }), L(Cc, 0.5), Z(Cc, 0.12, { up: 0 }), C(Cc, 0.4)], drums: ['K.tD.tK.Dt', 'K.tD.tKtDD'], dyn: [1.05, 1.15], fill: 0.9 },
    { bars: 4, ch: '0.10 -3.10 1.10 0.10', arp: 0.22, bass: 0.35, pad: 0.26, parts: [L(A, 0.45), H(A, 0.3)], drums: ['D..d..d.t.', 'D..d...t..'], dyn: [0.9, 0.75] },
    { bars: 4, ch: '0.10 -2.10 -3.10 0.10', arp: 0.18, bass: 0.2, pad: 0.16, parts: [N('4.3 3.2 4.2 7.3 6.3 5.2 4.2 5.3 ' + End, 0.34), H('-.10 -.10 0.5 4.5 7.10', 0.3)], drums: ['d.........', '..........'], dyn: [0.7, 0.55] } ] },
  part0: { mode: 'road', tonic: 146.8, beat: 0.222, bar: 7, lean: [0, 3, 5], intro: 2, wet: 0.24, long: 1.9, drone: 0.05, secs: [
    { bars: 2, ch: '0.14', strum: 0.34, parts: [], drums: ['D..t.t.'], dyn: [0.6, 0.75] },
    { bars: 8, ch: '0.14 3.7 4.7 0.14 -1.7 0.7', bass: 0.32, strum: 0.18, parts: [L('0.3 2.2 4.2 3.3 2.2 3.2 4.3 5.2 4.2 2.7 0.3 2.2 4.2 5.3 4.2 3.2 2.3 1.2 -1.2 0.7~', 0.55, { n: 1 })], drums: ['D..d.t.', 'D.td.tt'], dyn: [0.8, 0.9] },
    { bars: 8, ch: '0.14 3.7 4.7 3.14 4.7 0.7', bass: 0.34, strum: 0.18, arp: 0.14, parts: [L('4.3 5.2 6.2 7.5 6.2 5.3 4.2 3.2 4.7~ 4.3 5.2 6.2 7.3 8.2 6.2 5.3 4.2 3.2 2.7~', 0.5), N('4.3 5.2 6.2 7.5 6.2 5.3 4.2 3.2 4.7~ 4.3 5.2 6.2 7.3 8.2 6.2 5.3 4.2 3.2 2.7~', 0.2)], drums: ['D..D.t.', 'D.tD.tt'], dyn: [0.9, 1], fill: 0.5 },
    { bars: 8, ch: '4.14 3.7 1.7 4.14 3.7 0.7', bass: 0.36, arp: 0.24, pad: 0.2, parts: [N('7.3 6.2 5.2 6.3 4.4 5.3 3.2 2.2 3.7 7.3 8.2 9.2 8.3 7.4 6.3 5.2 4.2 4.7~', 0.36), L('0.3 4.2 4.2 0.3 4.2 4.2', 0.2)], drums: ['D..d.t.', 'D..d.tt'], dyn: [0.9, 0.95] },
    { bars: 8, ch: '0.14 3.7 4.7 0.14 4.7 0.7', bass: 0.42, strum: 0.28, pad: 0.22, parts: [L('0.3 2.2 4.2 3.3 2.2 3.2 4.3 5.2 4.2 2.7 0.3 2.2 4.2 5.3 4.2 3.2 2.3 1.2 -1.2 0.7~', 0.55, { up: 7 }), Z('0.3 2.2 4.2 3.3 2.2 3.2 4.3 5.2 4.2 2.7 0.3 2.2 4.2 5.3 4.2 3.2 2.3 1.2 -1.2 0.7~', 0.12), B('0.14 3.7 4.7 0.14 4.7 0.7', 0.18, { up: -7 })], drums: ['K.tD.tt', 'KttDtDt'], dyn: [1.05, 1.15], fill: 0.8 },
    { bars: 8, ch: '-1.14 3.7 4.7 0.14 -1.7 0.7', bass: 0.3, arp: 0.18, parts: [H('4.3 3.2 2.2 4.7 3.3 2.2 1.2 2.7 0.3 2.2 1.2 -1.7 1.3 0.2 -1.2 0.7~', 0.45), N('-.28 0.7 2.7 1.7 0.7', 0.2)], drums: ['d..d.t.', 'd....t.'], dyn: [0.85, 0.7] } ] },
  part1: { mode: 'court', tonic: 130.8, beat: 0.238, bar: 8, lean: [0, 3, 6], intro: 2, wet: 0.30, long: 2.5, drone: 0.07, secs: [
    { bars: 2, ch: '0.16', parts: [B('0.4 4.12', 0.4)], drums: ['K.....k.', 'K..k.DDD'], dyn: [0.9, 0.9] },
    { bars: 8, ch: '0.16 3.8 4.8 0.16 1.8 0.8', bass: 0.4, strum: 0.24, parts: [L('0.3 1.1 2.2 4.2 3.3 2.1 1.4 2.3 3.1 4.2 5.2 4.8~ 0.3 1.1 2.2 4.2 5.3 4.1 3.4 2.3 1.1 0.2 1.2 0.8~', 0.52)], drums: ['K..Dd.t.', 'K..D.tDt'], dyn: [0.9, 1] },
    { bars: 8, ch: '0.16 3.8 4.8 5.16 4.8 0.8', bass: 0.45, strum: 0.22, pad: 0.34, parts: [B('0.4 2.2 4.2 5.6 4.2 3.4 2.4 4.8 7.4 5.2 4.2 5.6 4.2 3.2 2.2 1.4 0.8', 0.44), H('0.1 2.1 4.1 7.1 4.1 2.1 4.1 2.1', 0.2)], drums: ['K.tDK.tt', 'K.tDKtDt'], dyn: [1, 1.1], fill: 0.8 },
    { bars: 8, ch: '0.16 1.8 0.8 3.16 1.8 0.8', bass: 0.3, arp: 0.24, parts: [N('4.3 5.1 6.2 7.2 8.3 7.1 6.4 5.3 6.1 5.2 4.2 4.8~ 7.3 6.1 5.2 6.2 5.3 4.1 3.4 4.3 3.1 2.2 1.2 0.8~', 0.36)], drums: ['d..d..t.', 'd..d.tt.'], dyn: [0.8, 0.9] },
    { bars: 8, ch: '0.16 3.8 4.8 5.8 3.8 4.8 0.8', bass: 0.5, strum: 0.3, pad: 0.42, brass: 0.26, parts: [L('0.3 1.1 2.2 4.2 3.3 2.1 1.4 2.3 3.1 4.2 5.2 4.8~ 0.3 1.1 2.2 4.2 5.3 4.1 3.4 2.3 1.1 0.2 1.2 0.8~', 0.55, { up: 7 }), Z('0.3 1.1 2.2 4.2 3.3 2.1 1.4 2.3 3.1 4.2 5.2 4.8~ 0.3 1.1 2.2 4.2 5.3 4.1 3.4 2.3 1.1 0.2 1.2 0.8~', 0.18), C('4.8 5.8 3.8 4.8 5.8 3.8 4.8 0.8', 0.4)], drums: ['K.tDK.Dt', 'KttDKtDD'], dyn: [1.1, 1.2], fill: 1 },
    { bars: 6, ch: '0.16 -2.8 1.8 0.16', bass: 0.3, arp: 0.2, parts: [H('4.4 2.4 3.4 1.4 2.8 -2.4 0.4 1.8 0.16', 0.42), B('-.32 0.8 4.8', 0.16)], drums: ['K.....k.', 'K..k..t.'], dyn: [0.85, 0.7] } ] },
  part2: { mode: 'court', tonic: 138.6, beat: 0.282, bar: 5, lean: [0, 2], intro: 4, wet: 0.36, long: 3.0, drone: 0.12, secs: [
    { bars: 4, ch: '0.20', arp: 0.24, parts: [], dyn: [0.5, 0.7] },
    { bars: 8, ch: '0.10 1.10 3.10 0.10', arp: 0.14, bass: 0.22, parts: [H('4.2 5.3 3.2 1.3 2.2 4.3 0.5 4.2 5.3 7.2 6.3 5.2 3.3 4.5~', 0.5, { up: 0 })], drums: ['d....', '.....'], dyn: [0.75, 0.85] },
    { bars: 8, ch: '3.10 1.10 0.10 1.10', arp: 0.2, bass: 0.26, pad: 0.2, parts: [N('8.2 7.3 6.2 5.3 6.2 4.3 5.5 3.2 4.3 5.2 7.3 6.2 5.3 4.5~', 0.36)], drums: ['d..t.', 'd....'], dyn: [0.8, 0.95] },
    { bars: 8, ch: '0.10 3.10 1.10 0.10', arp: 0.22, bass: 0.36, pad: 0.4, parts: [L('4.2 5.3 3.2 1.3 2.2 4.3 0.5 4.2 5.3 7.2 6.3 5.2 3.3 4.5~', 0.45, { n: 4 }), C('4.10 3.10 5.10 4.10', 0.4), N('4.2 5.3 3.2 1.3 2.2 4.3 0.5 4.2 5.3 7.2 6.3 5.2 3.3 4.5~', 0.18)], drums: ['D..d.', 'D..tt'], dyn: [0.95, 1.1], fill: 0.4 },
    { bars: 8, ch: '-2.10 3.10 1.10 0.10', bass: 0.4, pad: 0.46, brass: 0.2, arp: 0.18, parts: [B('7.5 8.2 7.3 5.5 6.2 4.3 3.5 5.2 3.3 1.5 0.5', 0.3), C('0.5 1.2 0.3 5.5 6.2 4.3 3.5 5.2 3.3 1.5 0.5', 0.35, { up: 0 }), H('7.1 8.1 7.1 4.1 2.1', 0.18)], drums: ['K..d.', 'K..Dt'], dyn: [1.1, 1] },
    { bars: 8, ch: '0.10 1.10 3.10 0.10', arp: 0.16, bass: 0.2, parts: [H('0.5 1.5 0.3 -2.2 0.5 4.2 3.3 1.5 0.10', 0.42), N('-.20 6.2 5.3 3.2 1.3 0.10', 0.24)], drums: ['d....', '.....', '...t.', '.....'], dyn: [0.8, 0.6] } ] },
  part3: { mode: 'dusk', tonic: 123.5, beat: 0.34, bar: 10, lean: [0, 3, 5, 7], intro: 1, wet: 0.42, long: 3.6, drone: 0.16, secs: [
    { bars: 1, ch: '0.10', parts: [], drums: ['k.........'], dyn: [0.5, 0.7] },
    { bars: 4, ch: '0.20 -2.10 0.10', bass: 0.16, parts: [N('4.6 3.4 2.6 1.4 0.10 -.2 1.3 2.5', 0.4)], drums: ['k.........', '..........'], dyn: [0.75, 0.8] },
    { bars: 4, ch: '0.10 -3.10 1.10 0.10', arp: 0.14, bass: 0.24, pad: 0.28, parts: [H('4.3 3.2 4.2 5.3 4.3 2.2 3.2 1.13~ 0.10', 0.48, { up: 0 })], drums: ['k.....d...'], dyn: [0.8, 0.9] },
    { bars: 4, ch: '3.10 0.10 -2.10 1.10', arp: 0.16, bass: 0.3, pad: 0.42, parts: [N('7.6 8.4 7.4 6.2 5.4 4.10 5.3 4.2 3.5', 0.38), C('3.10 4.10 5.10 3.10', 0.36)], drums: ['K.....d...', 'k.....d.t.'], dyn: [0.9, 1.05] },
    { bars: 4, ch: '0.10 3.10 -2.10 0.10', bass: 0.4, pad: 0.5, arp: 0.14, parts: [C(Bb, 0.5), B(Bb, 0.26, { up: -7 }), H(Bb, 0.3)], drums: ['K..k..K.d.', 'K..k..KDDD'], dyn: [1.1, 1.15], fill: 0.7 },
    { bars: 4, ch: '-3.10 -2.10 1.10 0.10', bass: 0.2, arp: 0.12, parts: [H('2.3 1.2 0.2 -1.3 0.10~ 4.3 3.2 1.5 0.10~', 0.4, { up: 0 }), N('-.20 4.5 3.5 1.5 0.5', 0.24)], drums: ['k.........', '..........'], dyn: [0.85, 0.6] } ] },
  dream: { mode: 'court', tonic: 164.8, beat: 0.285, bar: 12, lean: [0, 3, 6, 9], intro: 1, wet: 0.5, long: 4.2, drone: 0.10, secs: [
    { bars: 1, ch: '0.12', arp: 0.3, parts: [], dyn: [0.5, 0.7] },
    { bars: 4, ch: '0.12 5.12 3.12 0.12', arp: 0.26, pad: 0.24, parts: [H('0.1 2.1 4.1 6.1 7.2 9.6 8.2 7.4 6.2 4.4 5.2 6.1 7.1 8.2 7.6 4.2 5.2 3.2 4.6~', 0.42)], dyn: [0.8, 0.9] },
    { bars: 4, ch: '1.12 0.12 5.12 4.12', arp: 0.26, pad: 0.42, parts: [N('8.6 9.4 8.2 7.12 5.6 7.4 6.2 4.12', 0.32), H('1.1 3.1 5.1 7.1 8.2 10.6 9.2 8.2 7.8', 0.3)], dyn: [0.9, 1] },
    { bars: 4, ch: '0.12 3.12 1.12 0.12', arp: 0.3, pad: 0.5, bass: 0.22, parts: [C('4.6 5.6 7.12 6.6 5.6 4.12', 0.5), H('7.2 9.2 11.2 9.2 7.2 4.2', 0.3), N('-.24 6.6 5.6 4.12', 0.2)], dyn: [1.05, 1.05] },
    { bars: 4, ch: '5.12 3.12 1.12 0.12', arp: 0.24, pad: 0.26, parts: [H('9.3 8.3 7.6 5.3 6.3 7.6 4.3 5.3 3.3 1.3 0.12~', 0.42)], dyn: [0.9, 0.7] } ] },
  won: { mode: 'road', tonic: 146.8, beat: 0.222, bar: 10, lean: [0, 3, 5, 7], intro: 1, wet: 0.32, long: 2.6, drone: 0.05, secs: [
    { bars: 1, ch: '0.10', parts: [B('0.3 2.2 4.5', 0.45)], drums: ['K..K.KDDDD'], dyn: [1, 1.1] },
    { bars: 8, ch: '0.10 3.10 4.10 0.10', bass: 0.45, strum: 0.32, pad: 0.4, brass: 0.2, parts: [B(Bb + ' ' + Cc, 0.45), L(Bb + ' ' + Cc, 0.5, { up: 7 }), Z(Bb + ' ' + Cc, 0.12, { up: 0 })], drums: ['K..D.tK.tt', 'K..D.D.tDt'], dyn: [1.1, 1.05], fill: 0.8 },
    { bars: 8, ch: '0.10 -2.10 3.10 0.10', bass: 0.34, strum: 0.2, arp: 0.2, parts: [L(A + ' ' + Bb, 0.5), N(A + ' ' + Bb, 0.24)], drums: ['D..d.td.t.', 'D..d.tdttt'], dyn: [0.95, 0.9] },
    { bars: 4, ch: '0.10 3.10 4.10 0.10', bass: 0.26, arp: 0.26, pad: 0.2, parts: [H(A, 0.45, { up: 0 })], drums: ['d..d...t..'], dyn: [0.8, 0.7] } ] },
  lost: { mode: 'dusk', tonic: 110, beat: 0.42, bar: 10, lean: [0, 5], intro: 1, wet: 0.45, long: 4, drone: 0.2, secs: [
    { bars: 1, ch: '0.10', parts: [], drums: ['K.........'], dyn: [0.8, 0.7] },
    { bars: 4, ch: '0.20 -2.10 0.10', bass: 0.16, pad: 0.16, parts: [N('4.6 3.4 4.4 5.6 -.2 4.3 2.2 3.3 1.10', 0.42)], drums: ['k.........', '..........'], dyn: [0.8, 0.9] },
    { bars: 4, ch: '-3.10 -2.10 1.10 0.10', bass: 0.24, pad: 0.46, parts: [C('2.10 1.10 3.5 1.5 0.10', 0.5), H('4.3 2.2 3.2 1.3 -1.3 1.2 0.5', 0.34, { up: 0 })], drums: ['k.....k...', 'k.........'], dyn: [1, 0.8] } ] },
};
const O1 = '0.1 -.1 0.1 1.1 -.1 0.1 2.2 1.1 0.1', O2 = '0.1 0.1 3.1 2.1 1.1 2.1 1.1 0.1 1.1 -1.1', D1 = '4.3 4.2 3.2 4.3 5.3 4.2 3.2 2.3 3.3 2.2 1.2 2.3 1.5 0.5', D1b = '4.3 4.2 3.2 4.3 5.3 4.2 3.2 2.3 3.3 4.2 5.2 6.3 7.10~', D2 = '7.3 7.2 6.2 5.3 6.3 5.2 4.2 5.3 4.3 3.2 4.2 5.3 4.10~', D3 = '0.3 1.2 2.2 3.3 4.10~ 2.3 3.2 4.2 5.3 7.10~', D4 = '9.3 8.2 7.2 8.3 7.3 6.2 5.2 6.3 5.3 4.2 3.2 2.3 1.5 0.5';
PIECES.duel = { mode: 'dusk', tonic: 110, beat: 0.168, bar: 10, lean: [0, 3, 5, 7], intro: 2, wet: 0.17, long: 1.5, drone: 0.08, secs: [
  { bars: 2, ch: '0.10', parts: [L(O1, 0.34, { n: 2 })], drums: ['D..d....t.'], hot: ['K..K....tt'], dyn: [0.8, 0.9] },
  { bars: 8, ch: '0.20 -2.10 0.10', bass: 0.36, parts: [L(O1, 0.26, { n: 2 }), H(D1 + ' ' + D1b, 0.36, { up: 0 }), hot(L(D1 + ' ' + D1b, 0.5)), hot(B('0.20 -2.10 0.10', 0.24))], drums: ['D.td..d.t.', 'D.tD.dD.tt'], hot: ['K..DK.D.Dt', 'K.tDK.DtDD'], dyn: [0.9, 1] },
  { bars: 8, ch: '3.20 -2.10 0.10', bass: 0.4, strum: 0.16, parts: [L(D2, 0.42), hot(Z(D2, 0.26, { up: 0 })), hot(B('3.10 0.10 -2.10 0.10', 0.36, { up: 0 }))], drums: ['D.tD.D.t.t', 'D.tDtD.ttt'], hot: ['K.tDtKtDtt', 'KttDtKtDDD'], dyn: [1, 1.1], fill: 0.9 },
  { bars: 4, ch: '0.10', bass: 0.3, parts: [N('4.10~ 5.5 4.5 3.10~ 1.10', 0.34), hot(C('0.20 1.20', 0.42))], drums: ['D.....d...', 'D..d......'], hot: ['K.K...KtKt', 'K.K...DDDD'], dyn: [0.85, 0.9] },
  { bars: 8, ch: '0.10 4.10 -2.10 3.10', bass: 0.42, parts: [L(O2, 0.3, { n: 2 }), N(D3, 0.24), hot(B(D3, 0.5)), hot(C('0.10 4.10 5.10 3.10', 0.34))], drums: ['D.tD.D.tDt', 'D.tDtD.Dtt'], hot: ['K.tDKtDtDt', 'KtKDKtDDDD'], dyn: [1, 1.15], fill: 1 },
  { bars: 8, ch: '3.10 0.10 -2.10 0.10', bass: 0.45, strum: 0.2, parts: [L(D4, 0.45), hot(Z(D4, 0.28, { up: 0 })), hot(B(D4, 0.4, { up: -7 })), hot(C('3.10 4.10 5.10 4.10', 0.42))], drums: ['D.tD.D.tDt', 'D.tDtDtDtt'], hot: ['K.KDtKtDtt', 'KtKDtKtDDD'], dyn: [1.15, 1.1], fill: 0.6 },
  { bars: 8, ch: '0.10 -3.10 1.10 0.10', bass: 0.34, parts: [L(O1, 0.24, { n: 2 }), H(A, 0.4, { up: 0 }), N('-.40 ' + D1, 0.2), hot(L(A, 0.42, { up: 7 })), hot(B('0.10 -3.10 1.10 0.10', 0.28))], drums: ['D..d.td.t.', 'D..d..d.tt'], hot: ['K..DK.D.D.', 'K.tDK.DtDt'], dyn: [0.95, 0.9], fill: 0.4 } ] };
const W1 = '0.3 4.3 3.2 4.2 5.2 4.9 3.3 2.3 3.3 1.2 2.2 1.2 0.9 -.3', W2 = '7.3 7.3 8.2 7.2 5.2 4.9 5.3 4.3 3.3 4.2 3.2 1.2 0.12~', WO = '0.1 0.1 0.1 1.1 0.1 0.1 3.1 1.1 2.1 1.1 0.1 -1.1';
PIECES.war = { mode: 'iron', tonic: 98, beat: 0.152, bar: 12, lean: [0, 3, 6, 8, 10], intro: 2, wet: 0.2, long: 1.9, drone: 0.09, secs: [
  { bars: 2, ch: '0.12', parts: [B('0.12 4.12', 0.3)], drums: ['K..K..D..D..', 'K..K..D.DDDD'], hot: ['K..K..K.K.K.'], dyn: [0.9, 1] },
  { bars: 8, ch: '0.24 1.12 0.12', bass: 0.42, parts: [L(WO, 0.3), B(W1, 0.32), hot(B(W1, 0.42, { up: -7, n: 2 })), hot(L(WO, 0.36, { up: 7, n: 2 }))], drums: ['K..K..D..D..', 'K..K.tD..Dtt'], hot: ['K.KK.KD.DDtt', 'K.KKtKD.DDDD'], dyn: [0.95, 1.05] },
  { bars: 8, ch: '3.12 0.12 1.12 0.12', bass: 0.46, strum: 0.2, parts: [L(W2, 0.45), hot(Z(W2, 0.3, { up: 0 })), hot(C('5.12 4.12 5.12 4.12', 0.44)), hot(B('3.12 0.12 1.12 0.12', 0.34))], drums: ['K..K.tD..Dtt', 'K.tK.tD.DDtt'], hot: ['K.KK.KD.DDtt', 'KtKKtKDtDDDD'], dyn: [1.05, 1.15], fill: 1 },
  { bars: 8, ch: '0.24 -2.24 1.24 0.24', bass: 0.34, pad: 0.4, parts: [C('4.12 5.12 3.12 4.12 7.12 8.12 5.12 4.12', 0.5), H('0.1 4.1 7.1 4.1 7.1 4.1 0.1 4.1 7.1 4.1 7.1 4.1', 0.16), hot(B('0.12 1.12 3.12 1.12', 0.4))], drums: ['K.....D.....', 'K.....D..D..'], hot: ['K..K..K..K..', 'K..K..K.KKKK'], dyn: [0.95, 1.1], fill: 0.9 },
  { bars: 8, ch: '0.12 3.12 1.12 0.12', bass: 0.5, strum: 0.24, parts: [B(W1, 0.46), L(W1, 0.45, { up: 7 }), hot(Z(W1, 0.28)), hot(C('0.12 3.12 1.12 0.12', 0.44, { up: 7 })), hot(L(WO, 0.4))], drums: ['K.tK.KD.tDtt', 'K.tKtKD.DDtt'], hot: ['KtKKtKDtDDtt', 'KKKKtKDDDDDD'], dyn: [1.15, 1.2], fill: 0.8 },
  { bars: 6, ch: '0.12 -1.12 0.12', bass: 0.36, parts: [L(WO, 0.3, { n: 2 }), Z('-.24 4.6 3.6 1.12~', 0.12, { up: 0 }), hot(B('0.6 4.6 3.6 1.6', 0.36))], drums: ['K..K..D..D..'], hot: ['K..K.KD..DDD'], dyn: [1, 0.95] } ] };
const E1 = '0.4 1.4 3.6 1.2 4.4 3.2 1.2 0.8', E2 = '7.4 8.4 7.6 5.2 4.4 5.2 4.2 3.8', E3 = '4.8 5.8 3.8 1.8';
PIECES.beast = { mode: 'iron', tonic: 82.4, beat: 0.25, bar: 8, lean: [0, 4, 6], intro: 2, wet: 0.24, long: 2.4, drone: 0.16, secs: [
  { bars: 2, ch: '0.8', parts: [], drums: ['K...K...'], hot: ['K.K.K.KK'], dyn: [0.9, 1] },
  { bars: 8, ch: '0.16 1.8 0.8', bass: 0.5, parts: [B(E1, 0.46, { n: 4 }), hot(C('0.16 1.8 0.8', 0.5, { up: 7 }))], drums: ['K...K.d.', 'K...K.DD'], hot: ['K.tKK.DD', 'K.KKKDDD'], dyn: [1, 1.05] },
  { bars: 8, ch: '0.8 1.8 3.8 1.8', bass: 0.5, pad: 0.44, parts: [L('0.1 0.1 1.1 0.1 3.1 1.1 0.1 -1.1', 0.42, { up: 7 }), hot(Z(E2, 0.26, { up: 7 })), hot(B(E3, 0.5))], drums: ['K..KK.DD', 'K..KKtDt'], hot: ['K.KKKtDD', 'KtKKKDDD'], dyn: [1.05, 1.15], fill: 1 },
  { bars: 4, ch: '0.16', bass: 0.3, parts: [C('0.16 1.16', 0.5, { up: 7 })], drums: ['K.......', 'K.....k.'], hot: ['K...K...', 'K.K.KKKK'], dyn: [0.9, 1] },
  { bars: 8, ch: '0.8 3.8 1.8 0.8', bass: 0.55, brass: 0.36, parts: [B(E1, 0.5, { n: 4 }), L(E1, 0.5, { up: 7 }), hot(C(E3, 0.55, { up: 7 })), hot(Z(E1, 0.22, { up: 14 }))], drums: ['K.tKK.DD', 'K.KKKtDD'], hot: ['KtKKKDDD', 'KKKKDDDD'], dyn: [1.15, 1.2], fill: 0.9 } ] };
const N1 = '-.7 4.5 5.9 -.7 7.5 6.2 5.7 4.14', N2 = '4.3 5.2 4.2 3.3 2.2 1.2 2.7 0.7~ 4.3 5.2 7.2 6.3 5.2 3.2 4.14~';
PIECES.night = { mode: 'court', tonic: 116.5, beat: 0.192, bar: 7, lean: [0, 3, 5], intro: 4, wet: 0.36, long: 2.8, drone: 0.15, secs: [
  { bars: 4, ch: '0.28', parts: [], drums: ['d......', '.......', 'd..t...'], dyn: [0.7, 0.8] },
  { bars: 8, ch: '0.28 1.28', bass: 0.26, parts: [N(N1, 0.34), hot(L('0.1 0.1 1.1 0.2 -1.2', 0.4, { n: 2 })), hot(B('0.28 1.28', 0.24))], drums: ['d......', '....t..', 'd..t...', 'd...t.t'], hot: ['K.tD.tt', 'K..D.tD'], dyn: [0.85, 0.95] },
  { bars: 8, ch: '0.14 1.14 3.14 0.14', bass: 0.32, arp: 0.18, parts: [H(N2, 0.42, { up: 0 }), hot(Z(N2, 0.2, { up: 0 })), hot(L('0.1 1.1 0.1 4.2 3.2', 0.36))], drums: ['d..d.t.', 'd..d...'], hot: ['K.tDtDD', 'KttDtDD'], dyn: [0.9, 1], fill: 0.5 },
  { bars: 8, ch: '5.14 4.14 1.14 0.14', bass: 0.32, pad: 0.36, parts: [C('5.14 4.14 5.14 4.14', 0.4), H('7.3 8.2 7.2 4.7 5.3 4.2 3.2 1.7', 0.24), hot(B('0.7 1.7 3.7 1.7', 0.4))], drums: ['K......', 'k..t...'], hot: ['K..K.KK', 'K..KtDD'], dyn: [0.95, 1.05], fill: 0.7 },
  { bars: 8, ch: '0.14 1.14 3.14 0.14', bass: 0.36, parts: [L(N2, 0.42), N('4.14 5.14 7.14 4.14', 0.2), hot(Z(N2, 0.24)), hot(C('0.14 1.14 3.14 0.14', 0.4, { up: 7 }))], drums: ['D..d.tt', 'D..dtd.'], hot: ['KttD.tt', 'KtDDtDD'], dyn: [1.05, 0.95] } ] };
const S1 = '0.3 4.2 4.2 5.3 4.2 3.2 4.3 2.2 3.2 1.7~ 0.3 4.2 4.2 5.3 7.2 6.2 5.3 4.2 6.2 4.7~', S2 = '7.3 8.2 9.2 8.3 7.2 6.2 7.3 5.2 6.2 4.7~ 5.3 4.2 3.2 4.3 2.2 1.2 2.3 1.2 -1.2 0.7~', SO = '0.1 0.1 0.1 1.1 0.1 2.1 1.1 0.1 0.1 0.1 1.1 0.1 3.1 2.1';
PIECES.boss = { mode: 'dusk', tonic: 103.8, beat: 0.176, bar: 7, lean: [0, 3, 5], intro: 2, wet: 0.24, long: 2.1, drone: 0.12, secs: [
  { bars: 2, ch: '0.14', parts: [B('0.7 4.7', 0.4)], drums: ['K..D.D.', 'K.DDDDD'], dyn: [1, 1.05] },
  { bars: 8, ch: '0.14 -2.7 1.7 0.14 4.7 0.7', bass: 0.42, parts: [L(SO, 0.32), H(S1, 0.3, { up: 0 }), hot(B(S1, 0.48)), hot(L(SO, 0.34, { up: 7, n: 2 }))], drums: ['K..D.D.', 'K.tD.Dt'], hot: ['KttDtDD', 'KtKDtDD'], dyn: [1, 1.05] },
  { bars: 8, ch: '3.14 0.7 4.7 -2.14 1.7 0.7', bass: 0.46, strum: 0.2, parts: [L(S2, 0.46), hot(Z(S2, 0.28, { up: 0 })), hot(C('5.14 4.7 6.7 5.14 3.7 4.7', 0.46))], drums: ['K.tD.Dt', 'K.tDtDt'], hot: ['KtKDtDD', 'KKKDDDD'], dyn: [1.05, 1.15], fill: 1 },
  { bars: 8, ch: '0.28 -2.14 1.14', bass: 0.3, pad: 0.44, parts: [C('4.7 5.7 3.7 4.7 7.7 8.7 5.7 4.7', 0.5), N('-.28 4.7 5.7 3.7 1.7', 0.2), hot(B('0.14 1.14', 0.34)), hot(L(SO, 0.32))], drums: ['K......', 'K..k...'], hot: ['K..K.K.', 'K.KKtKK'], dyn: [0.9, 1.1], fill: 1 },
  { bars: 8, ch: '0.14 -2.7 1.7 0.14 4.7 0.7', bass: 0.52, strum: 0.26, brass: 0.2, parts: [B(S1, 0.48), L(S1, 0.45, { up: 7 }), hot(Z(S1, 0.28)), hot(C(S1, 0.45)), hot(L(SO, 0.36))], drums: ['K.tD.Dt', 'KttD.DD'], hot: ['KtKDtDD', 'KKKDDDD'], dyn: [1.15, 1.2], fill: 0.8 },
  { bars: 8, ch: '3.14 0.7 4.7 0.28', bass: 0.36, parts: [L(SO, 0.3), H(S2, 0.32, { up: 0 }), hot(Z(S2, 0.2, { up: 0 })), hot(B('3.14 0.7 4.7 0.28', 0.34))], drums: ['K..D.d.', 'K..D.dt'], hot: ['K.tDtDt', 'KttDtDD'], dyn: [1.05, 0.95] } ] };
PIECES.last = { mode: 'dusk', tonic: 98, beat: 0.225, bar: 10, lean: [0, 3, 5, 7], intro: 1, wet: 0.36, long: 3.0, drone: 0.17, secs: [
  { bars: 1, ch: '0.10', parts: [], drums: ['K....k....'], dyn: [0.9, 0.9] },
  { bars: 4, ch: '0.10 -3.10 1.10 0.10', bass: 0.3, pad: 0.4, parts: [C('4.10 5.10 3.10 4.10', 0.5), hot(B('0.10 -3.10 1.10 0.10', 0.36))], drums: ['K....k....', 'K....k..d.'], hot: ['K..D.K.D.t', 'K..D.K.DDD'], dyn: [0.9, 1] },
  { bars: 8, ch: '0.10 -3.10 1.10 0.10 0.10 3.10 -2.10 0.10', bass: 0.36, pad: 0.3, parts: [H(A + ' ' + Bb, 0.42, { up: 7 }), N('-.40 ' + Bb, 0.28), hot(B(A + ' ' + Bb, 0.5)), hot(L('0.1 0.1 1.1 0.1 0.1 2.1 1.1 0.1 1.1 -1.1', 0.34))], drums: ['K..d.k..d.', 'K..d.k.dtt'], hot: ['K.tD.K.DtD', 'KttD.KtDDD'], dyn: [1, 1.1], fill: 0.9 },
  { bars: 4, ch: '3.10 0.10 -2.10 1.10', bass: 0.45, pad: 0.45, brass: 0.2, parts: [C(Cc, 0.5), L(Cc, 0.45, { up: 7 }), hot(Z(Cc, 0.26)), hot(B(Cc, 0.42, { up: -7 }))], drums: ['K..D.K.D.t', 'K..D.K.DDt'], hot: ['K.KDtKtDtD', 'KKKDtKDDDD'], dyn: [1.15, 1.2], fill: 1 },
  { bars: 4, ch: '0.10 3.10 -2.10 0.10', bass: 0.5, strum: 0.24, pad: 0.45, parts: [B(Bb, 0.42), C(Bb, 0.5), hot(L(Bb, 0.5, { up: 7 })), hot(Z(Bb, 0.26))], drums: ['K..D.K.D.t', 'K.tD.KtDDD'], hot: ['K.KDtKtDtD', 'KKKDKKDDDD'], dyn: [1.2, 1.1] },
  { bars: 4, ch: '0.10 -2.10 -3.10 0.10', bass: 0.26, parts: [N('4.3 3.2 4.2 7.3 6.3 5.2 4.2 5.3 ' + End, 0.36), H('0.5 4.5 7.10', 0.24), hot(C('0.10 5.10 4.10 4.10', 0.4))], drums: ['K....k....', 'K.........'], hot: ['K..D.K.D..', 'K..D.K.Dtt'], dyn: [0.9, 0.8] } ] };

type F = Float32Array; const done = <T>(g: Generator<void, T>) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
interface Note { d: number | null; len: number; roll: boolean }
const read = (s: string): Note[] => s.split(' ').map((w) => { const roll = w.endsWith('~'), q = roll ? w.slice(0, -1) : w, k = q.lastIndexOf('.'), d = q.slice(0, k); return { d: d === '-' || d === '' ? null : +d, len: +q.slice(k + 1), roll }; });
const [, , name, out] = process.argv, P = PIECES[name]; if (!P) { console.log(Object.keys(PIECES).join(' ')); process.exit(0); }
for (const [k, s] of P.secs.entries()) for (const p of [...s.parts.map((q) => q.at), s.ch]) { const n = read(p).reduce((a, b) => a + b.len, 0); if (n % P.bar) console.log(`${name} section ${k}: "${p}" is ${n} eighths, not whole bars of ${P.bar}`); }
const rng = makeRng(name.length * 977 + name.charCodeAt(0)), U = P.beat, body = P.secs.slice(1), X = 4, secs = [...P.secs, ...body]; // the body twice, so that the end runs into the beginning
const intro = P.secs[0].bars * P.bar * U, loop = body.reduce((a, s) => a + s.bars, 0) * P.bar * U, total = intro + loop + X + 1, LEN = Math.ceil((total + 5) * SR);
// Two layers, each with a dry and a sent-to-the-room pair.
const bus = () => ({ l: new Float32Array(LEN), r: new Float32Array(LEN), wl: new Float32Array(LEN), wr: new Float32Array(LEN) }), cool = bus(), hotb = bus(), /** Whoever has the tune, kept apart so that he can be set above the rest. */ coolLead = bus(), hotLead = bus(), marks: number[] = []; type Bus = typeof cool;
function put(b: Bus, x: F, t: number, g: number, pan: number, far: number, rate = 1, xr: F | null = null, cut = 0) {
  const at = t * SR, gl = g * Math.cos(((pan + 1) * Math.PI) / 4) * 1.2, gr = g * Math.sin(((pan + 1) * Math.PI) / 4) * 1.2, i0 = Math.max(0, Math.ceil(at)), n = Math.min(LEN - 1, Math.floor(at + (x.length - 2) / rate)), end = cut ? at + cut * SR : Infinity, late = Math.round(Math.abs(pan) * 0.0004 * SR);
  for (let i = i0; i < n; i++) { const p = (i - at) * rate, k = Math.floor(p), f = p - k; let e = 1; if (i > end) { e = 1 - (i - end) / (0.18 * SR); if (e <= 0) break; } const v = (x[k] * (1 - f) + x[k + 1] * f) * e, w = xr ? (xr[k] * (1 - f) + xr[k + 1] * f) * e : v; const il = i + (pan > 0 ? late : 0), ir = i + (pan < 0 ? late : 0); b.l[il] += v * gl; b.r[ir] += w * gr; b.wl[il] += v * (gl * 0.75 + gr * 0.25) * far; b.wr[ir] += w * (gr * 0.75 + gl * 0.25) * far; }
}
const hz = (d: number) => P.tonic * 2 ** (Math.floor(d / 7) + MODES[P.mode][((d % 7) + 7) % 7] / 12), gut = new Map<string, F>(), skin = new Map<string, F[]>();
const pluck = (f: number, hard: number, harp: boolean) => { const b = (harp ? 0.30 : 0.42) + 0.12 * hard, k = `${f.toFixed(1)}${hard}${harp}`; let s = gut.get(k); if (!s) gut.set(k, s = done(string(f, b, harp)).l); return s; };
const drum = (n: string) => { let s = skin.get(n); if (!s) skin.set(n, s = Array.from({ length: n === 'kettle' ? 5 : 6 }, (_, k) => make(n, k).l)); return s; };
/** Struck strings: `n` players who agree about the tune and not quite about the time. Long notes on a lute are kept alive by the nail going to and fro. */
function strings(b: Bus, by: 'lute' | 'harp' | 'bass', d: number, t: number, len: number, g: number, n: number, roll: boolean, seat: number) {
  const f = hz(by === 'bass' ? d - 7 : d), s = len * U, harp = by === 'harp';
  for (let k = 0; k < n; k++) {
    const side = n === 1 ? seat : seat + ((k / (n - 1)) * 2 - 1) * 0.45, r = 1 + (rng() - 0.5) * 0.003 + (k - (n - 1) / 2) * 0.0011, t0 = t + (k ? 0.004 + rng() * 0.016 : rng() * 0.005), q = g * (0.86 + 0.28 * rng()) / Math.sqrt(n), far = harp ? 0.9 : by === 'bass' ? 0.35 : 0.6, shake = (roll || (!harp && by === 'lute' && s > 0.62));
    put(b, pluck(f, q * Math.sqrt(n) > 0.4 ? 2 : 1, harp), t0, q, side, far, r, null, harp ? 0 : s * 1.5 + 0.1); if (harp && len > 4 && !roll) put(b, pluck(f * 2, 1, true), t0 + 0.045, q * 0.28, side, 1, r);
    if (shake) { const step = 0.082 + 0.01 * rng(); for (let u = Math.max(step, s * 0.12), m = 0; u < s - 0.03; u += step * (0.95 + 0.1 * rng()), m++) { const w = u / s; put(b, pluck(f, 0, harp), t0 + u, q * (0.20 + 0.42 * Math.sin(Math.PI * w) ** 1.3) * (m & 1 ? 0.8 : 1), side, far, r, null, 0.2); } }
    else if (!harp && by === 'lute' && len >= 2 && rng() < 0.2) put(b, pluck(hz(d + 1), 0, false), t0 - 0.05, q * 0.4, side, far, r, null, 0.06);
  }
}
/** One breath across several notes, by a desk of players each with lungs of their own. */
function blown(b: Bus, p: Part, by: Wind, notes: Note[], t: number, g: (u: number) => number, seat: number) {
  const n = p.n ?? 1, up = p.up ?? 0, tones: Tone[] = notes.map((q) => ({ f: q.d === null ? null : hz(q.d + up), up: q.d === null ? 1 : hz(q.d + up + 1), s: q.len * U, roll: q.roll && (by === 'ney' || by === 'zurna') })); if (tones.every((q) => q.f === null)) return;
  for (let k = 0; k < n; k++) { const x = done(phrase(Math.floor(rng() * 1e9), by, tones)), e = g(0) / Math.sqrt(n), l = x.l, r = x.r ?? null, g1 = g(1) / g(0); for (let i = 0; i < l.length; i++) { const w = 1 + (g1 - 1) * (i / l.length); l[i] *= w; if (r) r[i] *= w; } put(b, l, t + (n > 1 ? rng() * 0.022 : 0), e, n === 1 ? seat : seat + ((k / (n - 1)) * 2 - 1) * 0.35, by === 'choir' ? 1.3 : by === 'ney' ? 1.1 : 0.85, 1 + (rng() - 0.5) * 0.005, r); }
}
const LOUD: Record<Wind, number> = { ney: 0.36, horn: 0.34, zurna: 0.30, choir: 0.55 }, SEAT: Record<By, number> = { lute: -0.25, harp: 0.42, bass: 0.05, ney: 0.12, horn: -0.1, zurna: 0.38, choir: 0 };
let at = 0;
for (const [si, s] of secs.entries()) {
  if (at * U > total) break; marks.push(at * U); const firstOf = (h: boolean) => s.parts.filter((p) => !!p.hot === h).reduce<Part | null>((a, p) => (!a || p.g > a.g ? p : a), null), leads = [firstOf(false), firstOf(true)]; const N8 = s.bars * P.bar, dyn = s.dyn ?? [1, 1], g = (e: number) => dyn[0] + ((dyn[1] - dyn[0]) * (e - at)) / N8, lean = (e: number) => { const i = (((e - at) % P.bar) + P.bar) % P.bar; return i === 0 ? 1.12 : P.lean.includes(i) ? 1.02 : 0.84; };
  // The ground: a bass, a strummed or picked filling, held voices, and long horns.
  const ground = read(s.ch); let e = at; for (let k = 0; e < at + N8; k = (k + 1) % ground.length) {
    const q = ground[k], len = Math.min(q.len, at + N8 - e), d = q.d!, t = e * U; if (s.bass) for (let i = 0; i < len; i++) { const bi = (e + i - at) % P.bar; if (P.lean.includes(bi) || (s.bass > 0.38 && rng() < 0.4)) strings(cool, 'bass', bi === 0 || rng() < 0.7 ? d : d + 4, t + i * U, bi === 0 ? 3 : 1.6, s.bass * g(e + i) * (bi === 0 ? 1 : 0.7), 2, false, 0.05); }
    if (s.arp) { const steps = [0, 4, 7, 9, 11, 9, 7, 4]; for (let i = 0; i < len; i++) strings(cool, 'harp', d + steps[i % 8] + (d > 2 ? -7 : 0), t + i * U, 2, s.arp * g(e + i) * lean(e + i), 1, false, 0.55 - 0.3 * Math.sin(i * 0.7)); }
    if (s.strum) for (let i = 0; i < len; i++) { const bi = (e + i - at) % P.bar, big = P.lean.includes(bi); if (!big && rng() < 0.45) continue; [0, 4, 7].forEach((c, m) => strings(cool, 'lute', d + c, t + i * U + (big ? m : 2 - m) * 0.014, big ? 1.8 : 1, s.strum! * g(e + i) * (big ? 1 : 0.55), 2, false, -0.45)); }
    if (s.pad) blown(cool, { by: 'choir', at: '', g: 1, n: 1, up: 0 }, 'choir', [{ d: d + (d < 0 ? 7 : 0), len, roll: false }], t, (u) => LOUD.choir * s.pad! * g(e + u * len) * 0.8, 0), blown(cool, { by: 'choir', at: '', g: 1, n: 1, up: 0 }, 'choir', [{ d: d + 4, len, roll: false }], t, (u) => LOUD.choir * s.pad! * g(e + u * len) * 0.55, 0);
    if (s.brass) blown(cool, { by: 'horn', at: '', g: 1, n: 2, up: 0 }, 'horn', [{ d: d - (d > 2 ? 7 : 0), len, roll: false }], t, (u) => LOUD.horn * s.brass! * g(e + u * len), -0.35); e += len;
  }
  for (const p of s.parts) {
    const b = leads.includes(p) ? (p.hot ? hotLead : coolLead) : p.hot ? hotb : cool, notes = read(p.at); let q = at, k = 0; const chunk: Note[] = []; let start = at; const send = () => { if (chunk.length) { const c = chunk.slice(), a = start, L8 = c.reduce((x, y) => x + y.len, 0); blown(b, p, p.by as Wind, c, a * U, (u) => LOUD[p.by as Wind] * p.g * g(a + u * L8), SEAT[p.by]); } chunk.length = 0; };
    while (q < at + N8) { const n = notes[k++ % notes.length], len = Math.min(n.len, at + N8 - q); if (p.by === 'lute' || p.by === 'harp' || p.by === 'bass') { if (n.d !== null) strings(b, p.by, n.d + (p.up ?? 0), q * U, len, p.g * g(q) * lean(q), p.n ?? 1, n.roll, SEAT[p.by]); } else { if (!chunk.length) start = q; chunk.push({ ...n, len }); if (chunk.reduce((x, y) => x + y.len, 0) * U > 9 || (k % notes.length) === 0) send(); } q += len; }
    send();
  }
  // Drums: three hands on the small ones, two men on the kettles, and a roll that grows into the next part.
  for (const [b, set, k0] of [[cool, s.drums, 1], [hotb, s.hot, 1.15]] as [Bus, string[] | undefined, number][]) if (set) for (let i = 0; i < N8; i++) {
    const bar = Math.floor(i / P.bar), last = bar === s.bars - 1, row = set[bar % 4 === 3 ? set.length - 1 : bar % Math.max(1, set.length - 1)], ch = row[i % P.bar], t = (at + i) * U, G = g(at + i) * k0; const roll = s.fill && last && i % P.bar >= P.bar / 2;
    if (roll) { const w = ((i % P.bar) - P.bar / 2) / (P.bar / 2); for (const h of [0, 0.5]) { const u = w + h / (P.bar / 2); put(b, drum(b === hotb ? 'kettle' : 'dum')[Math.floor(rng() * 5)], t + h * U + rng() * 0.004, s.fill! * G * (0.14 + 0.42 * u) * (b === hotb ? 0.9 : 0.6), -0.3 + 0.6 * u, 0.7, 0.98 + 0.05 * rng()); put(b, drum('tek')[Math.floor(rng() * 6)], t + h * U + rng() * 0.004, s.fill! * G * (0.08 + 0.2 * u), 0.3 - 0.5 * u, 0.6, 0.98 + 0.05 * rng()); } if (ch === '.') continue; }
    if (ch === '.') { if (b === cool && s.bars > 2 && rng() < 0.22) put(b, drum('tek')[Math.floor(rng() * 6)], t + rng() * 0.006, 0.05 * G, 0.4, 0.5, 1.06); continue; }
    const small = ch === ch.toLowerCase() && ch !== 't', Q = ch.toUpperCase(), v = G * (small ? 0.42 : 1) * lean(at + i) * (0.88 + 0.2 * rng());
    if (Q === 'K') for (const side of [-0.2, 0.2]) put(b, drum('kettle')[Math.floor(rng() * 5)], t + rng() * 0.009, 0.42 * v, side, 0.75, 0.97 + 0.05 * rng() + (side > 0 ? 0.12 : 0)); else if (Q === 'D') for (const side of [-0.35, 0.05]) put(b, drum('dum')[Math.floor(rng() * 5)], t + rng() * 0.010, 0.30 * v, side, 0.6, 0.96 + 0.06 * rng() + (side > 0 ? 0.07 : 0)); else for (const side of [0.35, -0.5]) put(b, drum('tek')[Math.floor(rng() * 6)], t + rng() * 0.012, 0.13 * v, side, 0.6, 0.95 + 0.1 * rng());
  }
  if (si && s.fill && s.fill > 0.75) { /* the whole band comes down together on the next first beat */ const t = (at + N8) * U; for (const k of [-0.25, 0.25]) put(s.hot ? hotb : cool, drum('kettle')[Math.floor(rng() * 5)], t, 0.5, k, 1, 0.8); }
  at += N8;
}
// A held note under everything, two reeds and a fifth that never quite agree.
{ let lp = 0, lp2 = 0, lr = 0, lr2 = 0; const ph = [0, 0, 0, 0], fs = [0.5, 0.5012, 0.75, 1.0007]; for (let i = 0; i < LEN; i++) { const t = i / SR, k = 0.028 + 0.012 * Math.sin(t * 0.31); let l = 0, r = 0; for (let j = 0; j < 4; j++) { ph[j] = (ph[j] + (P.tonic * fs[j]) / SR) % 1; const v = (ph[j] * 2 - 1) * (j === 2 ? 0.35 : 0.6); l += v * (j % 2 ? 0.5 : 1); r += v * (j % 2 ? 1 : 0.5); } lp += (l - lp) * k; lp2 += (lp - lp2) * k; lr += (r - lr) * k; lr2 += (lr - lr2) * k; const g = P.drone * 0.5 * Math.min(1, t / 2); cool.l[i] += lp2 * g; cool.r[i] += lr2 * g; } }
mkdirSync(out, { recursive: true }); const hasHot = P.secs.some((s) => s.hot || s.parts.some((p) => p.hot));
for (const [k, b] of [['a', cool], ['al', coolLead], ['b', hotb], ['bl', hotLead]] as [string, Bus][]) if (k[0] === 'a' || hasHot) for (const c of ['l', 'r', 'wl', 'wr'] as const) writeFileSync(`${out}/${name}_${k}_${c}.f32`, new Uint8Array(b[c].buffer));
writeFileSync(`${out}/${name}.json`, JSON.stringify({ sr: SR, from: intro + X, to: intro + X + loop, marks, wet: P.wet, long: P.long, hot: hasHot, fight: hasHot })); console.log(name, `${(intro + loop).toFixed(0)}s`);
