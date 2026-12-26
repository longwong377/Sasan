import { HUNTS, total } from './hunt';
import * as THREE from 'three/webgpu';
import type { BotName } from '../sim/bout';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { Sound } from './audio';
import { battles, Book, WEAPON_PICKS, type House } from './book';
import { hero } from './materials';
import { Eye } from './camera';
import { chase, planFor, reportOf, single, seasoned } from './campaign';
import { deed, DEEDS, reckon, type Deed, type Tally } from './deeds';
import { Photo } from './photo';
import { Hud, row } from './hud';
import { Input } from './input';
import { dressed, family, portrait } from './likeness';
import { progress } from './assets';
import { making } from './gently';
import { Coach, Lesson, Tips } from './lesson';
import { beat, daySeed, faceOf, linePlan, loadRun, newRun, ORDER, record, take, tell, type Best, type Run } from './ladder';
import { Match, type Plan } from './match';
import { drawDrills, drawNumbers, MODE_KEYS, PACES } from './practice';
import { Music, type Theme } from './music';
import { OPEN, type PlaceId } from './place';
import { FOES as PEOPLE } from './people';
import * as G from './saga';
import { harvest, settle as outfit } from './estate';
import type { Saga } from './saga';
import { ACTS, SCENES } from './scenes';
import { buttonIcon, buttonName, iconFor } from './pad';
import { buildKeys, buildPad, buildSettings, divide } from './settings';
import { gore, View, type Quality } from './view';
import { cap, hands } from './words';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
/** Only in the desktop build: saves in a plain file, a way out, and full screen without asking. */
const desk = (window as { desktop?: { saves: Record<string, string>; save(k: string, v: string): void; quit(): void; full(): void; screens?: string[]; window?(w: { full?: boolean; screen?: number }): void; windowed?(f: (on: boolean) => void): void; failed?(f: () => void): void } }).desktop;
const kept: Record<string, string> = { ...desk?.saves };
const mine = { get(k: string) { try { return localStorage.getItem('sasan:' + k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem('sasan:' + k, v); } catch { unsaved(); } } };
/** In the desktop build the plain file may be copied to another computer, so what suits only this one is kept out of it. */
export const store = desk ? divide({ get: (k) => kept[k] ?? null, set: (k, v) => { kept[k] = v; desk.save(k, v); } }, mine) : mine;
/** A line across the foot of the screen, whatever page is open. */
let noted = 0; function note(t: string, ms = 9000) { const e = $('note'); e.textContent = t; e.hidden = false; clearTimeout(noted); noted = window.setTimeout(() => (e.hidden = true), ms); }
/** Said once a minute at most: a story that is not being kept is worth knowing about before it is lost. */
let warned = -1e9; function unsaved() { const now = performance.now(); if (now - warned < 60000) return; warned = now; note(desk ? 'Your story could not be written to the disk. Is it full, or locked by another program?' : 'This browser would not keep your story. It may be out of room, or in a private window.'); }
desk?.failed?.(unsaved);
/** Whether anything written here is still here a moment later. */
const keeps = () => { if (desk) return true; try { localStorage.setItem('sasan:try', '1'); return localStorage.getItem('sasan:try') === '1'; } catch { return false; } };
// WebGL 2 is the path that has been looked at.
const view = new View($('stage'), !params.has('webgpu')), sound = new Sound(), music = new Music(sound), hud = new Hud(), eye = new Eye(view.camera); view.weather.onThunder = (near, wait) => { if (!paused) sound.thunder(near, wait); };
const canvas = view.renderer.domElement; canvas.tabIndex = 0; const input = new Input(canvas); const opt = { slow: true, arrive: true, fps: false, cap: 0, speed: 1 };
hands.key = (k) => input.label(k); hands.strike = () => { const t = input.label('cut'); return /mouse/i.test(t) ? t.toLowerCase().replace('mouse', 'button') : input.pad.live && t.length > 3 ? t.toLowerCase() : t; };
hud.signs = (said) => (input.pad.live ? iconFor(said, input.pad.make) : '');
const tools = { view, sound, hud, eye, input, slow: () => opt.slow, speed: () => opt.speed };

// ---- choices
const pick = (box: string, name: string, items: [string, string, string][], first: string) => {
  const want = params.get(name) ?? store.get(name), sel = items.some((i) => i[0] === want) ? want : first;
  $(box).innerHTML = items.map(([v, t, d]) => `<label class="pick"><input type="radio" name="${name}" value="${v}"${v === sel ? ' checked' : ''}><span>${box === 'foes' ? `<img src="assets/d_${portrait(v, 0)}.webp" alt="" loading="lazy">` : ''}<b>${t}</b>${d}</span></label>`).join('');
};
const chosen = (n: string) => (document.querySelector(`input[name=${n}]:checked`) as HTMLInputElement).value, heft = (id: string) => `${weaponStats(WEAPONS[id]).mass.toFixed(1)} kg`;
pick('weapons', 'weapon', WEAPON_PICKS.map(([v, t, d]) => [v, t, `${d}. ${heft(v)}`]), 'sasanian-sword');
pick('offs', 'off', [['', 'Nothing', 'Quick feet, and a free hand to seize a man'], ['shield', 'Small shield', `Light painted boards. ${heft('shield')}`], ['scutum', 'Round shield', `Big Roman boards. ${heft('scutum')}`]], '');
const PLACES: Partial<Record<string, PlaceId>> = { levy: 'yard', roman: 'garden', hephthalite: 'temple', guard: 'vault', archer: 'garden', daylamite: 'passage', karin: 'temple', mihran: 'yard', hazarmard: 'vault', mubariz: 'desert', amir: 'garden', lancer: 'plain', emperor: 'plain' };
const TITLE: Record<string, string> = { levy: 'The levy', roman: 'The Roman', hephthalite: 'The Hephthalite', guard: 'The king’s guard', archer: 'The bowman', daylamite: 'The Daylamite', karin: 'The horseman of Karin', mihran: 'Siyavakhsh of Mihran', hazarmard: 'Hazarmard', mubariz: 'The champion', amir: 'Mundhir', lancer: 'The lancer, on horseback', emperor: 'The man on the dun horse' };
const SINGLE = Object.keys(TITLE); pick('foes', 'foe', SINGLE.map((k) => [k, TITLE[k], PEOPLE[k].about]), 'levy');
const WARS = SCENES.filter((q) => q.war && q.id !== 'blarathonr').sort((a, b) => G.fought(a) - G.fought(b)).map((q) => q.id);
{ const want = params.get('war') ?? store.get('war') ?? ''; battles($('wars'), $('warAbout'), WARS, WARS.includes(want) ? want : 'nightcamp', (id) => single(id, 1, 7, 'sasanian-sword', 'shield').s, (id) => store.set('war', id)); }
/** The page of controls, in the keys and buttons that are in use. */
const keysNow = (): [string, string][] => { const k = (c: string) => keyNow(c), l = (...c: string[]) => c.map(k).join(', '), mouse = (c: string) => (/mouse/i.test(k(c)) ? k(c).toLowerCase() : k(c)); return [
  [`Hold ${mouse('cut')}`, 'Wind up. Move the mouse the way the blade should travel, then let go. Push up to thrust. Holding longer hits harder.'], [`Hold ${mouse('guard')}`, 'Guard. Move the mouse to the side where the toothed arc shows. Four points closing in mean a thrust: keep the guard in the middle.'],
  ['Mouse', 'Turn. Turning into a swing makes it hit harder.'], ['In time', 'A guard raised at the last moment, in the right place, throws his weapon wide. After stopping a blow your own next one is faster.'], ['Cut after cut', 'A cut from the other side follows on quicker than the same one again.'], ['Against a shover', 'Stand with your guard up or crouched, and he falls over himself.'], [['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(k).join(' '), `Step. ${k('ShiftLeft')} forward runs; ${k('ShiftLeft')} with any other step springs that way.`], [l('Space', 'KeyC'), 'Jump. Crouch: high cuts pass over you.'], [`${k('KeyX')} + step`, 'Lean with your feet planted.'], [l('KeyQ', 'KeyF'), 'Call off a swing. Kick: it opens a guard, but you must be close.'], [k('KeyE'), 'Shove, finish a beaten man, take up a weapon, climb into a saddle.'],
  [`Wheel or ${k('KeyZ')}`, `Next weapon. Bow: hold ${mouse('cut')} to draw, let go to shoot, ${mouse('guard')} eases the string.`], [l('KeyG', 'KeyR', 'KeyT'), 'Seize him. Throw your weapon. Throw a fire pot.'], [`Hold ${k('KeyB')}`, 'Bind your worst wounds.'], [l('Tab', 'KeyV', 'KeyH'), 'Next foe. Free the camera. Look through the helmet.'], [['Digit1', 'Digit2', 'Digit3', 'Digit4'].map(k).join(' '), 'In a battle: follow me, hold, advance, charge.'], [['Digit5', 'Digit6'].map(k).join(' '), 'Stand where I am looking. Lock shields: slow, and hard to hurt from in front.'], [['Digit7', 'Digit8'].map(k).join(' '), 'Bring in the reserve, once you are a marzban. Choose whom you are shouting at: everybody, the foot, the bowmen, the horse.'],
]; }, padsNow = (): [string, string][] => { const p = input.pad, on = (k: string) => `${buttonIcon(p.at[k], p.make)} ${buttonName(p.at[k], p.make)}`; return [[on('cut'), 'Cut. Hold it, push the right stick the way the blade should travel, and let go.'], [on('thrust'), 'Thrust. Hold and let go.'], [on('guard'), 'Guard. Hold it. The right stick places it.'], ['Sticks', 'Left walks, right turns.'], [on('orders'), 'Orders. In a battle, hold it and push the right stick: up charges, down holds, left follows, right advances.']]; };
/** What a key is called, though a pad is in hand. */
const keyNow = (c: string) => { const live = input.pad.live; input.pad.live = false; const t = input.label(c); input.pad.live = live; return t; };
const table = (l: [string, string][]) => l.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join(''); /** The help for whatever is in the player's hands comes first, in reading order and in the order of the Tab key. */
const padHead = $('padkeys').previousElementSibling as HTMLElement, bindHead = $('binds').previousElementSibling as HTMLElement, keyHead = document.createElement('h3'); keyHead.textContent = 'Mouse and keyboard'; padHead.textContent = 'Gamepad';
const helpNow = () => { const live = input.pad.live, end = document.querySelector('#menu section[data-page=keys] .ends')!, keys = [keyHead, $('keys'), bindHead, $('binds')], pads = [padHead, $('padkeys'), $('padbinds')]; end.before(...(live ? [...pads, ...keys] : [...keys, ...pads])); $('keys').innerHTML = table(keysNow()); $('padkeys').innerHTML = table(padsNow()); };

// ---- the bout
const LADDER: BotName[] = ['novice', 'soldier', 'swordsman', 'master']; let fierce = 1;
/** Gentle foes think a step slower and you are a little tougher; merciless ones the other way about. */
function temper(p: Plan): Plan {
  if (p.mode !== 'fight') return p; const up = fierce - 1, q = seasoned(p, fierce);
  return { ...q, men: q.men.map((m, i) => (i === 0 || !up || m.team === 0 || !LADDER.includes(m.bot ?? 'swordsman') ? m : { ...m, bot: LADDER[Math.max(0, Math.min(3, LADDER.indexOf(m.bot ?? 'swordsman') + up))], might: (m.might ?? 1) * (1 + 0.06 * up) })) };
}
let match: Match | null = null, playing = false, paused = false, busy = false, seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e6), lesson: Lesson | null = null, coach: Coach | null = null, tips: Tips | null = null;
// Bouts are built one at a time and in order, so a quick click never loses to the demo behind the menu. Of several asked for at once only the last is built.
let queue: Promise<void> = Promise.resolve(), asked = 0; /** Frames shown since the last scene was built. */ let drawn = 0;
function begin(plan: Plan) {
  busy = true; const mine = ++asked, run = queue.then(async () => {
    if (mine !== asked) return; busy = true; seed++; if (asks === 'auto') view.setQuality(rung()); store.set('starting', '1'); drawn = 0; const was = match?.dummy && plan.mode === 'drill' && !lesson ? { d: match.dummy, tiring: match.tiring } : null, next = await Match.start(plan, seed, tools); match?.dispose(); match = next; $('stage').classList.add('live'); lesson = null; coach?.close(); coach = null; tips?.close(); tips = null; hud.name = next.name; sound.enter(plan.place, plan.sky === 'night' || plan.place === 'mill');
    if (match.dummy) { if (was) { match.dummy.drill = was.d.drill; match.dummy.line = was.d.line; match.tiring = was.tiring; match.me.tireless = !was.tiring; } seenNumbers = -1; redraw(); }
    $('drills').hidden = $('numbers').hidden = !match.dummy; $('lesson').hidden = true; busy = false;
  });
  queue = run.catch(() => { if (mine === asked) busy = false; }); return run;
}
let tried = ''; let seenNumbers = -1; const redraw = () => { if (match?.dummy) drawDrills($('drills'), match.dummy, match.pace, match.tiring, lesson ? [] : house.book ?? [], match.done, match.me.weapon?.def); };
const DEMOS: Plan[] = [
  { mode: 'demo', place: 'yard', men: [{ name: 'the Persian', kit: 'savar', weapon: 'sasanian-sword', bot: 'swordsman' }, { name: 'the Roman', kit: 'boukellarios', weapon: 'spathion', shield: 'scutum', bot: 'swordsman' }], gap: 3 },
  { mode: 'demo', place: 'temple', men: [{ name: 'the Persian', kit: 'savar', weapon: 'mace', bot: 'swordsman' }, { name: 'the Hephthalite', kit: 'hephthalite', weapon: 'sasanian-sword', bot: 'swordsman' }], gap: 3 },
  { mode: 'demo', place: 'garden', men: [{ name: 'the Mihranid', kit: 'mihran', weapon: 'sasanian-sword', bot: 'master' }, { name: 'the champion', kit: 'mubariz', weapon: 'spathion', shield: 'shield', bot: 'swordsman' }], gap: 3 },
  { mode: 'demo', place: 'vault', men: [{ name: 'the guard', kit: 'guard', weapon: 'mace', bot: 'swordsman' }, { name: 'the horseman', kit: 'karin', weapon: 'sasanian-sword', bot: 'swordsman' }], gap: 3 },
];
let demoN = 0; const demo = () => begin(DEMOS[demoN++ % DEMOS.length]);
const US = () => ({ name: 'you', kit: 'savar', weapon: chosen('weapon'), shield: chosen('off') || undefined, spare: ['spear', 'bow'].includes(chosen('weapon')) ? ['sasanian-sword'] : ['bow'] });
function duel(): Plan {
  const id = chosen('foe'), f = PEOPLE[id], ride = !!f.mount, me = US(), name = TITLE[id].replace(/^The /, 'the ').replace(/,.*/, '');
  return { mode: 'fight', place: PLACES[id] ?? 'yard', gap: 4.4, opening: `${cap(name)}. ${ride ? 'Watch the point of his lance' : 'Watch his weapon hand'}`, men: [{ ...me, ...(ride ? { weapon: 'lance', shield: undefined, spare: [me.weapon === 'bow' ? 'sasanian-sword' : me.weapon], mount: { coat: 0, bard: true }, x: 0, z: 26, yaw: 0 } : {}) }, { name, dress: dressed(id), kit: f.kit, weapon: f.weapon, spare: f.spare, shield: f.shield, might: f.might, gifts: f.gifts, style: f.style, pots: f.pots, bot: f.bot, mount: f.mount, ...(ride ? { x: 2, z: -26, yaw: Math.PI } : {}) }] };
}
const drill = (): Plan => ({ mode: 'drill', place: 'yard', gap: 2.6, opening: 'Nobody can be hurt here', men: [{ ...US(), gifts: { way: Object.fromEntries((house.book ?? []).map((l) => [l, 1])) } }, { name: 'the dummy', kit: 'boukellarios', weapon: 'spathion' }] });
const lessonPlan = (): Plan => ({ mode: 'drill', place: 'yard', gap: 2.4, men: [{ name: 'you', kit: 'savar', weapon: 'sasanian-sword' }, { name: 'the dummy', kit: 'levy', weapon: 'spathion' }] });
const war = (): Plan => { const { s } = single(chosen('war'), fierce, seed, chosen('weapon'), chosen('off')); return planFor(s, $<HTMLInputElement>('mounted').checked && OPEN.has(G.sceneOf(s).place)); };
function play(plan: Plan): Promise<void> {
  for (const n of ['weapon', 'off', 'foe', 'war']) store.set(n, chosen(n)); veil(plan.battle ? 'The lines are forming' : 'Loading. The first time takes longest.'); music.set('off');
  return begin(temper(plan)).catch((e) => { console.error(e); trouble('Something this fight needs did not arrive. Your story is safe.', ['Try again', () => void play(plan).then(() => { if (facing) book.hide(); })], ['Back', () => { facing = null; $('veil').hidden = true; if (saga?.stage === 'ready') book.show(saga, null); else openMenu(false); }]); throw e; }).then(() => { playing = input.active = true; paused = false; $('menu').hidden = true; $('hud').hidden = false; $('result').hidden = true; $('veil').hidden = true; canvas.focus(); if (!arrive(plan) && plan.opening) hud.call(plan.opening, 2400); });
}
/** The first look at a place. Seen once, a second try at the same fight goes straight to it. */
let seen = ''; function arrive(plan: Plan) {
  const m = match, key = [plan.place, plan.sky, plan.opening, plan.men.length].join(); if (!m || !opt.arrive || key === seen || lesson || m.dummy || eye.inside) return false; seen = key; const L = view.place!.look; eye.arrive(m.world, !!L.wide, plan.battle ? 4.6 : 3.6); m.hold = true;
  $('card').replaceChildren((plan.battle || plan.hunt) && plan.opening ? plan.opening : L.name); if (plan.year) { const q = document.createElement('small'); q.textContent = `${plan.year}`; $('card').append(q); } document.body.classList.add('arriving'); return true;
}
function landed() { const m = match; eye.landed(); document.body.classList.remove('arriving'); if (!m?.hold) return; m.hold = false; if (m.plan.opening && !m.plan.battle) hud.call(m.plan.opening, 2400); }
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (eye.arriving && playing && !paused) landed(); });
/** Say what went wrong, and what can be done about it. */
function trouble(t: string, ...ways: [string, () => void][]) { veil(t); $('veil').append(...ways.map(([w, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.addEventListener('click', f, { once: true }); return b; })); $('veil').querySelector('button')?.focus(); }
const since = { done: 0, total: 0, made: 0, asked: 0, far: 0 }, veil = (t: string) => { since.done = progress.done; since.total = progress.total; since.made = making.done; since.asked = making.total; since.far = 0; $('bar').style.transform = 'scaleX(0)'; for (const b of $('veil').querySelectorAll('button')) b.remove(); $('veil').hidden = false; $('veil').firstElementChild!.textContent = t; };
// ---- the story
const SLOTS = ['saga', 'saga1', 'saga2']; let slot = Math.max(0, Math.min(2, Number(store.get('slot')) || 0)), unread = '';
/** A story from a newer or older game that cannot be read is put aside, never written over. */
function fetchSaga(k: string): Saga | null { const t = store.get(k), s = G.load(t); if (t && !s) { store.set(k + '-kept', t); store.set(k, ''); unread = 'One story was saved by another version of the game and cannot be read. It has been put aside, not deleted.'; } return s; }
let saga: Saga | null = fetchSaga(SLOTS[slot]), house: House = { runs: 0, crowns: 0, best: 0, score: 0, gone: [], tally: {}, deeds: [] }, facing: Plan | null = null; try { house = { ...house, ...JSON.parse(store.get('house') ?? '{}') }; if (typeof house.best !== 'number') house.best = 0; } catch { /* start a new chronicle */ }
const over = () => saga?.stage === 'crowned' || saga?.stage === 'ended', keep = () => { store.set(SLOTS[slot], saga ? G.save(saga) : ''); store.set('slot', String(slot)); store.set('house', JSON.stringify(house)); };
let mirrored = '', standing = false, aside = false, asideAt = 0;
/** From the menu back to the open page. Not within the key press that opened the menu. */
const reopen = () => { if (!aside || performance.now() - asideAt < 80) return; aside = false; $('menu').hidden = true; setTimeout(() => book.rest(false), 0); };
/** Put the book on the shelf, and go to the title. */
const shelve = () => { aside = false; book.hide(); if (match?.plan.still) void demo(); openMenu(false); };
/** The man himself, in his colours, beside the page. */
function mirror(l: G.Livery, s: Saga | null, id = 'burzen') {
  const H = G.HOUSES.find((h) => h.id === id)!, h = s?.hero, harness = h?.harness ?? [...G.FIRST_HARNESS.filter((p) => !H.bare || p !== 'mail'), ...(H.harness ?? [])], weapon = h?.weapon ?? H.weapon, shield = (h ? h.shield : H.shield) ?? undefined, key = JSON.stringify([l, harness, weapon, shield, h?.name]); standing = true; if (key === mirrored && match?.plan.still) return; mirrored = key;
  void begin({ mode: 'demo', still: true, place: 'garden', men: [{ name: 'he', kit: '', dress: family(h?.name ?? 'first', s?.house ?? H.name, harness, l), weapon, shield, x: 0, z: 2, yaw: 0 }] });
}
import { STAGES, Staged, stagePlan } from './staged';
import { tale } from './scenes';
import { SIGHTS, Visit, visitPlan } from './visit';
import { weekIn, weekOf, weekSaga } from './week';
const book = new Book($('book'), {
  fight: face, enact, visit, changed: (s) => { saga = s; house.read = [...new Set([...(house.read ?? []), ...s.seen])]; if (s.lessons.some((l) => !house.book?.includes(l))) house.book = [...new Set([...(house.book ?? []), ...s.lessons])]; if (s.stage === 'crowned' || s.stage === 'ended') house.lore = { house: s.house, hero: s.hero.name, end: s.end }; house.best = Math.max(house.best, s.roam ? 0 : s.act, s.stage === 'crowned' ? 4 : 0); reap(s); sing(s); feats(ended(s)); keep(); }, land: () => keep(), week: () => { saga = weekSaga(weekOf()); house.runs++; keep(); book.show(saga, null); }, found: (id, livery, gift, vow, weapon, lessons, open) => { saga = G.newSaga(Math.floor(Math.random() * 1e6), id, house.crowns ? Math.min(3, house.crowns) : 0, livery, undefined, house.read ?? [], house.lore ?? null, vow ?? null); house.runs++; if (house.runs > 1) saga.flags.push('veteran'); if (gift && house.deeds.includes(gift)) deed(gift)?.give(saga); outfit(saga, house.land?.[id], weapon, lessons); if (vow === 'last') saga.heirs = 0; if (vow === 'alone') saga.men = {}; if (open) G.roam.setOut(saga, open); keep(); book.show(saga, null); },
  close: () => { if (!over() && saga) { aside = true; asideAt = performance.now(); book.rest(true); openMenu(false); return; } book.hide(); if (over()) { saga = null; keep(); } if (match?.plan.still) void demo(); openMenu(false); }, page: () => { sound.page(); standing = $('book').classList.contains('half'); }, mirror: (l, s, id) => mirror(l, s, id),
}, () => house);
/** A scene of the story that is walked into. Leaving it in the middle leads back to the page, where it can be read instead. */
let staged: Staged | Visit | null = null;
/** One of the great sights, walked up to from the town that it belongs to. */
function visit(id: string) {
  if (busy || !saga) return; sound.start(); input.capture(); facing = null; lastPlan = null; const s = saga; veil(SIGHTS[id].things[0].name); void play(visitPlan(s, id)).then(() => { book.hide(); hud.mark(null, view.camera); staged = new Visit(match!, id, $('hud'), view.camera, (k) => hands.key(k), { page: () => sound.page(), done: (on) => { staged = null; if (on) { visit(on); return; } stop(); $('menu').hidden = true; book.show(s, null); } }); }, () => {});
}
function enact(id: string) {
  if (busy || !saga || saga.stage !== 'tale') return; sound.start(); input.capture(); facing = null; lastPlan = null; const s = saga; veil(tale(id).title); void play(stagePlan(s, id)).then(() => { book.hide(); hud.mark(null, view.camera); STAGES[id].cast.forEach((p, i) => { const f = view.figures[i + 1]; if (f) f.lift = p.up ?? 0; }); staged = new Staged(match!, s, id, $('hud'), view.camera, (k) => hands.key(k), { changed: () => keep(), page: () => sound.page(), done: () => { staged = null; stop(); $('menu').hidden = true; book.heard = s.stage === 'told'; book.show(s, null); } }); }, () => {});
}
function face(ride: boolean) {
  if (busy || !saga || saga.stage !== 'ready') return; sound.start(); input.capture(); const q = G.sceneOf(saga), plan = planFor(saga, ride); facing = plan; veil(q.title); void play(plan).then(() => { book.hide(); if (!store.get('learned') && !plan.battle) advise(); tips = new Tips(match!, input, $('lesson'), store.get('tips'), (l) => store.set('tips', l), () => sound.page()); }, () => {}).catch((e) => { console.error(e); book.hide(); });
}
/** A story that has been told to its end, well or badly, leaves something in the barn. */
function reap(s: Saga) { if ((s.stage !== 'crowned' && s.stage !== 'ended') || s.flags.includes('reaped')) return; s.flags.push('reaped'); const id = G.HOUSES.find((h) => h.name === s.house)?.id; if (!id) return; const l = ((house.land ??= {})[id] ??= { barn: 0, built: [] }); l.barn += harvest(s); /* and somebody who was never paid back is still there the next time that it is told */ const r = s.rivals.find((q) => q.why === 'killer' && (q.slain?.length ?? 1) > 0); if (r) l.owed = { foe: r.foe, name: r.name, weapon: r.weapon, from: r.from, why: 'killer', slain: r.slain ?? [r.from], old: true }; else delete l.owed; }
/** How far a house has come, and, once only, that it reached an ending. */
function ended(s: Saga): Tally { const now = s.stage === 'crowned' && !s.flags.includes('counted'); if (now) { s.flags.push('counted'); house.crowns++; } return { part: Math.min(3, s.act), crowns: now ? 1 : 0, saved: now && s.end === 'crown' ? 1 : 0, vows: now && s.vow ? 1 : 0 }; }
/** Adds what was done to the totals of all houses. */
function feats(more: Tally): Deed[] { if (!house.tally || typeof house.tally !== 'object') house.tally = {}; if (!Array.isArray(house.deeds)) house.deeds = []; const got = reckon(house.tally, house.deeds, more); if (got.length) keep(); return got; }
/** What a fight comes to is written down the moment it is decided, not when the page is turned: nobody dies and then has not. */
let jotted: Match | null = null;
function jot() {
  const m = match; if (!m || !facing || !saga || m === jotted) return; jotted = m; const s = G.load(G.save(saga)); if (!s) return; const o = m.outcome(), n = s.gone.length;
  if (o.won) G.won(s, G.opponents(s), reportOf(s, facing, m.world, m.battle, o, m.toll(), m.name)); else G.fell(s, G.opponents(s), reportOf(s, facing, m.world, m.battle, o, m.toll(), m.name));
  store.set(SLOTS[slot], G.save(s)); if (s.gone.length > n) { const g = s.gone[s.gone.length - 1]; store.set('house', JSON.stringify({ ...house, gone: [...house.gone, { name: `${g.name} of ${s.house}`, how: g.how, by: g.by, act: g.act, year: g.year }].slice(-24) })); }
}
/** Closing the game in the middle of a fight is leaving the fight, wounds and all. A crash is not. */
addEventListener('pagehide', () => { if (lining && run && match && !lost) { const o = match.outcome(); if (match.over && o.won) holdLine(beat(run, match.toll(), match.me.linen)); else endLine({ ...run, stage: 'over', end: 'You left in the middle of a fight.' }); return; } if (!playing && !paused || !facing || !saga || !match || lost) return; if (match.over) { jot(); return; } const s = G.load(G.save(saga)), t = match.toll(); if (!s) return; G.flee(s, t.wounds, t.blood); store.set(SLOTS[slot], G.save(s)); });
/** A fight in the story is over: write it down, then open the book. */
/** What the song of the week is worth so far. */
function sing(s: Saga) { const n = weekIn(s); if (n === null) return; const w = (house.weeks ??= {}); w[n] = Math.max(w[n] ?? 0, G.score(s)); for (const k of Object.keys(w)) if (+k < n - 8) delete w[+k]; }
function settle() {
  const m = match!, s = saga!, o = m.outcome(), foes = G.opponents(s), rep = reportOf(s, facing!, m.world, m.battle, o, m.toll(), m.name), was = s.hero.name, n = s.gone.length; facing = null; if (o.won) G.won(s, foes, rep); else G.fell(s, foes, rep);
  house.best = Math.max(house.best, s.roam ? 0 : s.act, s.stage === 'crowned' ? 4 : 0); house.score = Math.max(house.score, G.score(s)); sing(s); if (s.gone.length > n) { const g = s.gone[s.gone.length - 1]; house.gone = [...house.gone, { name: `${g.name} of ${s.house}`, how: g.how, by: g.by, act: g.act, year: g.year }].slice(-24); } const got = feats({ ...m.feats(), ...ended(s) }); keep();
  stop(); const wild = m.battle ? `${rep.felled ? `${rep.felled} fell by your hand. ` : ''}` : ''; book.show(s, { won: o.won, title: o.won ? (o.bag ? (o.how ? 'You come home with ' + o.how : 'You come home') : o.spared && rep.yielded ? 'You let him live' : m.battle ? 'You held the field' : 'You won') : `${was} fell`, text: `${o.how && !(o.bag && o.won) && !(m.battle && o.won) ? cap(o.how) + '. ' : ''}${wild}${o.time > 90 ? `${Math.floor(o.time / 60)} minutes and ${Math.round(o.time % 60)} seconds.` : `${Math.round(o.time)} seconds.`}`, lines: hud.ledger.slice(-3), deeds: got.map((d) => ({ name: d.name, gift: d.gift })) });
}
// ---- pages of the menu
type Page = 'title' | 'arena' | 'more' | 'fight' | 'war' | 'line' | 'hunt' | 'hall' | 'sets' | 'keys' | 'houses' | 'credits';
let page: Page = 'title', from: HTMLElement | null = null;
/** One page up: some pages lie behind another, and not behind the title. */
const UP: Partial<Record<Page, Page>> = { fight: 'arena', war: 'arena', line: 'arena', hunt: 'arena', hall: 'more', keys: 'more', sets: 'more', credits: 'more' };
function back() { turn(paused || aside ? 'title' : UP[page] ?? 'title'); }
function turn(p: Page) { if (p !== 'title') from = document.activeElement as HTMLElement; page = p; $('menu').dataset.page = p; $('menu').scrollTop = 0; if (p === 'hall') hall(); if (p === 'keys') { helpNow(); padPage(); } if (p === 'houses') houses(); if (p === 'line') drawLine(); sound.page(); setTimeout(() => (p === 'title' ? from ?? $('road') : document.querySelector<HTMLElement>(`#menu section[data-page=${p}] ${p === 'fight' ? '#go' : p === 'war' ? '#goWar' : p === 'line' && run?.stage === 'ready' ? '#goLine' : 'h2'}`))?.focus({ preventScroll: true }), 60); }
for (const [b, p] of [['toArena', 'arena'], ['toMore', 'more'], ['toFight', 'fight'], ['toWar', 'war'], ['toLine', 'line'], ['toHunt', 'hunt'], ['toHall', 'hall'], ['toSets', 'sets'], ['toKeys', 'keys'], ['toHouses', 'houses'], ['toCredits', 'credits'], ['pSets', 'sets'], ['pKeys', 'keys']] as const) $(b).addEventListener('click', () => turn(p)); for (const b of document.querySelectorAll('.back')) b.addEventListener('click', back);
/** Three stories side by side. */
function houses() {
  aside = false; $('houses').replaceChildren(...SLOTS.map((k, i) => {
    const s = i === slot ? saga : fetchSaga(k), d = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), go = document.createElement('button'); d.className = 'slot'; go.type = 'button';
    h.textContent = s ? `The House of ${s.house}` : 'An empty page'; p.textContent = s ? `${s.hero.name}, ${G.yearOf(s)}. ${ACTS[s.act].title}. ${s.gone.length ? `${s.gone.length} buried. ` : ''}${s.fights} fights.` : 'Nobody’s story yet.'; go.textContent = s ? 'Carry on' : 'Found a house here';
    go.addEventListener('click', () => { keep(); slot = i; saga = s; keep(); sound.start(); facing = null; $('menu').hidden = $('hud').hidden = true; if (saga) book.show(saga, null); else book.found(); }); d.append(h, p, go);
    if (s) { let sure = 0; const out = document.createElement('button'); out.type = 'button'; out.className = 'quiet'; out.textContent = 'Give this house up'; out.addEventListener('click', () => { if (performance.now() - sure > 4000) { sure = performance.now(); out.textContent = 'Press again to lose it for good'; setTimeout(() => (out.textContent = 'Give this house up'), 4000); return; } if (i === slot) saga = null; store.set(k, ''); keep(); houses(); labels(); }); d.append(out); } return d;
  }));
}
function hall() {
  const box = $('hall'), p = document.createElement('p'), ul = document.createElement('ul'); ul.className = 'roll'; p.textContent = house.runs ? `${house.runs === 1 ? 'One house' : `${house.runs} houses`} founded. ${house.crowns ? `${house.crowns === 1 ? 'One' : house.crowns} reached the end of the story.` : 'None has reached the end of the story yet.'}${house.score ? ` Best score ${house.score}.` : ''}` : 'Nobody has died yet. That will change.';
  ul.append(...[...house.gone].reverse().map((g) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = g.name; s.textContent = `${ACTS[g.act]?.title ?? ''}, ${g.year}. ${cap(g.how || 'fell')}${g.by ? `, by the hand of ${g.by}` : ''}.`; li.append(b, s); return li; }));
  const h = document.createElement('h3'), d = document.createElement('ul'); h.textContent = `Deeds, ${house.deeds.length} of ${DEEDS.length}`; d.className = 'roll deeds';
  d.append(...DEEDS.map((q) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), done = house.deeds.includes(q.id), n = Math.min(q.need, house.tally[q.key] ?? 0); li.className = done ? 'done' : ''; b.textContent = q.name; s.textContent = `${q.text}${!done && q.need > 1 && q.key !== 'part' ? ` ${n} of ${q.need}.` : ''} Later houses may begin with: ${q.gift}.`; li.append(b, s); return li; })); box.replaceChildren(p, h, d, ...(house.gone.length ? [Object.assign(document.createElement('h3'), { textContent: 'The dead' }), ul] : []));
}
function resume() { paused = false; playing = input.active = true; $('menu').hidden = true; $('hud').hidden = false; canvas.focus(); }
function stop() { playing = input.active = paused = false; input.free(); sound.hush(); $('hud').hidden = true; $('lesson').hidden = true; }
// ---- man against man
let run: Run | null = loadRun(store.get('line')), lining = false; const TODAY = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const bests = (): Best[] => { try { const l = JSON.parse(store.get('lines') ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, holdLine = (r: Run | null) => { run = r; store.set('line', r ? JSON.stringify(r) : ''); };
const men = (n: number) => `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? n} ${n === 1 ? 'man' : 'men'}`;
function drawLine() {
  const box = $('line'), go = $('goLine'), el = (tag: string, cls = '', text = '', ...kids: Node[]) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; e.append(...kids); return e; }, pic = (a: string) => { const i = document.createElement('img'); i.src = `assets/${a}.webp`; i.alt = ''; return i; }, r = run; go.hidden = r?.stage !== 'ready'; box.replaceChildren();
  if (r && r.stage !== 'over') {
    const sore = Object.values(r.hurt).reduce<number>((a, b) => a + (b ?? 0), 0), dreams = Object.entries(r.boons).map(([b, k]) => tell({ ...r, boons: {} }, { kind: 'dream', id: b }).name + (k > 1 ? ` ×${k}` : ''));
    box.append(el('p', 'sum', `${r.n ? `${men(r.n)} beaten` : 'Nobody beaten yet'}${r.day ? ', in today’s line' : ''}. ${sore < 0.08 && r.blood > 0.95 ? 'You are whole.' : sore < 0.6 ? 'You are sore.' : 'You are badly hurt.'} ${r.linen === 1 ? 'One dressing' : `${r.linen || 'No'} dressings`} left.${dreams.length ? ` You carry ${dreams.join(', ')}.` : ''}`));
    if (r.stage === 'choose') { box.append(el('h3', '', 'Take one')); box.append(el('div', 'offers', '', ...r.offers.map((o, k) => { const t = tell(r, o), b = el('button', 'offer', '', pic(t.art), el('b', '', t.name), el('span', '', t.text), ...(t.way ? [el('em', '', t.way)] : [])) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { holdLine(take(r, k)); drawLine(); go.focus({ preventScroll: true }); }); return b; }))); }
    else { const f = faceOf(r); box.append(el('div', 'next', '', pic(f.art), el('div', '', '', el('small', '', `The ${ORDER(r.n)} man`), el('h3', '', f.name), el('p', '', f.about), (() => { const b = el('button', 'quiet', 'Give up this line') as HTMLButtonElement; let sure = 0; b.type = 'button'; b.addEventListener('click', () => { if (performance.now() - sure > 4000) { sure = performance.now(); b.textContent = 'Press again to give it up'; return; } endLine({ ...r, stage: 'over', end: 'You walked away from it.' }); drawLine(); }); return b; })()))); }
    return;
  }
  if (r?.end) box.append(el('p', 'sum', `${r.n ? `${men(r.n)} beaten.` : 'You beat nobody.'} ${r.end}`));
  else box.append(el('p', '', 'One man after another walks out, and each is better than the last. Your wounds stay with you. After every win you may take one thing. The tenth man is Hazarmard, and behind him the line goes on.'));
  const l = bests(), arms = (id: string, name: string, on: string) => el('fieldset', '', '', el('legend', '', id), (() => { const d = el('div', 'row grid'); d.append(...[...$(name).querySelectorAll('label')].map((q) => { const c = q.cloneNode(true) as HTMLLabelElement, i = c.querySelector('input')!, was = q.querySelector('input')!; i.name = on; i.checked = was.checked; i.addEventListener('change', () => { was.checked = true; }); return c; })); return d; })()), begin_ = (day?: string) => { const b = el('button', day ? 'quiet' : '', day ? 'Today’s line, the same for everyone' : r?.end ? 'Begin again' : 'Begin') as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { holdLine(newRun(day ? daySeed(day) : Math.floor(Math.random() * 1e6), chosen('weapon'), chosen('off'), day)); drawLine(); go.focus({ preventScroll: true }); }); return b; };
  box.append(arms('Your weapon', 'weapons', 'lweapon'), arms('In the other hand', 'offs', 'loff'), el('div', 'cards2', '', begin_(), begin_(TODAY())));
  if (l.length) box.append(el('h3', '', 'Your longest lines'), el('ol', 'roll', '', ...l.map((q) => el('li', '', '', el('b', '', men(q.n)), el('span', '', `With the ${G.WEAPON_NAMES[q.weapon] ?? 'sword'}${q.day ? `, in the line of ${q.day}` : ''}.`)))));
}
function endLine(r: Run) { if (r.n) store.set('lines', JSON.stringify(record(bests(), r))); holdLine(r); }
/** One man of the line is dealt with, or you are. */
function lined(left: boolean) {
  lining = false; const m = match, r = run; if (!m || !r) return; const o = m.outcome(), w = faceOf(r), n = r.n; if (m.over) feats(m.feats());
  if (!left && o.won) { const s = beat(r, m.toll(), m.me.linen); if (s.stage === 'over') endLine(s); else holdLine(s); } else endLine({ ...r, stage: 'over', end: left ? `You turned your back on ${w.name}.` : `${w.name}, the ${ORDER(n)} man, ${o.yielded ? 'had you on your knees' : 'killed you'}${o.how ? `: ${o.how}` : ''}.` });
  openMenu(false); turn('line'); void demo();
}
$('goLine').addEventListener('click', () => { if (run?.stage !== 'ready') return; const r = run; void start(() => linePlan(r)).then(() => { lining = true; lastPlan = null; }, () => {}); });
/** The one way out of a finished bout: show the result, then a demo behind the menu. */
function leave() { if (lining) { lined(false); return; } if (old) { passed(); return; } if (facing && saga) { settle(); return; } openMenu(true); void demo(); }
/** Walking out in the middle. */
function quit() { if (staged) { staged.close(); staged = null; stop(); $('menu').hidden = true; book.show(saga!, null); return; } if (lining) { lined(true); return; } if (old) { old = 0; store.set('begun', '1'); stop(); $('menu').hidden = true; book.found(); return; } if (facing && saga && match) { const t = match.toll(); G.flee(saga, t.wounds, t.blood); keep(); facing = null; stop(); $('menu').hidden = true; book.show(saga, null); return; } stop(); openMenu(false); void demo(); }
function openMenu(result: boolean) {
  const hold = paused; stop(); paused = hold; $('menu').hidden = false; $('menu').dataset.page = page = 'title'; const r = $('result'); r.hidden = !result;
  if (result && match) {
    const o = match.outcome(), h = document.createElement('h2'), p = document.createElement('p'), ol = document.createElement('ol');
    h.textContent = o.won ? (o.bag ? (total(o.bag) >= o.bag.need ? 'They will talk about it' : 'The light went') : o.yielded ? 'He yielded to you' : match.battle ? 'You held the field' : 'You won') : o.yielded ? 'You could fight no more' : 'You fell'; p.textContent = o.bag && o.won ? `${o.how ? cap(o.how) + ' in' : 'Nothing at all in'} ${Math.round(o.time)} seconds${o.bag.shots ? `, with ${o.bag.shots} ${o.bag.shots === 1 ? 'arrow' : 'arrows'}` : ''}.` : `${o.how ? cap(o.how) + '. ' : ''}The last exchanges:`; ol.append(...hud.ledger.slice(-4).map(row)); r.replaceChildren(h, p, ol); for (const d of match.plan.mode === 'fight' ? feats(match.feats()) : []) { const q = document.createElement('p'); q.className = 'deed'; q.textContent = `A deed: ${d.name}. Later houses may begin with this: ${d.gift.toLowerCase()}.`; r.append(q); }
  }
  labels(result); setTimeout(() => $(result ? 'again' : 'road').focus({ preventScroll: true }), 250); // not at once, or the key that closed the bout would also press the button
}
let lastPlan: (() => Plan) | null = null;
/** The first minutes of the first story ever begun here: no page, no menu, a sword already in the hand. It is your father's, and so is the hand. */
let old = 0, fate = '';
const FATHER: Plan['men'][0] = { name: 'you', kit: 'savar', weapon: 'sasanian-sword', shield: undefined, spare: ['bow'] };
const herat = (n: number): Plan => ({ mode: 'fight', place: 'valley', sky: 'dusk', gap: n === 1 ? 4.2 : 6.5, linen: 1, opening: n === 1 ? 'Before Herat, 588' : 'And then the man behind him', men: [{ ...FATHER, gifts: n === 1 ? { skin: 1.6, clot: 1.6, luck: 2 } : {} },
  n === 1 ? { name: 'the Hephthalite', kit: 'hephthalite', dress: dressed('hephthalite'), weapon: 'sasanian-sword', bot: 'novice', might: 0.92 } : { name: 'the tarkhan', kit: 'hephthalite', dress: dressed('tarkhan'), weapon: 'sasanian-sword', bot: 'master', might: 1.15, style: { manner: 'dancer', arts: ['flurry', 'rush'] }, gifts: { quick: 1.08, poise: 1.2 } }] });
