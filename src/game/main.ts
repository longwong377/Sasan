import * as THREE from 'three/webgpu';
import type { BotName } from '../sim/bout';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { Sound } from './audio';
import { Book, WEAPON_PICKS, type House } from './book';
import { Eye } from './camera';
import { Hud, row } from './hud';
import { Input } from './input';
import { heroKit } from './kits';
import { Match, type Man, type Plan } from './match';
import { drawDrills, drawNumbers, MODE_KEYS, PACES } from './practice';
import { Music } from './music';
import type { PlaceId } from './place';
import { arms, fell, gifts, load, newRun, ROAD, save, won, FOES as KINDS, type Meeting, type Opponent, type Run } from './run';
import { gore, View } from './view';
import { cap } from './words';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
export const store = { get(k: string) { try { return localStorage.getItem('sasan:' + k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem('sasan:' + k, v); } catch { /* private window */ } } };
// WebGL 2 is the path that has been looked at. WebGPU is there for anyone who wants to try it.
const plainGl = params.has('webgl') || !(params.has('webgpu') || store.get('webgpu') === '1'), view = new View($('stage'), plainGl), sound = new Sound(), music = new Music(sound), hud = new Hud(), eye = new Eye(view.camera);
const canvas = view.renderer.domElement; canvas.tabIndex = 0; const input = new Input(canvas); const opt = { slow: true };
const tools = { view, sound, hud, eye, input, slow: () => opt.slow };

// ---- choices
const pick = (box: string, name: string, items: [string, string, string][], first: string) => {
  const want = params.get(name) ?? store.get(name), sel = items.some((i) => i[0] === want) ? want : first;
  $(box).innerHTML = items.map(([v, t, d]) => `<label class="pick"><input type="radio" name="${name}" value="${v}"${v === sel ? ' checked' : ''}><span><b>${t}</b>${d}</span></label>`).join('');
};
const chosen = (n: string) => (document.querySelector(`input[name=${n}]:checked`) as HTMLInputElement).value;
const heft = (id: string) => `${weaponStats(WEAPONS[id]).mass.toFixed(1)} kg`;
pick('weapons', 'weapon', WEAPON_PICKS.map(([v, t, d]) => [v, t, `${d}. ${heft(v)}`]), 'sasanian-sword');
pick('offs', 'off', [['', 'Nothing', 'Quick feet, and a free hand to seize a man'], ['shield', 'Small shield', `Light painted boards. ${heft('shield')}`], ['scutum', 'Round shield', `Big Roman boards. ${heft('scutum')}`]], '');
interface Foe { name: string; kit: string; weapon: string; bot: BotName; place: PlaceId; line: string; spare?: string[]; shield?: string; might?: number }
const FOES: Record<string, Foe> = {
  levy: { name: 'the levy', kit: 'plain', weapon: 'spathion', bot: 'novice', place: 'yard', line: 'No armour, slow to read you' },
  roman: { name: 'the Roman', kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'swordsman', place: 'yard', line: 'Mail and scales, fights from behind a big round shield' },
  hephthalite: { name: 'the Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman', place: 'temple', line: 'Long scale coat, quick feet' },
  guard: { name: 'the gyan-avspar', kit: 'guard', weapon: 'mace', bot: 'master', place: 'vault', line: 'Masked and gilded, feints and punishes' },
};
for (const id of ['archer', 'daylamite', 'karin', 'mihran', 'hazarmard']) { const k = KINDS[id]; FOES[id] = { name: id === 'mihran' ? 'the Mihranid' : id === 'karin' ? 'the horseman of Karin' : id === 'hazarmard' ? 'Hazarmard' : id === 'archer' ? 'the bowman' : 'the Daylamite', kit: k.kit, weapon: k.weapon, spare: k.spare, shield: k.shield, might: k.might, bot: k.bot, place: ({ archer: 'yard', daylamite: 'yard', karin: 'temple', mihran: 'yard', hazarmard: 'vault' } as const)[id as 'karin'], line: k.about }; }
pick('foes', 'foe', Object.entries(FOES).map(([k, f]) => [k, cap(f.name), f.line]), 'levy');
const KEYS: [string, string][] = [
  ['Hold left mouse', 'Wind up. Move the mouse the way the blade should travel, then let go. Push up to thrust.'], ['Hold right mouse', 'Guard. Move the mouse to the side of the red arc. Red diamond: a thrust, keep the guard centred.'],
  ['Mouse', 'Turn. Turning into a swing makes it hit harder.'], ['W A S D', 'Step. Shift forward runs; Shift with any other step springs that way.'],
  ['Space, C', 'Jump. Crouch: high cuts pass over you.'], ['X or Alt + step', 'Lean with your feet planted.'], ['Q, F', 'Call off a swing. Kick.'], ['E', 'Shove, finish a beaten man, take up a weapon.'],
  ['Wheel or Z', 'Bow or blade. Bow: hold left mouse to draw, let go to shoot, right mouse eases the string.'], ['G, R', 'Seize him. Throw your weapon.'], ['Tab, V, H', 'Next foe. Free the camera. Look through the helmet.'],
];
$('keys').innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
const bind = (id: string, apply: (e: HTMLInputElement) => void) => { const e = $<HTMLInputElement>(id), was = store.get(id); if (was !== null) { if (e.type === 'checkbox') e.checked = was === '1'; else e.value = was; } const f = () => { store.set(id, e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value); apply(e); }; e.addEventListener('input', f); apply(e); };

// ---- the bout
const LADDER: BotName[] = ['novice', 'soldier', 'swordsman', 'master']; let fierce = 1;
/** Gentle foes think a step slower and you are a little tougher; merciless ones the other way about. */
function temper(p: Plan): Plan {
  if (p.mode !== 'fight' || fierce === 1) return p; const up = fierce - 1;
  return { ...p, men: p.men.map((m, i) => (i === 0 ? (up < 0 ? { ...m, gifts: { ...m.gifts, skin: (m.gifts?.skin ?? 1) * 1.25, clot: (m.gifts?.clot ?? 1) * 1.4, poise: (m.gifts?.poise ?? 1) * 1.15 } } : m) : m.team === 0 ? m : { ...m, bot: LADDER[Math.max(0, Math.min(3, LADDER.indexOf(m.bot ?? 'swordsman') + up))], might: (m.might ?? 1) * (1 + 0.06 * up) })) };
}
let match: Match | null = null, playing = false, paused = false, busy = false, seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e6);
// Bouts are built one at a time and in order, so a quick click never loses to the demo behind the menu.
let queue: Promise<void> = Promise.resolve();
function begin(plan: Plan) {
  busy = true; return (queue = queue.then(async () => {
    busy = true; seed++; const was = match?.dummy ? { d: match.dummy, tiring: match.tiring } : null, next = await Match.start(plan, seed, tools); match?.dispose(); match = next; sound.enter(plan.place);
    if (match.dummy) { if (was) { match.dummy.drill = was.d.drill; match.dummy.line = was.d.line; match.tiring = was.tiring; match.me.tireless = !was.tiring; } seenNumbers = -1; redraw(); }
    $('drills').hidden = $('numbers').hidden = !match.dummy; busy = false;
  }));
}
let seenNumbers = -1; const redraw = () => { if (match?.dummy) drawDrills($('drills'), match.dummy, match.pace, match.tiring); };
const DEMOS: Plan[] = [
  { mode: 'demo', place: 'yard', men: [{ name: 'the Persian', kit: 'savar', weapon: 'sasanian-sword', bot: 'swordsman' }, { name: 'the Roman', kit: 'boukellarios', weapon: 'spathion', bot: 'swordsman' }], gap: 3 },
  { mode: 'demo', place: 'temple', men: [{ name: 'the Persian', kit: 'savar', weapon: 'mace', bot: 'swordsman' }, { name: 'the Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman' }], gap: 3 },
];
let demoN = 0; const demo = () => begin(DEMOS[demoN++ % DEMOS.length]);
const US = () => ({ name: 'you', kit: 'savar', weapon: chosen('weapon'), shield: chosen('off') || undefined, spare: ['spear', 'bow'].includes(chosen('weapon')) ? ['sasanian-sword'] : ['bow'] });
const duel = (): Plan => { const f = FOES[chosen('foe')]; return { mode: 'fight', place: f.place, gap: 4.4, opening: `${cap(f.name)}. Watch his weapon hand`, men: [US(), { name: f.name, kit: f.kit, weapon: f.weapon, spare: f.spare, shield: f.shield, might: f.might, bot: f.bot }] }; };
const drill = (): Plan => ({ mode: 'drill', place: 'yard', gap: 2.6, opening: 'Nobody can be hurt here', men: [US(), { name: 'the dummy', kit: 'boukellarios', weapon: 'spathion' }] });
function play(plan: Plan): Promise<void> {
  for (const n of ['weapon', 'foe']) store.set(n, chosen(n)); $('go').toggleAttribute('disabled', true);
  return begin(temper(plan)).then(() => { $('go').toggleAttribute('disabled', false); playing = input.active = true; paused = false; $('menu').hidden = true; $('hud').hidden = false; $('result').hidden = true; if (plan.opening) hud.call(plan.opening, 2400); canvas.focus(); });
}
// ---- the road
let run: Run | null = load(store.get('run')), house: House = { runs: 0, crowns: 0, best: 0, gone: [] }, facing: { m: Meeting; foes: Opponent[] } | null = null; try { house = { ...house, ...JSON.parse(store.get('house') ?? '{}') }; } catch { /* start a new chronicle */ }
const keep = () => { store.set('run', run ? save(run) : ''); store.set('house', JSON.stringify(house)); };
const setOut = (weapon: string, cycle: number) => { run = newRun(Math.floor(Math.random() * 1e6), weapon, cycle); house.runs++; keep(); };
const book = new Book($('book'), { face, changed: (r) => { run = r; keep(); }, again: (w, c) => { setOut(w, c); book.show(run!, null); }, close: () => { book.hide(); if (run && (run.stage === 'crowned' || run.stage === 'ended')) { run = null; keep(); } openMenu(false); }, page: () => sound.page() });
function face(m: Meeting, foes: Opponent[]) {
  if (busy || !run) return; sound.start(); input.capture(); facing = { m, foes }; const h = run.hero, a = arms(run), many = foes.length > 1;
  const men: Man[] = [{ name: 'you', kit: '', dress: heroKit(h.harness), weapon: a.weapon, spare: a.spare, shield: h.shield ?? undefined, gifts: gifts(run), hurt: h.hurt, blood: h.blood, team: 0 }];
  foes.forEach((f, i) => men.push({ name: many ? f.name : f.id === 'levy' || f.id === 'bully' || f.id === 'captain' ? `the ${f.title.split(' ')[0]}` : f.name, kit: f.kit, weapon: f.weapon, spare: f.spare, shield: f.shield, gifts: f.gifts, might: f.might, bot: f.bot, team: 1, ...(many ? { x: (i - (foes.length - 1) / 2) * 2.3, z: -2.4 - 0.5 * (i % 2), yaw: Math.PI } : {}) }));
  if (run.sworn && m.company) { const k = KINDS[run.sworn.foe]; men.push({ name: run.sworn.name, kit: k.kit, weapon: k.weapon, spare: k.spare, shield: k.shield, bot: k.bot, might: k.might, team: 0, x: 1.6, z: 2.4, yaw: 0 }); }
  if (many) { men[0].x = men.length > foes.length + 1 ? -0.9 : 0; men[0].z = 2.2; men[0].yaw = 0; }
  $('veil').hidden = false; $('veil').firstElementChild!.textContent = ROAD[run.stop].where;
  void play({ mode: 'fight', place: m.place, gap: 4.4, men, opening: `“${m.says}”`, sight: h.boons.jamshid || undefined }).then(() => { book.hide(); $('veil').hidden = true; });
}
/** A fight on the road is over: write it down, then open the book. */
function settle() {
  const o = match!.outcome(), t = match!.toll(), f = facing!, r = run!, rep = { ...o, by: o.by, wounds: t.wounds, blood: t.blood, maimed: t.maimed }, was = r.hero.name; facing = null; if (o.won) won(r, f.m, f.foes, rep); else fell(r, f.foes, rep);
  house.best = Math.max(house.best, r.stop); if (r.stage === 'crowned') house.crowns++; if (r.stage === 'heir' || r.stage === 'ended') house.gone = [...house.gone, { ...r.gone[r.gone.length - 1] }].slice(-12); keep();
  playing = input.active = false; input.free(); sound.hush(); $('hud').hidden = true;
  book.show(r, { won: o.won, title: o.won ? (o.spared ? 'You let him live' : 'You won') : `${was} fell`, text: `${o.how ? cap(o.how) : o.won ? 'It is over' : 'He did not get up'}. ${Math.round(o.time)} seconds.${o.spared && r.sworn ? ` ${r.sworn.name} owes you one fight.` : ''}`, lines: hud.ledger.slice(-3) });
}
function resume() { paused = false; playing = input.active = true; $('menu').hidden = true; $('hud').hidden = false; canvas.focus(); }
/** The one way out of a finished bout: show the result, then a demo behind the menu. */
function leave() { if (facing && run) { settle(); return; } openMenu(true); void demo(); }
function openMenu(result: boolean) {
  playing = input.active = false; input.free(); sound.hush(); $('menu').hidden = false; $('hud').hidden = true; $('lede').hidden = $('how').hidden = result; const r = $('result'); r.hidden = !result; if (result) $<HTMLDetailsElement>('single').open = !match?.dummy;
  if (result && match) {
    const o = match.outcome(), h = document.createElement('h2'), p = document.createElement('p'), ol = document.createElement('ol');
    h.textContent = o.won ? (o.yielded ? 'He yielded to you' : 'You won') : o.yielded ? 'You could fight no more' : 'You fell'; p.textContent = `${o.how ? cap(o.how) + '. ' : ''}The last exchanges:`; ol.append(...hud.ledger.slice(-4).map(row)); r.replaceChildren(h, p, ol);
  }
  labels(result); setTimeout(() => $(paused && match?.dummy ? 'drill' : result ? 'go' : 'road').focus({ preventScroll: true }), 250); // not at once, or the key that closed the bout would also press the button
}
const chronicle = () => { const l = house.gone[house.gone.length - 1]; return `${run ? `${run.hero.name}, at stop ${run.stop + 1} of ${ROAD.length}: ${ROAD[run.stop].where}. ` : ''}${house.crowns ? `Reached the throne ${house.crowns === 1 ? 'once' : `${house.crowns} times`}. ` : ''}${l ? `Last to fall: ${l.name}${l.by ? `, to ${l.by}` : ''}.` : ''}`; };
// A plain click, not a form: sandboxed pages may refuse form submission.
const labels = (result = false) => { const road = paused && facing; $('road').textContent = road ? 'Resume the fight' : run ? 'Continue the road' : 'Take the road'; $('house').hidden = !house.runs; $('house').textContent = chronicle(); $('go').textContent = paused && !match?.dummy && !facing ? 'Resume' : result ? 'Fight again' : 'Fight'; $('drill').textContent = paused && match?.dummy ? 'Back to practice' : 'Practise on a dummy'; };
$('road').addEventListener('click', () => { sound.start(); if (paused && facing) { input.capture(); resume(); return; } paused = false; facing = null; if (!run) setOut(chosen('weapon'), 0); $('menu').hidden = true; $('hud').hidden = true; book.show(run!, null); });
$('go').addEventListener('click', () => { sound.start(); input.capture(); if (paused && !match?.dummy && !facing) resume(); else { facing = null; void play(duel()); } });
$('drill').addEventListener('click', () => { sound.start(); input.capture(); if (paused && match?.dummy) resume(); else { facing = null; void play(drill()); } });
for (const id of ['weapons', 'foes']) $(id).addEventListener('change', () => { if (paused && !facing) { paused = false; labels(); } });
input.onPause = () => { if (playing && !match?.over) { paused = true; openMenu(false); } };
input.onKey = (k) => {
  if (!playing || !match) return; const m = match;
  if (m.dummy) { if (MODE_KEYS[k]) { m.dummy.choose(MODE_KEYS[k]); redraw(); return; } if (k === 'KeyT') { m.pace = PACES[(PACES.indexOf(m.pace) + 1) % PACES.length]; redraw(); return; } if (k === 'KeyB') { m.tiring = !m.tiring; m.me.tireless = !m.tiring; redraw(); return; } if (k === 'Backspace') { void play(m.plan); return; } }
  if (m.battle) { const o = ({ Digit1: 'follow', Digit2: 'hold', Digit3: 'advance', Digit4: 'charge' } as const)[k as 'Digit1']; if (o) { m.order(o); return; } }
  if (k === 'KeyV') { input.lockOn = !input.lockOn; hud.call(input.lockOn ? 'Facing him' : 'Free camera', 900); } else if (k === 'KeyH') { eye.inside = !eye.inside; view.hideHead(0, eye.inside); } else if (k === 'Tab') m.next();
  else if (k === 'Escape') { if (m.over) leave(); else input.onPause(); } else if (k === 'Enter' && m.over) { m.spare(); leave(); }
};
bind('foeskill', (e) => (fierce = +e.value)); bind('sens', (e) => (input.sensitivity = +e.value)); bind('invert', (e) => (input.invert = e.checked)); bind('vol', (e) => sound.setVolume(+e.value)); bind('tune', (e) => (sound.tune = +e.value)); bind('gore', (e) => { gore.on = e.checked; if (match) match.world.mild = !e.checked; });
bind('slow', (e) => (opt.slow = e.checked)); bind('tell', (e) => (hud.tell = e.checked)); {
  const c = $<HTMLInputElement>('webgpu'); c.checked = !plainGl; c.addEventListener('input', () => { store.set('webgpu', c.checked ? '1' : '0'); location.reload(); });
  // If the graphics device dies mid-fight, come back once on the older, sturdier path.
  view.renderer.onDeviceLost = (info) => { console.error('Graphics device lost', info); if (!plainGl) { store.set('webgpu', '0'); location.reload(); } };
}
bind('high', (e) => view.setQuality(e.checked ? 'high' : 'low'));
const rt = new THREE.Vector3(), rq = new THREE.Quaternion();
sound.ear = (p) => { rt.set(p.x, p.y, p.z).sub(eye.at); const d = rt.length(); rt.applyQuaternion(rq.copy(view.camera.quaternion).conjugate()); return { pan: Math.max(-0.8, Math.min(0.8, rt.x / Math.max(1.5, d))), near: Math.min(1, 2.6 / Math.max(1.6, d)) }; };
view.onSound = (kind, p, k) => { if (playing) { if (kind === 'helmet') sound.armour(p, 0.3 + 0.6 * k, true); } };

