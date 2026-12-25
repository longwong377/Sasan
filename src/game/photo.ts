// A picture of the moment: time stands still, the camera goes where you like, and what you see can be kept.
import * as THREE from 'three/webgpu';
import type { Pad } from './pad';

const v = new THREE.Vector3(), HELD = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'ShiftLeft', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
export class Photo {
  on = false; private yaw = 0; private pitch = 0; private roll = 0; private fov = 40; private drag = false; private down = new Set<string>(); private snap = false; private home = new THREE.Vector3(); private was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 40 };
  constructor(private canvas: HTMLCanvasElement, private camera: THREE.PerspectiveCamera, private words: HTMLElement, private pad: Pad, private left: () => void, private said: (t: string) => void) {
    canvas.addEventListener('pointerdown', (e) => { if (!this.on) return; this.drag = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } });
    for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, () => { this.drag = false; });
    canvas.addEventListener('pointermove', (e) => { if (this.on && this.drag) this.turn(-e.movementX * 0.0045, -e.movementY * 0.0045); });
    canvas.addEventListener('wheel', (e) => { if (!this.on) return; e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
    addEventListener('keyup', (e) => { this.down.delete(e.code); }); addEventListener('blur', () => { this.down.clear(); this.drag = false; });
    addEventListener('keydown', (e) => { if (!this.on) return; if (HELD.includes(e.code)) { this.down.add(e.code); e.preventDefault(); return; } if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } else if (e.code === 'KeyH') this.words.hidden = !this.words.hidden; else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.snap = true; } }, true);
  }
  /** `at`: what the picture is about. The camera may not go further from it than a stone's throw. */
  open(at: THREE.Vector3) {
    const c = this.camera, e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.was.p.copy(c.position); this.was.q.copy(c.quaternion); this.was.fov = c.fov; this.home.copy(at); this.yaw = e.y; this.pitch = e.x; this.roll = 0; this.fov = c.fov; this.on = true; this.words.hidden = false; this.down.clear(); this.canvas.focus();
  }
  close() { if (!this.on) return; const c = this.camera; this.on = this.drag = false; this.words.hidden = true; c.position.copy(this.was.p); c.quaternion.copy(this.was.q); c.fov = this.was.fov; c.updateProjectionMatrix(); this.left(); }
  private turn(y: number, p: number) { const k = this.fov / 50; this.yaw += y * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + p * k)); }
  private zoom(k: number) { this.fov = Math.max(8, Math.min(85, this.fov * k)); }
  frame(dt: number) {
    const c = this.camera, d = this.down, P = this.pad, live = P.live, has = (a: string, b = a) => (d.has(a) || d.has(b) ? 1 : 0), fast = (d.has('ShiftLeft') ? 3.2 : 1) * dt * 1.8 * Math.min(1, this.fov / 34);
    let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), z = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'), y = has('KeyE') - has('KeyQ'); this.roll = Math.max(-0.8, Math.min(0.8, this.roll + (has('KeyZ') - has('KeyX')) * dt * 0.5));
    if (live) { x += P.lx; z += P.ly; this.turn(-P.rx * dt * 1.6, -P.ry * dt * 1.3); if (P.tapped(12)) y += 8; if (P.tapped(13)) y -= 8; if (P.tapped(4)) this.zoom(1.12); if (P.tapped(5)) this.zoom(1 / 1.12); if (P.tapped(0)) this.snap = true; if (P.tapped(1)) { this.close(); return; } }
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.position.add(v.set(x, 0, z).applyQuaternion(c.quaternion).multiplyScalar(fast)); c.position.y += y * fast; v.copy(c.position).sub(this.home); if (v.length() > 11) c.position.copy(this.home).add(v.setLength(11)); c.position.y = Math.max(0.12, c.position.y);
    c.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  /** Straight after the picture is drawn, while it is still there to be taken. */
  drawn() {
    if (!this.snap) return; this.snap = false;
    this.canvas.toBlob((b) => { if (!b) { this.said('The picture could not be kept.'); return; } const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `sasan-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); this.said('The picture is in your downloads.'); }, 'image/png');
  }
}
