// Reads the files made by tools/forge: a small header plus squeezed arrays. Works in the browser and in Node.
export type Ref = [kind: string, at: number, size: number];
export interface Pack<M = any> { meta: M; get(r: Ref): any }
const KIND: Record<string, any> = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array };

export async function openPack<M = any>(json: { meta: M; data: string }): Promise<Pack<M>> {
  const s = atob(json.data), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const raw = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return { meta: json.meta, get: ([k, at, n]) => new KIND[k](raw, at, n) };
}