function herald(n: number) {
  sound.start(); input.capture(); facing = null; paused = false; lastPlan = null; old = n; void play(herat(n)).then(() => { book.hide(); if (n === 1) { hud.call('Before Herat, 588', 5200, 'The Turks have come over the river. You are not yourself yet. You are your father.'); advise(); } }, () => { old = 0; book.found(); });
}
/** One of the two fights of the opening is over. */
function passed() { const n = old, won = !!match?.won; stop(); if (n === 1 && won) { herald(2); return; } old = 0; store.set('begun', '1'); fate = won ? 'Your father killed the tarkhan before Herat, and died of it eleven days later. He had not yet paid for the horses.' : `Your father was carried off the field before Herat, in the year 588${n === 2 ? ', after the second man' : ''}, and died of it eleven days later. He had not yet paid for the horses.`; $('menu').hidden = true; book.found(fate); }
function labels(result = false) {
  const s = saga; $('road').textContent = paused ? (staged ? 'Go on' : facing ? 'Resume the fight' : lesson || match?.dummy ? 'Back to practice' : 'Resume') : aside ? 'Back to the book' : s ? 'Continue the story' : 'Begin the story'; const l = house.gone[house.gone.length - 1]; const hush = paused || aside; $('menu').classList.toggle('over', aside); $('house').hidden = paused || !(s || l); $('house').textContent = s ? `${s.hero.name} of the House of ${s.house}, ${G.yearOf(s)}. ${ACTS[s.act].title}.` : l ? `Last to fall: ${l.name}${l.by ? `, to ${l.by}` : ''}.` : '';
  $('snap').hidden = !paused; $('again').hidden = !((result || (paused && !facing)) && lastPlan); $('again').textContent = result ? 'Fight again' : 'Start over'; $('toHouses').hidden = $('toArena').hidden = $('toMore').hidden = hush; $('pSets').hidden = $('pKeys').hidden = !hush; $('quit').hidden = !hush; $('quit').textContent = aside ? 'To the title page' : lining ? 'Turn your back on him, and end the line' : staged ? (staged instanceof Visit ? 'Go back to town' : 'Leave, and read it in the book') : facing ? 'Leave the fight, and be talked about' : old ? 'Go on to the story' : 'Leave'; $('learn').classList.toggle('call', !store.get('learned') && !s);
}
const start = (p: () => Plan) => { sound.start(); input.capture(); facing = null; paused = false; old = 0; lastPlan = p; return play(p()); };
$('road').addEventListener('click', () => { sound.start(); if (aside) { reopen(); return; } if (paused) { input.capture(); resume(); if (lesson) $('lesson').hidden = false; return; } facing = null; if (!saga && !house.runs && !store.get('begun')) { herald(1); return; } $('menu').hidden = $('hud').hidden = true; if (saga) book.show(saga, null); else book.found(); });
$('go').addEventListener('click', () => void start(duel)); $('hunts').append(...HUNTS.map((h) => { const b = document.createElement('button'), q = document.createElement('small'); b.type = 'button'; b.className = 'quiet'; b.textContent = h.title; q.textContent = h.note; b.append(q); b.addEventListener('click', () => void start(() => chase(h.id, seed))); return b; })); $('goWar').addEventListener('click', () => void start(war)); $('drill').addEventListener('click', () => void start(drill)); $('again').addEventListener('click', () => { if (lastPlan) void start(lastPlan).then(() => { if (lastPlan === lessonPlan) teach(); }); }); $('quit').addEventListener('click', () => (aside ? shelve() : quit()));
$('learn').addEventListener('click', () => void start(lessonPlan).then(teach));
function teach() {
  $('drills').hidden = $('numbers').hidden = true; $('lesson').hidden = false; lesson = new Lesson(match!, input, $('lesson'), () => sound.page(), () => { store.set('learned', '1'); $('lesson').hidden = true; hud.call('That is all anyone can teach you', 2600); setTimeout(() => { if (match?.dummy && playing) { lesson = null; hud.call('Now a man who means it', 2200); lastPlan = first; void play(first()); } }, 2700); });
}
/** Help inside a real fight, until each thing has been done once. */
function advise() { const m = match!; m.me.gifts.luck = Math.max(m.me.gifts.luck, 1); coach = new Coach(m, input, $('lesson'), () => sound.page(), () => { store.set('learned', '1'); hud.call('Good. The rest is practice', 2200); }); }
/** The lesson's last page: one hungry levy, gently. */
const first = (): Plan => ({ mode: 'fight', place: 'yard', gap: 4.4, opening: 'A levy at the gate', men: [{ name: 'you', kit: 'savar', weapon: 'sasanian-sword', gifts: { skin: 1.2, clot: 1.3 } }, { name: 'the levy', kit: 'levy', weapon: 'spathion', bot: 'novice', might: 0.9 }] });
addEventListener('blur', () => { if (playing) input.onPause(); }); addEventListener('gamepaddisconnected', () => { if (playing && input.pad.live) { input.onPause(); note('The gamepad has gone quiet.', 5000); } });
/** Time stands still and the camera goes free. From the pause it goes back to the pause; from a fight, to the fight. */
let snapping = false; const photo = new Photo(canvas, view.camera, $('lens'), input.pad, () => { if (snapping) { snapping = false; input.capture(); resume(); } else openMenu(false); }, (t) => note(t, 2600));
function picture(live: boolean) { if (!match || match.demo || match.plan.still || photo.on || (!playing && !paused)) return; snapping = live; stop(); paused = true; $('menu').hidden = true; photo.open(match.me.rig.parts.chest!.p); }
$('snap').addEventListener('click', () => picture(false));
input.onPause = () => { if (playing && !match?.over) { paused = true; openMenu(false); } };
input.onKey = (k) => {
  if (photo.on) return; if (k === 'KeyP' && playing) { picture(true); return; }
  if (!playing || !match) { if (k === 'Escape' && !$('menu').hidden) { if (page !== 'title') back(); else if (paused) resume(); else reopen(); } return; } const m = match;
  if (staged && staged.key(k)) return;
  if (coach && !coach.over && (k === 'Backspace' || (input.pad.live && k.startsWith('Digit')))) { coach.skip(); return; }
  if (lesson && !lesson.over) { if (k === 'Backspace' || (input.pad.live && k.startsWith('Digit'))) { lesson.skip(); return; } }
  else if (m.dummy) { if (MODE_KEYS[k]) { m.dummy.choose(MODE_KEYS[k]); redraw(); return; } if (k === 'KeyT') { m.pace = PACES[(PACES.indexOf(m.pace) + 1) % PACES.length]; redraw(); return; } if (k === 'KeyB') { m.tiring = !m.tiring; m.me.tireless = !m.tiring; redraw(); return; } if (k === 'Backspace') { void play(m.plan); return; } }
  if (m.battle) { const o = ({ Digit1: 'follow', Digit2: 'hold', Digit3: 'advance', Digit4: 'charge', Digit5: 'there', Digit6: 'lock', Digit7: 'reserve' } as const)[k as 'Digit1']; if (o) { m.order(o); return; } if (k === 'Digit8') { m.whom(); return; } }
  if (k === 'KeyV') { input.lockOn = !input.lockOn; hud.call(input.lockOn ? 'Facing him' : 'Free camera', 900); } else if (k === 'KeyH') { eye.inside = !eye.inside; view.hideHead(0, eye.inside); } else if (k === 'Tab') m.next();
  else if (k === 'Escape') { if (m.over) leave(); else input.onPause(); } else if ((k === 'Enter' || (k === 'Space' && input.pad.live)) && m.over) { m.spare(); leave(); }
};
let touched: Element | null = null, asks = 'auto'; const rung = () => (store.get('auto') ?? guess()) as Quality;
/** A first guess from the graphics chip's own name; the game steps down by itself if that was too kind. */
function guess(): Quality { const c = view.chip.toLowerCase(), few = navigator.hardwareConcurrency <= 4; if (/swiftshader|llvmpipe|basic render|software/.test(c)) return 'low'; if (/nvidia|geforce|rtx|radeon rx|apple m\d|arc\W*a\d|radeon pro/.test(c)) return few ? 'low' : 'medium'; if (/intel|uhd|iris|mali|adreno|powervr|vega|radeon\W*graphics|apple gpu/.test(c)) return 'low'; return few ? 'low' : 'medium'; }
const redo = buildSettings($('sets'), store, {
  foeskill: (v) => (fierce = +v), kin: (v) => (hud.kin = v === '1'), tell: (v) => (hud.tell = v === '1'), words: (v) => (hud.words = +v), helped: (v) => (input.helped = v === '1'), sticky: (v) => (input.sticky = v === '1'), slow: (v) => (opt.slow = v === '1'), gore: (v) => { gore.on = v === '1'; if (match) match.world.mild = !gore.on; }, sens: (v) => (input.sensitivity = +v), swapped: (v) => (input.swapped = v === '1'), look: (v) => (input.pad.look = +v), slack: (v) => (input.pad.slack = +v), fx: (v) => sound.setFx(+v), mark: (v) => document.documentElement.style.setProperty('--warn', v), invert: (v) => (input.invert = v === '1'), rumble: (v) => (input.pad.rumble = v === '1'),
  speed: (v) => (opt.speed = +v), caps: (v) => (hud.caps = v === '1'), full: (v) => desk?.window?.({ full: v === '1' }), screen: (v) => desk?.window?.({ screen: +v }), shade: (v) => view.setPart('shade', v), crowd: (v) => view.setPart('crowd', v), glow: (v) => view.setPart('glow', v), air: (v) => view.setPart('air', v), focus: (v) => view.setPart('focus', v), flash: (v) => (view.weather.calm = +v), corners: (v) => view.setPart('corners', v), mirror: (v) => view.setPart('mirror', v), blur: (v) => view.setPart('blur', v), skins: (v) => view.setPart('skins', v), sharp: (v) => view.setSharp(+v), cap: (v) => (opt.cap = +v), picture: (v) => { asks = v; view.setQuality(v === 'auto' ? rung() : (v as Quality)); }, bright: (v) => view.setBright(+v), fov: (v) => (eye.wider = +v), shake: (v) => (eye.steady = +v), arrive: (v) => (opt.arrive = v === '1'), fps: (v) => { opt.fps = v === '1'; $('rate').hidden = !opt.fps; }, vol: (v) => sound.setVolume(+v), tune: (v) => (sound.tune = +v), size: (v) => document.documentElement.style.setProperty('--size', v), bold: (v) => document.body.classList.toggle('bold', v === '1'),
}, { desk: !!desk?.window, screens: desk?.screens, extra: (id, v) => { if (id !== 'sharp' && id !== 'picture') return ''; const [w, h] = view.drawn, name = { low: 'Low', medium: 'Medium', high: 'High' }[view.quality]; void v; return `${id === 'picture' ? `Now: ${name}, ` : 'Now: '}drawn at ${w} × ${h}.${id === 'picture' && view.chip ? ` Graphics: ${view.chip.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).join(',')}.` : ''}`; } });
desk?.windowed?.((f) => { store.set('full', f ? '1' : '0'); redo(); });
buildKeys($('binds'), store, input); const padPage = buildPad($('padbinds'), store, input); input.pad.onMake = () => { padPage(); $('padkeys').innerHTML = table(padsNow()); };
/** Down when the machine cannot keep up, and up again when it has had room to spare for a while. A step that failed once is not tried again until next time. The change waits for the next scene, because a new picture has to be made ready first. */
const RUNGS: Quality[] = ['low', 'medium', 'high']; let roof = 2;
view.onSlow = () => { const k = RUNGS.indexOf(view.quality); if (asks !== 'auto' || !k) return; roof = k - 1; store.set('auto', RUNGS[k - 1]); };
view.onEasy = () => { const k = RUNGS.indexOf(view.quality); if (asks !== 'auto' || k >= roof) return; store.set('auto', RUNGS[k + 1]); };
// Browsers allow no sound before the first touch, whatever is touched.
if (desk) sound.start(); else for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => sound.start(), { once: true });
for (const t of ['pointerover', 'focusin']) document.addEventListener(t, (e) => { const b = (e.target as HTMLElement).closest?.('button,label,summary'); if (b && b !== touched && !playing) { touched = b; if (t === 'pointerover' || input.pad.live) sound.tick(0.5); } }); document.addEventListener('click', (e) => { if (!playing && (e.target as HTMLElement).closest?.('button,summary')) sound.tick(1); }); document.addEventListener('input', () => sound.tick(0.7));
$('leave').hidden = !desk; $('leave').addEventListener('click', () => desk?.quit());
$('full').addEventListener('click', () => { if (desk) return desk.full(); const d = document; if (d.fullscreenElement) void d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => {}); });
// A driver that restarts, or a laptop that slept, takes the picture away for good. The story is saved before every fight, so begin again from there.
let lost = false;
view.renderer.onDeviceLost = () => {
  if (lost) return; lost = true; const session = (() => { try { return sessionStorage; } catch { return null; } })(), before = Number(session?.getItem('sasan:lost') ?? 0), soon = performance.now() < 90000; session?.setItem('sasan:lost', String(before + 1));
  stop(); view.renderer.setAnimationLoop(null); $('menu').hidden = true; book.hide(); if (before && soon) store.set('picture', 'low');
  veil(before && soon ? 'The graphics card gave up again. This time with a simpler picture.' : 'The graphics card let go of the picture. Your story is safe.');
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Carry on'; b.addEventListener('click', () => location.reload()); $('veil').append(b); b.focus(); if (before < 2) setTimeout(() => location.reload(), 2500);
};
eye.onJolt = (k) => { if (playing && k > 0.15) input.pad.shake(k, 90 + 140 * Math.min(1, k)); };
const rt = new THREE.Vector3(), rq = new THREE.Quaternion();
sound.ear = (p) => { rt.set(p.x, p.y, p.z).sub(eye.at); const d = rt.length(); rt.applyQuaternion(rq.copy(view.camera.quaternion).conjugate()); return { pan: Math.max(-0.8, Math.min(0.8, rt.x / Math.max(1.5, d))), near: Math.min(1, 2.6 / Math.max(1.6, d)), far: d, behind: d > 0.5 ? Math.max(0, rt.z / d) : 0 }; };
sound.heard = (what, p) => { if (playing) { rt.set(p.x, p.y, p.z).sub(eye.at); const d = rt.length(); rt.applyQuaternion(rq.copy(view.camera.quaternion).conjugate()); hud.caption(what, d < 1.2 ? 0 : rt.z > 0 && Math.abs(rt.x) < rt.z ? 2 : Math.abs(rt.x) < Math.abs(rt.z) * 0.8 ? 0 : Math.sign(rt.x), d); } };
view.onSound = (kind, p, k) => { if (playing) { if (kind === 'helmet') sound.armour(p, 0.3 + 0.6 * k, true); } };

