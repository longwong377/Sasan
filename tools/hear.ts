/** Works out sounds without a browser and writes them down as WAV files, for measuring. Usage: npx tsx tools/hear.ts out_dir name,name | all | phrases */
import { writeFileSync } from 'node:fs'; import { BANK, make, SR, type Take } from '../src/game/foundry'; import { phrase, string, type Tone, type Wind } from '../src/game/phrase';
function put(dir: string, n: string, k: Take, t0: number) {
  const b = k.l, w = Buffer.alloc(44 + b.length * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + b.length * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(b.length * 2, 40);
  let bad = 0; for (let i = 0; i < b.length; i++) { if (!Number.isFinite(b[i])) bad++; w.writeInt16LE(Math.max(-1, Math.min(1, b[i] || 0)) * 32767, 44 + i * 2); } writeFileSync(`${dir}/${n}.wav`, w); console.log(n.padEnd(10), (b.length / SR).toFixed(2) + ' s', (performance.now() - t0).toFixed(0) + ' ms', bad ? 'BROKEN' : '');
}
const [dir, names] = process.argv.slice(2);
if (names === 'phrases') {
  const dusk = [0, 1.5, 3, 5, 7, 8, 10], f = (d: number, T: number) => T * 2 ** (Math.floor(d / 7) + dusk[((d % 7) + 7) % 7] / 12), tune = [[4, 3], [3, 2], [4, 2], [5, 3], [4, 3], [2, 2], [3, 2], [1, 3], [-9, 2], [2, 3], [1, 2], [2, 2], [3, 3], [1, 5, 1], [0, 5]];
  for (const [by, T] of [['ney', 293.6], ['horn', 146.8], ['zurna', 440], ['choir', 146.8]] as [Wind, number][]) { const t0 = performance.now(), g = phrase(5, by, tune.map(([d, n, roll]): Tone => ({ f: d === -9 ? null : f(d, T), up: f(d + 1, T), s: n * 0.24, roll: !!roll }))); for (;;) { const s = g.next(); if (s.done) { put(dir, by, s.value, t0); break; } } }
  for (const h of [false, true]) { const t0 = performance.now(), g = string(220, h ? 0.36 : 0.62, h); for (;;) { const s = g.next(); if (s.done) { put(dir, h ? 'harp' : 'lute', s.value, t0); break; } } }
} else for (const n of names === 'all' ? Object.keys(BANK) : names.split(',')) { const t0 = performance.now(); put(dir, n, make(n, 0), t0); }
