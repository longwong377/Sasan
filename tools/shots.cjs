// What to photograph for each picture in the book: who stands where, wearing and doing what.
const bust = { eye: [0.62, 1.64, 2.75], at: [0.0, 1.49, 0], fov: 17.5 }, F = (name, m, more = {}) => ({ name: 'f_' + name, ...bust, ...more, men: [{ act: 'ready', face: 0.1, ...m }] });
const group = (d = 6.4, y = 1.5, at = 0.95, fov = 32) => ({ eye: [0, y, d], at: [0, at, 0], fov, h: 1180 });
const brown = { tunic: 0x8a5a34 }, sand = { tunic: 0xb9a070 }, green = { tunic: 0x4a6a3a }, white = { tunic: 0xe8e0cc, legs: 0xd8d0b8 }, red = { tunic: 0x8a1a16, pat: 0xe9c987 }, blue = { tunic: 0x1d3f6e, pat: 0xe8dcc0 }, saffron = { tunic: 0xd07a1c, legs: 0xb8641a, bald: true, shaved: true }, black = { tunic: 0x17171c, pat: 0xd8b45a, pat2: 0x8a1a16, legs: 0x1a1a20 };
const tiger = { tunic: 0xd07818, legs: 0x8a1a16 }, L = (name, men, more = {}) => ({ name: 'l_' + name, eye: [0, 1.5, 6.4], at: [0, 1.12, 0], fov: 32, ...more, men });
const DREAMS = [
  L('rostam', [{ civ: { ...tiger, helm: 1 }, weapon: 'oxmace', shield: 'shield', x: 0.1, z: 0, face: 0.25, act: 'ready' }]),
  L('rakhsh', [{ ghost: 1, x: 0, z: 0, face: 0.92, mount: { coat: 1, bard: false }, act: 'gallop' }], { eye: [0, 1.4, 8.4], at: [0, 1.0, 0], steps: 131 }),
  L('babr', [{ civ: { ...tiger, helm: 1 }, bare: 1, x: 0, z: 0, face: 0.05, act: 'ease' }], { eye: [0.3, 1.5, 4.6], at: [0, 1.15, 0] }),
  L('esfandiyar', [{ kit: 'bare', bare: 1, x: 0, z: 0, face: -0.12, act: 'ease' }], { eye: [0, 1.6, 4.4], at: [0, 1.1, 0] }),
  L('kaveh', [{ civ: { tunic: 0x7a4a22, legs: 0x2a2420 }, weapon: 'mace', x: 0.45, z: 0, face: -0.45, act: 'swing', dx: 0.2, dy: -1 }]),
  L('arash', [{ civ: { tunic: 0x1d3f6e, pat: 0xe8dcc0, helm: 1, legs: 0x8a1a16 }, weapon: 'bow', x: -0.1, z: 0, face: 0.82, act: 'swing' }], { steps: 46 }),
  L('siyavash', [{ civ: { ...white, legs: 0xe8e0cc, helm: 1 }, bare: 1, x: 0, z: 0, face: 0.9, mount: { coat: 3, bard: false }, act: 'gallop' }], { eye: [0, 1.7, 8.6], at: [0, 1.35, 0], steps: 131 }),
  L('tahmuras', [{ civ: red, bare: 1, x: 0, z: 0, face: 0.85, mount: { coat: 3, bard: false }, act: 'ease', unhorse: 1 }], { eye: [0, 1.9, 8.6], at: [0, 1.35, 0] }),
  L('fereydun', [{ hero: 1, weapon: 'oxmace', x: 0, z: 0, face: 0.2, act: 'swing', dx: 0.35, dy: -1 }], { eye: [0, 1.4, 5.6], at: [0, 1.25, 0] }),
  L('sohrab', [{ civ: { tunic: 0xc8501c, pat: 0xe9c987, legs: 0x1c6a68, shaved: true }, weapon: 'sasanian-sword', x: 0.35, z: 0, face: -0.3, act: 'ready' }]),
  L('zahhak', [{ civ: { tunic: 0x4a1a4a, pat: 0xd8b45a, legs: 0x1a1a20 }, bare: 1, x: 0, z: 0, face: 0, act: 'crouch' }], { eye: [0, 1.5, 5.4], at: [0, 1.05, 0] }),
];
// How many of each there are (as in src/game/likeness.ts) and what they hold.
const FACES = { levy: [5, 'spathion', 'axe', 'spear', 'mace'], bully: [3, 'axe', 'mace', 'spathion'], daylamite: [4, 'spear+shield', 'axe', 'spear+shield'], archer: [2, 'bow'], hephthalite: [2, 'sasanian-sword'], turk: [2, 'bow'], tarkhan: [1, 'sasanian-sword'], forager: [2, 'spathion'], roman: [3, 'spathion+scutum'], bucellarius: [2, 'spathion'], scholarios: [1, 'spathion+scutum'], emperor: [1, 'spathion'], karin: [3, 'mace', 'sasanian-sword'], rebel: [3, 'mace+shield', 'sasanian-sword'], mihran: [1, 'sasanian-sword'], lancer: [2, 'mace', 'sasanian-sword'], chobin: [1, 'oxmace'], guard: [2, 'mace'], captain: [1, 'sasanian-sword'], hazarmard: [1, 'oxmace'], mahoe: [1, 'sasanian-sword+shield'], arab: [3, 'spear+shield', 'spear'], rider: [2, 'spathion'], mubariz: [2, 'spathion+shield'], amir: [1, 'spathion'] };
const MOOD = { bully: ['stern', 'glad', 'stern'], levy: ['strain', 'calm', 'fear', 'stern', 'glad'], hazarmard: ['stern'], emperor: ['stern'], mahoe: ['glad'], chobin: ['stern'], karin: ['stern', 'calm', 'glad'], tarkhan: ['glad'], amir: ['stern'], rebel: ['stern', 'glad', 'calm'], mubariz: ['stern', 'glad'] };
module.exports = [
  ...DREAMS,
  ...Object.entries(FACES).flatMap(([id, [n, ...arms]]) => Array.from({ length: n }, (_, k) => F(id + (k ? k + 1 : ''), { like: [id, k], weapon: arms[k % arms.length].split('+')[0], shield: arms[k % arms.length].split('+')[1], face: [0.12, -0.3, 0.34, -0.12, 0.22][k % 5] + (id.length % 3 - 1) * 0.08, mood: MOOD[id]?.[k] ?? 'calm' }))),
  { name: 'e_letters', ...group(9.5, 2, 1.25, 31), men: [{ hero: 1, x: 0, z: 1.6, face: 1, act: 'ease', team: 0 }, { kit: 'karin', x: -1.7, z: -0.4, face: 0.62, mount: { coat: 0, bard: false }, act: 'ease' }, { civ: blue, bare: 1, x: 1.7, z: -0.4, face: -0.62, mount: { coat: 2, bard: false } }] },
  { name: 'e_horse', ...group(7.6, 1.8, 1.05, 31), men: [{ ghost: 1, x: 0.4, z: 0, face: -0.72, mount: { coat: 2, bard: false } }, { civ: red, bare: 1, x: -1.45, z: 0.5, face: 0.7 }, { hero: 1, x: 1.7, z: 1.1, face: -0.8 }] },
  { name: 'e_barn', ...group(7.4, 2.5, 0.75, 33), men: [{ hero: 1, x: -1.55, z: 1.2, face: 0.8, act: 'ready' }, { civ: brown, bare: 1, act: 'dead', x: 0, z: -0.4, face: 1 }, { civ: green, bare: 1, act: 'dead', x: 0.3, z: 0.6, face: -1 }, { civ: sand, bare: 1, act: 'dead', x: 0.6, z: 1.5, face: 1 }, { civ: brown, bare: 1, act: 'kneel', x: 1.4, z: 0.2, face: -0.6 }] },
  { name: 'e_well', ...group(7, 1.9, 0.95, 31), men: [{ hero: 1, bare: 1, x: -1.15, z: 0.4, face: 0.75, act: 'crouch' }, { civ: sand, bare: 1, x: 1.1, z: -0.2, face: -0.6 }, { civ: green, bare: 1, x: 1.75, z: 0.5, face: -0.75 }, { civ: brown, bare: 1, x: 0.35, z: -1.0, face: -0.1 }] },
  { name: 'e_minstrel', ...group(6.4, 1.5, 0.85, 31), men: [{ civ: blue, bare: 1, x: 0.75, z: 0, face: -0.35, act: 'crouch' }, { hero: 1, bare: 1, x: -1.15, z: 0.35, face: 0.7, act: 'crouch' }, { civ: brown, bare: 1, x: -0.35, z: -1.3, face: 0.3 }] },
  { name: 'e_bishop', ...group(7, 1.7, 1.0, 31), men: [{ hero: 1, x: -0.15, z: 0.7, face: 0.55, act: 'guard' }, { civ: white, bare: 1, x: -0.95, z: -0.6, face: 0.3 }, { civ: brown, weapon: 'axe', x: 1.45, z: 0.3, face: -0.75, act: 'swing', dx: 0.6 }, { civ: sand, weapon: 'mace', x: 1.75, z: -0.9, face: -0.7, act: 'ready' }] },
  { name: 'e_physician', ...group(6.2, 1.9, 0.6, 31), men: [{ civ: { ...white, shaved: true }, bare: 1, x: -0.75, z: -0.3, face: 0.6, act: 'kneel' }, { civ: brown, bare: 1, x: 0.4, z: 0.7, face: 1, act: 'dead' }, { hero: 1, bare: 1, x: 1.45, z: -0.6, face: -0.6, act: 'crouch' }] },
  { name: 'e_fallen', ...group(7.6, 2.1, 0.7, 31), men: [{ hero: 1, x: -1.65, z: 0.8, face: 0.8 }, { kit: 'karin', bare: 1, x: 0.3, z: 1.9, face: 0.9, act: 'dead' }, { ghost: 1, x: 0.75, z: -0.9, face: -0.75, mount: { coat: 1, bard: false }, act: 'felled' }], steps: 110 },
  { name: 'e_cook', ...group(6, 1.6, 0.95, 31), men: [{ hero: 1, bare: 1, x: -0.75, z: 0.1, face: 0.55 }, { civ: { ...black, shaved: true }, bare: 1, x: 0.85, z: 0, face: -0.7, bow: 0.8 }] },
  { name: 'e_scribe', ...group(6, 1.6, 0.95, 31), men: [{ hero: 1, x: -0.95, z: 0.2, face: 0.7 }, { civ: { tunic: 0x6a3a5a, pat: 0xe8dcc0 }, bare: 1, x: 0.85, z: 0, face: -0.55, act: 'crouch' }] },
  { name: 'e_smith', ...group(6, 1.6, 0.95, 31), men: [{ civ: { tunic: 0x4a3626, legs: 0x2a2420 }, weapon: 'mace', x: 0.7, z: 0, face: -0.55, act: 'swing', dx: 0.2, dy: -1 }, { hero: 1, bare: 1, x: -1.15, z: 0.3, face: 0.7 }] },
  { name: 'e_hillmen', ...group(7.4, 1.4, 1.1, 32), men: [{ kit: 'daylamite', weapon: 'spear', shield: 'shield', x: 0, z: 0.5, face: 0 }, { kit: 'daylamite', weapon: 'axe', x: -1.3, z: -0.3, face: 0.2 }, { kit: 'daylamite', weapon: 'spear', shield: 'shield', x: 1.35, z: -0.4, face: -0.2 }] },
  { name: 'e_grave', ...group(6.4, 1.6, 0.85, 31), men: [{ hero: 1, bare: 1, x: -1.1, z: 0.5, face: 0.75, act: 'kneel' }, { kit: 'hazarmard', weapon: 'oxmace', x: 0.8, z: -0.4, face: -0.25, act: 'crouch' }] },
  { name: 'e_naphtha', ...group(6.4, 1.6, 0.9, 31), men: [{ civ: { tunic: 0x3a3a34, bald: true }, bare: 1, x: 0.95, z: 0, face: -0.5, act: 'crouch' }, { hero: 1, x: -1.1, z: 0.2, face: 0.65 }] },
  { name: 'e_plague', ...group(7.4, 2, 0.85, 32), men: [{ hero: 1, x: -0.9, z: 1.2, face: 0.55 }, { civ: sand, bare: 1, x: 1.15, z: 0.1, face: -0.4, act: 'kneel' }, { civ: brown, bare: 1, x: 0.9, z: 1.5, face: 1, act: 'dead' }] },
  { name: 'e_queen', ...group(7, 1.9, 1.05, 31), men: [{ hero: 1, bare: 1, x: -1.15, z: 1.1, face: 0.75, act: 'kneel' }, { kit: 'guard', weapon: 'mace', x: 2.0, z: -0.9, face: -0.15 }] },
  { name: 'e_boy', ...group(6.6, 1.6, 0.95, 31), men: [{ hero: 1, x: -1.1, z: 0.4, face: 0.6 }, { civ: { tunic: 0x4a2a4a, shaved: true }, bare: 1, x: 0.9, z: -0.2, face: -0.5 }] },
  { name: 'e_boy2', ...group(6.6, 1.6, 0.95, 31), men: [{ civ: { ...red, shaved: true }, bare: 1, x: 0, z: 0, face: -0.3 }] },
  { name: 'e_envoy', ...group(9, 2, 1.2, 31), men: [{ kit: 'arab', weapon: 'spear', x: 0.6, z: 0, face: -0.66, mount: { coat: 1, bard: false } }, { hero: 1, x: -1.9, z: 0.9, face: 0.7 }] },
  { name: 'e_mahout', ...group(14, 2.6, 1.9, 31), men: [{ hero: 1, x: -2.6, z: 2.4, face: 0.6 }], beast: { x: 0.9, z: 0, face: -0.62 } },
  { name: 'e_monk', ...group(6, 1.6, 0.95, 31), men: [{ civ: saffron, weapon: 'spear', x: 0.6, z: 0, face: -0.3 }, { hero: 1, bare: 1, x: -1.0, z: 0.3, face: 0.6 }] },
  { name: 'e_home', ...group(6.6, 1.6, 0.95, 31), men: [{ hero: 1, bare: 1, x: -0.9, z: 0.3, face: 0.5 }, { civ: { tunic: 0x7a2a3a, pat: 0xe9c987, shaved: true }, bare: 1, x: 0.95, z: 0, face: -0.5 }] },
  { name: 'e_stand', ...group(7, 1.4, 1.05, 32), men: [{ hero: 1, x: -0.2, z: 0.8, face: 0.45, act: 'guard' }, { kit: 'karin', shield: 'shield', x: 1.45, z: -0.2, face: -0.7, act: 'swing', dx: 0.7 }, { kit: 'karin', weapon: 'mace', x: 2.0, z: -1.6, face: -0.7, act: 'ready' }] },
  { name: 'e_terms', ...group(6.6, 1.6, 1.0, 31), men: [{ hero: 1, x: -0.95, z: 0.1, face: 0.6 }, { kit: 'mubariz', weapon: 'spathion', x: 0.95, z: 0, face: -0.6 }] },
  { name: 'e_east', ...group(10, 2.1, 1.3, 31), men: [{ hero: 1, x: 0.4, z: 0.4, face: 0.72, mount: { coat: 0, bard: false } }, { civ: saffron, bare: 1, x: -2.0, z: -0.6, face: 0.72, mount: { coat: 3, bard: false } }] },
];
