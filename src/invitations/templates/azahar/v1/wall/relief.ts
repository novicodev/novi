/**
 * A wall of lime plaster with carved letters and niches (`Relief`), branches and figures
 * in relief that grow over it (`Piece`, `Figure`), and the light that crosses it from the
 * side. The graphics card places the pieces, so a leaf can come out of its branch without
 * carving the wall again.
 */
import { ATLAS, PIECES } from "./pieces";
export type Light = { az: number; el: number; sun: [number, number, number]; sky: [number, number, number] };
/** A warm light close to the wall. `reach` is how far it goes. */
export type Glow = { x: number; y: number; k: number; reach: number };
const RANGE = 180, BASE = 50;

/** Distance to the edge of a shape, positive inside. In pixels. */
export function edgeDistance(alpha: Uint8ClampedArray, w: number, h: number) {
  const pass = (inside: boolean) => {
    const g = new Float32Array(w * h), f = new Float32Array(Math.max(w, h)), v = new Int32Array(f.length), z = new Float32Array(f.length + 1);
    for (let i = 0; i < g.length; i++) g[i] = alpha[i * 4 + 3] > 127 === inside ? 1e9 : 0;
    const sweep = (n: number, a: number, s: number) => {
      let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
      for (let q = 0; q < n; q++) f[q] = g[a + q * s];
      for (let q = 1; q < n; q++) { let r = 0; do { const p = v[k]; r = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (r <= z[k] && --k > -1); k++; v[k] = q; z[k] = r; z[k + 1] = 1e9; }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; g[a + q * s] = Math.min(1e9, d * d + f[v[k]]); }
    };
    for (let x = 0; x < w; x++) sweep(h, x, w);
    for (let y = 0; y < h; y++) sweep(w, y * w, 1);
    return g;
  };
  const a = pass(true), b = pass(false), d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) { const v = alpha[i * 4 + 3]; d[i] = v > 4 && v < 251 ? v / 255 - 0.5 : a[i] ? Math.sqrt(a[i]) - 0.5 : 0.5 - Math.sqrt(b[i]); }
  return d;
}

export class Relief {
  w: number; h: number; nx: Float32Array; ny: Float32Array; z: Float32Array; /** Where there is a carved letter, which has a wash of color. */ letter: Uint8Array; /** Who has its textures. */ owner: Painter | null = null; tex: WebGLTexture | null = null; base: WebGLTexture | null = null; W: number; H: number; s: number;
  /** The wall goes on a little over and under what is seen, so the shadows cross from one section to the next. */
  static EXTRA = 130;
  constructor(W: number, H: number, s: number) {
    this.W = W; this.H = H; this.s = s;
    this.w = Math.round(W * s); this.h = Math.round((H + Relief.EXTRA * 2) * s);
    this.nx = new Float32Array(this.w * this.h); this.ny = new Float32Array(this.w * this.h); this.z = new Float32Array(this.w * this.h); this.letter = new Uint8Array(this.w * this.h);
  }
  /** Carves what is drawn. `profile` gives the height for a distance to the edge, in pixels of the page. */
  carve(box: { x: number; y: number; w: number; h: number }, draw: (c: CanvasRenderingContext2D) => void, profile: (d: number) => number, letter = false) {
    const { s } = this, w = Math.ceil(box.w * s), h = Math.ceil(box.h * s), x0 = Math.round(box.x * s), y0 = Math.round((box.y + Relief.EXTRA) * s), surface = document.createElement("canvas");
    surface.width = w; surface.height = h; const c = surface.getContext("2d", { willReadFrequently: true })!; c.scale(s, s); c.translate(-box.x, -box.y); c.fillStyle = "#000"; draw(c);
    const d = edgeDistance(c.getImageData(0, 0, w, h).data, w, h), p = new Float32Array(w * h); for (let i = 0; i < p.length; i++) p[i] = profile(d[i] / s) * s;
    const smooth = (o: Float32Array) => { const r = new Float32Array(o); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; r[k] = (o[k] * 4 + (o[k - 1] + o[k + 1] + o[k - w] + o[k + w]) * 2 + o[k - w - 1] + o[k - w + 1] + o[k + w - 1] + o[k + w + 1]) / 16; } return r; };
    const q = smooth(p);
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const k = j * w + i, gx = (q[k + 1] - q[k - 1]) / 2, gy = (q[k + w] - q[k - w]) / 2, t = Y * this.w + X, l = Math.hypot(gx, gy, 1);
      this.nx[t] += -gx / l; this.ny[t] += gy / l; this.z[t] += q[k] / s; if (letter && q[k] < 0) this.letter[t] = 255;
    }
  }
}

