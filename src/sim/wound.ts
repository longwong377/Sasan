// Turns what a blow did inside a body into what the man can no longer do.
import type { Vector3 } from 'three';
import { PARTS, type PartName } from './rig';
import type { Crush, Slice } from './strike';
import type { Fighter } from './fighter';
import type { HitKind, Severity } from './types';

export interface Outcome {
  /** 1 or more ends a limb's use, or the fight. */
  harm: number; severity: Severity;
  /** Death or collapse this blow caused at once. */
  fatal: string | null; collapse: string | null;
  /** Plain words for what was hit, most serious first. */
  notes: string[];
  spill: boolean; broke: string | null;
}
const cm2 = (a = 0) => a * 1e4;

/** An edge or a point got in. `sever` says the part is about to come off along the cut. */
export function wound(vic: Fighter, part: PartName, s: Slice, kind: HitKind, sever: boolean, chunk: number): Outcome {
  const v = vic.vit, o = s.organs, notes: string[] = [], y = s.at.y + PARTS[part].pos[1], stab = kind === 'thrust', limb = part !== 'head' && part !== 'chest' && part !== 'pelvis', live = !vic.safe && chunk === 0;
  let harm = 0, fatal: string | null = null, collapse: string | null = null, spill = false, broke: string | null = null;
  const right = s.at.x > 0, bleed = (rate: number, clot: number, artery = false) => { if (live) v.leak({ part, chunk, at: s.at.clone(), dir: s.d.clone().negate(), rate, clot, artery }); };
  // Any opening bleeds with its size; most of it clots.
  const area = cm2(s.flesh);
  bleed(area * (stab ? 0.0012 : 0.0006), 45);

  if (limb) {
    const f = s.fleshAll ? s.flesh / s.fleshAll : 0, b = s.boneAll ? s.bone / s.boneAll : 0, leg = /thigh|shin|foot/.test(part), upper = /upper|thigh/.test(part);
    harm = stab ? Math.min(0.7, s.depth * 4.5) : 1.15 * f + (b > 0.55 ? 0.7 : 0.3 * b);
    if (b > 0.55 && !stab) { broke = /upper/.test(part) ? 'arm bone' : /fore/.test(part) ? 'forearm bones' : /thigh/.test(part) ? 'thigh bone' : 'shin bone'; notes.push(`cut through the ${broke}`); }
    if (cm2(o.artery) > 0.25 || (leg && upper && f > 0.42)) { bleed(leg ? (upper ? 0.13 : 0.04) : upper ? 0.06 : 0.03, 300, true); notes.push('opened an artery'); harm += 0.15; }
    if (sever) { harm = Math.max(harm, 1.3); if (leg && upper) collapse = 'lost a leg'; }
  } else if (part === 'head') {
    if (cm2(o.brain) > 1) { harm = 2; fatal = 'the skull was split'; notes.push('split the skull'); if (live) v.brain = 0; }
    if (cm2(o.cord) > 0.6 && y < 1.6) { harm = 2; fatal ??= 'the neck was cut through'; notes.push('cut the spine'); }
    if (cm2(o.artery) > 0.3) { bleed(0.42, 900, true); harm = Math.max(harm, 1.4); notes.push('opened the great vessel of the neck'); }
    if (cm2(o.windpipe) > 0.6) { if (live) v.windpipe = Math.max(0, v.windpipe - cm2(o.windpipe) / 2.2); harm = Math.max(harm, 1.05); notes.push('cut the windpipe'); }
    if (cm2(o.eye) > 0.15) { if (live) v.eyes[right ? 1 : 0] = 0; harm = Math.max(harm, 0.5); notes.push('put out an eye'); }
    if (o.tongue) notes.push('laid the mouth open');
    harm = Math.max(harm, 0.25 * s.bone * 1e4 * 0.35 + area / 60);
    if (s.bone > 0 && !fatal) notes.push(y > 1.6 ? 'bit into the skull' : 'bit into the jaw');
  } else {
    if (cm2(o.heart) > 0.8) { if (live) { v.heart = 0; } bleed(0.5, 900, true); harm = 2; notes.push('pierced the heart'); }
    if (cm2(o.cord) > 0.5) { if (y > 1.2) fatal = 'the spine was cut'; else collapse = 'the spine was cut'; if (live) v.spine = 0; harm = 1.6; notes.push('cut the spine'); }
    if (cm2(o.artery) > 0.4) { bleed(0.5, 900, true); harm = Math.max(harm, 1.5); notes.push('opened a great vessel'); }
    const lung = cm2(o.lung); if (lung > 1) { const side = right ? 1 : 0; if (live) v.lungs[side] = Math.max(0, v.lungs[side] - lung / (stab ? 14 : 30)); bleed(0.012 + lung * 0.0009, 200); harm = Math.max(harm, 0.45 + lung / 60); notes.push('pierced a lung'); }
    const soft = cm2((o.liver ?? 0) + (o.spleen ?? 0) + (o.kidney ?? 0)); if (soft > 1) { bleed(0.02 + soft * 0.0016, 400); harm = Math.max(harm, 0.6 + soft / 60); notes.push(o.liver ? 'cut the liver' : o.spleen ? 'cut the spleen' : 'cut a kidney'); }
    const gut = cm2((o.stomach ?? 0) + (o.bowel ?? 0) + (o.colon ?? 0));
    if (gut > 1) { harm = Math.max(harm, 0.4 + gut / 90); bleed(0.006 + gut * 0.0002, 200); notes.push('opened the belly'); if (!stab && s.half > 0.045 && gut > 5) { spill = !v.spilled; if (live) v.spilled = true; harm = Math.max(harm, 1.1); } }
    harm = Math.max(harm, area / 260 + s.depth * 1.6, cm2(s.bone) * 0.035);
    if (s.bone > 1e-4 && y > 1.1) notes.push('cut into the ribs');
    if (sever) { fatal = 'cut in two'; harm = 3; }
  }
  if (!notes.length) notes.push(s.depth > 0.03 ? 'cut deep' : 'cut the flesh');
  return finish(vic, part, harm, fatal, collapse, notes, spill, broke, live, limb, 0.42);
}

