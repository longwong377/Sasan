// Pictures are packed into the graphics card's own compressed form (BC7, mode 6) as they arrive: a quarter of the memory, and quicker to
// read. The card does the packing: every four by four block of a picture is one pixel of a drawing whose colour is the packed block.
const VERT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D pic; uniform int level; uniform bool srgb; out uvec4 block;
vec4 px[16];
const float W[16] = float[16](0., 4., 9., 13., 17., 21., 26., 30., 34., 38., 43., 47., 51., 55., 60., 64.);
uvec4 bits; int at_ = 0;
void put(uint v, int n) { int w = at_ >> 5, s = at_ & 31; bits[w] |= v << s; if (s + n > 32) bits[w + 1] |= v >> (32 - s); at_ += n; }
/** The nearest end colour that can be written down: seven bits a channel and one shared last bit. */
void settle(vec4 e, bool solid, out uvec4 q, out uint p) {
  float best = 1e9; for (uint b = solid ? 1u : 0u; b < 2u; b++) { vec4 k = clamp(floor((e - float(b)) * .5 + .5), 0., 127.), d = k * 2. + float(b) - e; float s = dot(d, d); if (s < best) { best = s; q = uvec4(k); p = b; } }
}
void main() {
  ivec2 o = ivec2(gl_FragCoord.xy) * 4, top = textureSize(pic, level) - 1; vec4 mean = vec4(0.); float low = 255.;
  for (int i = 0; i < 16; i++) { vec4 c = texelFetch(pic, min(o + ivec2(i & 3, i >> 2), top), level); if (srgb) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c.rgb)); c = floor(clamp(c, 0., 1.) * 255. + .5); px[i] = c; mean += c; low = min(low, c.a); }
  mean /= 16.; bool solid = low > 254.; mat4 cov = mat4(0.); for (int i = 0; i < 16; i++) { vec4 d = px[i] - mean; cov += outerProduct(d, d); }
  // The line the colours lie along, then the colours at its two ends, then the ends moved to where they miss least.
  vec4 ax = cov[0]; if (cov[1][1] > cov[0][0]) ax = cov[1]; if (cov[2][2] > max(cov[0][0], cov[1][1])) ax = cov[2]; if (cov[3][3] > max(max(cov[0][0], cov[1][1]), cov[2][2])) ax = cov[3]; float n = length(ax); ax = n > 0. ? ax / n : vec4(.5); for (int k = 0; k < 6; k++) { vec4 v = cov * ax; float l = length(v); if (l > 1e-4) ax = v / l; }
  float a = 1e9, b = -1e9; for (int i = 0; i < 16; i++) { float t = dot(px[i] - mean, ax); a = min(a, t); b = max(b, t); }
  vec4 e0 = clamp(mean + ax * a, 0., 255.), e1 = clamp(mean + ax * b, 0., 255.); uvec4 q0, q1, bq0, bq1; uint p0, p1, bp0, bp1; int ix[16], bx[16]; float least = 1e12;
  for (int turn = 0; turn < 3; turn++) {
    settle(e0, solid, q0, p0); settle(e1, solid, q1, p1); vec4 c0 = vec4(q0 * 2u + p0), c1 = vec4(q1 * 2u + p1), d = c1 - c0; float dd = max(dot(d, d), 1e-6), miss = 0., aa = 0., ab = 0., bb = 0.; vec4 xa = vec4(0.), xb = vec4(0.);
    for (int i = 0; i < 16; i++) { int g = int(clamp(dot(px[i] - c0, d) / dd, 0., 1.) * 15. + .5); float w = W[g] / 64.; vec4 r = c0 + d * w - px[i]; miss += dot(r, r); ix[i] = g; aa += (1. - w) * (1. - w); ab += w * (1. - w); bb += w * w; xa += px[i] * (1. - w); xb += px[i] * w; }
    if (miss < least) { least = miss; bq0 = q0; bq1 = q1; bp0 = p0; bp1 = p1; bx = ix; } float det = aa * bb - ab * ab; if (abs(det) < 1e-4) break; e0 = clamp((xa * bb - xb * ab) / det, 0., 255.); e1 = clamp((xb * aa - xa * ab) / det, 0., 255.);
  }
  if (bx[0] > 7) { uvec4 s = bq0; bq0 = bq1; bq1 = s; uint t = bp0; bp0 = bp1; bp1 = t; for (int i = 0; i < 16; i++) bx[i] = 15 - bx[i]; }
  bits = uvec4(0u); put(64u, 7); for (int c = 0; c < 4; c++) { put(bq0[c], 7); put(bq1[c], 7); } put(bp0, 1); put(bp1, 1); put(uint(bx[0]), 3); for (int i = 1; i < 16; i++) put(uint(bx[i]), 4); block = bits;
}`;
export interface Packed { width: number; height: number; data: Uint8Array }
let gl: WebGL2RenderingContext | null | undefined, prog: WebGLProgram, U: Record<string, WebGLUniformLocation | null> = {};
function wake() {
  if (gl !== undefined) return gl; gl = null; try {
    if (typeof OffscreenCanvas === 'undefined' || /[?&](raw|webgpu)\b/.test(location.search)) return null; const g = new OffscreenCanvas(4, 4).getContext('webgl2', { antialias: false, depth: false }); if (!g || !g.getExtension('EXT_texture_compression_bptc')) return null;
    prog = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) { const h = g.createShader(t)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(prog, h); } g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn('squeeze', g.getProgramInfoLog(prog)); return null; } U = Object.fromEntries(['pic', 'level', 'srgb'].map((k) => [k, g.getUniformLocation(prog, k)])); gl = g;
  } catch { gl = null; } return gl;
}
/** Can this machine use packed pictures? */ export const canSqueeze = () => !!wake();
/** Pack a picture and all its smaller copies. Null if it cannot be done; the picture is then used as it is. */
export async function squeeze(pic: ImageBitmap, srgb: boolean): Promise<Packed[] | null> {
  const g = wake(), w0 = pic.width, h0 = pic.height; if (!g || g.isContextLost() || w0 % 4 || h0 % 4 || Math.min(w0, h0) < 64) return null; const out: Packed[] = [], waits: { buf: WebGLBuffer; w: number; h: number; n: number }[] = [];
  const src = g.createTexture(); g.bindTexture(g.TEXTURE_2D, src); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.texImage2D(g.TEXTURE_2D, 0, srgb ? g.SRGB8_ALPHA8 : g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, pic); g.generateMipmap(g.TEXTURE_2D);
  const bw = w0 / 4, bh = h0 / 4, to = g.createRenderbuffer(), fb = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, to); g.renderbufferStorage(g.RENDERBUFFER, g.RGBA32UI, bw, bh); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, to); g.useProgram(prog); g.uniform1i(U.pic, 0); g.uniform1i(U.srgb, srgb ? 1 : 0);
  for (let l = 0, w = w0, h = h0; ; l++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
    const cw = Math.ceil(w / 4), ch = Math.ceil(h / 4), n = cw * ch * 16, buf = g.createBuffer()!; g.uniform1i(U.level, l); g.viewport(0, 0, cw, ch); g.drawArrays(g.TRIANGLES, 0, 3); g.bindBuffer(g.PIXEL_PACK_BUFFER, buf); g.bufferData(g.PIXEL_PACK_BUFFER, n, g.STREAM_READ); g.readPixels(0, 0, cw, ch, g.RGBA_INTEGER, g.UNSIGNED_INT, 0); waits.push({ buf, w, h, n }); if (w === 1 && h === 1) break;
  }
  g.bindBuffer(g.PIXEL_PACK_BUFFER, null); const done = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0)!; g.flush(); for (let k = 0; k < 4000; k++) { const s = g.clientWaitSync(done, 0, 0); if (s === g.ALREADY_SIGNALED || s === g.CONDITION_SATISFIED || g.isContextLost()) break; await new Promise((r) => setTimeout(r, 4)); }
  for (const { buf, w, h, n } of waits) { const data = new Uint8Array(n); g.bindBuffer(g.PIXEL_PACK_BUFFER, buf); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, data); g.deleteBuffer(buf); out.push({ width: w, height: h, data }); }
  g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.deleteSync(done); g.deleteTexture(src); g.deleteRenderbuffer(to); g.deleteFramebuffer(fb); return g.getError() || g.isContextLost() ? null : out;
}
