// Draws the world: the place, the fighters, their weapons, and everything that gets knocked loose.
import * as THREE from 'three/webgpu';
import { breathe, haze, heavens } from './air';
import type { Fighter } from '../sim/fighter';
import { LADDERS, groundOf } from '../sim/grounds';
import { PLANTED, Standards } from './standards';
import { hero } from './materials';
import { fill, fires, key, keyHue, Weather, soaked } from './weather';
import { aftermath, strike } from './dressing';
import { Finish } from './finish';
import type { World } from '../sim/world';
import type { Weapon } from '../sim/rig';
import type { SimEvent } from '../sim/types';
import { Arm, boardOf, loadArms } from './arms';
import { Arrows } from './arrows';
import { Crowd, loadCrowd, dyeOf } from './crowd';
import type { Battle } from '../sim/battle';
import { KINDS } from '../sim/ranks';
import { Figure, loadFigures } from './figure';
import { Drops, gore, GroundMap, Guts, Loose, Motes, Sheets, Sparks } from './gore';
import { mixed, variant, variants, type Kit } from './kits';
import { loadHorses, Steed } from './steed';
import { Blaze } from './blaze';
import { loadTuskers, Tusker } from './tusker';
import { Game, type Kind as Beast } from '../sim/game';
import { loadWild, nets, Quarry } from './quarry';
import { Elephant } from '../sim/elephant';
import type { Prop } from './dressing';
import { settled, nextTurn, setShare, sweep } from './assets';
import { gently, until } from './gently';
import { OPEN, Place, type PlaceId, type Sky } from './place';

const { Vector3: V } = THREE;
import type { Quality } from './place';
export type { Quality };
type Part = 'shade' | 'crowd' | 'glow' | 'skins' | 'corners' | 'mirror' | 'blur' | 'air' | 'focus';
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const POWER = { graze: 0.1, cut: 0.35, deep: 0.7, ruined: 1, fatal: 1.2 };