/** Something in relief over the wall, in pixels of the page. `growth` goes from 0 to 1. */
export type Piece = { n: string; x: number; y: number; u: number; turn: number; mirrored: boolean; base: number; growth: number };
/** A length of stem: points with their side and their thickness. */
export type Stem = { x: number; y: number; nx: number; ny: number; r: number };
export type Figure = { image: HTMLImageElement; x: number; y: number; w: number; growth: number };

const VERTEX = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a*.5+.5; v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }`;
const LIGHT = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D g, plaster; uniform vec2 extent, band; uniform vec3 screen; uniform float world, scale; uniform vec3 L, sun, sky, glow; uniform vec3 flame, tint; uniform float reach; uniform vec4 bulbs[12]; uniform int howMany;
float Z(vec2 p){ return texture(g, p/extent).b*${RANGE}.-${BASE}.; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
float shadow(vec2 p, float z, vec2 dir, float tg, float span, float r){
  float s = 1.; for(int i=0;i<18;i++){ float k = (float(i)+.35+r)/18.; float d = 1.+span*k*k; float q = Z(p+vec2(dir.x,-dir.y)*d)-z-d*tg; s = min(s, 1.-q/(1.1+d*.075)); } return clamp(s,0.,1.); }
void main(){
  vec2 p = vec2(v.x*extent.x, band.x+v.y*band.y), w = p/extent; vec4 t = texture(g, w); float z = t.b*${RANGE}.-${BASE}.; vec2 n2 = (t.rg*255.-127.)/127.;
  vec2 q = vec2(p.x, p.y+world)/620.; vec2 c1 = vec2(texture(plaster, vec2(fract(q.x), fract(q.y)*.498+.001)).r, texture(plaster, vec2(fract(q.x), fract(q.y)*.498+.501)).r)-.5;
  float flatness = 1.-.55*smoothstep(1.,9.,abs(z)); vec3 n = normalize(vec3(n2+c1*.34*flatness, sqrt(max(.04,1.-dot(n2,n2)))));
  vec2 b = q*.21+.13; float stain = texture(plaster, vec2(fract(b.x), fract(b.y)*.49)).r-.5;
  float r = ign(gl_FragCoord.xy); float ao = 0.; ao += max(0., textureLod(g,w,2.5).b*${RANGE}.-${BASE}.-z)*.050; ao += max(0., textureLod(g,w,4.).b*${RANGE}.-${BASE}.-z)*.030; ao += max(0., textureLod(g,w,5.5).b*${RANGE}.-${BASE}.-z)*.016; ao = 1./(1.+ao*1.35);
  float tg = L.z/max(.05,length(L.xy)); float d = max(0., dot(n, L)); float s = dot(sun,sun)>.0004 ? shadow(p, z+.9, normalize(L.xy), tg, 110., r) : 0.;
  float sag = 1.+.13*dot((p-screen.xy)/screen.z, vec2(L.x,-L.y)*1.4);
  vec3 col = sun*(d*s/max(.3,L.z+.12))*sag + sky*ao*(.86+.14*n.z) + sun*.10*ao*max(0., dot(n, normalize(vec3(-L.xy,.6))));
  if(glow.z>.001){ vec3 F = vec3(glow.x-p.x, p.y-glow.y, 92.-z); float D = length(F); vec3 f = F/D; float at = glow.z/(1.+pow(D/reach,2.)*1.5); float sv = shadow(p, z+.9, normalize(f.xy+1e-4), f.z/max(.05,length(f.xy)), min(60., D*.6), r); col += flame*at*max(0.,dot(n,f)*.88+.12)*mix(.30,1.,sv); col += flame*glow.z*t.a*smoothstep(.05,.6,-z)*(.10+.75*pow(max(0.,dot(n,normalize(vec3(f.xy,.45)))),2.)); }
  for(int i=0;i<howMany;i++){ vec4 f = bulbs[i]; vec2 e = vec2(f.x-p.x, p.y-f.y); float E = length(e); if(E>300.) continue; vec3 F = vec3(e, 30.-z*.6); float D = length(F); float at = f.z*smoothstep(300.,90.,E)/(1.+pow(D/(f.w*3.4),2.)*1.7); col += flame*at*.62*max(0.,dot(n,F/D)*.75+.25); col += flame*f.z*1.5*smoothstep(f.w*1.25,f.w*.55,E)*step(2.5,z); }
  vec3 alb = vec3(.93,.905,.862)*(1.+stain*.11); alb *= mix(vec3(1.), tint, smoothstep(.05,.6,-z)*t.a); alb *= mix(vec3(1.), vec3(1.06,.80,.46), step(.5,z)*t.a*.85); col *= alb; col = 1.-exp(-col*1.38); col += (r-.5)/255.*1.5; o = vec4(pow(col, vec3(.96)), 1.);
}`;

