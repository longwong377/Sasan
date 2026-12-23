// Loads the physics engine once. Everything in src/sim runs without a browser,
// so the same fight can run in tests, in bot-versus-bot arenas and later on a co-op host.
import initJolt from 'jolt-physics/wasm-compat';

export type JoltModule = Awaited<ReturnType<typeof initJolt>>;
export let J: JoltModule;

export async function loadJolt(): Promise<JoltModule> {
  if (!J) J = await initJolt();
  return J;
}
