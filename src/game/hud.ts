// What the player is told while fighting: aim, danger, breath, wounds, and what just happened.
import * as THREE from 'three/webgpu';
import type { Fighter } from '../sim/fighter';
import type { World } from '../sim/world';
import type { Input } from './input';
import { ART_WORDS, cap, FINISH_WORDS, hers, type Line } from './words';
import { BodyMark } from './body';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** An arc with three teeth on its inner edge, pointing the way the blow will travel. Nothing else in the game has that outline, so it is known by its shape before its colour. */
export const toothed = (x: number, y: number, r: number, w: number) => { const a = Math.atan2(-y, x), p = (q: number, R: number) => `${(Math.cos(a + q) * R).toFixed(1)} ${(Math.sin(a + q) * R).toFixed(1)}`; return `M${p(-w, r)}A${r} ${r} 0 0 1 ${p(w, r)}L${[[0.30, 4.5], [0.10, 6.5], [0, 17], [-0.10, 6.5], [-0.30, 4.5]].map(([q, d]) => p(q, r - d)).join('L')}Z`; };
/** Four points closing in: a thrust. */
const points = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => `M${x * 40} ${y * 40}L${x * 55} ${y * 48}L${x * 48} ${y * 55}Z`).join('');
const arcPath = (x: number, y: number, r: number, w: number) => { const a = Math.atan2(-y, x); return `M${Math.cos(a - w) * r} ${Math.sin(a - w) * r}A${r} ${r} 0 0 1 ${Math.cos(a + w) * r} ${Math.sin(a + w) * r}`; };
export function row(l: Line) { const li = document.createElement('li'); li.className = l.tone; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = l.text; s.textContent = l.detail; li.append(b, s); return li; }

