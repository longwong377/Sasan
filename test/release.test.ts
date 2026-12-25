import { spawnSync } from 'node:child_process'; import { readFileSync, readdirSync } from 'node:fs'; import { describe, expect, it } from 'vitest'; import { DEEDS } from '../src/game/deeds';
const steam = (f: string) => readFileSync(new URL(`../desktop/steam/${f}`, import.meta.url), 'utf8'), WORDS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** Reads Valve's plain key and value files, strictly enough to notice a lost brace or quote. */
function vdf(s: string) { const t = [...s.replace(/^\s*\/\/.*$/gm, '').matchAll(/"([^"\n]*)"|([{}])|(\S)/g)]; let i = 0; const block = (deep: boolean): any => { const o: any = {}; for (;;) { const k = t[i++]; if (!k) { if (deep) throw new Error('open brace'); return o; } if (k[2] === '}') { if (!deep) throw new Error('stray brace'); return o; } if (k[1] === undefined || k[1] in o) throw new Error('bad key ' + k[0]); const v = t[i++]; if (v?.[2] === '{') o[k[1]] = block(true); else if (v?.[1] !== undefined) o[k[1]] = v[1]; else throw new Error('no value for ' + k[1]); } }; return block(false); }
describe('what goes in the box', () => {
  it('has a depot for Windows and one for Linux, each with the folder the packer makes', () => {
    const app = vdf(steam('app_build.vdf')).AppBuild, ids = Object.keys(app.Depots); expect(ids).toHaveLength(2); const roots = ids.map((id) => { const d = vdf(steam(app.Depots[id])).DepotBuild; expect(d.DepotID).toBe(id); return d.ContentRoot; });
    expect(roots).toEqual(['../out/Mard o Mard-win32-x64/', '../out/Mard o Mard-linux-x64/']);
    for (const f of readdirSync(new URL('../desktop/steam/', import.meta.url)).filter((f) => f.endsWith('.vdf'))) for (const n of steam(f).match(/ID"\s+"[^"]*"/g) ?? []) expect(n).toMatch(/PUT_|"\d+"$/);
  });
  it('says as many deeds on the store page as there are', () => { expect(steam('store.md').toLowerCase()).toContain(`**${WORDS[DEEDS.length - 10]} deeds.**`); });
  it('knows a system it cannot pack for, and says plainly in a dry run what is missing', () => { const run = (...a: string[]) => spawnSync(process.execPath, ['desktop/pack.cjs', ...a], { encoding: 'utf8' }); expect(run('amiga', '--dry').status).toBe(1); const r = run('linux', '--dry'); expect(r.stdout).toMatch(/Sasan-linux-x64[\s\S]*licences\.txt[\s\S]*(Everything it needs is there|npm run build)/); });
});
