// Everything a player may change, in one list, and the page that shows it.
import { ACTIONS, keyName, type Input } from './input';
import { BUTTONS, PAD_ACTIONS, PAD_FIRST } from './pad';

type Kind = { kind: 'range'; min: number; max: number; step: number } | { kind: 'check' } | { kind: 'pick'; items: [string, string][] };
export type Setting = Kind & { id: string; group: string; name: string; first: string; note?: string };
export const SETTINGS: Setting[] = [
  { id: 'foeskill', group: 'The fight', name: 'Your foes', kind: 'pick', items: [['0', 'Gentle'], ['1', 'Fair'], ['2', 'Merciless']], first: '1' },
  { id: 'tell', group: 'The fight', name: 'Show where a blow is coming from', kind: 'check', first: '1' },
  { id: 'helped', group: 'The fight', name: 'Guard finds the side by itself', kind: 'check', first: '0', note: 'You still have to raise it in time.' },
  { id: 'sticky', group: 'The fight', name: 'Click once to hold, again to let go', kind: 'check', first: '0', note: 'For swings and guards, so no button has to be held down.' },
  { id: 'words', group: 'The fight', name: 'Words while you fight', kind: 'pick', items: [['0', 'None'], ['1', 'What decides it'], ['2', 'Every blow']], first: '1' },
  { id: 'slow', group: 'The fight', name: 'Slow motion on decisive blows', kind: 'check', first: '1' },
  { id: 'gore', group: 'The fight', name: 'Blood and severed limbs', kind: 'check', first: '1' },
  { id: 'sens', group: 'Mouse and pad', name: 'Mouse turning speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1, first: '1' },
  { id: 'swapped', group: 'Mouse and pad', name: 'Swap the left and right buttons', kind: 'check', first: '0' },
  { id: 'invert', group: 'Mouse and pad', name: 'Invert up and down', kind: 'check', first: '0' },
  { id: 'look', group: 'Mouse and pad', name: 'Stick turning speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1, first: '1' },
  { id: 'slack', group: 'Mouse and pad', name: 'Stick dead zone', kind: 'range', min: 0.05, max: 0.4, step: 0.01, first: '0.16', note: 'Raise it if you drift when nobody touches the pad.' },
  { id: 'rumble', group: 'Mouse and pad', name: 'Gamepad rumble', kind: 'check', first: '1' },
  { id: 'picture', group: 'Picture', name: 'Quality', kind: 'pick', items: [['auto', 'Choose for me'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], first: 'auto' },
  { id: 'sharp', group: 'Picture', name: 'Sharpness', kind: 'pick', items: [['0', 'Choose for me'], ['0.5', '50%'], ['0.67', '67%'], ['0.75', '75%'], ['1', '100%']], first: '0', note: 'Share of your screen’s own resolution. Lower is smoother.' },
  { id: 'cap', group: 'Picture', name: 'Frames per second, at most', kind: 'pick', items: [['0', 'As your screen'], ['30', '30'], ['40', '40'], ['60', '60'], ['120', '120']], first: '0' },
  { id: 'bright', group: 'Picture', name: 'Brightness', kind: 'range', min: 0.6, max: 1.6, step: 0.05, first: '1' },
  { id: 'fov', group: 'Picture', name: 'Field of view', kind: 'range', min: -8, max: 20, step: 1, first: '0' },
  { id: 'shake', group: 'Picture', name: 'Camera shake', kind: 'range', min: 0, max: 1, step: 0.1, first: '1' },
  { id: 'fps', group: 'Picture', name: 'Show frames per second', kind: 'check', first: '0' },
  { id: 'vol', group: 'Sound', name: 'Everything', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.8' },
  { id: 'fx', group: 'Sound', name: 'Blows, voices and places', kind: 'range', min: 0, max: 1, step: 0.05, first: '1' },
  { id: 'tune', group: 'Sound', name: 'Music', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.6' },
  { id: 'size', group: 'Reading', name: 'Size of words', kind: 'pick', items: [['1', 'Normal'], ['1.15', 'Large'], ['1.32', 'Largest']], first: '1' },
  { id: 'mark', group: 'Reading', name: 'Colour of danger', kind: 'pick', items: [['#e2694f', 'Red'], ['#ffd23c', 'Yellow'], ['#4fb4ff', 'Blue'], ['#ff5cf0', 'Violet']], first: '#e2694f', note: 'For the marks that warn of a blow.' },
  { id: 'bold', group: 'Reading', name: 'Bold marks and dark backing', kind: 'check', first: '0', note: 'Thicker guard and danger marks, in colours that differ in brightness.' },
];
/** A number a person can read beside the slider. */
const shown = (s: Setting, v: string) => (s.kind !== 'range' ? '' : s.id === 'fov' ? (+v > 0 ? `+${v}` : v) : `${Math.round(+v * 100)}%`);
export interface Store { get(k: string): string | null; set(k: string, v: string): void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
/** Builds the page and applies each value, now and whenever it changes. */
export function buildSettings(box: HTMLElement, store: Store, apply: Record<string, (v: string) => void>) {
  const groups = new Map<string, HTMLElement>(); for (const s of SETTINGS) {
    let g = groups.get(s.group); if (!g) { g = el('section', 'group', el('h3', '', s.group)); groups.set(s.group, g); box.append(g); } let e: HTMLInputElement | HTMLSelectElement; const was = store.get(s.id) ?? s.first;
    if (s.kind === 'pick') { e = el('select', '', ...s.items.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); e.value = was; if (e.selectedIndex < 0) e.value = s.first; } else { e = el('input'); if (s.kind === 'check') { e.type = 'checkbox'; e.checked = was === '1'; } else { e.type = 'range'; e.min = String(s.min); e.max = String(s.max); e.step = String(s.step); e.value = was; } }
    e.id = 'set-' + s.id; const read = () => (e instanceof HTMLInputElement && e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value); const out = el('output', '', shown(s, was)); e.addEventListener('input', () => { store.set(s.id, read()); apply[s.id]?.(read()); out.textContent = shown(s, read()); }); const l = el('label', s.kind === 'check' ? 'check' : '', ...(s.kind === 'check' ? [e, el('span', '', s.name)] : s.kind === 'range' ? [el('span', '', s.name), el('span', 'slide', e, out)] : [el('span', '', s.name), e])); g.append(l); if (s.note) { const n = el('small', '', s.note); n.id = `note-${s.id}`; e.setAttribute('aria-describedby', n.id); g.append(n); } apply[s.id]?.(read());
  }
}
/** The page of keys. Press a row, then the new key. */
export function buildKeys(box: HTMLElement, store: Store, input: Input) {
  let binds: Record<string, string> = {}; try { binds = JSON.parse(store.get('keys') ?? '{}'); } catch { /* start clean */ } input.rebind(binds); let wait: string | null = null;
  const draw = () => {
    box.replaceChildren(...ACTIONS.map(([k, t]) => { const b = el('button', 'key' + (wait === k ? ' wait' : ''), el('span', '', t), el('b', '', wait === k ? 'Press a key' : keyName(binds[k] ?? k))); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { wait = k; draw(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus(); }); return b; }), (() => { const b = el('button', 'quiet', 'Put every key back'); b.type = 'button'; b.addEventListener('click', () => { binds = {}; save(); }); return b; })());
  };
  const save = () => { store.set('keys', JSON.stringify(binds)); input.rebind(binds); draw(); };
  addEventListener('keydown', (e) => {
    if (!wait || input.active) return; e.preventDefault(); e.stopImmediatePropagation(); const k = wait; wait = null; if (e.code === 'Escape') { draw(); return; } take(k, e.code);
  }, true);
  addEventListener('mousedown', (e) => { if (!wait || e.button < 3) return; e.preventDefault(); const k = wait; wait = null; take(k, `Mouse${e.button}`); }, true);
  const take = (k: string, code: string) => { const now = (q: string) => binds[q] ?? q, was = now(k), other = ACTIONS.find(([q]) => q !== k && now(q) === code)?.[0]; binds[k] = code; if (other) binds[other] = was; for (const q of Object.keys(binds)) if (binds[q] === q) delete binds[q]; save(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus();
  }; draw(); return draw;
}

/** The same for a gamepad: choose a line, then press the button that shall do it. */
export function buildPad(box: HTMLElement, store: Store, input: Input) {
  const p = input.pad; try { Object.assign(p.at, JSON.parse(store.get('padkeys') ?? '{}')); } catch { /* start clean */ } let wait: string | null = null;
  const save = () => { store.set('padkeys', JSON.stringify(p.at)); draw(); };
  const draw = (at?: string) => {
    box.replaceChildren(...PAD_ACTIONS.map(([k, t]) => { const b = el('button', 'key' + (wait === k ? ' wait' : ''), el('span', '', t), el('b', '', wait === k ? 'Press a button' : BUTTONS[p.at[k]] ?? '')); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { if (!p.plugged) { box.querySelector('.none')!.textContent = 'No gamepad found. Plug one in and press any button on it.'; return; } wait = k; p.ask = (n) => { const was = p.at[k], other = Object.keys(p.at).find((q) => q !== k && p.at[q] === n); p.at[k] = n; if (other) p.at[other] = was; wait = null; save(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus(); }; draw(k); }); return b; }), el('p', 'none', ''), (() => { const b = el('button', 'quiet', 'Put every button back'); b.type = 'button'; b.addEventListener('click', () => { Object.assign(p.at, PAD_FIRST); save(); }); return b; })()); if (at) box.querySelector<HTMLElement>(`[data-k=${at}]`)?.focus();
  }; draw(); return draw;
}