const RV = `#version 300 es
in vec4 a; in vec4 b; in vec4 c; uniform vec2 extent; out vec2 v; out vec4 d; out vec3 e; flat out int k;
void main(){ v = a.zw; d = b; e = c.yzw; k = int(c.x); gl_Position = vec4(a.x/extent.x*2.-1., a.y/extent.y*2.-1., 0., 1.); }`;
const RELIEF = `#version 300 es
precision highp float; in vec2 v; in vec4 d; in vec3 e; flat in int k; out vec4 o; uniform sampler2D base, leaves;
vec3 read(vec2 p){ float t = p.y/3.; return vec3(texture(leaves, vec2(p.x, t)).r, texture(leaves, vec2(p.x, t+1./3.)).r, texture(leaves, vec2(p.x, t+2./3.)).r); }
void main(){
  float z; vec2 n; float l = 0.;
  if(k==0){ vec4 t = texture(base, v); o = t; gl_FragDepth = 1.-t.b; return; }
  if(k==1){ if(abs(v.y)>=1.) discard; float q = sqrt(1.-v.y*v.y); n = d.xy*v.y*.92; z = d.z*q*1.5+.4; }
  else { vec3 t = read(v); if(t.z<.02) discard; float q = k==2 ? 1. : d.w; n = t.xy*2.-1.004; if(k==2) n = vec2(d.x*n.x-d.y*n.y*sign(d.w), d.y*n.x+d.x*n.y*sign(d.w)); n *= q*smoothstep(.0,.05,t.z); z = k==2 ? t.z*d.z+abs(d.w)-1. : t.z*d.z*q; if(e.z>0.) l = smoothstep(e.z, e.z*.72, length(e.xy))*smoothstep(.15,.4,t.z); }
  float h = (z+${BASE}.)/${RANGE}.; o = vec4(n*.5+.4995, h, l); gl_FragDepth = 1.-h;
}`;

