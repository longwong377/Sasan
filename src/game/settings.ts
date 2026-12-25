// Everything a player may change, in one list, and the page that shows it.
import { toothed } from './hud';
import { ACTIONS, firstKey, keyName, type Input } from './input';
import { buttonIcon, buttonName, PAD_ACTIONS, PAD_FIRST } from './pad';

type Kind = { kind: 'range'; min: number; max: number; step: number } | { kind: 'check' } | { kind: 'pick'; items: [string, string, string?][] };
export type Setting = Kind & { id: string; group: string; name: string; first: string; /** What it does, in a sentence or two. */ note: string; /** Only where the game has a window of its own. */ desk?: boolean };
const three = (low: string, high: string): [string, string, string?][] => [['auto', 'With the quality'], ['low', 'Low', low], ['medium', 'Medium'], ['high', 'High', high]];
export const SETTINGS: Setting[] = [
  { id: 'foeskill', group: 'The fight', name: 'Your foes', kind: 'pick', items: [['0', 'Gentle', 'They think a step slower than they were taught. Your armour and flesh stand far more, and one deadly wound in each fight is forgiven, three in a battle.'], ['1', 'Fair', 'They fight as they were taught. You are hardier than a common soldier, and two deadly wounds are forgiven in a battle, none in a duel.'], ['2', 'Merciless', 'They fight a step better than they were taught. You are made of the same stuff they are, and nothing is forgiven.']], first: '1', note: 'Can be changed at any time. It counts from the next fight.' },
  { id: 'speed', group: 'The fight', name: 'Speed of the fight', kind: 'range', min: 0.6, max: 1, step: 0.05, first: '1', note: 'Everything moves slower, you as well. For anyone who sees the blow coming but cannot get there in time.' },
  { id: 'tell', group: 'The fight', name: 'Show where a blow is coming from', kind: 'check', first: '1', note: 'A toothed arc on his chest marks the side he is about to strike from, and four points closing in mean a thrust. Without it you have to read his arms.' },
  { id: 'helped', group: 'The fight', name: 'Guard finds the side by itself', kind: 'check', first: '0', note: 'You still have to raise it in time.' },
  { id: 'sticky', group: 'The fight', name: 'Press once to hold, again to let go', kind: 'check', first: '0', note: 'For swings and guards, with the mouse or the triggers, so nothing has to be held down.' },
  { id: 'words', group: 'The fight', name: 'Words while you fight', kind: 'pick', items: [['0', 'None'], ['1', 'What decides it', 'Only the blows that change the fight.'], ['2', 'Every blow', 'What each blow hit, and how deep it went.']], first: '1', note: 'The short lines at the lower left that say what just happened, and why.' },
  { id: 'kin', group: 'The fight', name: 'Mark your own men', kind: 'check', first: '1', note: 'A small gold point over the heads of men on your side who are close enough to be struck by mistake.' },
  { id: 'slow', group: 'The fight', name: 'Slow motion on decisive blows', kind: 'check', first: '1', note: 'Time catches its breath when a limb comes off or a man is killed.' },
  { id: 'gore', group: 'The fight', name: 'Blood and severed limbs', kind: 'check', first: '1', note: 'Off: no blood, nothing is cut off, nobody is opened. The fighting stays the same.' },
  { id: 'sens', group: 'Mouse and pad', name: 'Mouse turning speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1, first: '1', note: 'Also how far the mouse has to travel to choose a cut.' },
  { id: 'swapped', group: 'Mouse and pad', name: 'Swap the left and right buttons', kind: 'check', first: '0', note: 'Right cuts, left guards.' },
  { id: 'invert', group: 'Mouse and pad', name: 'Invert up and down', kind: 'check', first: '0', note: 'Pull back to look up.' },
  { id: 'look', group: 'Mouse and pad', name: 'Stick turning speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1, first: '1', note: 'How fast the right stick turns you.' },
  { id: 'slack', group: 'Mouse and pad', name: 'Stick dead zone', kind: 'range', min: 0.05, max: 0.4, step: 0.01, first: '0.16', note: 'Raise it if you drift when nobody touches the pad.' },
  { id: 'rumble', group: 'Mouse and pad', name: 'Gamepad rumble', kind: 'check', first: '1', note: 'Blows given and taken can be felt.' },
  { id: 'full', group: 'Picture', name: 'Window', kind: 'pick', items: [['1', 'Full screen'], ['0', 'In a window']], first: '1', note: 'F11 changes this at any time.', desk: true },
  { id: 'screen', group: 'Picture', name: 'Screen', kind: 'pick', items: [['0', 'Main screen']], first: '0', note: 'Which screen the game opens on.', desk: true },
  { id: 'picture', group: 'Picture', name: 'Quality', kind: 'pick', items: [['auto', 'Choose for me', 'Starts from what your graphics chip calls itself, and moves up or down with how smoothly it runs.'], ['low', 'Low', 'Half-size surfaces and simpler shadows, with no contact shadows, glow or motion blur.'], ['medium', 'Medium', 'Contact shadows, glow and motion blur, drawn a little smaller and brought up to size. Fewer blades of grass.'], ['high', 'High', 'Everything, with reflections, at the full sharpness of your screen.']], first: 'auto', note: 'The settings below follow this one until you change them.' },
  { id: 'shade', group: 'Picture', name: 'Shadows', kind: 'pick', items: three('Soft and coarse.', 'Sharp enough to read a sword by.'), first: 'auto', note: '' },
  { id: 'crowd', group: 'Picture', name: 'Soldiers drawn in full', kind: 'pick', items: three('Thirteen. The rest are simpler figures.', 'Twenty-six. The rest are simpler figures.'), first: 'auto', note: 'How many men in a battle have faces, hands and cloth of their own. It counts from the next battle.' },
  { id: 'skins', group: 'Picture', name: 'Surfaces', kind: 'pick', items: [['auto', 'With the quality'], ['0.5', 'Half size', 'A quarter of the graphics memory.'], ['1', 'Full size', 'About 180 megabytes of graphics memory in the largest battles.']], first: 'auto', note: 'How finely cloth, steel and stone are painted. It counts from the next start.' },
  { id: 'corners', group: 'Picture', name: 'Contact shadows', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'Off'], ['1', 'On']], first: 'auto', note: 'The soft dark where surfaces meet, and the small shadow under a foot or a strap.' },
  { id: 'mirror', group: 'Picture', name: 'Reflections', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'The place only'], ['1', 'The place and everyone in it']], first: 'auto', note: 'What water, wet ground and polished stone give back. Needs contact shadows.' },
  { id: 'blur', group: 'Picture', name: 'Motion blur', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'Off'], ['0.25', 'A little'], ['0.5', 'As in films']], first: 'auto', note: 'Mostly on what moves, such as a blade. Turning your head adds only a little.' },
  { id: 'focus', group: 'Picture', name: 'Soft far distance', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'Off'], ['0.6', 'Light'], ['1', 'Strong']], first: 'auto', note: 'Hills, towers and sky go a little out of focus behind the fight, as through a lens. The men always stay sharp.' },
  { id: 'air', group: 'Picture', name: 'Mist and drifting dust', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'Off'], ['1', 'On']], first: 'auto', note: 'Mist that lies in hollows and catches the sun, dust on the wind, and light round lamps and fires.' },
  { id: 'glow', group: 'Picture', name: 'Glow', kind: 'pick', items: [['auto', 'With the quality'], ['0', 'Off'], ['1', 'On']], first: 'auto', note: 'Light that spills from fire and bright steel, and shafts of sun past whatever stands before it.' },
  { id: 'sharp', group: 'Picture', name: 'Sharpness', kind: 'pick', items: [['0', 'Choose for me'], ['0.5', '50%'], ['0.67', '67%'], ['0.75', '75%'], ['1', '100%']], first: '0', note: 'The share of your screen’s own resolution the scene is drawn at. Lower is smoother. Words are always sharp.' },
  { id: 'cap', group: 'Picture', name: 'Frames per second, at most', kind: 'pick', items: [['0', 'As your screen'], ['30', '30'], ['40', '40'], ['60', '60'], ['120', '120']], first: '0', note: 'A lower limit keeps a laptop cool and a handheld running longer.' },
  { id: 'bright', group: 'Picture', name: 'Brightness', kind: 'range', min: 0.6, max: 1.6, step: 0.05, first: '1', note: 'Turn it until the first helmet can just be made out and the last is not washed out.' },
  { id: 'fov', group: 'Picture', name: 'Field of view', kind: 'range', min: -8, max: 20, step: 1, first: '0', note: 'Wider shows more of who is beside you. Narrower brings the man in front closer.' },
  { id: 'arrive', group: 'Picture', name: 'Opening view of each place', kind: 'check', first: '1', note: 'A few seconds to look round before a fight. Any key ends it.' },
  { id: 'shake', group: 'Picture', name: 'Camera shake', kind: 'range', min: 0, max: 1, step: 0.1, first: '1', note: 'Set it to nothing if it makes you ill.' },
  { id: 'flash', group: 'Picture', name: 'Lightning', kind: 'pick', items: [['1', 'Full'], ['0.3', 'Dim'], ['0', 'No flashes', 'Only the thunder.']], first: '1', note: 'How bright the sky goes in a storm. Turn it off if flashing light is bad for you.' },
  { id: 'fps', group: 'Picture', name: 'Show frames per second', kind: 'check', first: '0', note: 'A small number in the corner.' },
  { id: 'vol', group: 'Sound', name: 'Everything', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.8', note: 'All sound together.' },
  { id: 'fx', group: 'Sound', name: 'Blows, voices and places', kind: 'range', min: 0, max: 1, step: 0.05, first: '1', note: 'You can hear a man behind you before you see him.' },
  { id: 'tune', group: 'Sound', name: 'Music', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.6', note: 'It grows with the danger.' },
  { id: 'caps', group: 'Reading', name: 'Sounds in words', kind: 'check', first: '0', note: 'Writes down what can be heard and not seen: a man behind you, an arrow, a horn, and from which side.' },
  { id: 'size', group: 'Reading', name: 'Size of words', kind: 'pick', items: [['1', 'Normal'], ['1.15', 'Large'], ['1.32', 'Largest']], first: '1', note: 'Everywhere: menus, the book, and the fight.' },
  { id: 'mark', group: 'Reading', name: 'Colour of danger', kind: 'pick', items: [['#ff4326', 'Red'], ['#ffd23c', 'Yellow'], ['#4fb4ff', 'Blue'], ['#ff5cf0', 'Violet']], first: '#ff4326', note: 'For the marks that warn of a blow. They always have a pale rim, and their points show the way the blow will travel.' },
  { id: 'bold', group: 'Reading', name: 'Bold marks and dark backing', kind: 'check', first: '0', note: 'Thicker guard and danger marks, in colours that differ in brightness.' },
];
/** What belongs to this machine and its screen, not to the player: a story carried to a laptop must not bring the big computer's picture with it. */
export const HERE = new Set(['picture', 'auto', 'shade', 'crowd', 'skins', 'corners', 'mirror', 'blur', 'focus', 'air', 'glow', 'sharp', 'cap', 'bright', 'fps']);
/** One store made of two: what travels with the player, and what stays on this machine. */
export const divide = (player: Store, machine: Store): Store => ({ get: (k) => (HERE.has(k) ? machine : player).get(k), set: (k, v) => (HERE.has(k) ? machine : player).set(k, v) });
export interface Store { get(k: string): string | null; set(k: string, v: string): void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
/** Builds the page and applies each value, now and whenever it changes. `extra` adds what only the running game knows, such as the size a share of the screen comes to. */
export function buildSettings(box: HTMLElement, store: Store, apply: Record<string, (v: string) => void>, own: { desk: boolean; screens?: string[]; extra: (id: string, v: string) => string }) {
  const all = SETTINGS.filter((s) => own.desk || !s.desk), names = [...new Set(all.map((s) => s.group))], tabs = el('div', 'tabs'), list = el('div', 'sets'), about = el('aside', 'about'); tabs.setAttribute('role', 'tablist'); let tab = names[0]; about.id = 'setAbout';
  for (const s of all) if (s.id === 'screen' && s.kind === 'pick' && own.screens?.length) s.items = own.screens.map((t, i) => [String(i), t]);
  const now = (s: Setting) => { const v = store.get(s.id) ?? s.first; return s.kind === 'pick' && !s.items.some((i) => i[0] === v) ? s.first : s.kind === 'range' && !Number.isFinite(+v) ? s.first : v; };
  const text = (s: Setting, v: string) => (s.kind === 'check' ? (v === '1' ? 'On' : 'Off') : s.kind === 'pick' ? s.items.find((i) => i[0] === v)?.[1] ?? '' : s.id === 'fov' ? (+v > 0 ? `+${v}` : v) : `${Math.round(+v * 100)}%`);
  const tell = (s: Setting) => { const v = now(s), pick = s.kind === 'pick' ? s.items.find((i) => i[0] === v) : null; about.replaceChildren(...[el('h3', '', s.name), pick?.[2] ? el('p', 'now', pick[2]) : null, s.note ? el('p', '', s.note) : null, own.extra(s.id, v) ? el('p', '', own.extra(s.id, v)) : null, s.id === 'bright' ? lamps(+v) : null, s.id === 'mark' || s.id === 'bold' ? arcs() : null, v !== s.first ? el('p', 'was', `At first: ${text(s, s.first)}.`) : null].filter((e): e is HTMLElement => !!e)); };
  /** The mark itself, as it is drawn in a fight, on dark and on pale. */
  const arcs = (): HTMLElement => { const d = el('div', 'arcs'), p = toothed(-0.8, -0.6, 70, 0.6); d.setAttribute('aria-hidden', 'true'); d.innerHTML = ['#2b241d', '#c8b48c'].map((c) => `<svg viewBox="-77 -4 62 78" style="background:${c}"><path class="rim" d="${p}"/><path class="heart" d="${p}"/></svg>`).join(''); return d; };
  /** Three helmets, from nearly black to nearly white. */
  const lamps = (k: number) => { const d = el('div', 'lamps'); d.style.filter = `brightness(${k})`; for (const c of ['#0b0a09', '#4d463d', '#e9e2d4']) { const i = el('i'); i.style.background = c; d.append(i); } return d; };
  const row = (s: Setting) => {
    const e = el('div', 'set ' + (s.kind === 'pick' ? 'choice' : s.kind)), val = el('b'), fill = el('u'), track = el('span', 'track', fill), left = el('i', 'arr'), right = el('i', 'arr'); left.dataset.d = '-1'; right.dataset.d = '1'; e.tabIndex = 0; e.dataset.id = s.id; e.setAttribute('role', s.kind === 'check' ? 'switch' : 'slider'); e.setAttribute('aria-label', s.name); e.setAttribute('aria-describedby', 'setAbout');
    e.append(el('span', '', s.name), s.kind === 'range' ? el('span', 'ctl', track, val) : s.kind === 'check' ? el('span', 'ctl', val, el('i', 'dot')) : el('span', 'ctl', left, val, right));
    const draw = () => { const v = now(s); val.textContent = text(s, v); e.classList.toggle('changed', v !== s.first); if (s.kind === 'check') { e.setAttribute('aria-checked', String(v === '1')); e.classList.toggle('on', v === '1'); return; } e.setAttribute('aria-valuetext', text(s, v)); const [lo, hi, at] = s.kind === 'range' ? [s.min, s.max, +v] : [0, s.items.length - 1, s.items.findIndex((i) => i[0] === v)]; e.setAttribute('aria-valuemin', String(lo)); e.setAttribute('aria-valuemax', String(hi)); e.setAttribute('aria-valuenow', String(at)); fill.style.width = `${(100 * (at - lo)) / (hi - lo)}%`; left.classList.toggle('end', at <= lo); right.classList.toggle('end', at >= hi); };
    const put = (v: string) => { if (v === now(s)) return; store.set(s.id, v); apply[s.id]?.(v); draw(); tell(s); e.dispatchEvent(new Event('input', { bubbles: true })); };
    const step = (d: number, round = false) => { const v = now(s); if (s.kind === 'check') put(round ? (v === '1' ? '0' : '1') : d > 0 ? '1' : '0'); else if (s.kind === 'range') put(String(+Math.max(s.min, Math.min(s.max, +v + d * s.step)).toFixed(2))); else { const n = s.items.length, i = s.items.findIndex((q) => q[0] === v) + d; put(s.items[round ? (i + n) % n : Math.max(0, Math.min(n - 1, i))][0]); } };
    e.addEventListener('keydown', (k) => { const d = k.key === 'ArrowLeft' ? -1 : k.key === 'ArrowRight' ? 1 : 0; if (d) step(d); else if (k.key === 'Enter' || k.key === ' ') { if (s.kind !== 'range') step(1, true); } else if (k.key === 'ArrowUp' || k.key === 'ArrowDown') ((k.key === 'ArrowUp' ? e.previousElementSibling : e.nextElementSibling) as HTMLElement | null)?.focus(); else return; k.preventDefault(); k.stopPropagation(); });
    e.addEventListener('click', (k) => { const t = k.target as HTMLElement; if (t.dataset.d) step(+t.dataset.d); else if (s.kind !== 'range') step(1, true); });
    if (s.kind === 'range') { const at = (k: PointerEvent) => { const r = track.getBoundingClientRect(), u = Math.max(0, Math.min(1, (k.clientX - r.x) / r.width)); put(String(+(s.min + Math.round((u * (s.max - s.min)) / s.step) * s.step).toFixed(2))); }; track.addEventListener('pointerdown', (k) => { track.setPointerCapture(k.pointerId); at(k); }); track.addEventListener('pointermove', (k) => { if (track.hasPointerCapture(k.pointerId)) at(k); }); }
    for (const t of ['focus', 'pointerenter']) e.addEventListener(t, () => tell(s)); draw(); return e;
  };
  const draw = (focus = false) => {
    tabs.replaceChildren(...names.map((n) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === tab)); b.addEventListener('click', () => { tab = n; draw(true); }); return b; })); const mine = all.filter((s) => s.group === tab);
    const back = el('button', 'quiet', 'Put this page back as it was'); back.type = 'button'; back.addEventListener('click', () => { for (const s of mine) { store.set(s.id, s.first); apply[s.id]?.(s.first); } draw(); tell(mine[0]); });
    list.replaceChildren(...mine.map(row), back); tell(mine[0]); if (focus) tabs.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  };
  box.replaceChildren(tabs, el('div', 'spreadsets', list, about)); draw(); for (const s of all) apply[s.id]?.(now(s));
  /** Something outside this page changed a value. */ return () => draw();
}
/** The page of keys. Press a row, then the new key. */
export function buildKeys(box: HTMLElement, store: Store, input: Input) {
  let binds: Record<string, string> = {}; try { binds = JSON.parse(store.get('keys') ?? '{}'); } catch { /* start clean */ } input.rebind(binds); let wait: string | null = null;
  const draw = () => {
    box.replaceChildren(...ACTIONS.map(([k, t]) => { const b = el('button', 'key' + (wait === k ? ' wait' : ''), el('span', '', t), el('b', '', wait === k ? 'Press a key or button' : keyName(binds[k] ?? firstKey(k)))); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { wait = k; draw(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus(); }); return b; }), (() => { const b = el('button', 'quiet', 'Put every key back'); b.type = 'button'; b.addEventListener('click', () => { binds = {}; save(); }); return b; })());
  };
  const save = () => { store.set('keys', JSON.stringify(binds)); input.rebind(binds); draw(); };
  addEventListener('keydown', (e) => {
    if (!wait || input.active) return; e.preventDefault(); e.stopImmediatePropagation(); const k = wait; wait = null; if (e.code === 'Escape') { draw(); return; } take(k, e.code);
  }, true);
  addEventListener('mousedown', (e) => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); const no = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', no, true); addEventListener('mouseup', () => setTimeout(() => removeEventListener('click', no, true), 50), { once: true }); const k = wait; wait = null; take(k, `Mouse${e.button}`); }, true);
  const take = (k: string, code: string) => { const now = (q: string) => binds[q] ?? firstKey(q), was = now(k), other = ACTIONS.find(([q]) => q !== k && now(q) === code)?.[0]; binds[k] = code; if (other) binds[other] = was; for (const q of Object.keys(binds)) if (binds[q] === firstKey(q)) delete binds[q]; save(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus();
  }; draw(); return draw;
}

/** The same for a gamepad: choose a line, then press the button that shall do it. */
export function buildPad(box: HTMLElement, store: Store, input: Input) {
  const p = input.pad; try { Object.assign(p.at, JSON.parse(store.get('padkeys') ?? '{}')); } catch { /* start clean */ } let wait: string | null = null;
  const save = () => { store.set('padkeys', JSON.stringify(p.at)); draw(); };
  const draw = (at?: string) => {
    box.replaceChildren(...PAD_ACTIONS.map(([k, t]) => { const b = el('button', 'key' + (wait === k ? ' wait' : ''), el('span', '', t), el('b', '', wait === k ? 'Press a button' : p.at[k] === undefined ? '' : buttonName(p.at[k], p.make))); if (wait !== k && p.at[k] !== undefined) { const i = el('i', 'sign'); i.innerHTML = buttonIcon(p.at[k], p.make); i.setAttribute('aria-hidden', 'true'); b.lastElementChild!.append(i); } b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { if (!p.plugged) { box.querySelector('.none')!.textContent = 'No gamepad found. Plug one in and press any button on it.'; return; } wait = k; p.ask = (n) => { const was = p.at[k], other = Object.keys(p.at).find((q) => q !== k && p.at[q] === n); p.at[k] = n; if (other) p.at[other] = was; wait = null; save(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus(); }; draw(k); }); return b; }), el('p', 'none', 'Hold the button for orders, and up looks out through the helmet, down frees the camera, and the left stick leans.'), (() => { const b = el('button', 'quiet', 'Put every button back'); b.type = 'button'; b.addEventListener('click', () => { Object.assign(p.at, PAD_FIRST); save(); }); return b; })()); if (at) box.querySelector<HTMLElement>(`[data-k=${at}]`)?.focus();
  }; draw(); return draw;
}