/** The faint smear a fast blade leaves on the eye. */
class Trail {
  /** Air stirred by a fast blade: a tenth of a second of its path, as a smooth curve, thin at every edge. Measured in time, not frames, so it is the same on every machine. */
  readonly mesh: THREE.Mesh; private past: { b: THREE.Vector3; t: THREE.Vector3; at: number; k: number }[] = []; private pos: Float32Array; private col: Float32Array; private now = 0;
  private static N = 22; private static ROW = [0, 0.34, 0.72, 0.93, 1]; private static THICK = [0, 0.30, 1, 0.55, 0]; private static LIFE = 0.105;
  constructor() {
    const g = new THREE.BufferGeometry(), n = Trail.N, r = Trail.ROW.length; this.pos = new Float32Array(n * r * 3); this.col = new Float32Array(n * r * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const ix: number[] = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < r - 1; k++) { const a = i * r + k; ix.push(a, a + 1, a + r, a + 1, a + r + 1, a + r); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  reset() { this.past.length = 0; this.mesh.visible = false; }
  update(base: THREE.Vector3, tip: THREE.Vector3, power: number, tone: THREE.Color, dt: number) {
    this.now += dt; const P = this.past, L = Trail.LIFE, last = P.length > 40 || (P.length > 3 && this.now - P[P.length - 3].at > L) ? P.pop()! : { b: new THREE.Vector3(), t: new THREE.Vector3(), at: 0, k: 0 }; last.b.copy(base); last.t.copy(tip); last.at = this.now; last.k = power; P.unshift(last); const S = this.mesh; S.visible = P.length > 2 && P.some((p) => p.k > 0.02 && this.now - p.at < L); if (!S.visible) return;
    const n = Trail.N, R = Trail.ROW, W = Trail.THICK, r = R.length, span = Math.min(L, this.now - P[P.length - 1].at); let q = 0;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), at = this.now - u * span; while (q < P.length - 2 && P[q + 1].at > at) q++; const p0 = P[Math.max(0, q - 1)], p1 = P[q], p2 = P[q + 1], p3 = P[Math.min(P.length - 1, q + 2)], f = Math.min(1, Math.max(0, (p1.at - at) / Math.max(1e-5, p1.at - p2.at))), a = (p1.k + (p2.k - p1.k) * f) * (1 - (u * span) / L) ** 1.5 * Math.min(1, 0.35 + u * 6) * 0.11;
      const c0 = f * (-0.5 + f * (1 - 0.5 * f)), c1 = 1 + f * f * (-2.5 + 1.5 * f), c2 = f * (0.5 + f * (2 - 1.5 * f)), c3 = f * f * (-0.5 + 0.5 * f), v = (e: 'b' | 't', x: 'x' | 'y' | 'z') => p0[e][x] * c0 + p1[e][x] * c1 + p2[e][x] * c2 + p3[e][x] * c3, bx = v('b', 'x'), by = v('b', 'y'), bz = v('b', 'z'), tx = v('t', 'x'), ty = v('t', 'y'), tz = v('t', 'z');
      for (let k = 0; k < r; k++) { const o = i * r + k, m = R[k]; this.pos[o * 3] = bx + (tx - bx) * m; this.pos[o * 3 + 1] = by + (ty - by) * m; this.pos[o * 3 + 2] = bz + (tz - bz) * m; this.col[o * 4] = tone.r; this.col[o * 4 + 1] = tone.g; this.col[o * 4 + 2] = tone.b; this.col[o * 4 + 3] = a * W[k]; } }
    (S.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (S.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}

const BREATH = new THREE.Color(0.62, 0.68, 0.78);
const FOAM = new THREE.Color(0.75, 0.74, 0.68);
const CHIP = new THREE.Color(0.34, 0.2, 0.1), LINT = new THREE.Color(0.46, 0.41, 0.33);
/** Paving, planks and brick floors: nothing thrown stands up in them. */ const PAVED = new Set<string>(['dara', 'bridge', 'vault', 'rampart', 'church', 'gor']);
export class View {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(50, 1, 0.06, 260); readonly renderer: THREE.WebGPURenderer;
  readonly ground = new GroundMap(); place!: Place; /** By number, with gaps where a man has left. */ figures: Figure[] = []; private shown: Figure[] = []; private closet = new Map<Kit, Figure[]>(); private rack = new Map<string, { arm: Arm; trail: Trail }[]>(); crowd: Crowd | null = null; kitOf: (id: number) => Kit = () => this.kits[0];
  private arms = new Map<Weapon, { arm: Arm; trail: Trail }>(); private actors = new THREE.Group(); private steeds: (Steed | Tusker | Quarry)[] = []; private arrows = new Arrows(); private world: World | null = null; private kits: Kit[] = [];
  private drops = new Drops(); private sheets = new Sheets(); private motes = new Motes(); private sparks = new Sparks(); private guts: Guts[] = []; private loose: Loose[] = []; private feet = new Map<number, number>(); private time = 0;
  private scale = 1; private slow = 0; private fast = 0; quality: Quality = 'high';
  /** Something heard that only the picture side knows about: a helmet on stone, a splash. */
  onSound: (kind: 'helmet' | 'splat', p: THREE.Vector3, k: number) => void = () => {};

  constructor(private host: HTMLElement, forceWebGL: boolean) {
    const r = (this.renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; host.appendChild(r.domElement);
    this.scene.add(this.weather.group, this.actors, this.arrows.group, this.drops.mesh, this.sheets.mesh, this.motes.mesh, this.sparks.mesh); addEventListener('resize', () => this.resize());
  }
  /** Everything between the scene and the screen: see finish.ts. If the graphics chip cannot manage it, the scene goes to the screen as it is. */
  readonly weather = new Weather();
  private film: Finish | null = null; readonly fade = { value: 0 };
  private finish() {
    if (!this.film) return; const q = this.quality, f = this.film, own = (k: 'glow' | 'corners' | 'mirror' | 'air', d: boolean) => (this.apart[k] === 'auto' ? d : this.apart[k] === '1'), L = this.place?.look;
    f.o.glow = own('glow', q !== 'low'); f.o.shafts = f.o.glow; f.o.shade = own('corners', q !== 'low'); f.o.mirror = own('mirror', q === 'high') && f.o.shade; f.o.blur = this.apart.blur === 'auto' ? (q === 'low' ? 0 : 0.5) : +this.apart.blur; if (!L) return;
    const M = this.weather.mood; f.o.air = own('air', q !== 'low'); f.o.focus = this.apart.focus === 'auto' ? (q === 'low' ? 0 : 0.6) : +this.apart.focus; f.caster = this.place.caster; this.bare = f.o.air ? 1 : 1 + 0.4 * M.rain; this.setBright(this.bright); f.setGrade({ bloom: L.bloom * 0.34 * M.bloom, contrast: M.contrast, rich: M.rich, low: t3.set(...M.low), high: t2.set(...M.high) }); const s = this.place.sun, spot = this.place.torch, lamp = this.place.lamp; this.weather.tone({ dust: L.dust, air: this.place.breath, sun: t1.copy(s.position).sub(s.target.position).normalize(), ray: spot && lamp ? lamp.color : s.color, power: spot && lamp ? 60 : s.intensity, lamp: !!spot, snow: !!L.ground.snow }); { const c = spot && lamp ? lamp.color : s.color, k = spot && lamp ? 1.1 : Math.min(1.5, s.intensity * 0.42); keyHue.value.set(c.r * k, c.g * k, c.b * k); { const air = this.place.air, dark = air ? Math.max(0.30, 1 - (air.dim[0] + air.dim[1] + air.dim[2]) / 1.5) : this.place.id === 'town' || this.place.id === 'mill' ? 0.8 : 0.30, warm = this.place.id === 'town' ? 1 : 0; fill.value.set(0.42 + 0.35 * warm, 0.50, 0.66 - 0.30 * warm).multiplyScalar(0.58 * dark); } if (spot) key.value.set(spot.x, spot.y, spot.z, 1); else key.value.set(t1.x, t1.y, t1.z, 0); } if (spot) f.key.set(spot.x, spot.y, spot.z, 1); else { t1.copy(s.position).sub(s.target.position).normalize(); f.key.set(t1.x, t1.y, t1.z, 0); }
    const c = s.color, k = s.intensity * 0.055 * (0.5 + L.dusty); f.beam.value.set(c.r * k, c.g * k, c.b * k); f.cut();
  }
  async init() { await this.renderer.init(); gently(this.renderer); const gl = (this.renderer.backend as unknown as { gl?: WebGL2RenderingContext }).gl; try { if (gl && !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no room for bright light on this chip'); this.film = new Finish(this.renderer, this.scene, this.camera); } catch (e) { console.warn('Plain picture:', e); this.weather.bare = true; this.renderer.toneMapping = THREE.AgXToneMapping; } this.resize(); this.finish(); }
  /** What the graphics chip calls itself, where the browser will say. */
  get chip() { try { const c = this.renderer.domElement, g = (this.renderer.backend as unknown as { gl?: WebGL2RenderingContext }).gl; void c; if (!g) return ''; const e = g.getExtension('WEBGL_debug_renderer_info'); return String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); } catch { return ''; } }
  get backend() { return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; }

  private sky: Sky | undefined;
  /** Go somewhere. Lights, air and reflections all come from the place. */
  async enter(id: PlaceId, sky?: Sky, away = false, props?: { list: Prop[]; fires?: [number, number, number, number][] }) { if (this.place) await this.place.stand(null); await this.go(id, sky, away); if (props) await this.place!.stand(props.list, props.fires, this.ground, sky === 'night'); }
  private async go(id: PlaceId, sky?: Sky, away = false) {
    this.camera.far = id === 'strait' ? 640 : 260; this.camera.updateProjectionMatrix();
    nextTurn(); if (this.place?.id === id && this.sky === sky) { this.place.capital(!away); return; } this.sky = sky; const same = this.place?.id === id, next = same ? this.place! : await Place.load(id, this.ground, this.quality); next.setShade(this.level('shade')); next.weather(sky); this.weather.set(id, sky); await settled(); next.capital(!away);
    if (this.place && !same) { this.scene.remove(this.place.group); this.place.dispose(); } this.place = next; this.scene.add(next.group); this.scene.background = next.back ?? next.sky; (this.scene as unknown as { backgroundNode: unknown }).backgroundNode = next.back ? null : heavens; breathe(next); (this.scene as unknown as { fogNode: unknown }).fogNode = haze; this.setBright(this.bright);
    try { this.scene.environment = await next.reflections(this.renderer); this.scene.environmentIntensity = next.air?.env ?? 1; } catch (e) { console.warn('No reflections:', e); }
    this.scale = 1; this.resize(); this.finish();
  }
  /** Fetch everything a bout needs before the first frame shows it. */
  async prepare(kits: Kit[], weapons: string[], horses = false, tuskers = false, wild: Beast[] = []) { await Promise.all([wild.length ? loadWild(wild) : null, loadFigures(kits), loadArms(weapons), horses ? loadHorses() : null, tuskers ? loadTuskers() : null]); await settled(); }
  /** Put these fighters on the stage. Resolves when they can be drawn without a hitch or a missing picture. */
  /** Siyavash's fire, around whoever it saved. */
  private blaze: Blaze | null = null; /** Set before a bout in which something may burn. */ burns = false;
  private fire: { mesh: THREE.Mesh; t: number; who: number } | null = null;
  /** Once more, with the crowd: everything that will be worn is shown once, so nothing has to be prepared mid-fight. */
  async populate2(lay: () => void) { lay(); if (this.crowd) this.actors.add(this.crowd.group); await settled(); this.sync(1, 0); try { await this.ready(); } catch (e) { console.warn('Shaders will compile as they are needed:', e); } await this.warm(); this.stowAll(); }
  async populate(w: World, kits: Kit[]) {
    for (const f of this.shown) f.dispose(); for (const l of this.closet.values()) for (const f of l) f.dispose(); this.closet.clear(); for (const l of this.rack.values()) for (const a of l) a.arm.dispose(); this.rack.clear(); this.shown = []; this.crowd?.dispose(); this.crowd = null; this.place?.standIn(false); this.colours?.dispose(); this.colours = null; if (this.field) strike(this.field); this.field = null; this.kitOf = (i) => this.kits[i % this.kits.length]; for (const { arm } of this.arms.values()) arm.dispose(); for (const g of this.guts) g.dispose();
    for (const s of this.steeds) s.dispose(); this.steeds = []; this.known = 0;
    this.actors.clear(); this.figures = []; this.arms.clear(); this.guts = []; this.loose = []; this.feet.clear(); this.world = w; this.kits = kits; this.ground.setup(this.place.look.wide ? 40 : 20); this.drops.clear(); this.sheets.clear(); this.meet(); this.blaze?.group.removeFromParent(); this.blaze = this.burns ? new Blaze(this.place, this.motes, (x, z, r) => { for (let k = 0; k < 9; k++) { const a = k * 2.4, d = Math.sqrt(k / 9) * r * 0.75; this.ground.stamp(x + Math.sin(a) * d, z + Math.cos(a) * d, r * 0.45, 0.9, 1, 0, 0, 0, 0.9); } }) : null; if (this.blaze) this.actors.add(this.blaze.group); this.fire?.mesh.removeFromParent(); this.fire = w.fighters.some((f) => f.gifts.ward > 0) ? { mesh: this.place.ring(), t: 0, who: 0 } : null; sweep(this.place.id);
    { const plan = PLANTED[this.place.id]; if (plan) { this.colours = new Standards(plan, null); this.actors.add(this.colours.group); } }
    await settled(); this.sync(1, 0); try { await this.ready(); } catch (e) { console.warn('Shaders will compile as they are needed:', e); } await this.warm();
  }
  /** Anyone or anything new in the world gets a picture. */
  private meet() {
    const w = this.world!;
    while (this.known < w.horses.length) { const h = w.horses[this.known++]; if (h.away) continue; const s = h instanceof Elephant ? new Tusker(h) : h instanceof Game ? new Quarry(h) : new Steed(h); s.sync(1); this.steeds.push(s); this.actors.add(s.group); }
    for (let k = this.steeds.length - 1; k >= 0; k--) { const s = this.steeds[k]; if (s.h.away) { s.group.removeFromParent(); s.dispose(); this.steeds.splice(k, 1); } }
    while (this.figures.length < w.fighters.length) { const i = this.figures.length, q = w.fighters[i], kit = this.kitOf(i); this.figures.length++; if (q.gone) continue; let f = this.closet.get(kit)?.pop(); if (f) f.reuse(q); else f = new Figure(q, kit); { const s = this.crowd?.b.men.find((m) => m.f === q); if (s) { const c = dyeOf(s.k.id, s.seed); f.stain.dyed.value.set(c.r, c.g, c.b); } else f.stain.dyed.value.set(1, 1, 1); } f.onDrip = (p, v) => { if (gore.on) this.drops.emit(p, v.x * 0.6 + rnd(0.1), v.y * 0.6, v.z * 0.6 + rnd(0.1), 0.0024 + Math.random() * 0.0022, i); }; this.figures[i] = f; this.shown.push(f); this.actors.add(f.group); f.sync(1, 0); }
    for (const [k, a] of this.arms) if (!w.weapons.includes(k)) { a.arm.mesh.removeFromParent(); a.trail.mesh.removeFromParent(); a.arm.clean(); const key = k.def.id + ':' + a.arm.board, l = this.rack.get(key) ?? []; l.push(a); this.rack.set(key, l); this.arms.delete(k); }
    if (this.arms.size !== w.weapons.length) for (const k of w.weapons) if (!this.arms.has(k)) { const b = k.def.shield && k.holder >= 0 ? boardOf(k.def.id, this.kitOf(k.holder)?.board) : '', a = this.rack.get(k.def.id + ':' + b)?.pop() ?? { arm: new Arm(k.def.id, b), trail: new Trail() }; a.trail.reset(); this.arms.set(k, a); this.actors.add(a.arm.mesh, a.trail.mesh); }
  }
  private known = 0;
  /** A man has gone back into the ranks, or onto the heap: keep his clothes for the next. */
  release(i: number) { const f = this.figures[i]; if (!f) return; f.group.removeFromParent(); this.shown.splice(this.shown.indexOf(f), 1); delete this.figures[i]; const l = this.closet.get(f.kit) ?? []; l.push(f); this.closet.set(f.kit, l); }
  private field: THREE.Group | null = null; private colours: Standards | null = null;
  /** Set the ranks out on the field. */
  /** The field of a hunt is shut in. */ fence(x: number, z: number) { this.actors.add(nets(x, z)); }
  /** People round a rope, for a bout that is meant to be looked at. */
  async watch(me: Fighter, ring: { x: number; z: number; ridden: boolean }) {
    await loadCrowd(['spearman', 'bowman', 'daylamite', 'khazaraxe', 'arab', 'hillspear']); this.crowd = new Crowd({ men: [], beasts: [], squads: [], me, coat: () => 0 } as unknown as Battle, ring, [], ring); this.crowd.sun = null;
    const wood = new THREE.MeshStandardNodeMaterial({ color: 0x5a3c20, roughness: 0.8 }), hemp = new THREE.MeshStandardNodeMaterial({ color: 0xb8a070, roughness: 0.95 }), rag = new THREE.MeshStandardNodeMaterial({ color: 0x8a1a16, roughness: 0.9, side: THREE.DoubleSide }), G = this.crowd.group, add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, yaw = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; G.add(o); };
    const X = ring.x + 0.45, Z = Math.min(ring.z + 0.45, 18), nx = Math.round(X / 1.3), nz = Math.round(Z / 1.3), post = new THREE.CylinderGeometry(0.035, 0.045, 1.05, 7), sag = (l: number) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-l / 2, 0.93, 0), new THREE.Vector3(0, 0.68, 0), new THREE.Vector3(l / 2, 0.93, 0)), 8, 0.013, 5), rx = sag(2 * X / nx), rz = sag(2 * Z / nz), flag = new THREE.PlaneGeometry(0.10, 0.26);
    for (const s of [-1, 1]) { for (let i = 0; i <= nz; i++) { const z = -Z + (2 * Z * i) / nz; add(post, wood, s * X, 0.52, z); if (i < nz) { add(rz, hemp, s * X, 0, z + Z / nz, Math.PI / 2); add(flag, rag, s * X, 0.62, z + Z / nz, Math.PI / 2); } } if (!ring.ridden) for (let i = 0; i < nx; i++) { const x = -X + (2 * X * i) / nx; if (i) add(post, wood, x, 0.52, s * Z); add(rx, hemp, x + X / nx, 0, s * Z); add(flag, rag, x + X / nx, 0.62, s * Z); } }
  }
  async muster(b: Battle, kits: Record<string, Kit>) {
    const kinds = [...new Set([...b.men, ...b.high].map((s) => s.k.id))], chiefs = b.squads.filter((q) => q.plan.chief).map((q) => ({ ...q.plan.chief!, kit: q.plan.chief!.kit || KINDS[q.plan.kind].kit })); await loadCrowd(b.beasts.length ? [...new Set([...kinds, 'bowman'])] : kinds); this.crowd = new Crowd(b, groundOf(this.place.id), this.place.onlookers()); await this.load(b); this.place.standIn(true); this.colours?.dispose(); this.colours = new Standards([], b); this.actors.add(this.colours.group); this.crowd.sun = OPEN.has(this.place.id) ? this.place.daylight : null; { const face = (t: number) => { const k = b.men.find((s) => s.team === t && s.k.shield)?.k; return k ? (k.shield === 'scutum' ? 'scutum' : boardOf('shield', kits[k.kit]?.board)) : ''; }, R = this.place.look.reach, [w, d] = typeof R === 'number' ? [R * 0.55, R * 0.55] : [R[0] * 0.85, R[1] * 0.8]; this.field = await aftermath(b.men.length, w, d, face(0), face(1), { ...groundOf(this.place.id), drop: PAVED.has(this.place.id) }); this.actors.add(this.field); } this.crowd.detail = { high: 26, medium: 18, low: 13 }[this.level('crowd')];
    const of = new Map<number, Kit>(); this.kitOf = (i) => of.get(i) ?? this.kits[i % this.kits.length]; b.onJoin = (f, s) => { of.set(f.id, s.chief ? kits[s.squad.plan.chief!.kit || s.k.kit] : mixed(kits[s.k.kit], s.k.id, variant(s.k.id, s.seed))); }; b.onLeave = (f, s) => { const g = this.figures[f.id]; if (g && s.st === 'down') this.crowd!.freeze(s, g); this.release(f.id); };
    const ks = [...kinds.flatMap((k) => Array.from({ length: Math.max(2, variants(k)) }, (_, i) => mixed(kits[KINDS[k].kit], k, i % variants(k)))), ...chiefs.map((c) => kits[c.kit])], ws = [...kinds.flatMap((k) => { const q = KINDS[k]; return [q.weapon, q.weapon, ...(q.shield ? [0, 1].map(() => q.shield + ':' + boardOf(q.shield!, kits[q.kit].board)) : []), ...(q.spare ?? [])]; }), ...chiefs.flatMap((c) => [c!.weapon ?? 'sasanian-sword', ...(c!.shield ? [c!.shield] : [])])]; return () => this.lay(ks, ws);
  }
  /** The cart that has to be brought through, with what is on it. */ private wagon: THREE.Group | null = null;
  private engine: { beam: THREE.Object3D | null; leaves: THREE.Object3D[]; open: number; ladders: { o: THREE.Object3D; x: number; z: number; gone: number }[] } = { beam: null, leaves: [], open: -1, ladders: [] };
  /** The gate that opens once, the ram that opens it, the ladders that can be pushed over: things of the place that move. */
  private async works(b: Battle) {
    const E = (this.engine = { beam: null, leaves: [], open: -1, ladders: [] } as View['engine']), make = async (l: Prop[]) => { const G = new THREE.Group(); G.add(...await this.place.goods(l, this.ground)); this.actors.add(G); return G; };
    if (this.place.id === 'gate') for (const s of [-1, 1]) { const g = await make([['leaf', 0, 0, 0]]); g.position.set(s * 2.35, 0, -33.45); g.rotation.y = s > 0 ? Math.PI : 0; E.leaves.push(g); }
    if (this.place.id === 'rampart') for (const [x, z] of LADDERS) { const g = await make([['scaler', 0, 0, 0]]); g.position.set(x + 4.15, -9, z); g.rotation.y = Math.PI / 2; E.ladders.push({ o: g, x, z, gone: 0 }); }
    if ([b.plan.goal, ...(b.plan.then ?? []).map((q) => q.goal)].some((g) => g?.kind === 'ram')) { this.wagon = await make([['ram', 0, 0, Math.PI]]); this.wagon.visible = false; E.beam = await make([['beam', 0, 0, Math.PI]]); E.beam.visible = false; }
  }
  /** Told by the battle. */ breach() { this.engine.open = 0; this.dust({ x: 0, y: 1, z: -32 }, 40, 3); } pushed(x: number, z: number) { for (const l of this.engine.ladders) if (Math.hypot(l.x - x, l.z - z) < 1) l.gone = 1e-3; }
  /** Where he pointed. */ mark(x: number, z: number) { this.dust({ x, y: 0.1, z }, 26, 1.7); }
  struck(x: number, z: number) { this.dust({ x, y: 1.4, z }, 12, 1.4); }
  private swing(dt: number) {
    const E = this.engine, c = this.crowd?.b.aim?.goal.kind === 'ram' ? this.crowd.b.aim.cart : this.crowd?.b.ram, b = E.beam, W = this.wagon;
    if (b && W && c) { b.visible = true; b.position.copy(W.position); b.rotation.copy(W.rotation); /* back slowly, forward all at once */ const k = c.beat, d = k < 0.82 ? 0.85 * Math.sin((k / 0.82) * Math.PI / 2) : 0.85 - 1.55 * ((k - 0.82) / 0.18) ** 2, u = c.blows && k < 0.1 ? -0.7 * (1 - k * 10) + d : d; b.position.x += Math.sin(c.yaw) * u; b.position.z += Math.cos(c.yaw) * u; b.position.y += 0.18 * u * u; b.updateMatrixWorld(true); }
    if (E.open >= 0 && E.open < 1) { E.open = Math.min(1, E.open + dt * 0.9); const k = E.open ** 1.6; E.leaves.forEach((l, i) => { l.rotation.y = i ? Math.PI - 1.75 * k : 1.95 * k; l.rotation.z = (i ? 0.05 : -0.09) * k; l.updateMatrixWorld(true); }); }
    for (const l of E.ladders) if (l.gone > 0 && l.gone < 1) { l.gone = Math.min(1, l.gone + dt * (0.25 + 1.1 * l.gone)); l.o.rotation.set(0, Math.PI / 2, 0); l.o.rotateX(1.85 * l.gone ** 1.5); l.o.updateMatrixWorld(true); }
  }
  private async load(b: Battle) { this.wagon = null; await this.works(b); if (![b.plan.goal, ...(b.plan.then ?? []).map((q) => q.goal)].some((g) => g?.kind === 'escort')) return; const G = new THREE.Group(); G.add(...await this.place.goods([['cart', 0, 0, 0], ['sacks', 0, 0.1, 0.4, 0.8, [1, 1, 1], 0.62], ['basket2', -0.35, -0.7, 1, 0.9, [1, 1, 1], 0.62]], this.ground)); G.visible = false; this.wagon = G; this.actors.add(G); }
  private roll() { const c = this.crowd?.b.aim?.cart ?? this.crowd?.b.ram, G = this.wagon; if (!G) return; if (c) { G.visible = true; G.position.set(c.x, 0.012 * Math.sin(c.gone * 9), c.z); G.rotation.set(0.006 * Math.sin(c.gone * 7), c.yaw + Math.PI, 0.01 * Math.sin(c.gone * 5)); } G.updateMatrixWorld(true); }
  /** A blow lands among men who are only part of the picture. */
  hew(p: { x: number; y: number; z: number; dx: number; dz: number; blunt: boolean; dead: boolean }) { const l = Math.hypot(p.dx, p.dz) || 1; if (gore.on) for (let k = 0; k < (p.blunt ? 5 : 16); k++) this.drops.emit(p, (p.dx / l) * (1 + Math.random() * 2.6) + rnd(0.9), 0.6 + Math.random() * 1.6, (p.dz / l) * (1 + Math.random() * 2.6) + rnd(0.9), 0.003 + Math.random() * 0.004); if (gore.on && !p.blunt) this.motes.emit(p, { x: p.dx / l, y: 0.3, z: p.dz / l }, this.place.look.mist, 0.06, 0.3, 0.35, 0.5); this.dust({ x: p.x, y: 0.02, z: p.z }, 3, 0.8); }
  clang(x: number, z: number) { if (Math.random() < 0.35) this.sparks.burst({ x: x + rnd(0.3), y: 1.1 + Math.random() * 0.5, z: z + rnd(0.3) }, 5, 2.5); }
  /** Clothes laid out before the battle, so that nobody has to wait for them in the middle of it. */
  lay(kits: Kit[], weapons: string[]) { const w = this.world!; for (const k of kits) { const f = new Figure(w.fighters[0], k), l = this.closet.get(k) ?? []; l.push(f); this.closet.set(k, l); this.actors.add(f.group); f.sync(1, 0); } for (const key of weapons) { const [id, b = ''] = key.split(':'), a = { arm: new Arm(id, b), trail: new Trail() }, at = id + ':' + b, l = this.rack.get(at) ?? []; l.push(a); this.rack.set(at, l); this.actors.add(a.arm.mesh); } }
  private stowAll() { for (const l of this.closet.values()) for (const f of l) f.group.removeFromParent(); for (const l of this.rack.values()) for (const a of l) a.arm.mesh.removeFromParent(); }
  /** How far the crowd is between two of its own steps. */ part = 1;
  /** Everything a frame needs, made ready before the first frame is shown. */
  private async warm() {
    // On a picture the size of a stamp: what is wanted is the programs, not the picture.
    const r = this.renderer, f = this.film; r.setPixelRatio(1); r.setSize(96, 54, false); if (f) { f.whole = true; f.setSize(96, 54); }
    try { await until(() => this.render()); } finally { if (f) f.whole = false; this.resize(); }
  }
  private ready() { const f = () => this.renderer.compileAsync(this.scene, this.camera); return this.film ? this.film.within(f) : f(); }
  hideHead(i: number, hide: boolean) { this.figures[i]?.hideHead(hide); }

  private reinAt = new THREE.Vector3(); private rein(s: Steed | Tusker) { const h = s.h as { rider?: number }, f = h.rider !== undefined && h.rider >= 0 ? this.figures[h.rider] : null; return f && f.f.mount === (s.h as any) ? f.rein(this.reinAt) : null; }
  /** Men on foot who come between the eye and the hero, all but the one he fights, are left out of the picture. */
  private clear(dt: number) {
    const w = this.world!, me = w.fighters[0], c = this.camera.position, ex = me.pos.x - c.x, ez = me.pos.z - c.z, len = Math.max(0.5, Math.hypot(ex, ez)), on = hero.value.w > 0;
    for (const f of this.shown) { if (f.f === me) continue; const q = f.f, x = q.pos.x - c.x, z = q.pos.z - c.z, up = (q.rig.parts.chest?.p.y ?? 0) > 0.8; f.veil.value = f.aside.step(on && q.alive && up && q !== me.foe && !q.mount, Math.hypot(x, z), (x * ex + z * ez) / len, Math.abs(x * ez - z * ex) / len, len, dt || 1 / 60); }
  }
  sync(a: number, dt: number) {
    if (dt > 0) this.lately = Math.max(0.008, dt); if (!this.world) return; this.time += dt; this.place.follow(this.world.fighters[0].pos, this.ground); this.meet(); if (this.fire) { const F = this.fire, k = Math.min(1, (1.5 - F.t) * 6) * Math.min(1, F.t * 1.4); F.t -= dt; F.mesh.visible = F.t > 0; const p = this.world.fighters[F.who]?.rig.parts.pelvis.p; if (p) { F.mesh.position.set(p.x, 0, p.z); F.mesh.scale.set(0.7 + 0.5 * k, 0.05 + 1.25 * k, 0.7 + 0.5 * k); } }
    { /* the three nearest have their cloth worked out most carefully; beyond thirty metres nobody can tell */ const c = this.camera.position, l = this.shown.map((f) => ({ f, d: Math.hypot(f.f.pos.x - c.x, f.f.pos.z - c.z) })).sort((a, b) => a.d - b.d); l.forEach((o, i) => { o.f.care = i < 3 && o.d < 12 ? 3 : i < 7 && o.d < 25 ? 2 : 1; }); }
    for (const f of this.shown) f.sync(a, dt); for (const s of this.steeds) if (s instanceof Steed) { const p = s.h.body.p, c = this.camera.position, d = Math.hypot(p.x - c.x, p.z - c.z); s.care = d < 10 ? 3 : d < 30 ? 2 : 1; s.sync(a, dt, this.rein(s)); } else s.sync(a, dt);
    this.clear(dt); this.arrows.sync(this.world.shafts, a); this.blaze?.sync(this.world, dt, this.camera); this.roll(); this.swing(dt); this.crowd?.sync(this.part, dt, this.camera.position, this.camera); this.colours?.sync(dt, this.camera.position);
    for (const [w, { arm, trail }] of this.arms) {
      arm.sync(w, a); const m = arm.mesh; if (w.holder > 0 && !w.broken) m.visible = !(this.figures[w.holder]?.veil.value > 0.5); else if (!w.broken) m.visible = true; const who = w.holder >= 0 ? this.figures[w.holder]?.f : null; if (w.def.bow) { const pull = who?.pull ?? 0, hand = who?.rig.parts[who.side > 0 ? 'foreArmL' : 'foreArmR']; m.updateMatrixWorld(true); arm.string(pull, hand && pull > 0 ? m.worldToLocal(t1.set(0, -0.175, 0).applyQuaternion(hand.q).add(hand.p)) : null, dt, !!who && (who.phase === 'windup' && who.phaseT > 0.16)); }
      const v = who ? who.tipVel.length() : w.flying > 0 ? w.v.length() : 0;
      if (dt > 0) trail.update(t1.set(0, w.def.length * 0.45, 0).applyQuaternion(m.quaternion).add(m.position), t2.set(0, w.def.length, 0).applyQuaternion(m.quaternion).add(m.position), Math.max(0, Math.min(1, (v - 8) / 12)) * (who ? 1 : 0.22), this.place.look.trail, dt);
      if (dt > 0 && gore.on && arm.gory > 0.3 && v > 9 && Math.random() < dt * 20 * arm.gory) this.drops.emit(t2, w.v.x + rnd(0.5), w.v.y, w.v.z + rnd(0.5), 0.0028);
    }
    if (dt > 0) { if (gore.on) this.bleed(dt); for (const g of this.guts) g.update(dt, this.ground); for (const l of this.loose) l.update(dt); }
    if (dt > 0 && this.place.look.ground.snow) this.breathe(dt);
    this.drops.update(dt, this.shown, this.ground); this.sheets.update(dt); this.sparks.update(dt); this.march(dt); this.motes.update(dt, this.camera); this.ground.flush(dt); this.place.update(this.time, dt, this.camera, this.motes); this.weather.update(dt, this.camera); this.place.hearths(this.camera.position, fires, this.time); if (this.film) { this.film.fireK.value = this.place.id === 'town' ? 0.9 : this.place.lamp ? 0.35 : 1; } this.place.sun.intensity = this.place.strength * this.weather.share; this.place.dull(this.weather.raining);
  }
  /** In the cold, every breath shows. Tired men blow harder and faster. */
  private breathe(dt: number) {
    for (const f of this.shown) {
      const q = f.f, h = q.rig.list.find((r) => r.part === 'head'); if (!h || q.safe || !q.alive) continue; const tired = 1 - q.stamina, beat = this.time * (1.7 + 3.6 * tired) + q.id * 2.1, out = Math.sin(beat); if (out < 0.35 || Math.random() > dt * (14 + 22 * tired)) continue;
      t1.set(0, -0.045, -0.125).applyQuaternion(h.q).add(h.p); t2.set(rnd(0.05), -0.05, -0.75 - 0.7 * tired).applyQuaternion(h.q); this.motes.emit(t1, { x: t2.x + h.v.x * 0.6, y: t2.y + 0.05, z: t2.z + h.v.z * 0.6 }, BREATH, 0.04, 0.24, 0.7 + Math.random() * 0.5, 0.045 + 0.05 * tired, 3.4, 0.2);
    }
  }
  /** Blood leaves with the beat of the heart, from where the wound really is. */
  private bleed(dt: number) {
    const beat = Math.max(0, Math.sin(this.time * 12.5)) ** 2;
    for (const f of this.shown) {
      const v = f.f.vit; if (!v.leaks.length || f.f.safe) continue; const p = v.pressure;
      for (const l of v.leaks) {
        const flow = l.rate * p; if (flow < 0.0006) continue; const r = f.f.rig.list.find((q) => q.part === l.part && q.chunk === l.chunk); if (!r) continue; r.toWorld(l.at, t1); t2.copy(l.dir).applyQuaternion(r.q);
        const jet = l.artery && flow > 0.006, rate = jet ? 130 * Math.min(1, flow / 0.035) * (0.08 + beat) : Math.min(16, flow * 900), sp = jet ? (0.5 + 2.7 * beat) * p : 0.2; let n = rate * dt; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
        for (let k = 0; k < Math.min(n, 5); k++) this.drops.emit(t1, t2.x * sp + r.v.x * 0.6 + rnd(0.22), t2.y * sp + r.v.y * 0.5 + rnd(0.22), t2.z * sp + r.v.z * 0.6 + rnd(0.22), 0.0018 + Math.random() * (jet ? 0.0042 : 0.0026), f.f.id);
        if (jet && beat > 0.35 && Math.random() < dt * 26) this.sheets.emit(t1, t2.x * sp + r.v.x * 0.6 + rnd(0.12), t2.y * sp + r.v.y * 0.5 + 0.2, t2.z * sp + r.v.z * 0.6 + rnd(0.12), 0.014 + Math.random() * 0.016, 0.34);
        if (t1.y < 0.34) this.ground.pour(t1.x, t1.z, flow * dt);
      }
    }
  }
  private spray(at: { x: number; y: number; z: number }, d: THREE.Vector3, n: number, speed: number, src: number) {
    for (let k = 0; k < n; k++) { const s = speed * (0.15 + Math.random() ** 1.6); this.drops.emit(at, d.x * s + rnd(0.75), d.y * s + rnd(0.6) + 0.5, d.z * s + rnd(0.75), 0.0016 + Math.random() ** 2 * 0.0058, src); }
    for (let k = 0; k < Math.min(7, Math.round(n / 8)); k++) { const s = speed * (0.7 + Math.random() * 0.9), w = 0.45 + 0.25 * k; this.sheets.emit(at, d.x * s + rnd(w), d.y * s + rnd(w * 0.7) + 0.55, d.z * s + rnd(w), 0.035 + Math.random() * 0.055 + n * 0.0007, 0.26 + Math.random() * 0.26); }
    for (let k = 0; k < 1 + n / 40; k++) this.motes.emit(at, { x: d.x * speed * 0.35 + rnd(0.35), y: d.y * speed * 0.3 + rnd(0.3) + 0.15, z: d.z * speed * 0.35 + rnd(0.35) }, this.place.look.mist, 0.07 + Math.random() * 0.08, 0.6, 0.3 + Math.random() * 0.25, 0.13, 4, -0.6);
  }
  dust(at: { x: number; y: number; z: number }, n: number, power = 1) { const l = this.place.look; for (let k = 0; k < n; k++) this.motes.emit({ x: at.x + rnd(0.12), y: at.y + 0.03, z: at.z + rnd(0.12) }, { x: rnd(0.7) * power, y: 0.12 + Math.random() * 0.4 * power, z: rnd(0.7) * power }, l.dust, 0.12, 0.42 * power, 0.7 + Math.random() * 0.7, l.dusty * Math.min(1, 0.5 + power * 0.5), 2.6, 0); }
  /** What a body of men or horses on the move leaves hanging in the air: thickest behind the horses, none when the ground is wet. */
  private raise = 0;
  private march(dt: number) {
    const b = this.crowd?.b; if (!b) return; const l = this.place.look, dry = 1 - Math.min(1, (soaked.value as number) * 1.3), C = this.camera.position; this.raise += dt * 30 * dry; if (this.raise < 1) return;
    const n = Math.min(4, Math.floor(this.raise)); this.raise %= 1; for (let k = 0; k < n; k++) { const m = b.men[(Math.random() * b.men.length) | 0]; if (!m || m.st === 'down' || m.st === 'gone' || m.f || m.v < 0.7) continue; const d = Math.hypot(m.x - C.x, m.z - C.z); if (d > 70 || d < 3) continue; const big = m.k.mount ? 1.7 : 0.8, v = Math.min(1, m.v / (m.k.mount ? 7 : 3)); this.motes.emit({ x: m.x + rnd(0.6), y: 0.12, z: m.z + rnd(0.6) }, { x: rnd(0.5), y: 0.35 + 0.5 * v, z: rnd(0.5) }, l.dust, 0.5 * big, 0.9 * big * (0.5 + v), 2.6 + Math.random() * 2.2, Math.min(0.30, (0.05 + l.dusty * 0.65) * (0.35 + 0.65 * v)), 0.9, 0.05); }
  }
  /** Threads and fluff out of a cut coat. */
  private lint(at: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, n: number) { for (let k = 0; k < n; k++) this.motes.emit(at, { x: d.x * 1.4 + rnd(1.1), y: 0.5 + Math.random() * 1.3, z: d.z * 1.4 + rnd(1.1) }, LINT, 0.010 + Math.random() * 0.016, 0.012, 0.9 + Math.random() * 1.3, 0.75, 3.2, -1.1); }
  /** Splinters of painted wood. */
  private chips(at: { x: number; y: number; z: number }, n: number) { for (let k = 0; k < n; k++) this.motes.emit(at, { x: rnd(3), y: 0.6 + Math.random() * 2.4, z: rnd(3) }, CHIP, 0.018 + Math.random() * 0.02, 0.012, 0.5 + Math.random() * 0.5, 0.95, 0.8, -9); }
  private smear(who: number, k: number) { for (const [w, { arm }] of this.arms) if (w.holder === who || (w.thrower === who && w.flying > 0)) arm.smear(k); }

  on(e: SimEvent) {
    const w = this.world!; this.meet();
    switch (e.type) {
      case 'hit': {
        const f = this.figures[e.victim], pw = POWER[e.severity], opened = !!e.gash && e.gash.depth > 0.004 && !e.safe, sharp = e.kind === 'cut' || e.kind === 'thrust'; f.open(e);
        if (opened && gore.on) { t3.set(e.dir.x, e.dir.y, e.dir.z).multiplyScalar(e.kind === 'thrust' ? -0.6 : 0.9); t3.y += 0.12; this.spray(e.pos, t3, Math.round(7 + 46 * Math.min(1.2, pw)), 1.3 + 1.9 * pw, e.victim); this.smear(e.attacker, 0.12 + 0.3 * pw); }
        if (sharp && e.gash && e.met.some((m) => m.word === 'cloth' || m.word === 'padding')) this.lint(e.pos, e.dir, 3 + Math.round(7 * Math.min(1, pw)));
        if (!sharp || pw > 0.7) this.dust(e.pos, 3 + Math.round(7 * Math.min(1, pw)), 0.45 + 0.6 * Math.min(1, pw));
        if (!sharp && !(opened && gore.on)) { if (e.part === 'head' && pw > 0.3 && gore.on && !e.safe) this.spray(e.pos, t3.set(e.dir.x, e.dir.y, e.dir.z), 9, 1.4, e.victim); }
        if (sharp && e.gash && e.gash.depth <= 0.004 && e.met.length) this.sparks.burst(e.pos, 4 + Math.round(Math.min(12, e.energy / 14)), 2.2);
        if (e.kind === 'blunt' && e.met.some((m) => m.word === 'helmet')) this.sparks.burst(e.pos, 7, 2);
        if (e.spill && gore.on) { const g = new Guts(f.f, e.local); this.guts.push(g); this.actors.add(g.group); }
        break;
      }
      case 'sever': {
        const f = this.figures[e.who]; f.sever(e); if (!gore.on) break; const r = f.f.rig.list.find((q) => q.part === e.part && q.chunk === e.from) ?? f.f.rig.list.find((q) => q.part === e.part && q.chunk === e.chunk); if (!r) break;
        r.toWorld(t1.set(e.at.x, e.at.y, e.at.z), t1); t2.set(e.normal.x, e.normal.y, e.normal.z).applyQuaternion(r.q); this.spray(t1, t2, 46, 2.4, e.who); this.spray(t1, t2.negate(), 14, 1.2, e.who); if (e.by >= 0) this.smear(e.by, 0.4); break;
      }
      case 'strip': { const f = this.figures[e.who], m = f.strip(e.piece), h = f.f.rig.list.find((r) => r.part === 'head'); if (m) { this.actors.add(m); this.loose.push(new Loose(m, h?.p ?? e.pos, e.vel, e.spin, h?.q ?? new THREE.Quaternion(), (p, k) => { this.onSound('helmet', p, k); this.dust(p, 2, 0.4); })); this.sparks.burst(e.pos, 12, 3); } break; }
      case 'ward': { // fire that does not burn him
        const f = w.fighters[e.who].pos; for (let k = 0; k < 5; k++) this.sparks.burst({ x: f.x, y: 0.4 + k * 0.35, z: f.z }, 24, 5);
        if (this.fire) { this.fire.t = 1.5; this.fire.who = e.who; } break;
      }
      case 'clash': if (e.wood) { this.dust(e.pos, 3, 0.4); this.chips(e.pos, 3 + Math.round(5 * Math.min(1, e.energy / 90))); } else if (e.result !== 'bind') this.sparks.burst(e.pos, Math.round(3 + 20 * Math.min(1, e.energy / 30 + e.speed / 60)), 2 + 2.6 * Math.min(1, e.energy / 40)); break;
      case 'splash': if (e.hard) { this.dust(e.pos, 14, 1.6); if (gore.on) for (let k = 0; k < 60; k++) this.drops.emit(e.pos, rnd(3), 0.5 + Math.random() * 3, rnd(3), 0.003 + Math.random() * 0.006); break; } { for (let k = 0; k < 40; k++) this.motes.emit(e.pos, { x: rnd(2.2), y: 1.5 + Math.random() * 5, z: rnd(2.2) }, FOAM, 0.05 + Math.random() * 0.08, 0.12, 0.7 + Math.random() * 0.6, 0.6, 0.6, -9); break; }
      case 'hoof': {
        const h = w.horses[e.horse], fx = -Math.sin(h.heading), fz = -Math.cos(h.heading); if (h instanceof Game && h.kind !== 'gur') { if (e.hard > 0.4 && Math.random() < 0.5) this.dust(e.pos, 1, 0.3 + e.hard * 0.7); break; } if (h instanceof Elephant) { this.ground.stamp(e.pos.x, e.pos.z, 0.26, 0.9, 1, 0, 0, 0, 0.5); this.dust(e.pos, 5 + Math.round(9 * e.hard), 1.1 + e.hard); break; } this.ground.stamp(e.pos.x + fx * 0.03, e.pos.z + fz * 0.03, 0.075, 0.9, 1, 0, 0, 0, 0.8); if (e.hard > 0.25) this.dust(e.pos, 1 + Math.round(e.hard * 3), 0.5 + e.hard * 1.2); else if (Math.random() < 0.3) this.dust(e.pos, 1, 0.4); break;
      }
      case 'beast': { const s = this.steeds.find((k) => k.h.id === e.horse); if (!s) break; if (e.stopped) this.sparks.burst(e.pos, 10, 2.4); else if (gore.on && !e.dead) { s.hurt(e.pos, e.harm); this.spray(e.pos, t3.set(rnd(), 0.3, rnd()), 10 + Math.round(24 * Math.min(1, e.harm)), 1.6, -1); if (e.by >= 0) this.smear(e.by, 0.3); } if (e.dead) setTimeout(() => this.dust(e.pos, 22, 1.8), 350); break; }
      case 'blaze': if (e.what === 'burst') this.blaze?.burst(e.pos); break;
      case 'tusker': if (e.what === 'quake') { for (let k = 0; k < 5; k++) setTimeout(() => this.dust({ x: e.pos.x + rnd(1.6), y: 0.1, z: e.pos.z + rnd(1.6) }, 26, 2.6), 500 + k * 90); } else if (e.what === 'tower') { this.chips(e.pos, 30); setTimeout(() => { this.dust({ ...e.pos, y: 0.1 }, 30, 2); this.chips({ ...e.pos, y: 0.6 }, 40); }, 750); } else if (e.what === 'trunk' && gore.on) this.spray(e.pos, t3.set(rnd(), 0.6, rnd()), 60, 2.6, -1); else if (e.what === 'swat') this.dust(e.pos, 8, 1.2); break;
      case 'trample': this.dust(e.pos, 6, 1); break;
      case 'wild': if (e.what === 'maul' && gore.on) this.spray(e.pos, t3.set(rnd(), 0.5, rnd()), 26, 2, -1); if (e.what === 'maul' || e.what === 'come') this.dust({ x: e.pos.x, y: 0.1, z: e.pos.z }, 8, 1.3); break;
      case 'stick': if (e.into === 'ground') this.dust(e.pos, 2, 0.4); else this.chips(e.pos, 3); break;
      case 'splinter': case 'split': { this.chips(e.pos, e.type === 'split' ? 34 : 60); for (const [k, { arm }] of this.arms) if (k.broken) arm.mesh.visible = false; break; }
      case 'step': {
        const b = this.ground.at(e.pos.x, e.pos.z), was = this.feet.get(e.who) ?? 0, now = b > 0.35 ? 1 : was * 0.72, who = w.fighters[e.who]; this.feet.set(e.who, now);
        const y = who.heading, fx = -Math.sin(y), fz = -Math.cos(y); for (const s of [-0.055, 0.02, 0.085]) { this.ground.stamp(e.pos.x + fx * s, e.pos.z + fz * s, s < 0 ? 0.036 : 0.044, 0.75, 1, 0, 0, 0, 0.6); if (now > 0.16 && gore.on && b < 0.35) this.ground.stamp(e.pos.x + fx * s, e.pos.z + fz * s, 0.036, 0.5 * now); }
        if (Math.random() < 0.45) this.dust(e.pos, 1, 0.45); break;
      }
      case 'land': this.dust(w.fighters[e.who].pos.clone().setY(0), 4 + Math.round(e.hard * 5), 1); break;
    }
  }

  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight; this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // The scene may be drawn smaller than the screen; the finish brings it up to size again from several pictures.
    const f = this.film, dpr = Math.min(devicePixelRatio, this.fixed || this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.25 : 1), out = f ? Math.min(dpr, 2560 / Math.max(w, 1)) : dpr * this.share_(); this.renderer.setPixelRatio(out); this.renderer.setSize(w, h); if (f) { f.o.scale = this.share_(); f.setSize(w * out, h * out); }
  }
  private share_() { return this.fixed || { high: 1, medium: 0.77, low: 0.62 }[this.quality] * this.scale; } /** The size the scene itself is drawn at. */ get drawn(): [number, number] { const c = this.renderer.domElement, k = this.film ? this.share_() : 1; return [Math.round(c.width * k), Math.round(c.height * k)]; }
  /** Without the pass that hangs light in wet air, a storm would be darker than it is meant to be. */ private bare = 1;
  private bright = 1; setBright(k: number) { this.bright = k; if (this.place) { const x = (this.renderer.toneMappingExposure = this.place.look.exposure * (this.place.air?.exposure ?? 1) * this.bare * k); this.film?.setGrade({ exposure: x }); } }
  /** Nothing left to give at this size: the caller may try a plainer picture. */ onSlow = () => {}; /** Room to spare for a good while. */ onEasy = () => {}; private wait = 600;
  /** Share of the screen's own sharpness, 0 to let the game choose, and pictures at a smaller size where memory is short. */
  private fixed = 0; setSharp(k: number) { this.fixed = k; this.scale = 1; this.resize(); }
  /** Single things set apart from the overall quality. */
  private apart: Record<Part, string> = { shade: 'auto', crowd: 'auto', glow: 'auto', skins: 'auto', corners: 'auto', mirror: 'auto', blur: 'auto', air: 'auto', focus: 'auto' }; private level(k: 'shade' | 'crowd'): Quality { const v = this.apart[k]; return v === 'auto' ? this.quality : (v as Quality); }
  setPart(k: Part, v: string) { if (this.apart[k] === v) return; this.apart[k] = v; if (k === 'shade') this.place?.setShade(this.level('shade')); else if (k === 'glow' || k === 'corners' || k === 'mirror' || k === 'blur' || k === 'air' || k === 'focus') this.finish(); else if (k === 'skins') this.share(); else if (this.crowd) this.crowd.detail = { high: 26, medium: 18, low: 13 }[this.level('crowd')]; }
  private share() { setShare(this.apart.skins === 'auto' ? { high: 1, medium: 1, low: 0.5 }[this.quality] : +this.apart.skins); }
  setQuality(q: Quality) { const same = q === this.quality && !!this.place; this.quality = q; this.share(); if (same) return; this.scale = 1; this.place?.setQuality(q); this.place?.setShade(this.level('shade')); this.resize(); this.finish(); }
  /** A body has come down here. */
  landed(p: { x: number; z: number }, k: number) { this.dust({ x: p.x, y: 0.03, z: p.z }, Math.round(8 + 12 * k), 0.8 + 0.6 * k); this.ground.stamp(p.x, p.z, 0.4, 0.35, 1); }
  /** How long the screen itself takes over a picture. Some show thirty, forty or fifty a second whatever they are given, and are not to be mistaken for a slow machine. */
  private beat = 16.7; private runs: number[] = []; private before = 0;
  private listen(ms: number) {
    this.runs.push(ms); if (this.runs.length < 90) return; const a = this.runs.sort((x, y) => x - y), mid = a[45], low = a[9], high = a[81]; this.runs = [];
    if (high - low < mid * 0.12) { for (const hz of [30, 40, 48, 50, 60]) if (Math.abs(mid - 1000 / hz) < 0.9) { if (this.before && mid > this.before * 0.96) this.beat = 1000 / hz; this.before = mid; return; } }
    this.before = mid; if (mid < this.beat * 0.94) this.beat = Math.max(16.7, mid);
  }
  /** Trade sharpness for smoothness when the machine cannot keep up. */
  adapt(ms: number, cap = 0) {
    this.listen(ms); const goal = Math.max(this.beat, cap); if (ms > goal * 1.26) { this.slow += ms > 60 ? 4 : ms > 34 ? 2 : 1; this.fast = Math.max(0, this.fast - 40); } else if (ms < goal * 1.08) { this.fast++; this.slow = Math.max(0, this.slow - 2); } else { this.slow = Math.max(0, this.slow - 1); }
    const down = () => { this.slow = this.fast = 0; this.wait = Math.min(20000, this.wait * 2); };
    if (this.fixed) { if (this.slow > 120) { down(); this.onSlow(); } } else if (this.slow > 45 && this.scale > 0.45) { this.scale = Math.max(0.45, this.scale - 0.12); down(); this.resize(); } else if (this.slow > 90) { down(); this.onSlow(); } else if (this.fast > this.wait * 3 && this.scale >= 1) { this.fast = 0; this.onEasy(); } else if (this.fast > this.wait && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.08); this.fast = 0; this.resize(); }
  }
  private lately = 1 / 60;
  render() { if (this.film) { this.film.fade.value = this.fade.value; this.film.render(this.lately); } else this.renderer.render(this.scene, this.camera); }
}
const t1 = new V(), t2 = new V(), t3 = new V();
export { gore };