/** Sound, words for it, how far off it still matters, and whether it is only worth telling when it comes from out of sight. */
const HEARD: [string, string, number, boolean][] = [['step_*', 'Footsteps', 5, true], ['hoof_*', 'Hooves', 16, true], ['twang', 'A bowstring', 45, true], ['stuck', 'An arrow strikes', 6, false], ['karnay', 'A long horn', 999, false], ['scream', 'A scream', 25, true], ['pain', 'A cry of pain', 9, true], ['death', 'A man dies', 9, true], ['trumpet', 'An elephant trumpets', 60, false], ['neigh', 'A horse screams', 25, false], ['lionroar', 'A lion roars', 90, true], ['lioncough', 'The lion is coming', 30, true], ['squeal', 'A boar squeals', 30, true], ['grunt', 'A boar grunts', 18, true], ['bellow', 'A stag bellows', 40, true], ['bark', 'Hounds bark', 30, true], ['heehaw', 'A wild ass brays', 40, true], ['falling', 'A fire pot coming down', 40, false], ['blaze', 'Fire bursts', 30, false], ['persian', 'Shouting in Persian', 14, true], ['roman', 'Shouting in Greek', 14, true], ['arab', 'Shouting in Arabic', 14, true], ['fall', 'Somebody falls', 7, true], ['crash', 'Something breaks apart', 25, false], ['splash', 'A splash', 15, false]];
export class Hud {
  /** How much is written while you fight: 2 everything, 1 only what decides it, 0 nothing. */ words = 1; tell = true; name: (i: number) => string = () => ''; private mine = new BodyMark($('mine'), false); private his = new BodyMark($('his'), true); private whose = -1; private from = { a: 0, t: 0 }; private told = new Map<string, number>(); ledger: Line[] = []; private shown = ''; private ax = 0; private ay = 0; private callT = 0; private at = new THREE.Vector3(); private said = ''; private last = '';
  say(l: Line | null) {
    if (!l || !l.text) return; this.ledger.push(l); if (!this.words || (this.words === 1 && (l.tone === 'plain' || /only grazed|stopped the/.test(l.text)))) return; const ol = $('log'); for (const o of ol.children) o.classList.add('old'); const li = row(l); ol.append(li); while (ol.children.length > 2) ol.firstChild!.remove(); setTimeout(() => li.classList.add('gone'), 6500);
  }
  /** Sounds written down: what, and from where (0 ahead, -1 left, 1 right, 2 behind). */
  caps = false; private spoke = new Map<string, number>();
  caption(name: string, side: number, d: number) {
    if (!this.caps) return; const [key, text, far, quiet] = HEARD.find(([k]) => (k.endsWith('*') ? name.startsWith(k.slice(0, -1)) : k === name)) ?? ['', '', 0, false]; if (!key || d > far || (quiet && side === 0)) return; const now = performance.now(); if (now - (this.spoke.get(key) ?? -1e9) < (quiet ? 2600 : 1500)) return; this.spoke.set(key, now);
    const box = $('caps'), li = document.createElement('li'); li.dataset.side = String(side); li.textContent = text + ['', ', to the right', ', behind you'][side < 0 ? 0 : side] + (side < 0 ? ', to the left' : ''); box.append(li); while (box.children.length > 3) box.firstElementChild!.remove(); setTimeout(() => li.remove(), 2600);
  }
  private lines = ''; private job = '';
  /** What must be done today. */
  /** A mark over what you were sent for; on the rim of the picture, pointing, when it is out of sight. */
  mark(m: { x: number; y: number; z: number; far: number } | null, cam: THREE.Camera) {
    const g = $('goal'); g.hidden = !m; if (!m) return; const v = this.at.set(m.x, m.y, m.z).applyMatrix4(cam.matrixWorldInverse), behind = v.z > -0.1, vx = v.x, vy = v.y; v.set(m.x, m.y, m.z).project(cam); let x = v.x, y = v.y, turn = 0; const edge = behind || Math.abs(x) > 0.93 || y > 0.80 || y < -0.86;
    if (edge) { let dx = behind ? vx : x, dy = behind ? Math.min(-Math.abs(vy), -Math.abs(vx) * 0.35) : y; const k = 1 / Math.max(Math.abs(dx) / 0.93, Math.abs(dy) / (dy > 0 ? 0.72 : 0.80), 1e-4); x = dx *= k; y = Math.max(-0.42, dy *= k); turn = Math.atan2(dx * innerWidth, -dy * innerHeight); }
    g.classList.toggle('edge', edge); g.style.transform = `translate(${((0.5 + x / 2) * innerWidth).toFixed(1)}px,${((0.5 - y / 2) * innerHeight).toFixed(1)}px)`; (g.firstElementChild as HTMLElement).style.transform = edge ? `rotate(${(-turn).toFixed(3)}rad)` : ''; const t = m.far > 6 ? `${Math.round(m.far)} metres` : ''; if (g.lastElementChild!.textContent !== t) g.lastElementChild!.textContent = t;
  }
  /** Blows on their way from men you may not be looking at: a point over him, or on the rim of the picture when he is out of it. */
  private perils = Array.from({ length: 4 }, () => { const d = document.createElement('div'); d.className = 'peril'; d.hidden = true; d.innerHTML = '<i></i>'; $('hud').append(d); return d; });
  /** A small gold point over men of your own, near enough to be struck by mistake. */
  kin = true; private pals = Array.from({ length: 10 }, () => { const d = document.createElement('i'); d.className = 'pal'; d.hidden = true; $('hud').append(d); return d; });
  private friends(w: World, cam: THREE.Camera, off: boolean) {
    const me = w.fighters[0]; let n = 0; if (!off && this.kin) for (const f of w.here) {
      if (f === me || f.team !== me.team || !f.able) continue; const d = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z); if (d > 13) continue; const h = f.rig.parts.head.p, v = this.at.set(h.x, h.y + 0.34, h.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) continue;
      const e = this.pals[n++]; if (!e) break; e.hidden = false; e.style.transform = `translate(${((0.5 + v.x / 2) * innerWidth).toFixed(1)}px,${((0.5 - v.y / 2) * innerHeight).toFixed(1)}px)`; e.style.opacity = Math.min(0.9, (14 - d) / 6).toFixed(2);
    }
    for (; n < this.pals.length; n++) this.pals[n].hidden = true;
  }
  /** When more than one man is on you: who each of them is and how much he has left, over his head. The one you face is marked. */
  private tags = Array.from({ length: 5 }, () => { const d = document.createElement('div'), b = document.createElement('b'), i = document.createElement('i'); d.className = 'tag'; d.hidden = true; i.append(document.createElement('u')); d.append(b, i); $('hud').append(d); return { d, b, u: i.firstChild as HTMLElement, who: -1, left: -1 }; });
  /** The size of the letters just now, in pixels. */ private rem = 16; private asked = 0;
  private crowd(w: World, cam: THREE.Camera, off: boolean) {
    const me = w.fighters[0], L: { f: Fighter; d: number }[] = []; if (!off && this.words > 0) for (const f of w.here) { if (f.team === me.team || !f.able) continue; const d = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z); if (d < (f.mount ? 11 : 6.5)) L.push({ f, d }); }
    $('hisname').hidden = L.length > 1;
    /* The man you face is placed first, name and all; the others keep clear of him and of each other. A whole man needs no mark. */ if (this.asked++ % 60 === 0) this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; const rem = this.rem, put: { x: number; y: number; w: number; up: number }[] = [];
    let n = 0; if (L.length > 1) for (const { f, d } of L.sort((a, b) => (a.f === me.foe ? -99 : a.d) - (b.f === me.foe ? -99 : b.d))) {
      const t = this.tags[n], mine = f === me.foe; if (!t) break; if (!mine && f.stands > 0.96) continue; const h = f.rig.parts.head.p, v = this.at.set(h.x, h.y + 0.30, h.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 0.94 || v.y > 0.92 || v.y < -0.9) continue; const x = (0.5 + v.x / 2) * innerWidth, own = { w: (mine ? Math.max(3.2, this.name(f.id).length * 0.56) : 3.2) * rem, up: (mine ? 1.9 : 0.4) * rem }; let y = (0.5 - v.y / 2) * innerHeight, tries = 0; for (let i = 0; i < put.length && tries < 6; i++) { const o = put[i]; if (Math.abs(x - o.x) < (own.w + o.w) / 2 && y > o.y - o.up - 0.2 * rem && y - own.up < o.y + 0.2 * rem) { y = o.y - o.up - 0.35 * rem; i = -1; tries++; } } if (tries > 3) continue; put.push({ x, y, ...own }); n++;
      if (t.who !== f.id) { t.who = f.id; t.b.textContent = cap(this.name(f.id)); } const left = Math.round(Math.max(0, f.stands > 0 ? 0.12 + 0.88 * f.stands : 0.08) * 40); if (left !== t.left) { t.left = left; t.u.style.transform = `scaleX(${left / 40})`; }
      t.d.hidden = false; t.d.classList.toggle('on', f === me.foe); t.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; t.d.style.opacity = (f === me.foe ? 1 : Math.min(0.85, (12 - d) / 7)).toFixed(2);
    }
    for (; n < this.tags.length; n++) this.tags[n].d.hidden = true;
  }
  private peril(w: World, cam: THREE.Camera, off: boolean) {
    this.friends(w, cam, off); this.crowd(w, cam, off);
    const me = w.fighters[0], L: { f: Fighter; k: number }[] = []; if (!off && this.tell && me.able) for (const f of w.here) {
      if (f.team === me.team || !f.able || (f.foe !== me && me.threat !== f)) continue; const d = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z), up = f.phase === 'windup', bow = f.weapon?.def.bow; let k = 0;
      if (bow) k = up && d < 45 ? 0.35 + 0.65 * f.pull : 0; else if (f.mount) k = d < 15 && Math.abs(f.mount.speed) > 3 && (up || d < 8) ? 1 - d / 22 : 0; else if ((up || f.phase === 'release') && d < 3.3) k = up ? 0.4 + 0.6 * Math.min(1, f.phaseT / f.windupTime) : 1;
      if (k > 0) L.push({ f, k });
    }
    L.sort((a, b) => b.k - a.k); let n = 0;
    for (const { f, k } of L) {
      const h = f.rig.parts.head.p, v = this.at.set(h.x, h.y + 0.42, h.z).applyMatrix4(cam.matrixWorldInverse), behind = v.z > -0.1, vx = v.x; v.set(h.x, h.y + 0.42, h.z).project(cam); let x = v.x, y = v.y; const edge = behind || Math.abs(x) > 0.97 || y > 0.98 || y < -0.98; if (!edge && f === me.foe && !f.weapon?.def.bow) continue; // the marks on his chest say it already
      let turn = Math.PI; if (edge) { let dx = behind ? (Math.abs(vx) < 0.01 ? 0.01 : vx) : x, dy = behind ? -Math.abs(vx) * 0.6 - 0.4 : y; const q = 1 / Math.max(Math.abs(dx) / 0.9, Math.abs(dy) / (dy > 0 ? 0.8 : 0.66), 1e-4); x = dx *= q; y = dy *= q; turn = Math.atan2(dx * innerWidth, dy * innerHeight); }
      const d = this.perils[n++]; if (!d) break; d.hidden = false; d.style.transform = `translate(${((0.5 + x / 2) * innerWidth).toFixed(1)}px,${((0.5 - y / 2) * innerHeight).toFixed(1)}px)`; d.style.opacity = (0.45 + 0.55 * k).toFixed(2); (d.firstElementChild as HTMLElement).style.transform = `rotate(${turn.toFixed(3)}rad) scale(${((edge ? 1 : 0.62) * (0.8 + 0.5 * k)).toFixed(2)})`;
    }
    for (; n < 4; n++) this.perils[n].hidden = true;
  }
  task(t: string) { if (t === this.job) return; this.job = t; $('task').textContent = t; }
  /** How much of each side still stands; a negative number hides the scales. */
  field(ours: number, theirs: number, felled: number, what = 'Their men') { const f = $('field'), k = theirs < 0 ? '' : `${ours.toFixed(2)}|${theirs.toFixed(2)}|${felled}|${what}`; if (k === this.lines) return; this.lines = k; f.hidden = !k; if (!k) return; $('ours').style.transform = `scaleX(${ours.toFixed(3)})`; $('theirs').style.transform = `scaleX(${theirs.toFixed(3)})`; $('felled').textContent = felled ? `${felled} ${what === 'Still running' ? 'down' : 'by your hand'}` : ''; const bout = what === 'Touches'; $('felled').previousElementSibling!.textContent = bout ? 'His touches' : what; f.firstElementChild!.textContent = bout ? 'Your touches' : what === 'Still running' ? 'Daylight' : 'Your men'; f.classList.toggle('clock', what !== 'Their men'); }
  /** Your own men: what they were told last, and what else they could be told. */
  private bid = ''; private bidT = 0; orders(now: string | null, key: (k: string) => string, open = false, more: { who: string; arms: number; reserve: boolean; pad?: (n: number) => string } = { who: 'all', arms: 1, reserve: false }) {
    const pad = !!key('Digit1') && key('Digit1') === key('Digit2'), k = now === null ? '' : `${now}${key('Digit1')}${open}${more.who}${more.arms > 1}${more.reserve}`; if (k === this.bid) return; this.bid = k; const o = $('orders'); /* the choices are shown when one is made, and then only the one that stands */ clearTimeout(this.bidT); o.classList.remove('still'); if (now !== null) this.bidT = window.setTimeout(() => o.classList.add('still'), 12000); o.hidden = now === null; if (now === null) return;
    const they = { all: 'They', foot: 'The foot', bows: 'The bowmen', horse: 'The horse' }[more.who] ?? 'They', one = more.who !== 'all' && more.who !== 'bows';
    o.className = pad ? (open ? 'wheel' : 'pad') : ''; if (pad && !open) { const b = document.createElement('b'), s = document.createElement('span'); this.sign(b, key('Digit1')); s.className = 'on'; s.append(b, `${they} ${{ follow: `follow${one ? 's' : ''} you`, hold: `hold${one ? 's' : ''}`, advance: `advance${one ? 's' : ''}`, charge: `charge${one ? 's' : ''}`, lock: `lock${one ? 's' : ''} shields` }[now] ?? now}`); o.replaceChildren(s); return; }
    const all: [string, string, string, number][] = [['follow', 'Follow me', 'Digit1', -1], ['hold', 'Hold', 'Digit2', -1], ['advance', 'Advance', 'Digit3', -1], ['charge', 'Charge', 'Digit4', -1], ['there', 'Stand there', 'Digit5', 0], ['lock', 'Lock shields', 'Digit6', 2]]; if (more.reserve) all.push(['reserve', 'The reserve', 'Digit7', 15]); if (more.arms > 1) all.push(['who', { all: 'Everybody', foot: 'Only the foot', bows: 'Only the bowmen', horse: 'Only the horse' }[more.who] ?? 'Everybody', 'Digit8', 14]);
    o.replaceChildren(...all.map(([id, t, d, p]) => { const s = document.createElement('span'), b = document.createElement('b'); s.className = id === now ? 'on' : ''; s.dataset.o = id; b.textContent = pad ? '' : key(d); if (pad && p >= 0 && more.pad) this.sign(b, more.pad(p)); s.append(b, t); return s; }));
  }
  /** Large words in the middle, with a smaller line under them when there is more to say. */
  call(t: string, ms: number, sub = '') { const c = $('call'); c.replaceChildren(t); if (sub) { const s = document.createElement('small'); s.textContent = sub; c.append(s); } c.classList.add('on'); clearTimeout(this.callT); this.callT = window.setTimeout(() => c.classList.remove('on'), ms); }
  /** A blow landed on you: a red edge on the side it came from, for as long as it takes to look. */
  struck(me: Fighter, x: number, z: number) { this.from.a = Math.atan2(-(x - me.pos.x), -(z - me.pos.z)); this.from.t = 1; }
  /** Somebody begins what he is known for. Said twice for each kind, then you are expected to know it. */
  art(k: string) { const w = ART_WORDS[k], n = this.told.get(k) ?? 0; if (!w || n > 1 || !this.tell) return; this.told.set(k, n + 1); this.call(w[0], 1500, w[1]); }
  clear() { this.mine.fresh(); this.his.fresh(); this.whose = -1; this.from.t = 0; $('from').style.opacity = '0'; this.task(''); this.orders(null, () => ''); $('goal').hidden = true; for (const p of this.perils) p.hidden = true; for (const t of this.tags) { t.d.hidden = true; t.who = -1; } this.ledger = []; $('log').replaceChildren(); $('call').classList.remove('on'); this.prompt(''); $('hurt').style.opacity = '0'; }
  prompt(t: string) { if (t === this.said) return; this.said = t; const p = $('prompt'); p.replaceChildren(); p.hidden = !t; if (!t) return; const [k, ...r] = t.split('|'), b = document.createElement('b'); this.sign(b, k); p.append(b, document.createTextNode(r.join('|'))); }
  /** Set by the game: the drawing for a gamepad button named in words, or nothing. */
  signs: (said: string) => string = () => ''; private sign(b: HTMLElement, said: string) { const hold = /^Hold /.test(said) ? 'Hold ' : '', art = this.signs(said.slice(hold.length)); b.classList.toggle('sign', !!art); if (!art) { b.textContent = said; return; } b.innerHTML = art; if (hold) b.prepend(hold); }

  private fresh = 0;
  update(w: World, input: Input, cam: THREE.Camera, over: boolean, dt: number) {
    const me = w.fighters[0], foe = me.foe, scene = over || !!me.fin || (me.pinned > 0 && !!me.slayer?.fin); $('aim').toggleAttribute('hidden', scene); if ($('hud').classList.toggle('scene', scene) && me.fin?.foe.alive) $('call').classList.remove('on');
    // How much is left in you: the edges close in as blood and breath go.
    const fade = Math.min(1, Math.max(0, 1 - me.vit.wits) * 0.9 + (1 - me.blood) * 0.5), h = $('hurt'); h.style.opacity = (fade * (0.85 + 0.15 * Math.sin(w.time * 7))).toFixed(3);
    this.mine.show(me, w.time); const look = foe && foe.able && !me.safe && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 14 ? foe : null; $('his').hidden = !look; if (look) { if (look.id !== this.whose) { this.whose = look.id; this.his.fresh(); $('hisname').textContent = cap(this.name(look.id)); } this.his.show(look, w.time); }
    { const f = $('from'), o = this.from; if (over) o.t = Math.min(o.t, 0.25); if (o.t > 0) { o.t = Math.max(0, o.t - dt * 0.9); f.style.opacity = Math.min(1, o.t * 1.6).toFixed(2); f.style.transform = `rotate(${(-(o.a - me.heading)).toFixed(3)}rad)`; } }
    this.peril(w, cam, over); if (over) { $('goal').hidden = true; this.prompt(''); return; }
    $('arrow').style.opacity = (0.35 + 0.65 * Math.min(1, me.stamina / 0.45)).toFixed(2);
    this.reticle(me, foe, input, cam, dt);
    const K = (c: string) => input.label(c), bow = me.weapon?.def.bow, q = $('quiver'), t = [bow ? `${me.quiver} arrows` : '', me.pots ? `${K('KeyT')}  ${me.pots} ${me.pots > 1 ? 'fire pots' : 'fire pot'}` : '', me.linen && !me.safe && (me.bleeding || me.vit.shock > 0.45) ? `${K('KeyB')}  ${me.linen} ${me.linen > 1 ? 'dressings' : 'dressing'}` : ''].filter(Boolean).join('\n'); q.hidden = !t; if (q.textContent !== t) { q.textContent = t; this.fresh = w.time; } /* what you carry is said when it changes, and when you could use it */ q.style.opacity = bow || me.vit.flow > 0.006 || w.time - this.fresh < 5 ? '1' : '0'; { const m = $('mine').classList, calm = me.vit.flow <= 0.002 && me.stamina > 0.9 && me.phase === 'ready' && (!foe || Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) > 14); m.toggle('calm', calm); /* a whole man with nobody near needs no picture of himself */ m.toggle('well', calm && me.stands > 0.96); }
    const near = w.weapons.some((k) => k.holder < 0 && !k.def.shield && Math.hypot(k.p.x - me.pos.x, k.p.z - me.pos.z) < 1.3);
    const need = me.linen > 0 && !me.mount && me.vit.flow > 0.012; this.prompt(me.pinned > 0 && me.slayer?.fin?.slow && me.slayer.fin.step === 0 ? `${K('KeyE')}|tap! tap! throw him off` : me.fin || !me.able ? '' : me.binding > 0 ? `${K('KeyB')}|binding the wound ${Math.round(me.binding * 100)}%` : me.prey ? `${K('KeyE')}|${(this.name(me.prey.foe.id).startsWith('a woman') ? hers : (t: string) => t)(FINISH_WORDS[me.prey.kind])}${(me.prey.ways?.length ?? 1) > 1 ? '   (step aside or back: another way)' : ''}` : me.heldBy ? `${K('KeyF')}|kick, again and again, to break free` : me.holding ? `${K('KeyE')}|throw him down` : !me.weapon ? (near ? `Hold ${K('KeyE')}|take up the weapon` : `${K('KeyG')}|seize him bare-handed`) : need ? `Hold ${K('KeyB')}|bind your wound` : '');
  }
  private reticle(me: Fighter, foe: Fighter | null, input: Input, cam: THREE.Camera, dt: number) {
    const aim = $('aim'), t = foe?.rig.parts.chest.p;
    // The marks sit on the enemy's chest, where the eyes already are.
    let x = 0, y = 0; if (t && !input.bow) { const p = this.at.copy(t).project(cam); if (p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.9) { x = p.x; y = p.y; } }
    const k = 1 - Math.exp(-20 * dt); this.ax += (x - this.ax) * k; this.ay += (y - this.ay) * k; const pos = `${(50 + this.ax * 50).toFixed(2)}% ${(50 - this.ay * 50).toFixed(2)}%`; if (pos !== this.last) { this.last = pos; [aim.style.left, aim.style.top] = pos.split(' '); }
    let arrow = '', arc = '', warn = '';
    if (input.bow) { const r = me.phase === 'windup' ? 26 - 19 * me.pull + 5 * (1 - me.strength) : 26; arrow = `M${-r - 8} 0H${-r}M${r} 0H${r + 8}M0 ${r}V${r + 8}`; }
    else if (input.attacking && me.phase !== 'release') {
      if (input.thrust) arrow = 'M0 20V-22M-8 -13L0 -23L8 -13';
      else { const { x, y } = input.dir, s = 24, tx = x * s, ty = -y * s, a = Math.atan2(ty, tx), h = (o: number) => `${tx - Math.cos(a + o) * 11} ${ty - Math.sin(a + o) * 11}`; arrow = `M${-tx} ${-ty}L${tx} ${ty}M${h(0.6)}L${tx} ${ty}L${h(-0.6)}`; }
    } else if (input.guarding) { const g = input.guard; arc = Math.hypot(g.x, g.y) > 0.25 ? arcPath(g.x, g.y, 34, 0.62) : 'M-7 0H7M0 -7V7'; }
    if (this.tell) {
      /* outside the whole man, so that it never lies over his face */ const wide = () => { if (!foe?.rig.has('head')) return 92; const h = foe.rig.parts.head.p, p = this.at.set(h.x, h.y + 0.24, h.z).project(cam); return Math.round(Math.min(168, Math.max(92, ((p.y - y) * innerHeight / 2) / ($('aim').clientWidth / 120) + 24)) / 4) * 4; };
      const from = (f: Fighter) => { if (f.thrust) return points; const r = wide(); return toothed(f.dir.x, -f.dir.y, r, 0.46 * 92 / r); }, busy = (f: Fighter) => f.able && (f.phase === 'windup' || f.phase === 'release') && Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z) < 2.7;
      if (foe && busy(foe)) warn = from(foe);
      // Someone else about to strike: which way to turn the blade. Where he is, the points on the rim say.
      const o = me.threat; if (o && o !== foe && busy(o)) { if (!warn) warn = from(o); }
    }
    const key = arrow + arc + warn + (me.cover > 0.5); if (key === this.shown) return; this.shown = key;
    $('arrow').setAttribute('d', arrow); $('arc').setAttribute('d', arc); $('warn').setAttribute('d', warn); $('back').setAttribute('d', warn); $('arc').classList.toggle('met', me.cover > 0.5);
  }
}