/** A mace, a pommel, a boot, or whatever came through the armour. */
export function bruise(vic: Fighter, part: PartName, c: Crush, at: Vector3, chunk: number): Outcome {
  const v = vic.vit, live = !vic.safe && chunk === 0, notes: string[] = [], limb = part !== 'head' && part !== 'chest' && part !== 'pelvis';
  let harm = 0, fatal: string | null = null, collapse: string | null = null; const f = c.frac;
  if (part === 'head') {
    // Blows to the head add up.
    harm = 0.62 * f ** 1.5; const total = vic.wounds.head + harm;
    if (c.bone === 'skull' && (f > 1.35 || total > 1.35)) { fatal = 'the skull was crushed'; if (live) v.brain = 0; notes.push('crushed the skull'); }
    else if (c.bone === 'neck' && f > 1.4) { fatal = 'the neck was broken'; notes.push('broke the neck'); }
    else if (total > 0.95) { collapse = 'knocked senseless'; notes.push(c.broke ? `cracked the ${c.bone}` : 'knocked him senseless'); }
    else notes.push(c.broke ? `broke the ${c.bone}` : f > 0.35 ? 'rang his skull' : 'glanced off the skull');
  } else if (limb) { harm = c.broke ? 0.85 + 0.25 * (f - 1) : 0.5 * f ** 1.6; notes.push(c.broke ? `broke the ${c.bone}` : 'left a bruise'); }
  else {
    harm = 0.5 * f ** 1.4;
    if (c.broke) { notes.push(c.bone === 'belly' ? 'burst something inside' : c.bone === 'ribs' ? 'stove in the ribs' : `broke the ${c.bone}`); if (live) { if (c.bone === 'ribs') { const k = at.x > 0 ? 1 : 0; v.lungs[k] = Math.max(0.2, v.lungs[k] - 0.35 * f); } v.leak({ part, chunk, at: at.clone(), dir: at.clone().normalize(), rate: 0.012 * f, clot: 300, artery: false }); } }
    else notes.push('knocked the wind out of him');
  }
  return finish(vic, part, harm, fatal, collapse, notes, false, c.broke ? c.bone : null, live, limb, 0.6);
}

function finish(vic: Fighter, part: PartName, harm: number, fatal: string | null, collapse: string | null, notes: string[], spill: boolean, broke: string | null, live: boolean, limb: boolean, shock: number): Outcome {
  const before = vic.wounds[part], total = before + harm;
  if (live) {
    vic.wounds[part] = total; vic.vit.shock += harm * shock * (limb ? 0.7 : 1);
    if (!fatal && !collapse && !limb && total >= 1.15) collapse = part === 'head' ? 'struck down by a head wound' : `struck down by wounds to the ${part === 'chest' ? 'chest' : 'belly'}`;
    if (!fatal && !collapse && vic.vit.shock > 1.25) collapse = 'broken by wounds';
  }
  let severity: Severity = harm < 0.1 ? 'graze' : harm < 0.4 ? 'cut' : 'deep';
  if (limb && total >= 1 && before < 1) severity = 'ruined';
  if (fatal || collapse || (!limb && harm >= 1)) severity = 'fatal';
  return { harm, severity, fatal, collapse, notes, spill, broke };
}
