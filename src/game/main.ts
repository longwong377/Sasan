import * as THREE from 'three/webgpu';
import { World, DT } from '../sim/world';
import { makeMind, type BotName } from '../sim/bout';
import type { Mind } from '../sim/ai';
import { WEAPONS, weaponStats } from '../sim/weapons';
import type { SimEvent } from '../sim/types';
import { Dummy } from '../sim/dummy';
import { Measure } from '../sim/measure';
import { makeRng } from '../sim/rng';
import { drawDrills, drawNumbers, MODE_KEYS, PACES } from './practice';
import { View, PERSIAN, ROMAN, DUMMY, gore } from './view';
import { Input } from './input';
import { Sound } from './audio';
import { describe, describeClash, type Line } from './words';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const store = { get(k: string) { try { return localStorage.getItem('sasan:' + k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem('sasan:' + k, v); } catch { /* private window */ } } };
const plainGl = params.has('webgl') || store.get('compat') === '1';
const stage = $('stage'), view = new View(stage, plainGl), sound = new Sound();
const canvas = view.renderer.domElement; canvas.tabIndex = 0;
const input = new Input(canvas);
let FOE = 'the Roman';

// ---- choices
const pick = (box: string, name: string, items: [string, string, string][], first: string) => {
  const want = store.get(name), sel = items.some((i) => i[0] === want) ? want : first;
  $(box).innerHTML = items.map(([v, t, d]) => `<label class="pick"><input type="radio" name="${name}" value="${v}"${v === sel ? ' checked' : ''}><span><b>${t}</b>${d}</span></label>`).join('');
};
const heft = (id: string) => { const s = weaponStats(WEAPONS[id]); return `${s.mass.toFixed(2)} kg, balance ${Math.round(s.balance * 100)} cm from the hand`; };
pick('weapons', 'weapon', [['sasanian-sword', 'Long sword', `Cuts and thrusts. ${heft('sasanian-sword')}.`], ['mace', 'Iron mace', `Beats down guards. ${heft('mace')}.`]], 'sasanian-sword');
pick('foes', 'foe', [['novice', 'Novice', 'Slow to read you'], ['swordsman', 'Swordsman', 'Parries and ripostes'], ['master', 'Master', 'Feints, punishes']], 'novice');
const chosen = (n: string) => (document.querySelector(`input[name=${n}]:checked`) as HTMLInputElement).value;
const KEYS: [string, string][] = [
  ['Hold left mouse', 'Wind up. Move the mouse the way the blade should travel, then let go. Push up to thrust.'],
  ['Hold right mouse', 'Guard. Move the mouse to the side of the red arc. Red diamond: a thrust, keep the guard centred.'],
  ['Mouse', 'Turn. Turning into a swing makes it hit harder; turning away delays it.'],
  ['W A S D', 'Step. Shift runs, Space dodges.'], ['Q', 'Feint: call off a swing. Raising your guard does too.'],
  ['F, E', 'Kick, shove. E also picks up a weapon.'], ['C, R, Esc', 'Free the camera, restart, pause.'],
];
$('keys').innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
const opt = { slow: true, tell: true };
const bind = (id: string, apply: (e: HTMLInputElement) => void) => { const e = $<HTMLInputElement>(id), was = store.get(id); if (was !== null) { if (e.type === 'checkbox') e.checked = was === '1'; else e.value = was; } const f = () => { apply(e); store.set(id, e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value); }; e.addEventListener('input', f); f(); };

// ---- the bout
let world: World | null = null, minds: (Mind | null)[] = [], playing = false, paused = false, over = 0, winner = -1, demo = true, seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e6);
let acc = 0, slow = 1, slowT = 0, shake = 0, busy = false; let ledger: Line[] = [], how = '', yielded = false;
const camAt = new THREE.Vector3(0, 3, 6), camLook = new THREE.Vector3(0, 1.2, 0); let camYaw = 0;

