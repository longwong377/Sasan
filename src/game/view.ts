// Everything seen: the grey yard, the mannequins, blades, trails, sparks and blood.
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DIM, PARTS, PART_NAMES, type PartName, type Rigid } from '../sim/rig';
import type { Fighter } from '../sim/fighter';
import type { World } from '../sim/world';
import { YARD } from '../sim/world';
import type { WeaponDef } from '../sim/weapons';

export type Quality = 'high' | 'low';
const V = THREE.Vector3;

export interface Look { body: number; joint: number; sash: number; cap: 'dome' | 'crest' }
export const PERSIAN: Look = { body: 0xa08a64, joint: 0x4a3f2f, sash: 0x2f5f73, cap: 'dome' };
export const DUMMY: Look = { body: 0x8a6f4a, joint: 0x3b2d1e, sash: 0xb08a3c, cap: 'dome' };
export const ROMAN: Look = { body: 0x83868d, joint: 0x3c3e44, sash: 0x8c3a33, cap: 'crest' };

function lathe(profile: [number, number][], sx = 1, sz = 1, seg = 20) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.scale(sx, 1, sz);
  return g;
}

class Figure {
  readonly group = new THREE.Group();
  readonly parts = {} as Record<PartName, THREE.Group>;
  private mats = {} as Record<PartName, THREE.MeshStandardMaterial>;
  private base: THREE.Color;
  private marks: THREE.Mesh[] = [];
  constructor(readonly f: Fighter, look: Look) {
    this.base = new THREE.Color(look.body);
    const joint = new THREE.MeshStandardMaterial({ color: look.joint, roughness: 0.6 });
    const sash = new THREE.MeshStandardMaterial({ color: look.sash, roughness: 0.85 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x8e8b84, roughness: 0.38, metalness: 0.85 });
    const add = (n: PartName, g: THREE.BufferGeometry, m: THREE.Material, y = 0, x = 0, z = 0) => {
      const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; this.parts[n].add(mesh); return mesh;
    };
    for (const n of PART_NAMES) {
      const grp = new THREE.Group(); this.parts[n] = grp; this.group.add(grp);
      const mat = new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.62 }); this.mats[n] = mat;
      if (n === 'pelvis') {
        add(n, lathe([[0, -0.13], [0.09, -0.12], [0.15, -0.05], [0.155, 0.02], [0.135, 0.1], [0.12, 0.15], [0, 0.16]], 1, 0.72), mat);
        add(n, lathe([[0.142, -0.012], [0.15, 0], [0.148, 0.022], [0.138, 0.032]], 1, 0.74), sash, 0.075);
      } else if (n === 'chest') {
        add(n, lathe([[0, -0.2], [0.115, -0.19], [0.13, -0.1], [0.165, 0.03], [0.178, 0.1], [0.15, 0.17], [0.07, 0.205], [0.052, 0.27], [0, 0.27]], 1.02, 0.68), mat);
        // Shoulder belt: a flat band that follows the chest's own oval section.
        const band: number[] = [], ix: number[] = []; const N = 40;
        for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2, y = 0.03 + 0.135 * Math.sin(t), r = 0.139 + 0.047 * Math.min(1, Math.max(0, (y + 0.1) / 0.2)); for (const o of [-0.017, 0.017]) band.push(Math.sin(t) * r * 1.03, y + o + 0.01, Math.cos(t) * r * 0.71); if (i < N) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(band, 3)); bg.setIndex(ix); bg.computeVertexNormals();
        const cloth = sash.clone(); cloth.side = THREE.DoubleSide; add(n, bg, cloth);
      } else if (n === 'head') {
        add(n, lathe([[0, -0.135], [0.045, -0.13], [0.075, -0.08], [0.09, 0], [0.088, 0.05], [0.06, 0.105], [0, 0.125]], 0.92, 1.08), mat);
        const nose = add(n, new THREE.ConeGeometry(0.016, 0.05, 6), mat, -0.012, 0, -0.097); nose.scale.z = 1.4;
        const cap = lathe([[0.096, 0], [0.095, 0.035], [0.075, 0.09], [0.035, 0.125], [0, 0.14]], 0.95, 1.1);
        add(n, cap, metal, 0.02);
        if (look.cap === 'dome') add(n, new THREE.SphereGeometry(0.018, 10, 8), metal, 0.165);
        else { const c = add(n, new THREE.BoxGeometry(0.014, 0.05, 0.19), sash, 0.155); c.position.z = 0.012; }
      } else if (n.startsWith('upperArm')) {
        const h = DIM.upperArm / 2;
        add(n, lathe([[0, -h], [0.036, -h + 0.01], [0.044, -0.02], [0.052, 0.07], [0.045, h - 0.01], [0, h]]), mat);
        add(n, new THREE.SphereGeometry(0.056, 16, 12), joint, h - 0.005); add(n, new THREE.SphereGeometry(0.04, 14, 10), joint, -h);
      } else if (n.startsWith('foreArm')) {
        const h = DIM.foreArm / 2;
        add(n, lathe([[0, -h + 0.05], [0.026, -h + 0.055], [0.032, -0.04], [0.042, 0.06], [0.036, h - 0.02], [0, h]]), mat);
        const fist = add(n, new THREE.SphereGeometry(0.043, 14, 10), joint, -h + 0.005); fist.scale.set(0.8, 1.05, 1.1);
      } else if (n.startsWith('thigh')) {
        const h = DIM.thigh / 2;
        add(n, lathe([[0, -h], [0.05, -h + 0.02], [0.062, -0.05], [0.08, 0.1], [0.078, h - 0.03], [0, h]]), mat);
        add(n, new THREE.SphereGeometry(0.056, 16, 12), joint, -h);
      } else if (n.startsWith('shin')) {
        const h = DIM.shin / 2;
        add(n, lathe([[0, -h], [0.032, -h + 0.01], [0.037, -0.08], [0.055, 0.07], [0.048, h - 0.02], [0, h]]), mat);
        add(n, new THREE.SphereGeometry(0.036, 12, 10), joint, -h);
      } else {
        const g = new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2 + 0.25); g.scale(0.047, 0.075, 0.13);
        add(n, g, joint, -0.02);
      }
    }
  }
  sync(a: number) {
    for (const n of PART_NAMES) {
      pose(this.parts[n], this.f.rig.parts[n], a);
      const w = Math.min(1, this.f.wounds[n]);
      this.mats[n].color.copy(this.base).lerp(gore.on ? RED : BRUISE, w * 0.55);
    }
  }
  mark(part: PartName, local: { x: number; y: number; z: number }, size: number, across: boolean) {
    const g = this.parts[part], m = new THREE.Mesh(markGeo, gore.on ? markMat : bruiseMat);
    const p = new V(local.x, local.y, local.z), d = PARTS[part];
    // Sit the wound on the visible surface rather than the slightly larger physics shape.
    const r = Math.hypot(p.x, p.z), max = d.capsule ? d.half[0] * 0.98 : Math.max(0.05, r * 0.94);
    if (r > max) { p.x *= max / r; p.z *= max / r; }
    m.position.copy(p); m.lookAt(p.x * 2, p.y, p.z * 2);
    m.scale.set(across ? size * 1.9 : size * 0.7, across ? size * 0.45 : size * 0.7, 0.012);
    m.rotation.z += (Math.random() - 0.5) * 1.2; g.add(m); this.marks.push(m);
    if (this.marks.length > 30) this.marks.shift()!.removeFromParent();
  }
}
const RED = new THREE.Color(0x5e1511), BRUISE = new THREE.Color(0x4b4038);
export const gore = { on: true };
const markGeo = new THREE.SphereGeometry(1, 12, 8);
const markMat = new THREE.MeshStandardMaterial({ color: 0x6d0d0a, roughness: 0.25 });
const bruiseMat = new THREE.MeshStandardMaterial({ color: 0x3a312b, roughness: 0.9 });

