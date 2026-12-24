// The pages between fights: the road, the spoils, the dream, and the family that pays for it.
import { arms, ARMOUR_NAMES, boon, dream, HOUSE, meetings, opponents, rise, ROAD, take, WEAPON_NAMES, type Meeting, type Opponent, type Run } from './run';
import type { PartName } from '../sim/rig';
import { WEAPONS, weaponStats } from '../sim/weapons';
import { cap, PART_WORDS, type Line } from './words';
import { row } from './hud';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const art = (id: string, alt = '') => { const i = el('img'); i.src = `assets/d_${id}.webp`; i.alt = alt; i.decoding = 'async'; return i; };
export interface Told { won: boolean; title: string; text: string; lines: Line[] }
export interface House { runs: number; crowns: number; best: number; gone: { name: string; how: string; by: string; stop: number }[] }
export interface Hooks { face(m: Meeting, foes: Opponent[]): void; changed(r: Run): void; again(weapon: string, cycle: number): void; close(): void; page(): void }

const wound = (w: number) => (w > 0.55 ? 'badly hurt' : w > 0.25 ? 'hurt' : 'sore');
export class Book {
  open = false; private told: Told | null = null; private pick = '';
  constructor(private box: HTMLElement, private hooks: Hooks) {
    addEventListener('keydown', (e) => { if (!this.open || e.repeat || e.ctrlKey || e.metaKey) return; const n = Number(e.key); if (n >= 1 && n <= 9) this.box.querySelectorAll<HTMLButtonElement>('button.card')[n - 1]?.click(); else if (e.key === 'Escape') this.hooks.close(); });
  }
  hide() { this.open = false; this.box.hidden = true; this.told = null; }
  show(r: Run, told: Told | null = this.told) {
    this.told = told; this.open = true; this.box.hidden = false; const page = el('article', 'page'); page.append(this.map(r)); if (told) page.append(this.after(told));
    page.append(...{ road: () => this.road(r), spoils: () => this.spoils(r), dream: () => this.dream(r), heir: () => this.heir(r), crowned: () => this.crowned(r), ended: () => this.ended(r) }[r.stage]());
    const back = el('button', 'plain', 'Close the book'); back.addEventListener('click', () => this.hooks.close()); if (r.stage !== 'crowned' && r.stage !== 'ended') page.append(el('footer', '', el('span', '', r.stage === 'road' ? `House of ${HOUSE}. ${r.heirs ? `${r.heirs} more ${r.heirs > 1 ? 'heirs' : 'heir'} after you` : 'You are the last'}.` : ''), back));
    this.box.replaceChildren(page); this.box.scrollTop = 0; this.hooks.page();
    // Not at once, or the key that ended the bout would also turn the page.
    setTimeout(() => { if (this.open && page.isConnected && !page.contains(document.activeElement)) page.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, 200);
  }
  private did(r: Run) { this.told = null; this.hooks.changed(r); this.show(r, null); }
  private map(r: Run) {
    const m = el('div', 'map', art('road')); ROAD.forEach((s, i) => { const d = el('i', i < r.stop || r.stage === 'crowned' ? 'past' : i === r.stop ? 'here' : ''); d.style.left = `${7.5 + i * 14.17}%`; d.title = s.where; m.append(d); }); return m;
  }
  private head(t: string, p: string) { const h = el('h2', '', t); h.tabIndex = -1; return el('header', '', h, el('p', '', p)); }
  private card(cls: string, act: () => void, ...kids: (Node | string)[]) { const b = el('button', 'card ' + cls, ...kids); b.type = 'button'; b.addEventListener('click', act); return b; }
  private after(t: Told) { const ol = el('ol', '', ...t.lines.map(row)); return el('section', 'told ' + (t.won ? 'won' : 'lost'), el('div', '', el('h3', '', t.title), el('p', '', t.text)), ol); }
  /** What he is, has, and suffers. */
  private self(r: Run) {
    const h = r.hero, a = arms(r), dl = el('dl'), add = (k: string, v: string) => dl.append(el('dt', '', k), el('dd', '', v));
    add('In hand', cap(WEAPON_NAMES[a.weapon]) + (h.heirloom ? `, ${h.heirloom}’s` : '')); if (h.shield) add('Shield', cap(WEAPON_NAMES[h.shield])); if (a.spare.length) add('At the belt', a.spare.map((w) => cap(WEAPON_NAMES[w])).join(', '));
    const worn = h.harness.filter((p) => ARMOUR_NAMES[p]).map((p) => ARMOUR_NAMES[p][0].toLowerCase()); add('Armour', cap(['helmet', worn.includes('mail coat') ? '' : 'padded coat', ...worn].filter(Boolean).join(', ')));
    const hurts = (Object.entries(h.hurt) as [PartName, number][]).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([p, w]) => `${PART_WORDS[p]} ${wound(w)}`); if (h.blood < 0.9) hurts.push(h.blood < 0.7 ? 'weak from lost blood' : 'a little pale'); add('Wounds', hurts.length ? cap(hurts.join(', ')) : 'None');
    if (r.sworn) add('Beside you', `${r.sworn.name}, whose life you spared. He will stand with you once, against more than one man.`);
    const own = el('div', 'gifts', ...Object.entries(h.boons).filter(([, n]) => n > 0).map(([id, n]) => { const b = boon(id), f = el('figure', '', art(id), el('figcaption', '', b.name + (n > 1 ? ` ${'I'.repeat(n)}` : ''))); f.title = b.effect(n); return f; }));
    return el('aside', 'self', el('h3', '', h.name), el('p', '', `${cap(h.kin)} of the House of ${HOUSE}`), dl, own);
  }
  private road(r: Run) {
    const s = ROAD[r.stop], list = el('div', 'cards ' + (meetings(r).length > 2 ? 'three' : 'two'), ...meetings(r).map((m) => {
      const foes = opponents(r, m), f = foes[0]; return this.card('foe' + (m.grudge ? ' grudge' : ''), () => this.hooks.face(m, foes), el('span', 'faces', ...foes.map((o) => art('f_' + o.id))), el('b', '', m.title), el('em', '', m.grudge ? `He killed ${r.grudge!.from}, and carries his ${WEAPON_NAMES[r.grudge!.weapon]}` : foes.length > 1 ? foes.map((o) => cap(o.title)).join(', ') : f.name === m.title || f.title === m.title || f.id === 'captain' ? cap(f.title) : `${f.name}, ${f.title}`), el('q', '', m.says), el('span', 'about', foes.length > 1 ? `${foes.length === 2 ? 'Two' : 'Three'} men at once.${r.sworn && m.company ? ` ${r.sworn.name} stands with you.` : ' Keep them in line, one behind the other.'}` : f.about));
    }));
    // Before the first step he may still change his mind about what hangs on the wall.
    const fresh = r.stop === 0 && !r.gone.length && !r.draw && !this.told, first = fresh ? [el('h3', 'ask', 'What do you take down from the wall?'), el('div', 'row arms', ...weaponPicks(r.hero.weapon, (w) => { r.hero.weapon = w; r.hero.spare = w === 'spear' ? ['sasanian-sword'] : []; this.hooks.changed(r); this.show(r); this.box.querySelector<HTMLInputElement>(`input[value=${w}]`)?.focus(); })), el('h3', 'ask', 'Who do you meet?')] : [];
    return [this.head(s.where, s.text), ...first, el('div', 'body', el('div', '', list), this.self(r))];
  }
  private spoils(r: Run) { return [this.head('What the fight left', 'Take one thing. The night will half close your wounds. Only a proper rest closes them.'), el('div', 'body', el('div', 'cards two', ...r.spoils.map((s) => this.card('spoil ' + s.kind, () => { take(r, s.id); this.did(r); }, el('b', '', s.title), el('span', 'about', s.text)))), this.self(r))]; }
  private dream(r: Run) { return [this.head('You sleep, and the old kings come', 'Choose who walks with you.'), el('div', 'cards dreams', ...r.dreams.map((id) => { const b = boon(id), n = (r.hero.boons[id] ?? 0) + 1; return this.card('dream' + (b.dark ? ' dark' : ''), () => { dream(r, id); this.did(r); }, art(id, b.name), el('b', '', b.name + (n > 1 ? ` ${'I'.repeat(n)}` : '')), el('em', '', b.tale), el('span', 'about', b.effect(n))); }))]; }
  private heir(r: Run) {
    const last = r.gone[r.gone.length - 1], kin = ['second son', 'brother’s son', 'youngest son'][r.gone.length - 1] ?? 'last son', weapons = el('div', 'row'); this.pick ||= 'sasanian-sword';
    if (!last.alive) weapons.append(...weaponPicks(this.pick, (w) => (this.pick = w)));
    const go = (keep: string | null) => { rise(r, keep, this.pick); this.did(r); }, gifts = r.dreams.length ? r.dreams.map((id) => this.card('dream small', () => go(id), art(id, boon(id).name), el('b', '', boon(id).name), el('span', 'about', boon(id).effect(last.alive ? r.hero.boons[id] : 1)))) : [this.card('spoil', () => go(null), el('b', '', 'Take up the road'), el('span', 'about', 'There is nothing to inherit but the quarrel.'))];
    return [this.head(last.alive ? `${last.name} goes home` : `${last.name} is dead`, last.alive ? `He ${last.how}. The ${kin} takes his horse, his harness and his weapon, and rides on.` : `The ${kin} opens the chest at home. ${r.grudge ? `${r.grudge.name} has the ${WEAPON_NAMES[r.grudge.weapon]}, and is said to be boasting of it.` : ''}`),
      ...(last.alive ? [] : [el('h3', 'ask', 'What does he carry?'), weapons]), el('h3', 'ask', r.dreams.length ? `Which of ${last.name}’s dreams does he keep?` : 'He sets out'), el('div', 'cards ' + (r.dreams.length ? 'dreams' : 'two'), ...gifts)];
  }
  private crowned(r: Run) {
    return [this.head('The throne is empty', 'It stands under the greatest vault in the world, and there is no one left to stop you sitting on it.'), el('div', 'ending', el('p', '', `${r.hero.name} of the House of ${HOUSE} looks at it for a while. Nobody agrees how many people have sat there in the last four years. He has met some of the men who ended them.`),
      el('p', '', 'At Istakhr there is a boy named Yazdgerd, a grandson of the old king, hidden in a house of fire by people who want him to live. You send for him. He will be the last King of Kings.'), el('p', '', r.gone.length ? `It cost the family ${r.gone.map((g) => g.name).join(' and ')}.` : 'Nobody of your house died for it. That will be remembered longer than the rest.')),
      el('div', 'cards two', this.card('spoil', () => this.hooks.again(r.hero.weapon, r.cycle + 1), el('b', '', 'Ride again, against harder men'), el('span', 'about', `The next generation. ${r.cycle ? 'Every foe is stronger still.' : 'Novices become swordsmen, and all of them hit harder.'}`)), this.card('spoil', () => this.hooks.close(), el('b', '', 'Close the book'), el('span', 'about', 'The house is safe for now.')))];
  }
  private ended(r: Run) {
    return [this.head(`The House of ${HOUSE} is ended`, 'There is no one left to open the gate.'), el('ul', 'roll', ...r.gone.map((g) => el('li', '', el('b', '', g.name), el('span', '', `${cap(g.kin)}. ${ROAD[g.stop].where}. ${g.alive ? cap(g.how) : `${cap(g.how || 'fell')}${g.by ? `, by the hand of ${g.by}` : ''}`}.`)))),
      el('div', 'cards two', this.card('spoil', () => this.hooks.again('sasanian-sword', r.cycle), el('b', '', 'Another branch of the family'), el('span', 'about', 'Start the road again from the yard.')), this.card('spoil', () => this.hooks.close(), el('b', '', 'Close the book'), el('span', 'about', 'Enough for one night.')))];
  }
}
export const WEAPON_PICKS: [string, string, string][] = [['sasanian-sword', 'Long sword', 'Cuts and thrusts'], ['mace', 'Iron mace', 'Breaks what armour hides'], ['axe', 'Axe', 'Bites deep'], ['spear', 'Javelin', 'Stab, or throw'], ['bow', 'Bow', 'Horn and sinew, with a sword at the belt']];
export function weaponPicks(first: string, on: (w: string) => void) {
  return WEAPON_PICKS.map(([v, t, d]) => { const i = el('input'); i.type = 'radio'; i.name = 'carry'; i.value = v; i.checked = v === first; i.addEventListener('change', () => on(v)); return el('label', 'pick', i, el('span', '', el('b', '', t), `${d}. ${weaponStats(WEAPONS[v]).mass.toFixed(1)} kg`)); });
}