export type Painter = { gl: WebGL2RenderingContext; surface: HTMLCanvasElement; u: Record<string, WebGLUniformLocation | null>; light: WebGLProgram; relief: WebGLProgram; ru: Record<string, WebGLUniformLocation | null>; fullQuad: WebGLVertexArrayObject; looseQuads: WebGLVertexArrayObject; buffer: WebGLBuffer; frameBuffer: WebGLFramebuffer; depthBuffer: WebGLRenderbuffer; leaves: WebGLTexture | null; figures: Map<HTMLImageElement, WebGLTexture> };
let painter: Painter | null | undefined, lost = 0;
/** One painter for the whole page: null while the browser cannot have it. */
export function painterFor(plaster: HTMLImageElement | null): Painter | null {
  if (painter !== undefined) return painter;
  if (!plaster) return null;
  const surface = document.createElement("canvas"), gl = surface.getContext("webgl2", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return (painter = null);
  // The system can take the card away from a page in the background. It is asked for again the next time something is drawn.
  if (gl.isContextLost()) return null;
  const build = (v: string, f: string) => { const p = gl.createProgram()!; for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null; };
  const relief = build(RV, RELIEF), p = build(VERTEX, LIGHT); if (!p || !relief) return (painter = null);
  const looseQuads = gl.createVertexArray()!, buffer = gl.createBuffer()!; gl.bindVertexArray(looseQuads); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [n, t, en] of [["a", 4, 0], ["b", 4, 16], ["c", 4, 32]] as const) { const q = gl.getAttribLocation(relief, n); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, t, gl.FLOAT, false, 48, en); }
  gl.useProgram(relief); const ru = Object.fromEntries(["extent", "base", "leaves"].map((n) => [n, gl.getUniformLocation(relief, n)])); gl.uniform1i(ru.base, 2); gl.uniform1i(ru.leaves, 3);
  const fullQuad = gl.createVertexArray()!; gl.bindVertexArray(fullQuad); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["g", "plaster", "extent", "band", "screen", "world", "L", "sun", "sky", "glow", "flame", "tint", "reach", "bulbs", "howMany"].map((n) => [n, gl.getUniformLocation(p, n)]));
  const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plaster); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform1i(u.g, 0); gl.uniform1i(u.plaster, 1); gl.uniform3f(u.flame, 1.5, 0.86, 0.42);
  surface.addEventListener("webglcontextlost", () => { painter = ++lost > 4 ? null : undefined; });
  return (painter = { gl, surface, u, light: p, relief, ru, fullQuad, looseQuads, buffer, frameBuffer: gl.createFramebuffer()!, depthBuffer: gl.createRenderbuffer()!, leaves: null, figures: new Map() });
}
export function upload(p: Painter, m: Relief) {
  m.owner = p; const { gl } = p, n = m.w * m.h, d = new Uint8Array(n * 4), z = 255 / RANGE;
  for (let i = 0; i < n; i++) { let x = m.nx[i], y = m.ny[i]; const l = Math.hypot(x, y); if (l > 0.98) { x *= 0.98 / l; y *= 0.98 / l; } d[i * 4] = 127.5 + x * 127; d[i * 4 + 1] = 127.5 + y * 127; d[i * 4 + 2] = Math.max(0, Math.min(255, (m.z[i] + BASE) * z + 0.5)); d[i * 4 + 3] = m.letter[i]; }
  gl.activeTexture(gl.TEXTURE2); m.base ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.base); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); clampTexture(gl, gl.NEAREST);
  m.nx = m.ny = m.z = new Float32Array(0); m.letter = new Uint8Array(0);
  gl.activeTexture(gl.TEXTURE0); m.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); clampTexture(gl, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}
function clampTexture(gl: WebGL2RenderingContext, f: number) { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
function uploadImage(gl: WebGL2RenderingContext, image: HTMLImageElement) { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); clampTexture(gl, gl.LINEAR); return t; }
export function release(m: Relief) { const gl = m.owner?.gl; gl?.deleteTexture(m.tex); gl?.deleteTexture(m.base); m.owner = m.tex = m.base = null; }