// ---- frame
/** How bad things are for you, 0 to 1. */
function heat(m: Match) { const f = m.me; let h = 0; for (const o of m.world.enemies(f)) if (o.able) { const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z); h += d < 3 ? 0.42 : d < 5 ? 0.22 : 0.08; if (o.phase === 'windup' || o.phase === 'release') h += 0.14; } return Math.min(1, h + (1 - f.blood) * 0.5 + (1 - Math.min(1, f.vit.wits)) * 0.4); }
function score(dt: number) {
  const m = match; if (book.open) { const st = run?.stage; music.set(st === 'dream' ? 'dream' : st === 'heir' || st === 'ended' ? 'lost' : st === 'crowned' ? 'won' : 'book'); }
  else if (!playing || paused || !m || m.demo) music.set(paused ? 'off' : 'title'); else if (m.dummy) music.set('off'); else music.set(m.over ? (m.won ? 'won' : 'lost') : 'fight'); music.frame(playing && m && !m.over ? heat(m) : 0, dt);
}
let last = performance.now(), time = 0; const stats = { frame: 0, get sim() { return match?.simMs ?? 0; }, get steps() { return match?.steps ?? 0; } };
function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; score(dt); if (!match || busy || book.open) { sound.hush(); return; } const m = match; time += dt;
  if (paused) m.still(); else m.frame(dt);
  if (m.settled) { if (m.demo) { void demo(); return; } if (playing) { leave(); return; } }
  if (m.demo) eye.menu(m.world, time, dt); else if (m.over) { if (eye.watching) eye.play(m.world, input, time, dt); else eye.after(m.fallen.rig.parts.chest.p, time, dt); if (eye.inside) view.hideHead(0, false); } else if (!paused) { eye.play(m.world, input, time, dt); hud.update(m.world, input, view.camera, false, dt); }
  if (m.over && !m.demo) hud.update(m.world, input, view.camera, true, dt);
  if (m.measure && m.measure.version !== seenNumbers) { seenNumbers = m.measure.version; drawNumbers($('numbers'), m.measure.last); }
  if (!paused && playing) sound.frame(m.world.weapons.slice(0, 4).map((w) => ({ p: w.p, v: w.holder >= 0 ? m.world.fighters[w.holder].tipVel.length() : w.flying > 0 ? w.v.length() : 0 })), m.me.stamina, m.over ? 1 : m.me.blood, time); else sound.hush();
  view.fade.value += ((playing && !m.demo ? Math.min(0.85, Math.max(0, 1 - m.me.vit.wits) * 0.7 + (1 - m.me.blood) * 0.6) : 0) - view.fade.value) * Math.min(1, dt * 3); // colour drains with the blood
  stats.frame += (dt * 1000 - stats.frame) * 0.05; view.adapt(dt * 1000); view.render(); // in this order: changing resolution wipes the picture, so draw after it
}

async function boot() {
  const go = $<HTMLButtonElement>('go'), road = $<HTMLButtonElement>('road');
  try {
    await view.init(); await demo(); go.disabled = $<HTMLButtonElement>('drill').disabled = $<HTMLButtonElement>('road').disabled = false; labels(); view.renderer.setAnimationLoop(tick); $('hint').textContent = 'Esc pauses';
    // Small window into the running game, for automated checks.
    Object.assign(window, { duel: { get world() { return match?.world; }, get match() { return match; }, view, stats, input, music, sound, eye, play, begin, book, get run() { return run; }, set run(r) { run = r; }, state: () => ({ playing, over: match?.over, won: match?.won, how: match?.how, demo: match?.demo, paused, busy, backend: view.backend }) } });
  } catch (e) { console.error(e); road.textContent = 'Could not start'; $('lede').textContent = `This browser could not start the 3D view (${e instanceof Error ? e.message : e}). Try a current Chrome, Edge, Safari or Firefox.`; }
}
void boot();
