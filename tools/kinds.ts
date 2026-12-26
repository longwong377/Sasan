// Writes what every kind of soldier wears, for tools/forge/crowd.py.
import { writeFileSync } from 'node:fs';
import { KITS, mixed, variants } from '../src/game/kits';
import { KINDS } from '../src/sim/ranks';
const FILES: Record<string, string> = { 'sasanian-sword': 'sword' };
writeFileSync('tools/forge/kinds.json', JSON.stringify(Object.values(KINDS).flatMap((k) => Array.from({ length: variants(k.id) }, (_, i) => ({ id: k.id + (i ? '_' + i : ''), skin: KITS[k.kit].skin ?? 0xffffff, woman: KITS[k.kit].person?.woman, pieces: mixed(KITS[k.kit], k.id, i).pieces, weapon: k.meek ? null : FILES[k.weapon] ?? k.weapon, shield: k.shield, board: KITS[k.kit].board })))));