// ---- frame
/** How bad things are for you, 0 to 1. */
function heat(m: Match) { const f = m.me; let h = 0; for (const o of m.world.enemies(f)) if (o.able) { const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z); h += d < 3 ? 0.42 : d < 5 ? 0.22 : 0.08; if (o.phase === 'windup' || o.phase === 'release') h += 0.14; } return Math.min(1, h + (1 - f.blood) * 0.5 + (1 - Math.min(1, f.vit.wits)) * 0.4); }
/** On the open road, what they play in the country he is in, whoever has it at the moment; in the story, the tune of the part. */
function tuneOfLand(): Theme { const r = saga?.roam, t = r && G.roam.townOf(r.at ?? r.from); return t ? ({ persia: 'iran', you: 'iran', roman: 'rome', arab: 'desert', turk: 'steppe', huns: 'steppe', khazar: 'steppe' } as const)[t.own[0]] : (`part${[0, 1, 2, 3, 0][saga?.act ?? 0]}` as Theme); }
function score(dt: number) {
  const m = match; if (book.open || aside) { const st = saga?.stage; music.set(st === 'dream' ? 'dream' : st === 'heir' || st === 'ended' ? 'lost' : st === 'crowned' ? 'won' : 'book', tuneOfLand()); }
  else if (!playing || !m || m.demo) music.set('title'); else if (m.plan.tune) music.set('book', m.plan.tune); else if (saga?.siege?.sack && m.plan.battle && !m.over) music.set('book', 'sack'); else if (m.plan.tale) music.set('book', tuneOfLand()); else if (m.dummy) music.set('off'); else music.set(m.over ? (m.won ? 'won' : 'lost') : 'fight', tuneOf(m)); music.hush = paused && playing; music.frame(playing && m && !m.over ? heat(m) : 0, dt);
}
/** The tune a fight is fought to. */
function tuneOf(m: Match): Theme { const q = facing && saga ? G.sceneOf(saga) : null; if (q && G.LAST.includes(q.id)) return 'last'; if (m.battle?.beasts.length) return 'beast'; if (q?.row === 'boss' || m.plan.men.some((x) => x.bot === 'master' && x.team !== 0)) return 'boss'; if (m.battle) return 'war'; return m.plan.sky === 'night' || m.plan.place === 'mill' ? 'night' : 'duel'; }
let last = performance.now(), time = 0, shownRate = 0; const stats = { frame: 0, get sim() { return match?.simMs ?? 0; }, get steps() { return match?.steps ?? 0; } };
/** One bad frame is forgiven. Many in a row end the bout, not the story. */
let bad = 0, due = 0;
function tick(now: number) {
  if (opt.cap) { if (now < due - 2) return; due = Math.max(now, due) + 1000 / opt.cap - (now > due + 50 ? 0 : Math.min(8, Math.max(0, now - due))); }
  try { frame(now); bad = 0; } catch (e) { console.error(e); if (++bad === 20) broken(); }
}
/** Tell the surfaces where the hero stands, so that whoever comes between him and the eye is seen through. */
function shown(m: Match) {
  const a = m.world.fighters[0], c = a?.rig.parts.chest?.p; if (!playing || m.demo || m.plan.still || m.over || eye.inside || eye.watching || !a?.alive || !c) { hero.value.w = 0; return; }
  view.camera.updateMatrixWorld(); const v = rt.set(c.x, c.y + 0.1, c.z).applyMatrix4(view.camera.matrixWorldInverse); hero.value.set(v.x, v.y, v.z, a.mount ? 2.3 : 0.8);
}
function broken() { stop(); view.renderer.setAnimationLoop(null); $('menu').hidden = true; book.hide(); trouble('Something in the game broke. Your story was saved before this fight.', ['Start again', () => location.reload()]); }
function frame(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; score(dt); input.poll(); if (!playing) { const open = book.open ? $('book') : $('menu').hidden ? null : document.querySelector<HTMLElement>(`#menu section[data-page=${page}]`); if (open) input.pad.menu(open, () => (book.open ? undefined : page !== 'title' ? turn('title') : paused ? resume() : reopen()), now); }
  if (!match || busy || ((book.open || aside) && !(standing && match.plan.still))) { sound.hush(); return; } const m = match; time += dt;
  if (paused) m.still(); else m.frame(dt); if (m.over && playing) jot(); if (playing && !paused) staged?.frame(dt); if (playing && lesson) lesson.frame(dt); if (playing && !paused && coach) coach.frame(dt); if (playing && !paused && tips && (!coach || coach.over)) tips.frame(dt);
  if (m.plan.still) eye.mirror(m.world, time, dt); else if (m.settled && !photo.on) { if (m.demo) { void demo(); return; } if (playing) { leave(); return; } }
  if (photo.on) photo.frame(dt); else if (m.plan.still) { /* a portrait */ } else if (m.demo) eye.menu(m.world, time, dt); else if (m.over) { if (eye.watching) eye.play(m.world, input, time, dt); else eye.after(m.world, m.scene[0], time, dt, m.scene[1]); if (eye.inside) view.hideHead(0, false); } else if (!paused) { if (staged) eye.scene(m.world, input, staged.facing, staged.both, staged.raised, time, dt); else eye.play(m.world, input, time, dt); if (m.hold) { eye.descend(dt); const i = m.me.intent; if (!eye.arriving || Math.abs(i.moveX) + Math.abs(i.moveZ) > 0.3 || i.attack || i.guard || i.dodge || m.over) landed(); } hud.update(m.world, input, view.camera, false, dt); }
  if (m.over && !m.demo && !photo.on) hud.update(m.world, input, view.camera, true, dt);
  if (m.dummy && !lesson) { let k = m.me.weapon?.def.id ?? ''; for (const [id, n] of m.done) k += id + n; if (k !== tried) { tried = k; redraw(); } }
  if (m.measure && !lesson && m.measure.version !== seenNumbers) { seenNumbers = m.measure.version; drawNumbers($('numbers'), m.measure.last); }
  if (!paused && playing) sound.frame(m.world.weapons.slice(0, 4).map((w) => ({ p: w.p, v: w.holder >= 0 ? m.world.fighters[w.holder].tipVel.length() : w.flying > 0 ? w.v.length() : 0 })), m.me.stamina, m.over ? 1 : m.me.blood, time); else sound.hush();
  view.fade.value += ((playing && !m.demo ? Math.min(0.85, Math.max(0, 1 - m.me.vit.wits) * 0.7 + (1 - m.me.blood) * 0.6) : 0) - view.fade.value) * Math.min(1, dt * 3); // colour drains with the blood
  stats.frame += (dt * 1000 - stats.frame) * 0.05; if (opt.fps && now > shownRate) { shownRate = now + 500; $('rate').textContent = `${Math.round(1000 / Math.max(1, stats.frame))}`; } if (!photo.on) view.adapt(dt * 1000, opt.cap ? 1000 / opt.cap : 0); shown(m); view.render(); if (++drawn === 90) { store.set('starting', ''); store.set('ran', '1'); } photo.drawn(); // in this order: changing resolution wipes the picture, so draw after it
}