// Bouts are built one at a time and in order, so a quick click never loses to the demo behind the menu.
let queue: Promise<void> = Promise.resolve();
const begin = (asDemo: boolean, asDrill = false) => { busy = true; return (queue = queue.then(() => build(asDemo, asDrill))); };
// Practice: a dummy, nobody can be hurt, and time can be slowed.
let dummy: Dummy | null = null, measure: Measure | null = null, seenNumbers = -1, pace = 1, tiring = false;
const redraw = () => { if (dummy) drawDrills($('drills'), dummy, pace, tiring); };
async function build(asDemo: boolean, asDrill: boolean) {
  busy = true;
  demo = asDemo; seed++;
  for (const n of ['weapon', 'foe']) store.set(n, chosen(n));
  const next = await World.create([{ name: 'Persian', weapon: asDemo ? 'sasanian-sword' : chosen('weapon') }, { name: asDrill ? 'Dummy' : 'Roman', weapon: 'spathion' }], asDrill ? 2.6 : 4.4);
  world?.dispose(); world = next; view.populate(world, [PERSIAN, asDrill ? DUMMY : ROMAN]);
  minds = [asDemo ? makeMind('swordsman', seed * 2 + 1) : null, makeMind(asDemo ? 'swordsman' : (chosen('foe') as BotName), seed * 2 + 2)];
  const was = dummy; dummy = null; measure = null; FOE = asDrill ? 'the dummy' : 'the Roman';
  if (asDrill) {
    dummy = new Dummy(makeRng(seed)); if (was) { dummy.drill = was.drill; dummy.line = was.line; }
    minds[1] = dummy; measure = new Measure(world); seenNumbers = -1;
    for (const f of world.fighters) f.safe = f.tireless = true; world.fighters[0].tireless = !tiring; redraw();
  }
  $('drills').hidden = $('numbers').hidden = !asDrill;
  over = 0; winner = -1; how = ''; yielded = false; ledger = []; $('log').innerHTML = ''; acc = 0; slow = 1; slowT = 0; input.reset(0); camYaw = 0;
  busy = false;
}
function play(drill = false) {
  void begin(false, drill).then(() => { playing = input.active = true; paused = false; $('menu').hidden = true; $('hud').hidden = false; $('result').hidden = true; call(drill ? 'Nobody can be hurt here' : 'Circle. Watch his blade.', 2200); canvas.focus(); });
}
function resume() { paused = false; playing = input.active = true; $('menu').hidden = true; $('hud').hidden = false; canvas.focus(); }
/** The one way out of a finished bout: show the result, then a demo behind the menu. */
function leave() { openMenu(true); over = 0; demo = true; void begin(true); }
function openMenu(result: boolean) {
  playing = input.active = false; input.free(); sound.hush(); $('menu').hidden = false; $('hud').hidden = true; $('lede').hidden = $('how').hidden = result;
  const r = $('result'); r.hidden = !result;
  if (result) {
    r.replaceChildren(); const h = document.createElement('h2'), p = document.createElement('p'), ol = document.createElement('ol');
    h.textContent = winner === 0 ? (yielded ? 'He yielded to you' : 'You won') : yielded ? 'You yielded' : 'You fell';
    p.textContent = `${how ? how[0].toUpperCase() + how.slice(1) + '. ' : ''}The last exchanges:`;
    ol.append(...ledger.slice(-4).map(row)); r.append(h, p, ol);
  }
  labels(result);
  setTimeout(() => $(paused && dummy ? 'drill' : 'go').focus({ preventScroll: true }), 250); // not at once, or the key that closed the bout would also press the button
}
// A plain click, not a form: sandboxed pages may refuse form submission.
const labels = (result = false) => {
  $('go').textContent = paused && !dummy ? 'Resume' : result ? 'Fight again' : 'Fight';
  $('drill').textContent = paused && dummy ? 'Back to practice' : 'Practise on a dummy';
};
$('go').addEventListener('click', () => { sound.start(); input.capture(); if (paused && !dummy) resume(); else play(); });
$('drill').addEventListener('click', () => { sound.start(); input.capture(); if (paused && dummy) resume(); else play(true); });
for (const id of ['weapons', 'foes']) $(id).addEventListener('change', () => { if (paused) { paused = false; labels(); } });
input.onPause = () => { if (playing && !over) { paused = true; openMenu(false); } };
input.onKey = (k) => {
  if (!playing) return;
  if (dummy) {
    if (MODE_KEYS[k]) { dummy.choose(MODE_KEYS[k]); redraw(); return; }
    if (k === 'KeyT') { pace = PACES[(PACES.indexOf(pace) + 1) % PACES.length]; redraw(); return; }
    if (k === 'KeyB') { tiring = !tiring; world!.fighters[0].tireless = !tiring; redraw(); return; }
  }
  if (k === 'KeyR') play(!!dummy); else if (k === 'KeyC') { input.lockOn = !input.lockOn; call(input.lockOn ? 'Facing him' : 'Free camera', 900); }
  else if (k === 'Escape') { if (over) leave(); else input.onPause(); } else if (k === 'Enter' && over) leave();
};
bind('sens', (e) => (input.sensitivity = +e.value)); bind('vol', (e) => sound.setVolume(+e.value)); bind('gore', (e) => (gore.on = e.checked));
bind('slow', (e) => (opt.slow = e.checked)); bind('tell', (e) => (opt.tell = e.checked)); {
  const c = $<HTMLInputElement>('compat'); c.checked = plainGl; c.addEventListener('input', () => { store.set('compat', c.checked ? '1' : '0'); location.reload(); });
  // If the graphics device dies mid-fight, come back once on the older, sturdier path.
  view.renderer.onDeviceLost = (info) => { console.error('Graphics device lost', info); if (!plainGl) { store.set('compat', '1'); location.reload(); } };
}
bind('high', (e) => view.setQuality(e.checked ? 'high' : 'low'));

