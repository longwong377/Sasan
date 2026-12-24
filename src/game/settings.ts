// Everything a player may change, in one list, and the page that shows it.
import { ACTIONS, keyName, type Input } from './input';

type Kind = { kind: 'range'; min: number; max: number; step: number } | { kind: 'check' } | { kind: 'pick'; items: [string, string][] };
export type Setting = Kind & { id: string; group: string; name: string; first: string; note?: string };
export const SETTINGS: Setting[] = [
  { id: 'foeskill', group: 'The fight', name: 'Your foes', kind: 'pick', items: [['0', 'Gentle'], ['1', 'Fair'], ['2', 'Merciless']], first: '1' },
  { id: 'tell', group: 'The fight', name: 'Show where a blow is coming from', kind: 'check', first: '1' },
  { id: 'helped', group: 'The fight', name: 'Guard finds the side by itself', kind: 'check', first: '0', note: 'You still have to raise it in time.' },
  { id: 'sticky', group: 'The fight', name: 'Click once to hold, again to let go', kind: 'check', first: '0', note: 'For swings and guards, so no button has to be held down.' },
  { id: 'slow', group: 'The fight', name: 'Slow motion on decisive blows', kind: 'check', first: '1' },
  { id: 'gore', group: 'The fight', name: 'Blood and severed limbs', kind: 'check', first: '1' },
  { id: 'sens', group: 'Mouse and pad', name: 'Turning speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1, first: '1' },
  { id: 'invert', group: 'Mouse and pad', name: 'Invert up and down', kind: 'check', first: '0' },
  { id: 'rumble', group: 'Mouse and pad', name: 'Gamepad rumble', kind: 'check', first: '1' },
  { id: 'picture', group: 'Picture', name: 'Quality', kind: 'pick', items: [['auto', 'Choose for me'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], first: 'auto' },
  { id: 'sharp', group: 'Picture', name: 'Sharpness', kind: 'pick', items: [['0', 'Choose for me'], ['0.5', '50%'], ['0.67', '67%'], ['0.75', '75%'], ['1', '100%']], first: '0', note: 'Share of your screen’s own resolution. Lower is smoother.' },
  { id: 'cap', group: 'Picture', name: 'Frames per second, at most', kind: 'pick', items: [['0', 'As your screen'], ['30', '30'], ['40', '40'], ['60', '60'], ['120', '120']], first: '0' },
  { id: 'bright', group: 'Picture', name: 'Brightness', kind: 'range', min: 0.6, max: 1.6, step: 0.05, first: '1' },
  { id: 'fov', group: 'Picture', name: 'Field of view', kind: 'range', min: -8, max: 20, step: 1, first: '0' },
  { id: 'shake', group: 'Picture', name: 'Camera shake', kind: 'range', min: 0, max: 1, step: 0.1, first: '1' },
  { id: 'fps', group: 'Picture', name: 'Show frames per second', kind: 'check', first: '0' },
  { id: 'vol', group: 'Sound', name: 'Everything', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.8' },
  { id: 'tune', group: 'Sound', name: 'Music', kind: 'range', min: 0, max: 1, step: 0.05, first: '0.6' },
  { id: 'size', group: 'Reading', name: 'Size of words', kind: 'pick', items: [['1', 'Normal'], ['1.15', 'Large'], ['1.32', 'Largest']], first: '1' },
  { id: 'bold', group: 'Reading', name: 'Bold marks and dark backing', kind: 'check', first: '0', note: 'Thicker guard and danger marks, in colours that differ in brightness.' },
];
export interface Store { get(k: string): string | null; set(k: string, v: string): void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
/** Builds the page and applies each value, now and whenever it changes. */
export function buildSettings(box: HTMLElement, store: Store, apply: Record<string, (v: string) => void>) {
  const groups = new Map<string, HTMLElement>(); for (const s of SETTINGS) {
    let g = groups.get(s.group); if (!g) { g = el('section', 'group', el('h3', '', s.group)); groups.set(s.group, g); box.append(g); } let e: HTMLInputElement | HTMLSelectElement; const was = store.get(s.id) ?? s.first;
    if (s.kind === 'pick') { e = el('select', '', ...s.items.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); e.value = was; if (e.selectedIndex < 0) e.value = s.first; } else { e = el('input'); if (s.kind === 'check') { e.type = 'checkbox'; e.checked = was === '1'; } else { e.type = 'range'; e.min = String(s.min); e.max = String(s.max); e.step = String(s.step); e.value = was; } }
    e.id = 'set-' + s.id; const read = () => (e instanceof HTMLInputElement && e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value); e.addEventListener('input', () => { store.set(s.id, read()); apply[s.id]?.(read()); }); const l = el('label', s.kind === 'check' ? 'check' : '', ...(s.kind === 'check' ? [e, el('span', '', s.name)] : [el('span', '', s.name), e])); g.append(l); if (s.note) { const n = el('small', '', s.note); n.id = `note-${s.id}`; e.setAttribute('aria-describedby', n.id); g.append(n); } apply[s.id]?.(read());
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
    if (!wait || input.active) return; e.preventDefault(); e.stopImmediatePropagation(); const k = wait; wait = null; if (e.code === 'Escape') { draw(); return; } const now = (q: string) => binds[q] ?? q, was = now(k), other = ACTIONS.find(([q]) => q !== k && now(q) === e.code)?.[0]; binds[k] = e.code; if (other) binds[other] = was; for (const q of Object.keys(binds)) if (binds[q] === q) delete binds[q]; save(); box.querySelector<HTMLElement>(`[data-k=${k}]`)?.focus();
  }, true); draw(); return draw;
}