const CREDITS: [string, string][] = [
  ['The game', 'Design, code, models, motion, pictures, music and sound were all made for this game with the help of Claude, an AI made by Anthropic. Nothing was taken from a model, texture, sound or motion library.'],
  ['The history', 'Rock reliefs at Taq-e Bostan and Naqsh-e Rostam, silver plates, coins, Tabari, the Shahnameh, and the work of the scholars who read them. Where nobody knows, the game guesses, and its list of sources says so.'],
  ['The house, and your knight', 'Invented. The kings, the great houses and the battles are not.'],
];
/** What is known and what is guessed: docs/SOURCES.md, set out to be read here. */
function known() {
  const d = document.createElement('details'), sum = document.createElement('summary'); sum.textContent = 'What is known, and what is guessed'; d.append(sum); let done = false;
  const line = (e: HTMLElement, t: string) => { for (const q of t.split(/(\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)|\*\*[^*]+\*\*|`[^`]+`)/)) { const l = /^\[([^\]]+)\]\((.+)\)$/.exec(q); if (l && /^https:/.test(l[2])) { const a = document.createElement('a'); a.href = l[2]; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = l[1]; e.append(a); } else if (q.startsWith('**')) { const b = document.createElement('b'); b.textContent = q.slice(2, -2); e.append(b); } else e.append(q.replace(/`/g, '')); } return e; };
  d.addEventListener('toggle', () => { if (done) return; done = true; void import('../../docs/SOURCES.md?raw').then(({ default: text }) => { for (const t of (text as string).split('\n')) {
    if (!t.trim() || /^\|[-| ]+\|$/.test(t) || /^# /.test(t)) continue; const h = /^#+ (.*)/.exec(t); if (h) { d.append(line(document.createElement('h3'), h[1])); continue; }
    if (t[0] === '|') { const c = t.slice(1, -1).split(' | ').map((x) => x.trim()); if (c[0] === 'Thing' || c[0] === 'Item') continue; const p = document.createElement('p'), b = document.createElement('b'); line(b, c[0] + '. '); p.append(b); line(p, c.slice(1, 3).join('. ')); if (c[3]) { const g = document.createElement('i'); g.textContent = ` ${c[3]}.`; p.append(g); } d.append(p); } else d.append(line(document.createElement('p'), t.replace(/^- /, ''))); } }).catch(() => { done = false; }); });
  return d;
}
$('credits').replaceChildren(...CREDITS.flatMap(([a, b]) => { const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = a; p.textContent = b; return [h, p]; }), (() => { const h = document.createElement('h3'), p = document.createElement('pre'); h.textContent = 'Software used, with its licences'; void fetch('licences.txt').then((r) => (r.ok ? r.text() : '')).then((t) => (p.textContent = t)).catch(() => {}); const d = document.createElement('div'); d.append(h, p); return d; })(), known());
async function boot() {
  void sound.forge(); const road = $<HTMLButtonElement>('road');
  // Files first, then the picture: the bar only ever moves forward.
  progress.onchange = making.onchange = () => { const part = (d: number, n: number) => (n > 0 ? Math.min(1, d / n) : 0), files = part(progress.done - since.done, Math.max(4, progress.total - since.total)), made = part(making.done - since.made, Math.max(12, making.total - since.asked)); since.far = Math.max(since.far, files * 0.4 + made * 0.6); $('bar').style.transform = `scaleX(${since.far.toFixed(3)})`; };
  // If the last visit ended while a scene was being made ready, this machine was asked for too much.
  const cut = store.get('starting') === '1'; if (cut) { store.set('auto', 'low'); store.set('picture', 'auto'); store.set('starting', ''); asks = 'auto'; }
  try {
    await view.init(); view.setQuality(asks === 'auto' ? rung() : (asks as Quality)); road.disabled = false; labels(); { const no = unread || (keeps() ? '' : 'This browser is not keeping saves, so a story will be lost when the page closes. A private window does this.') || (cut ? 'The last start was cut short, so the picture is at its simplest. You can change it under Options, Settings.' : ''); if (no) { $('house').hidden = false; $('house').textContent = no; } } view.renderer.setAnimationLoop(tick); road.focus({ preventScroll: true });
    // The menu is ready to use now. Two men fight behind it only on a machine that has already run the game well; a still picture does for the rest.
    if (params.has('demo') || (!cut && store.get('ran') && view.quality !== 'low')) void demo();
    // Small window into the running game, for automated checks.
    Object.assign(window, { duel: { /** Let `n` thirtieths of a second go by without drawing them. */ step(n: number) { const v = view as { render: unknown }, was = v.render; v.render = () => {}; try { for (let k = 0; k < n; k++) frame(last + 1000 / 30); } finally { v.render = was; last = performance.now(); } }, photo, picture, get world() { return match?.world; }, get match() { return match; }, view, stats, input, music, sound, eye, play, begin, book, get lesson() { return lesson; }, get saga() { return saga; }, set saga(s) { saga = s; }, set facing(p: Plan | null) { facing = p; }, state: () => ({ playing, over: match?.over, won: match?.won, how: match?.how, demo: match?.demo, paused, busy, backend: view.backend, stage: saga?.stage }) } });
  } catch (e) { console.error(e); road.textContent = 'Could not start'; $('lede').hidden = false; $('lede').textContent = `This browser could not start the 3D view (${e instanceof Error ? e.message : e}). Try a current Chrome, Edge, Safari or Firefox.`; }
}
void boot();
