// Graphics programs are compiled a few at a time, off to one side. Left to itself the renderer compiles whatever a frame needs before it
// draws that frame, all in one go, and on Windows a hundred programs in one go can hold up the graphics card and the whole machine with it.
// Here nothing ever waits inside a frame: a thing whose program is not ready is left out of the picture until it is.
import type * as THREE from 'three/webgpu';

type Pipe = object; interface Thing { pipeline: Pipe | null }
interface Backend { isWebGPUBackend?: boolean; createRenderPipeline(o: Thing, promises: Promise<unknown>[] | null): void; draw(o: Thing, info: unknown): void; gl?: WebGL2RenderingContext; device?: { queue: { onSubmittedWorkDone(): Promise<void> } }; get(o: object): { shaderGPU?: unknown } }
/** How many are compiled side by side. */ const HANDS = 3;
const queue: (() => Promise<unknown>)[] = []; let busy = 0, waiting: Promise<unknown>[] = [];
/** Called as programs are finished. */ export const making = { done: 0, total: 0, onchange: () => {} };

const breath = () => new Promise<void>((n) => setTimeout(n, 0));
function next() {
  while (busy < HANDS && queue.length) { const job = queue.shift()!; busy++; void breath().then(job).catch((e) => console.warn('A program would not compile:', e)).then(() => { busy--; making.done++; making.onchange(); next(); }); }
}
/** Teach a renderer to compile gently. Call once, after it has started. */
export function gently(r: THREE.WebGPURenderer) {
  const b = r.backend as unknown as Backend, make = b.createRenderPipeline.bind(b);
  b.createRenderPipeline = (o, promises) => {
    const pipe = o.pipeline as Pipe & { vertexProgram: object; fragmentProgram: object }; making.total++;
    const p = new Promise<void>((ok) => queue.push(async () => {
      try {
        // What it was for may have gone while it stood in line.
        if (!b.isWebGPUBackend && (!b.get(pipe.vertexProgram).shaderGPU || !b.get(pipe.fragmentProgram).shaderGPU)) return;
        const was = o.pipeline, wait: Promise<unknown>[] = []; o.pipeline = pipe; try { make(o, wait); } finally { o.pipeline = was; } await Promise.all(wait);
      } finally { ok(); }
    }));
    (promises ?? waiting).push(p); next();
  };
  const paint = b.draw.bind(b);
  b.draw = (o, info) => { const p = o.pipeline; if (p && !seen.has(p)) { if (easing && firsts >= FIRSTS) { left = true; return; } firsts++; seen.add(p); } paint(o, info); };
  idle = async () => {
    if (b.device) return b.device.queue.onSubmittedWorkDone(); const gl = b.gl; if (!gl) return; const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush();
    for (let k = 0; k < 3000 && !gl.isContextLost(); k++) { const q = gl.clientWaitSync(s, 0, 0); if (q === gl.ALREADY_SIGNALED || q === gl.CONDITION_SATISFIED) break; await new Promise((n) => setTimeout(n, 4)); } gl.deleteSync(s);
  };
}
/** The first use of a program costs the card more than any later one. While a scene is made ready, only a few are used for the first time in each picture. */
const FIRSTS = 6; const seen = new WeakSet<Pipe>(); let easing = false, firsts = 0, left = false; let idle = async () => {};
/** Draw again and again until nothing is missing from the picture, and never give the card more before it has done what it has. */
export async function until(draw: () => void, most = 80) {
  easing = true; try {
    for (let k = 0; k < most; k++) { waiting = []; firsts = 0; left = false; if (k === most - 1) easing = false; draw(); const w = waiting; waiting = []; await idle(); if (!w.length && !left) return; await Promise.all(w); await breath(); }
  } finally { easing = false; }
}