/** Puts the branches and the figures over what is carved, each one as big as it has grown. */
export function plant(p: Painter, m: Relief, atlas: HTMLImageElement, stems: Stem[][], pieces: Piece[], figures: Figure[]) {
  const { gl } = p, v: number[] = [], A = Relief.EXTRA, H = m.H + A * 2; p.leaves ??= uploadImage(gl, atlas);
  const quad = (q: number[][], b: number[], k: number, gold = 0) => { for (const i of [0, 1, 2, 2, 1, 3]) v.push(q[i][0], q[i][1], q[i][2], q[i][3], ...b, k, q[i][4] ?? 0, q[i][5] ?? 0, gold); };
  quad([[0, 0, 0, 0], [m.W, 0, 1, 0], [0, H, 0, 1], [m.W, H, 1, 1]], [0, 0, 0, 0], 0);
  for (const t of stems) for (let i = 1; i < t.length; i++) { const side = (c: Stem, s: number) => { const r = c.r + 0.6; return [c.x + c.nx * r * s, c.y + A + c.ny * r * s, 0, s * 1.04]; }, a = t[i - 1], b = t[i]; for (const [c, s] of [[a, -1], [a, 1], [b, -1], [b, -1], [a, 1], [b, 1]] as const) v.push(...side(c, s), c.nx, -c.ny, c.r, 0, 1, 0, 0, 0); }
  for (const { n, x, y, u, turn, mirrored, base, growth } of pieces) {
    if (growth <= 0.02) continue; const [ax, ay, aw, ah, ox, oy] = PIECES[n], k = (u * growth) / 84, c = Math.cos(turn), s = Math.sin(turn), f = mirrored ? -1 : 1;
    quad([[3, 3], [aw - 3, 3], [3, ah - 3], [aw - 3, ah - 3]].map(([i, j]) => { const X = (i - ox) * k, Y = (j - oy) * k * f; return [x + X * c - Y * s, y + A + X * s + Y * c, (ax + i) / ATLAS[0], (ay + j) / ATLAS[1], (i - ox) / 84, (j - oy) / 84]; }), [c, -s, 0.9 * 0.42 * u * growth, f * (1 + base)], 2, n[0] === "f" ? (n[1] === "a" ? 0.6 : 0.24) : 0);
  }
  const loose = v.length / 12;
  for (const { image, x, y, w, growth } of figures) { const h = (w * image.naturalHeight) / 3 / image.naturalWidth; const q = 0.008, dx = w * (0.5 - q); quad([[x - dx, y - h * (1 - q) + A, q, q], [x + dx, y - h * (1 - q) + A, 1 - q, q], [x - dx, y - h * q + A, q, 1 - q], [x + dx, y - h * q + A, 1 - q, 1 - q]], [1, 0, 0.082 * Math.max(w, h), growth], 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, p.frameBuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, p.depthBuffer); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, m.w, m.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, p.depthBuffer);
  gl.viewport(0, 0, m.w, m.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(p.relief); gl.uniform2f(p.ru.extent, m.W, H); gl.bindVertexArray(p.looseQuads); gl.bindBuffer(gl.ARRAY_BUFFER, p.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, m.base); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.leaves); gl.drawArrays(gl.TRIANGLES, 0, loose);
  figures.forEach(({ image, growth }, i) => { if (growth <= 0.01) return; let t = p.figures.get(image); if (!t) { t = uploadImage(gl, image); p.figures.set(image, t); } gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLES, loose + i * 6, 6); });
  gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.generateMipmap(gl.TEXTURE_2D);
}
export function illuminate(p: Painter, m: Relief, world: number, top: number, light: Light, glow: Glow, k: number, tint: [number, number, number], bulbs: number[][] = []) {
  const { gl, surface, u } = p, w = Math.round(m.W * k), h = Math.round(m.H * k); if (surface.width !== w || surface.height !== h) { surface.width = w; surface.height = h; }
  gl.useProgram(p.light); gl.bindVertexArray(p.fullQuad); gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex);
  const c = Math.cos(light.el); gl.uniform2f(u.extent, m.W, m.H + Relief.EXTRA * 2); gl.uniform2f(u.band, Relief.EXTRA, m.H); gl.uniform3f(u.screen, m.W / 2, Relief.EXTRA - top + innerHeight / 2, innerHeight); gl.uniform1f(u.world, world - Relief.EXTRA); gl.uniform3f(u.L, c * Math.cos(light.az), c * Math.sin(light.az), Math.sin(light.el)); gl.uniform3f(u.sun, ...light.sun); gl.uniform3f(u.sky, ...light.sky); gl.uniform3f(u.tint, ...tint); gl.uniform1f(u.reach, glow.reach); gl.uniform3f(u.glow, glow.x, glow.y + Relief.EXTRA, glow.k); gl.uniform1i(u.howMany, bulbs.length); if (bulbs.length) gl.uniform4fv(u.bulbs, bulbs.flatMap(([x, y, k, r]) => [x, y + Relief.EXTRA, k, r])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  return surface;
}