// ---- readouts
function row(l: Line) { const li = document.createElement('li'); li.className = l.tone; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = l.text; s.textContent = l.detail; li.append(b, s); return li; }
function say(l: Line | null) { if (!l || demo) return; ledger.push(l); const ol = $('log'); for (const o of ol.children) o.classList.add('old'); ol.append(row(l)); while (ol.children.length > 3) ol.firstChild!.remove(); }
let callT = 0; function call(t: string, ms: number) { const c = $('call'); c.textContent = t; c.classList.add('on'); clearTimeout(callT); callT = window.setTimeout(() => c.classList.remove('on'), ms); }

function hear(e: SimEvent) {
  switch (e.type) {
    case 'clash': {
      if (e.result === 'bind') { say(demo ? null : describeClash(e, 0, FOE, e.defender)); break; }
      const p = Math.min(1, e.energy / 30 + e.speed / 60); sound.clash(e.pos, p, world!.weapons.some((w) => w.def.id === 'mace' && w.holder >= 0), e.result === 'glance'); view.spark(e.pos, p);
      if (!demo) say(describeClash(e, 0, FOE, e.defender)); shake = Math.max(shake, p * 0.35); if (e.result === 'perfect') hit(0.25, 0.07); break;
    }
    case 'hit': {
      const pw = { graze: 0.1, cut: 0.35, deep: 0.7, ruined: 1, fatal: 1.2 }[e.severity]; sound.flesh(e.pos, pw, e.kind === 'blunt' || e.kind === 'flat');
      view.wound(e.victim, e.part, e.local, e.pos, e.dir, pw, e.kind === 'cut' || e.kind === 'thrust'); say(describe(e, 0, FOE)); shake = Math.max(shake, pw * (e.victim === 0 ? 0.9 : 0.5));
      if (e.severity === 'deep') hit(0.3, 0.05); if (e.severity === 'ruined') hit(0.2, 0.14); break;
    }
    case 'kick': if (e.landed) { sound.thud(world!.fighters[1 - e.who].pos, 0.7); shake = Math.max(shake, 0.4); } say(describe(e, 0, FOE)); break;
    case 'step': sound.step(e.pos); if (Math.random() < 0.3) view.puff(e.pos, 1); break;
    case 'drop': if (!over && world!.fighters[e.who].able) say(describe(e, 0, FOE)); break;
    case 'fall': { const p = world!.fighters[e.who].pos; setTimeout(() => { sound.thud(p, 0.9); view.puff({ x: p.x, y: 0.05, z: p.z }, 10); }, 420); break; }
    case 'yield': if (!over) { finish(1 - e.who, e.who === 0 ? 'your arms or legs could carry you no further' : 'too badly hurt to go on'); yielded = true; if (!demo) call(e.who ? 'He begs for mercy. Strike, or press Enter to spare him.' : 'You can fight no more', 6000); } break;
    case 'death': if (!over) { finish(1 - e.who, e.cause); if (!demo) call(e.who ? 'He is dead' : 'You are dead', 3000); } else if (yielded && !demo) { yielded = false; how = e.who ? 'you killed him as he begged' : 'cut down after yielding'; call(e.who ? 'You struck down a beaten man' : 'No mercy', 3000); } hit(0.18, 0.9); break;
  }
}
function finish(w: number, why: string) { over = 0.001; winner = w; how = why; }
function hit(rate: number, t: number) { if (opt.slow && !dummy && (rate < slow || slowT <= 0)) { slow = rate; slowT = t; } }