const tp = new V(), tq = new THREE.Quaternion();
function pose(o: THREE.Object3D, r: Rigid, a: number) {
  o.position.copy(tp.copy(r.prevP).lerp(r.p, a)); o.quaternion.copy(tq.copy(r.prevQ).slerp(r.q, a));
}

function bladeGeometry(from: number, to: number, w: number, tipLen: number) {
  // Diamond section: a real edge on both sides and a ridge down the middle.
  const rows = [[from, w], [to - tipLen, w * 0.8], [to - tipLen * 0.35, w * 0.42], [to, 0]], t = 0.0045;
  const pos: number[] = [];
  const ring = (y: number, hw: number) => [[hw, y, 0], [0, y, hw ? t : 0], [-hw, y, 0], [0, y, hw ? -t : 0]];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = ring(rows[i][0], rows[i][1]), b = ring(rows[i + 1][0], rows[i + 1][1]);
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; pos.push(...a[k], ...a[n], ...b[n], ...a[k], ...b[n], ...b[k]); }
  }
  // Wind outward.
  for (let i = 0; i < pos.length; i += 9) for (let c = 0; c < 3; c++) { const s = pos[i + 3 + c]; pos[i + 3 + c] = pos[i + 6 + c]; pos[i + 6 + c] = s; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

export function weaponMesh(d: WeaponDef): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xd4d6d8, metalness: 1, roughness: 0.24, side: THREE.DoubleSide });
  const iron = new THREE.MeshStandardMaterial({ color: 0x55534f, metalness: 0.9, roughness: 0.45 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.85 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  for (const p of d.pieces) {
    const [a, b, c] = p.half;
    if (p.zone === 'haft') add(new THREE.CylinderGeometry(a * 0.95, a * 0.95, b * 2, 10), grip, p.y);
    else if (p.zone === 'guard') add(new THREE.BoxGeometry(a * 2, b * 1.5, c * 2), iron, p.y);
    else if (p.zone === 'pommel') { const o = add(new THREE.SphereGeometry(1, 12, 8), iron, p.y); o.scale.set(a, b * 1.2, c * 1.3); }
    else if (p.zone === 'head') {
      add(new THREE.CylinderGeometry(a * 0.55, a * 0.55, b * 2.1, 12), iron, p.y);
      for (let i = 0; i < 8; i++) { const o = add(new THREE.BoxGeometry(a * 0.62, b * 1.7, 0.009), iron, p.y); const t = (i / 8) * Math.PI * 2; o.position.x = Math.cos(t) * a * 0.72; o.position.z = Math.sin(t) * a * 0.72; o.rotation.y = -t; }
      add(new THREE.SphereGeometry(a * 0.5, 10, 8), iron, p.y + b);
    }
  }
  if (d.sharp) { const first = d.pieces.find((p) => p.zone === 'blade')!; add(bladeGeometry(first.y - first.half[1], d.length, first.half[0], 0.13), steel, 0); }
  return g;
}

/** The ribbon of light a fast blade leaves. */
class Trail {
  readonly mesh: THREE.Mesh; private pts: THREE.Vector3[] = []; private pos: Float32Array; private col: Float32Array; private n = 16;
  constructor() {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 6); this.col = new Float32Array(this.n * 8);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    const ix: number[] = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }
  update(base: THREE.Vector3, tip: THREE.Vector3, power: number) {
    if (!this.pts.length) for (let i = 0; i < this.n; i++) this.pts.push(base.clone(), tip.clone());
    this.pts.unshift(this.pts[this.n * 2 - 2].copy(base), this.pts[this.n * 2 - 1].copy(tip)); this.pts.length = this.n * 2;
    this.strength.unshift(power); this.strength.length = this.n;
    for (let i = 0; i < this.n; i++) {
      this.pts[i * 2].toArray(this.pos, i * 6); this.pts[i * 2 + 1].toArray(this.pos, i * 6 + 3);
      const a = (this.strength[i] ?? 0) * (1 - i / (this.n - 1)) ** 1.5;
      this.col.set([1, 0.97, 0.9, 0, 1, 0.97, 0.9, a * 0.42], i * 8);
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
  private strength: number[] = [];
}

class Specks {
  readonly mesh: THREE.InstancedMesh; private i = 0; private p: THREE.Vector3[] = []; private v: THREE.Vector3[] = []; private life: Float32Array; private m = new THREE.Matrix4();
  constructor(private n: number, mat: THREE.Material, private size: number, private g: number, private ttl: number, private land?: (p: THREE.Vector3) => void) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), mat, n); this.mesh.frustumCulled = false; this.life = new Float32Array(n);
    for (let k = 0; k < n; k++) { this.p.push(new V(0, -9, 0)); this.v.push(new V()); this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0)); }
  }
  burst(at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, count: number, speed: number, spread: number) {
    for (let k = 0; k < count; k++) {
      const j = this.i++ % this.n; this.p[j].set(at.x, at.y, at.z); this.life[j] = this.ttl * (0.5 + Math.random() * 0.5);
      const r = () => (Math.random() - 0.5) * 2 * spread;
      this.v[j].set(dir.x + r(), dir.y + r() + 0.3, dir.z + r()).multiplyScalar(speed * (0.3 + Math.random() * 0.8));
    }
  }
  update(dt: number) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt; this.v[k].y -= this.g * dt; this.p[k].addScaledVector(this.v[k], dt);
      if (this.p[k].y < 0.01) { this.life[k] = 0; this.land?.(this.p[k]); }
      const s = this.life[k] <= 0 ? 0 : this.size * Math.min(1, this.life[k] * 6);
      this.mesh.setMatrixAt(k, this.m.makeScale(s, s, s).setPosition(this.p[k]));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!;
  x.fillStyle = '#8f8d88'; x.fillRect(0, 0, 1024, 1024);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Square fired-brick paving.
  for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) {
    const l = 132 + r() * 16; x.fillStyle = `rgb(${l},${l - 2},${l - 7})`; x.fillRect(i * 128 + (j % 2) * 64 + 2, j * 128 + 2, 124, 124);
  }
  for (let i = 0; i < 9000; i++) { const l = 105 + r() * 70; x.fillStyle = `rgba(${l},${l},${l - 6},.16)`; x.fillRect(r() * 1024, r() * 1024, 1 + r() * 4, 1 + r() * 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class View {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.05, 90);
  readonly renderer: THREE.WebGPURenderer;
  private sun: THREE.DirectionalLight;
  private figures: Figure[] = []; private blades: { mesh: THREE.Group; r: World['weapons'][number]; trail: Trail }[] = [];
  private actors = new THREE.Group();
  private sparks: Specks; private blood: Specks; private dust: Specks; private pools: THREE.InstancedMesh; private poolI = 0;
  private scale = 1; private slow = 0; private fast = 0; quality: Quality = 'high';

  constructor(private host: HTMLElement, forceWebGL: boolean) {
    this.renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);
    const sky = new THREE.Color(0xb9c2c9); this.scene.background = sky; this.scene.fog = new THREE.Fog(sky, 16, 46);
    this.scene.add(new THREE.HemisphereLight(0xc4d3e4, 0x6b5f52, 0.55));
    const sun = (this.sun = new THREE.DirectionalLight(0xffe4c2, 3.4)); sun.position.set(-9, 8.2, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -13; sc.right = sc.top = 13; sc.near = 1; sc.far = 34; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
    this.scene.add(sun, this.actors);
    this.yard();
    this.sparks = new Specks(90, new THREE.MeshBasicMaterial({ color: 0xffd58a }), 0.0075, 9.8, 0.35);
    this.blood = new Specks(260, new THREE.MeshStandardMaterial({ color: 0x7a0f0b, roughness: 0.2 }), 0.012, 9.8, 1.4, (p) => this.pool(p, 0.02 + Math.random() * 0.035));
    this.dust = new Specks(90, new THREE.MeshStandardMaterial({ color: 0xa9a299, transparent: true, opacity: 0.35, roughness: 1 }), 0.03, 1.2, 0.7);
    this.pools = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a0c09, roughness: 0.22, polygonOffset: true, polygonOffsetFactor: -2 }), 320);
    this.pools.receiveShadow = true; this.pools.frustumCulled = false;
    this.clearPools();
    this.scene.add(this.sparks.mesh, this.blood.mesh, this.dust.mesh, this.pools);
    addEventListener('resize', () => this.resize());
  }
  async init() {
    await this.renderer.init();
    try {
      const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.3;
    } catch (e) { console.warn('No reflections:', e); }
    this.resize();
  }
  get backend() { return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; }

  private yard() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x8d8c89, roughness: 0.93 }), dark = new THREE.MeshStandardMaterial({ color: 0x6a6966, roughness: 0.95 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; this.scene.add(o); return o; };
    const g = add(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.94 }), 0, 0, 0); g.castShadow = false;
    // Three walls with blind niches; the fourth opens in one tall parabolic vault. Shapes only, no ornament yet.
    const arch = (w: number, h: number) => { const p = new THREE.Path(); p.moveTo(-w, 0); for (let i = 0; i <= 24; i++) { const x = -w + (2 * w * i) / 24; p.lineTo(x, h * (1 - Math.abs(x / w) ** 2.6)); } p.lineTo(w, 0); return p; };
    const wall = (iwan: boolean) => {
      const s = new THREE.Shape(); const H = iwan ? 8.2 : 4.4, W = YARD + 0.6; s.moveTo(-W, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(-W, H); s.closePath();
      const at = (px: number, w: number, h: number) => { const pts = arch(w, h).getPoints().map((q) => new THREE.Vector2(q.x + px, q.y + 0.001)); s.holes.push(new THREE.Path(pts)); };
      if (iwan) { at(0, 3.1, 7); at(-6.2, 1, 3); at(6.2, 1, 3); } else for (const x of [-6.6, -3.3, 0, 3.3, 6.6]) at(x, 1.05, 3);
      return new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false });
    };
    const Y = YARD;
    const place = (iwan: boolean, x: number, z: number, ry: number) => { add(wall(iwan), stone, x, 0, z, ry); const b = add(new THREE.BoxGeometry(2 * Y + 1.2, iwan ? 8.2 : 4.4, 0.3), dark, x, (iwan ? 8.2 : 4.4) / 2, z, ry); b.translateZ(iwan ? -3 : -0.02); const c = add(new THREE.BoxGeometry(2 * Y + 1.6, 0.22, 1), stone, x, iwan ? 8.3 : 4.5, z, ry); c.translateZ(0.35); };
    place(true, 0, -Y - 0.7, 0); place(false, 0, Y + 0.7, Math.PI); place(false, -Y - 0.7, 0, Math.PI / 2); place(false, Y + 0.7, 0, -Math.PI / 2);
    for (const x of [-3.3, 3.3]) add(new THREE.BoxGeometry(0.4, 8.2, 3), dark, x, 4.1, -Y - 2.2);
  }

  populate(w: World, looks: [Look, Look]) {
    this.actors.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry !== markGeo) o.geometry.dispose(); });
    this.actors.clear(); this.clearPools();
    this.figures = w.fighters.map((f, i) => new Figure(f, looks[i]));
    this.blades = w.weapons.map((r) => ({ r, mesh: weaponMesh(r.def), trail: new Trail() }));
    for (const f of this.figures) this.actors.add(f.group);
    for (const b of this.blades) this.actors.add(b.mesh, b.trail.mesh);
  }
  hideHead(i: number, hide: boolean) { this.figures[i].parts.head.visible = !hide; }

  sync(a: number, dt: number) {
    for (const f of this.figures) f.sync(a);
    for (const b of this.blades) {
      pose(b.mesh, b.r, a);
      const at = (y: number) => new V(0, y, 0).applyQuaternion(b.mesh.quaternion).add(b.mesh.position);
      const holder = b.r.holder >= 0 ? this.figures[b.r.holder].f : null, v = holder ? holder.tipVel.length() : 0;
      if (dt > 0) b.trail.update(at(b.r.def.length * 0.45), at(b.r.def.length), holder ? Math.max(0, Math.min(1, (v - 7) / 12)) : 0);
    }
    for (const f of this.figures) if (f.f.bleed > 0.004 && gore.on && Math.random() < f.f.bleed * dt * 500) this.drip(f);
    this.sparks.update(dt); this.blood.update(dt); this.dust.update(dt);
  }
  private drip(f: Figure) {
    let worst: PartName = 'chest', w = 0; for (const n of PART_NAMES) if (f.f.wounds[n] > w) { w = f.f.wounds[n]; worst = n; }
    const p = f.parts[worst].position; this.blood.burst(p, { x: 0, y: -0.3, z: 0 }, 1, 0.4, 0.5);
  }
  wound(victim: number, part: PartName, local: { x: number; y: number; z: number }, at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, power: number, sharp: boolean) {
    this.figures[victim].mark(part, local, 0.022 + 0.03 * Math.min(1, power), sharp);
    if (gore.on && sharp) this.blood.burst(at, { x: dir.x * 0.8, y: 0.2, z: dir.z * 0.8 }, Math.round(6 + 40 * Math.min(1.2, power)), 1.6 + 2.4 * power, 0.55);
    else this.dust.burst(at, dir, 8, 1.2, 0.7);
  }
  spark(at: { x: number; y: number; z: number }, power: number) { this.sparks.burst(at, { x: 0, y: 0.4, z: 0 }, Math.round(4 + 22 * power), 2 + 3 * power, 1); }
  puff(at: { x: number; y: number; z: number }, n: number) { this.dust.burst(at, { x: 0, y: 0.25, z: 0 }, n, 0.7, 0.9); }
  private pm = new THREE.Matrix4();
  private pool(p: THREE.Vector3, r: number) { this.pools.setMatrixAt(this.poolI++ % 320, this.pm.makeScale(r, 1, r * (0.7 + Math.random() * 0.6)).setPosition(p.x, 0.004 + (this.poolI % 9) * 0.0004, p.z)); this.pools.instanceMatrix.needsUpdate = true; }
  private clearPools() { for (let i = 0; i < 320; i++) this.pools.setMatrixAt(i, this.pm.makeScale(0, 0, 0)); this.pools.instanceMatrix.needsUpdate = true; }

  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const cap = this.quality === 'high' ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1) * 0.8;
    this.renderer.setPixelRatio(cap * this.scale); this.renderer.setSize(w, h);
  }
  setQuality(q: Quality) { this.quality = q; this.scale = 1; this.sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.resize(); }
  /** Trade sharpness for smoothness when the machine cannot keep up. */
  adapt(ms: number) {
    if (ms > 21) { this.slow++; this.fast = 0; } else if (ms < 13) { this.fast++; this.slow = 0; } else { this.slow = Math.max(0, this.slow - 1); }
    if (this.slow > 45 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale - 0.12); this.slow = 0; this.resize(); }
    else if (this.fast > 600 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.08); this.fast = 0; this.resize(); }
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
