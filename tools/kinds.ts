// Writes what every kind of soldier wears, for tools/forge/crowd.py.
import { writeFileSync } from 'node:fs';
import { KITS } from '../src/game/kits';
import { KINDS } from '../src/sim/ranks';
const FILES: Record<string, string> = { 'sasanian-sword': 'sword' };
writeFileSync('tools/forge/kinds.json', JSON.stringify(Object.values(KINDS).map((k) => ({ id: k.id, skin: KITS[k.kit].skin ?? 0xffffff, pieces: KITS[k.kit].pieces, weapon: FILES[k.weapon] ?? k.weapon, shield: k.shield, board: KITS[k.kit].board }))));
