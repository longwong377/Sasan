import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Puts the many small files into a few bundles once the build is written. Keep the groups in step with src/game/assets.ts. */
const GROUPS: Record<string, string[]> = { kit: ['g', 'w', 'man'], ranks: ['c', 'crowd'], horse: ['h'], elephant: ['e'], stone: ['t', 'o'] };
function bundle(): Plugin {
  let out = 'dist'; return {
    name: 'bundle-small-files', apply: 'build', configResolved(c) { out = join(c.root, c.build.outDir); }, closeBundle() {
      const dir = join(out, 'assets'), all = readdirSync(dir).filter((f) => /\.(json|webp)$/.test(f));
      for (const [g, keys] of Object.entries(GROUPS)) {
        const names = all.filter((f) => keys.includes(f.replace(/\..*$/, '').split('_')[0])).sort(), files = names.map((f) => readFileSync(join(dir, f))), at: Record<string, [number, number]> = {}; let head = Buffer.alloc(0), size = 0;
        // The index holds offsets that depend on its own length, so it is measured first and padded.
        for (let pass = 0; pass < 2; pass++) { let o = 4 + size; names.forEach((f, i) => { at[f] = [o, files[i].length]; o += files[i].length; }); head = Buffer.from(JSON.stringify(at)); if (!pass) size = head.length + 4096; } head = Buffer.concat([head, Buffer.alloc(size - head.length, 32)]); const n = Buffer.alloc(4); n.writeUInt32LE(size);
        // Written as text: some hosts hand raw binary files out only as downloads, or not at all.
        writeFileSync(join(dir, `${g}.json`), JSON.stringify(Buffer.concat([n, head, ...files]).toString('base64'))); for (const f of names) rmSync(join(dir, f));
      }
    },
  };
}
export default defineConfig({ base: './', plugins: [bundle()], build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, test: { testTimeout: 120000 } } as never);