const arcPath = (x: number, y: number, r: number, w: number) => { const a = Math.atan2(-y, x); return `M${Math.cos(a - w) * r} ${Math.sin(a - w) * r}A${r} ${r} 0 0 1 ${Math.cos(a + w) * r} ${Math.sin(a + w) * r}`; };
let shown = ''; const aim = $('aim'), at = new THREE.Vector3(); let ax = 0, ay = 0;
function reticle() {
  const [me, foe] = world!.fighters;
  // The marks sit on the enemy's chest, where the eyes already are.
  at.copy(foe.rig.parts.chest.p).project(view.camera); const seen = at.z < 1 && Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.9;
  ax += ((seen ? at.x : 0) - ax) * 0.3; ay += ((seen ? at.y : 0) - ay) * 0.3;
  aim.style.left = `${50 + ax * 50}%`; aim.style.top = `${50 - ay * 50}%`;
  let arrow = '', arc = '', warn = '';
  if (input.attacking && me.phase !== 'release') {
    if (input.thrust) arrow = 'M0 20V-22M-8 -13L0 -23L8 -13';
    else { const { x, y } = input.dir, s = 24, tx = x * s, ty = -y * s, a = Math.atan2(ty, tx), h = (o: number) => `${tx - Math.cos(a + o) * 11} ${ty - Math.sin(a + o) * 11}`; arrow = `M${-tx} ${-ty}L${tx} ${ty}M${h(0.6)}L${tx} ${ty}L${h(-0.6)}`; }
  } else if (input.guarding) { const g = input.guard; if (Math.hypot(g.x, g.y) > 0.25) arc = arcPath(g.x, g.y, 34, 0.62); else arc = 'M-7 0H7M0 -7V7'; }
  if (opt.tell && foe.able && (foe.phase === 'windup' || foe.phase === 'release') && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 2.6) warn = foe.thrust ? 'M0 -12L12 0L0 12L-12 0Z' : arcPath(foe.dir.x, -foe.dir.y, 48, 0.34);
  const key = arrow + arc + warn + (me.cover > 0.5); if (key === shown) return; shown = key;
  $('arrow').setAttribute('d', arrow); $('arc').setAttribute('d', arc); $('warn').setAttribute('d', warn); $('arc').classList.toggle('met', me.cover > 0.5);
}

// ---- camera
const want = new THREE.Vector3(), look = new THREE.Vector3(), rt = new THREE.Vector3(), fw = new THREE.Vector3();
function camera(dt: number, t: number) {
  const [a, b] = world!.fighters, cam = view.camera;
  if (demo || over) {
    const mid = look.copy(a.pos).add(b.pos).multiplyScalar(0.5), target = over && !demo ? world!.fighters[1 - winner].pos : mid, ang = t * 0.11 + 0.6, r = over && !demo ? 3.3 : 5.2;
    want.set(target.x + Math.sin(ang) * r, 1.75, target.z + Math.cos(ang) * r); look.copy(target); look.y = over && !demo ? 0.75 : 0.62;
    if (demo) { rt.subVectors(look, want).cross(new THREE.Vector3(0, 1, 0)).normalize(); look.addScaledVector(rt, innerWidth > 820 ? -1.35 : 0); }
  } else {
    camYaw += Math.atan2(Math.sin(input.yaw - camYaw), Math.cos(input.yaw - camYaw)) * (1 - Math.exp(-14 * dt));
    fw.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); rt.set(-fw.z, 0, fw.x);
    want.copy(a.pos).addScaledVector(fw, -2.4).addScaledVector(rt, 1.2); want.y = 1.95 + (a.pos.y - 0.91) * 0.6 - input.pitch * 0.9;
    // Look at the enemy when facing him, so he sits near the middle and we stand to the left.
    const d = input.lockOn ? Math.min(3.4, Math.max(1.1, Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z))) : 2.6;
    look.copy(a.pos).addScaledVector(fw, d).addScaledVector(rt, 0.12); look.y = 1.08 + input.pitch * 1.6;
  }
  const lim = 8.4; want.x = Math.max(-lim, Math.min(lim, want.x)); want.z = Math.max(-lim, Math.min(lim, want.z));
  const k = 1 - Math.exp(-(demo || over ? 2.2 : 15) * dt); camAt.lerp(want, k); camLook.lerp(look, k); cam.position.copy(camAt);
  shake *= Math.exp(-9 * dt); const s = shake * 0.035; cam.position.x += Math.sin(t * 71) * s; cam.position.y += Math.sin(t * 83) * s; cam.lookAt(camLook);
}
sound.ear = (p) => { rt.set(p.x, p.y, p.z).sub(camAt); const d = rt.length(); rt.applyQuaternion(view.camera.quaternion.clone().conjugate()); return { pan: Math.max(-0.8, Math.min(0.8, rt.x / Math.max(1.5, d))), near: Math.min(1, 3.2 / Math.max(2, d)) }; };

