import * as THREE from 'three/webgpu';
import type { BotName } from '../sim/bout';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { Sound } from './audio';
import { Eye } from './camera';
import { Hud, row } from './hud';
import { Input } from './input';
import { Match, type Plan } from './match';
import { drawDrills, drawNumbers, MODE_KEYS, PACES } from './practice';
import type { PlaceId } from './place';
import { gore, View } from './view';
import { cap } from './words';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
export const store = { get(k: string) { try { return localStorage.getItem('sasan:' + k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem('sasan:' + k, v); } catch { /* private window */ } } };
const plainGl = params.has('webgl') || store.get('compat') === '1', view = new View($('stage'), plainGl), sound = new Sound(), hud = new Hud(), eye = new Eye(view.camera);
const canvas = view.renderer.domElement; canvas.tabIndex = 0; const input = new Input(canvas); const opt = { slow: true };
const tools = { view, sound, hud, eye, input, slow: () => opt.slow };

// ---- choices
const pick = (box: string, name: string, items: [string, string, string][], first: string) => {
  const want = params.get(name) ?? store.get(name), sel = items.some((i) => i[0] === want) ? want : first;
  $(box).innerHTML = items.map(([v, t, d]) => `<label class="pick"><input type="radio" name="${name}" value="${v}"${v === sel ? ' checked' : ''}><span><b>${t}</b>${d}</span></label>`).join('');
};
const chosen = (n: string) => (document.querySelector(`input[name=${n}]:checked`) as HTMLInputElement).value;
const heft = (id: string) => `${weaponStats(WEAPONS[id]).mass.toFixed(1)} kg`;
pick('weapons', 'weapon', [['sasanian-sword', 'Long sword', `Cuts and thrusts. ${heft('sasanian-sword')}`], ['mace', 'Iron mace', `Breaks what armour hides. ${heft('mace')}`], ['axe', 'Axe', `Bites deep. ${heft('axe')}`], ['spear', 'Javelin', `Stab, or throw. ${heft('spear')}`]], 'sasanian-sword');
interface Foe { name: string; kit: string; weapon: string; bot: BotName; place: PlaceId; line: string }
const FOES: Record<string, Foe> = {
  levy: { name: 'the levy', kit: 'plain', weapon: 'spathion', bot: 'novice', place: 'yard', line: 'No armour, slow to read you' },
  roman: { name: 'the Roman', kit: 'boukellarios', weapon: 'spathion', bot: 'swordsman', place: 'yard', line: 'Mail and scales, parries and answers' },
  hephthalite: { name: 'the Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman', place: 'temple', line: 'Long scale coat, quick feet' },
  guard: { name: 'the gyan-avspar', kit: 'guard', weapon: 'mace', bot: 'master', place: 'vault', line: 'Masked and gilded, feints and punishes' },
};
pick('foes', 'foe', Object.entries(FOES).map(([k, f]) => [k, cap(f.name), f.line]), 'levy');
const KEYS: [string, string][] = [
  ['Hold left mouse', 'Wind up. Move the mouse the way the blade should travel, then let go. Push up to thrust.'], ['Hold right mouse', 'Guard. Move the mouse to the side of the red arc. Red diamond: a thrust, keep the guard centred.'],
  ['Mouse', 'Turn. Turning into a swing makes it hit harder.'], ['W A S D', 'Step. Shift forward runs; Shift with any other step springs that way.'],
  ['Space, C', 'Jump. Crouch: high cuts pass over you.'], ['X or Alt + step', 'Lean with your feet planted.'], ['Q, F', 'Call off a swing. Kick.'], ['E', 'Shove, finish a beaten man, take up a weapon.'],
  ['G, R', 'Seize him. Throw your weapon.'], ['Tab, V, H', 'Next foe. Free the camera. Look through the helmet.'],
];
$('keys').innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
const bind = (id: string, apply: (e: HTMLInputElement) => void) => { const e = $<HTMLInputElement>(id), was = store.get(id); if (was !== null) { if (e.type === 'checkbox') e.checked = was === '1'; else e.value = was; } const f = () => { store.set(id, e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value); apply(e); }; e.addEventListener('input', f); apply(e); };

// ---- the bout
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
const US = () => ({ name: 'you', kit: 'savar', weapon: chosen('weapon') });
const duel = (): Plan => { const f = FOES[chosen('foe')]; return { mode: 'fight', place: f.place, gap: 4.4, opening: `${cap(f.name)}. Watch his weapon hand`, men: [US(), { name: f.name, kit: f.kit, weapon: f.weapon, bot: f.bot }] }; };
const drill = (): Plan => ({ mode: 'drill', place: 'yard', gap: 2.6, opening: 'Nobody can be hurt here', men: [US(), { name: 'the dummy', kit: 'boukellarios', weapon: 'spathion' }] });
function play(plan: Plan) {
  for (const n of ['weapon', 'foe']) store.set(n, chosen(n)); $('go').toggleAttribute('disabled', true);
  void begin(plan).then(() => { $('go').toggleAttribute('disabled', false); playing = input.active = true; paused = false; $('menu').hidden = true; $('hud').hidden = false; $('result').hidden = true; if (plan.opening) hud.call(plan.opening, 2400); canvas.focus(); });
}
function resume() { paused = false; playing = input.active = true; $('menu').hidden = true; $('hud').hidden = false; canvas.focus(); }
/** The one way out of a finished bout: show the result, then a demo behind the menu. */
function leave() { openMenu(true); void demo(); }
function openMenu(result: boolean) {
  playing = input.active = false; input.free(); sound.hush(); $('menu').hidden = false; $('hud').hidden = true; $('lede').hidden = $('how').hidden = result; const r = $('result'); r.hidden = !result;
  if (result && match) {
    const o = match.outcome(), h = document.createElement('h2'), p = document.createElement('p'), ol = document.createElement('ol');
    h.textContent = o.won ? (o.yielded ? 'He yielded to you' : 'You won') : o.yielded ? 'You could fight no more' : 'You fell'; p.textContent = `${o.how ? cap(o.how) + '. ' : ''}The last exchanges:`; ol.append(...hud.ledger.slice(-4).map(row)); r.replaceChildren(h, p, ol);
  }
  labels(result); setTimeout(() => $(paused && match?.dummy ? 'drill' : 'go').focus({ preventScroll: true }), 250); // not at once, or the key that closed the bout would also press the button
}
// A plain click, not a form: sandboxed pages may refuse form submission.
const labels = (result = false) => { $('go').textContent = paused && !match?.dummy ? 'Resume' : result ? 'Fight again' : 'Fight'; $('drill').textContent = paused && match?.dummy ? 'Back to practice' : 'Practise on a dummy'; };
$('go').addEventListener('click', () => { sound.start(); input.capture(); if (paused && !match?.dummy) resume(); else play(duel()); });
$('drill').addEventListener('click', () => { sound.start(); input.capture(); if (paused && match?.dummy) resume(); else play(drill()); });
for (const id of ['weapons', 'foes']) $(id).addEventListener('change', () => { if (paused) { paused = false; labels(); } });
input.onPause = () => { if (playing && !match?.over) { paused = true; openMenu(false); } };
input.onKey = (k) => {
  if (!playing || !match) return; const m = match;
  if (m.dummy) { if (MODE_KEYS[k]) { m.dummy.choose(MODE_KEYS[k]); redraw(); return; } if (k === 'KeyT') { m.pace = PACES[(PACES.indexOf(m.pace) + 1) % PACES.length]; redraw(); return; } if (k === 'KeyB') { m.tiring = !m.tiring; m.me.tireless = !m.tiring; redraw(); return; } if (k === 'Backspace') { play(m.plan); return; } }
  if (k === 'KeyV') { input.lockOn = !input.lockOn; hud.call(input.lockOn ? 'Facing him' : 'Free camera', 900); } else if (k === 'KeyH') { eye.inside = !eye.inside; view.hideHead(0, eye.inside); } else if (k === 'Tab') m.next();
  else if (k === 'Escape') { if (m.over) leave(); else input.onPause(); } else if (k === 'Enter' && m.over) { m.spare(); leave(); }
};
bind('sens', (e) => (input.sensitivity = +e.value)); bind('invert', (e) => (input.invert = e.checked)); bind('vol', (e) => sound.setVolume(+e.value)); bind('gore', (e) => { gore.on = e.checked; if (match) match.world.mild = !e.checked; });
bind('slow', (e) => (opt.slow = e.checked)); bind('tell', (e) => (hud.tell = e.checked)); {
  const c = $<HTMLInputElement>('compat'); c.checked = plainGl; c.addEventListener('input', () => { store.set('compat', c.checked ? '1' : '0'); location.reload(); });
  // If the graphics device dies mid-fight, come back once on the older, sturdier path.
  view.renderer.onDeviceLost = (info) => { console.error('Graphics device lost', info); if (!plainGl) { store.set('compat', '1'); location.reload(); } };
}
bind('high', (e) => view.setQuality(e.checked ? 'high' : 'low'));
const rt = new THREE.Vector3(), rq = new THREE.Quaternion();
sound.ear = (p) => { rt.set(p.x, p.y, p.z).sub(eye.at); const d = rt.length(); rt.applyQuaternion(rq.copy(view.camera.quaternion).conjugate()); return { pan: Math.max(-0.8, Math.min(0.8, rt.x / Math.max(1.5, d))), near: Math.min(1, 2.6 / Math.max(1.6, d)) }; };
view.onSound = (kind, p, k) => { if (playing) { if (kind === 'helmet') sound.armour(p, 0.3 + 0.6 * k, true); } };

// ---- frame
let last = performance.now(), time = 0; const stats = { frame: 0, get sim() { return match?.simMs ?? 0; }, get steps() { return match?.steps ?? 0; } };
function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!match || busy) return; const m = match; time += dt;
  if (paused) m.still(); else m.frame(dt);
  if (m.settled) { if (m.demo) { void demo(); return; } if (playing) { leave(); return; } }
  if (m.demo) eye.menu(m.world, time, dt); else if (m.over) { if (eye.watching) eye.play(m.world, input, time, dt); else eye.after(m.fallen.rig.parts.chest.p, time, dt); if (eye.inside) view.hideHead(0, false); } else if (!paused) { eye.play(m.world, input, time, dt); hud.update(m.world, input, view.camera, false, dt); }
  if (m.over && !m.demo) hud.update(m.world, input, view.camera, true, dt);
  if (m.measure && m.measure.version !== seenNumbers) { seenNumbers = m.measure.version; drawNumbers($('numbers'), m.measure.last); }
  if (!paused && playing) sound.frame(m.world.weapons.slice(0, 4).map((w) => ({ p: w.p, v: w.holder >= 0 ? m.world.fighters[w.holder].tipVel.length() : w.flying > 0 ? w.v.length() : 0 })), m.me.stamina, m.over ? 1 : m.me.blood, time); else sound.hush();
  stats.frame += (dt * 1000 - stats.frame) * 0.05; view.adapt(dt * 1000); view.render(); // in this order: changing resolution wipes the picture, so draw after it
}

async function boot() {
  const go = $<HTMLButtonElement>('go');
  try {
    await view.init(); await demo(); go.disabled = $<HTMLButtonElement>('drill').disabled = false; labels(); view.renderer.setAnimationLoop(tick); $('hint').textContent = 'Esc pauses';
    // Small window into the running game, for automated checks.
    Object.assign(window, { duel: { get world() { return match?.world; }, get match() { return match; }, view, stats, input, eye, play, begin, state: () => ({ playing, over: match?.over, won: match?.won, how: match?.how, demo: match?.demo, paused, busy, backend: view.backend }) } });
  } catch (e) { console.error(e); go.textContent = 'Could not start'; $('lede').textContent = `This browser could not start the 3D view (${e instanceof Error ? e.message : e}). Try a current Chrome, Edge, Safari or Firefox.`; }
}
void boot();