// ---- frame
let last = performance.now(), time = 0; const stats = { frame: 0, sim: 0, steps: 0 };
function tick(now: number) {
  const raw = Math.min(0.1, (now - last) / 1000); last = now; if (!world || busy) return;
  const dt = raw; time += dt;
  if (!paused) {
    slowT -= dt; if (slowT <= 0) slow += (1 - slow) * Math.min(1, dt * 7);
    acc = Math.min(acc + dt * slow * (dummy ? pace : 1), DT * 16);
    const t0 = performance.now(); let n = 0; const [a, b] = world.fighters;
    if (!demo) { const i = input.read(a, b, dt); if (acc >= DT) { a.intent = i; } }
    while (acc >= DT) {
      if (minds[0]) a.intent = minds[0].think(a, b, world.weapons);
      b.intent = minds[1]!.think(b, a, world.weapons);
      measure?.before(); world.step(); acc -= DT; n++;
      if (n === 1 && !demo) { input.consume(); a.intent.feint = a.intent.kick = a.intent.shove = a.intent.dodge = false; }
      const events = world.drain(); measure?.after(events); for (const e of events) hear(e);
    }
    stats.sim += (performance.now() - t0 - stats.sim) * 0.05; stats.steps = n;
    if (over) { over += dt; if (demo && over > 5) { void begin(true); return; } if (!demo && over > (yielded && winner === 0 ? 9 : 4.2)) { leave(); return; } }
  }
  view.sync(acc / DT, paused ? 0 : dt * slow * (dummy ? pace : 1));
  if (measure && measure.version !== seenNumbers) { seenNumbers = measure.version; drawNumbers($('numbers'), measure.last); } camera(dt, time);
  $('aim').toggleAttribute('hidden', over > 0); if (over) $('breath').classList.remove('on');
  if (!demo && !paused && !over) { reticle(); const st = world.fighters[0].stamina, br = $('breath'); br.classList.toggle('on', st < 0.75); br.classList.toggle('low', st < 0.3); (br.firstElementChild as HTMLElement).style.transform = `scaleX(${st.toFixed(3)})`; }
  if (!paused && playing) sound.frame(world.fighters.map((f) => ({ p: f.weapon?.p ?? f.pos, v: f.weapon ? f.tipVel.length() : 0 })), world.fighters[0].stamina, time); else sound.hush();
  stats.frame += (raw * 1000 - stats.frame) * 0.05;
  view.adapt(raw * 1000); view.render(); // in this order: changing resolution wipes the picture, so draw after it
}

async function boot() {
  const go = $<HTMLButtonElement>('go');
  try {
    await view.init(); await begin(true); go.disabled = $<HTMLButtonElement>('drill').disabled = false; go.textContent = 'Fight'; view.renderer.setAnimationLoop(tick);
    $('hint').textContent = 'Esc pauses';
    // Small window into the running game, for automated checks.
    Object.assign(window, { duel: { get world() { return world; }, view, stats, input, state: () => ({ playing, over, winner, how, demo, paused, backend: view.backend }) } });
  } catch (e) { console.error(e); go.textContent = 'Could not start'; $('lede').textContent = `This browser could not start the 3D view (${e instanceof Error ? e.message : e}). Try a current Chrome, Edge, Safari or Firefox.`; }
}
void boot();
