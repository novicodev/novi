/**
 * Una pared de cal con letras y nichos tallados (`Muro`), ramas y figuras en relieve
 * que crecen (`Pieza`), y la luz que le pasa de lado. Las piezas las pone la tarjeta
 * gráfica, así una hoja puede salir de la rama sin volver a armar la pared.
 */
import { ATLAS, PIEZAS } from "./piezas.js";

/** Una luz cálida cerca de la pared. `ancho` es hasta dónde llega. */

const ALTO = 180, BASE = 50;

/** Distancia al borde de una mancha, positiva por dentro. En píxeles. */
export function borde(alfa                   , w        , h        ) {
  const pasa = (dentro         ) => {
    const g = new Float32Array(w * h), f = new Float32Array(Math.max(w, h)), v = new Int32Array(f.length), z = new Float32Array(f.length + 1);
    for (let i = 0; i < g.length; i++) g[i] = alfa[i * 4 + 3] > 127 === dentro ? 1e9 : 0;
    const linea = (n        , a        , s        ) => {
      let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
      for (let q = 0; q < n; q++) f[q] = g[a + q * s];
      for (let q = 1; q < n; q++) { let r = 0; do { const p = v[k]; r = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (r <= z[k] && --k > -1); k++; v[k] = q; z[k] = r; z[k + 1] = 1e9; }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; g[a + q * s] = Math.min(1e9, d * d + f[v[k]]); }
    };
    for (let x = 0; x < w; x++) linea(h, x, w);
    for (let y = 0; y < h; y++) linea(w, y * w, 1);
    return g;
  };
  const a = pasa(true), b = pasa(false), d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) { const v = alfa[i * 4 + 3]; d[i] = v > 4 && v < 251 ? v / 255 - 0.5 : a[i] ? Math.sqrt(a[i]) - 0.5 : 0.5 - Math.sqrt(b[i]); }
  return d;
}

export class Muro {
  w        ; h        ; nx              ; ny              ; z              ; /** Dónde hay letra tallada, que lleva una aguada de color. */ letra            ; tex                      = null; base                      = null; W        ; H        ; s        ;
  /** La pared sigue un poco más arriba y más abajo de lo que se ve, para que las sombras crucen de una parte a otra. */
  static MAS = 130;
  constructor(W        , H        , s        ) {
    this.W = W; this.H = H; this.s = s;
    this.w = Math.round(W * s); this.h = Math.round((H + Muro.MAS * 2) * s);
    this.nx = new Float32Array(this.w * this.h); this.ny = new Float32Array(this.w * this.h); this.z = new Float32Array(this.w * this.h); this.letra = new Uint8Array(this.w * this.h);
  }
  /** Talla lo que se dibuje. `perfil` dice la altura según la distancia al borde, en píxeles de la página. */
  talla(caja                                                , dibuja                                       , perfil                       , letra = false) {
    const { s } = this, w = Math.ceil(caja.w * s), h = Math.ceil(caja.h * s), x0 = Math.round(caja.x * s), y0 = Math.round((caja.y + Muro.MAS) * s), lienzo = document.createElement("canvas");
    lienzo.width = w; lienzo.height = h; const c = lienzo.getContext("2d", { willReadFrequently: true }) ; c.scale(s, s); c.translate(-caja.x, -caja.y); c.fillStyle = "#000"; dibuja(c);
    const d = borde(c.getImageData(0, 0, w, h).data, w, h), p = new Float32Array(w * h); for (let i = 0; i < p.length; i++) p[i] = perfil(d[i] / s) * s;
    const suave = (o              ) => { const r = new Float32Array(o); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; r[k] = (o[k] * 4 + (o[k - 1] + o[k + 1] + o[k - w] + o[k + w]) * 2 + o[k - w - 1] + o[k - w + 1] + o[k + w - 1] + o[k + w + 1]) / 16; } return r; };
    const q = suave(p);
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const k = j * w + i, gx = (q[k + 1] - q[k - 1]) / 2, gy = (q[k + w] - q[k - w]) / 2, t = Y * this.w + X, l = Math.hypot(gx, gy, 1);
      this.nx[t] += -gx / l; this.ny[t] += gy / l; this.z[t] += q[k] / s; if (letra && q[k] < 0) this.letra[t] = 255;
    }
  }
}

/** Algo en relieve sobre la pared, en píxeles de la página. `crece` va de 0 a 1. */

/** Un pedazo de tallo: puntos con su lado y su grueso. */



const VERTICE = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a*.5+.5; v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }`;
const LUZ = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D g, cal; uniform vec2 tam, franja; uniform vec3 pantalla; uniform float mundo, escala; uniform vec3 L, sol, cielo, vela; uniform vec3 fuego, tinte; uniform float ancho; uniform vec4 focos[12]; uniform int cuantos;
float Z(vec2 p){ return texture(g, p/tam).b*${ALTO}.-${BASE}.; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
float sombra(vec2 p, float z, vec2 dir, float tg, float largo, float r){
  float s = 1.; for(int i=0;i<18;i++){ float k = (float(i)+.35+r)/18.; float d = 1.+largo*k*k; float q = Z(p+vec2(dir.x,-dir.y)*d)-z-d*tg; s = min(s, 1.-q/(1.1+d*.075)); } return clamp(s,0.,1.); }
void main(){
  vec2 p = vec2(v.x*tam.x, franja.x+v.y*franja.y), w = p/tam; vec4 t = texture(g, w); float z = t.b*${ALTO}.-${BASE}.; vec2 n2 = (t.rg*255.-127.)/127.;
  vec2 q = vec2(p.x, p.y+mundo)/620.; vec2 c1 = vec2(texture(cal, vec2(fract(q.x), fract(q.y)*.498+.001)).r, texture(cal, vec2(fract(q.x), fract(q.y)*.498+.501)).r)-.5;
  float liso = 1.-.55*smoothstep(1.,9.,abs(z)); vec3 n = normalize(vec3(n2+c1*.34*liso, sqrt(max(.04,1.-dot(n2,n2)))));
  vec2 b = q*.21+.13; float mancha = texture(cal, vec2(fract(b.x), fract(b.y)*.49)).r-.5;
  float r = ign(gl_FragCoord.xy); float ao = 0.; ao += max(0., textureLod(g,w,2.5).b*${ALTO}.-${BASE}.-z)*.050; ao += max(0., textureLod(g,w,4.).b*${ALTO}.-${BASE}.-z)*.030; ao += max(0., textureLod(g,w,5.5).b*${ALTO}.-${BASE}.-z)*.016; ao = 1./(1.+ao*1.35);
  float tg = L.z/max(.05,length(L.xy)); float d = max(0., dot(n, L)); float s = dot(sol,sol)>.0004 ? sombra(p, z+.9, normalize(L.xy), tg, 110., r) : 0.;
  float cae = 1.+.13*dot((p-pantalla.xy)/pantalla.z, vec2(L.x,-L.y)*1.4);
  vec3 col = sol*(d*s/max(.3,L.z+.12))*cae + cielo*ao*(.86+.14*n.z) + sol*.10*ao*max(0., dot(n, normalize(vec3(-L.xy,.6))));
  if(vela.z>.001){ vec3 F = vec3(vela.x-p.x, p.y-vela.y, 92.-z); float D = length(F); vec3 f = F/D; float at = vela.z/(1.+pow(D/ancho,2.)*1.5); float sv = sombra(p, z+.9, normalize(f.xy+1e-4), f.z/max(.05,length(f.xy)), min(60., D*.6), r); col += fuego*at*max(0.,dot(n,f)*.88+.12)*mix(.30,1.,sv); col += fuego*vela.z*t.a*smoothstep(.05,.6,-z)*(.10+.75*pow(max(0.,dot(n,normalize(vec3(f.xy,.45)))),2.)); }
  for(int i=0;i<cuantos;i++){ vec4 f = focos[i]; vec2 e = vec2(f.x-p.x, p.y-f.y); float E = length(e); if(E>300.) continue; vec3 F = vec3(e, 30.-z*.6); float D = length(F); float at = f.z*smoothstep(300.,90.,E)/(1.+pow(D/(f.w*3.4),2.)*1.7); col += fuego*at*.62*max(0.,dot(n,F/D)*.75+.25); col += fuego*f.z*1.5*smoothstep(f.w*1.25,f.w*.55,E)*step(2.5,z); }
  vec3 alb = vec3(.93,.905,.862)*(1.+mancha*.11); alb *= mix(vec3(1.), tinte, smoothstep(.05,.6,-z)*t.a); alb *= mix(vec3(1.), vec3(1.06,.80,.46), step(.5,z)*t.a*.85); col *= alb; col = 1.-exp(-col*1.38); col += (r-.5)/255.*1.5; o = vec4(pow(col, vec3(.96)), 1.);
}`;

const RV = `#version 300 es
in vec4 a; in vec4 b; in vec4 c; uniform vec2 tam; out vec2 v; out vec4 d; out vec3 e; flat out int k;
void main(){ v = a.zw; d = b; e = c.yzw; k = int(c.x); gl_Position = vec4(a.x/tam.x*2.-1., a.y/tam.y*2.-1., 0., 1.); }`;
const RELIEVE = `#version 300 es
precision highp float; in vec2 v; in vec4 d; in vec3 e; flat in int k; out vec4 o; uniform sampler2D base, hojas;
vec3 lee(vec2 p){ float t = p.y/3.; return vec3(texture(hojas, vec2(p.x, t)).r, texture(hojas, vec2(p.x, t+1./3.)).r, texture(hojas, vec2(p.x, t+2./3.)).r); }
void main(){
  float z; vec2 n; float l = 0.;
  if(k==0){ vec4 t = texture(base, v); o = t; gl_FragDepth = 1.-t.b; return; }
  if(k==1){ if(abs(v.y)>=1.) discard; float q = sqrt(1.-v.y*v.y); n = d.xy*v.y*.92; z = d.z*q*1.5+.4; }
  else { vec3 t = lee(v); if(t.z<.02) discard; float q = k==2 ? 1. : d.w; n = t.xy*2.-1.004; if(k==2) n = vec2(d.x*n.x-d.y*n.y*sign(d.w), d.y*n.x+d.x*n.y*sign(d.w)); n *= q*smoothstep(.0,.05,t.z); z = k==2 ? t.z*d.z+abs(d.w)-1. : t.z*d.z*q; if(e.z>0.) l = smoothstep(e.z, e.z*.72, length(e.xy))*smoothstep(.15,.4,t.z); }
  float h = (z+${BASE}.)/${ALTO}.; o = vec4(n*.5+.4995, h, l); gl_FragDepth = 1.-h;
}`;


let pintor                           ;
/** Un solo pintor para toda la página. null si el navegador no puede. */
export function pinta(cal                         )                {
  if (pintor !== undefined) return pintor;
  if (!cal) return null;
  const lienzo = document.createElement("canvas"), gl = lienzo.getContext("webgl2", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return (pintor = null);
  const arma = (v        , f        ) => { const p = gl.createProgram() ; for (const [tipo, texto] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]         ) { const s = gl.createShader(tipo) ; gl.shaderSource(s, texto); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null; };
  const relieve = arma(RV, RELIEVE), p = arma(VERTICE, LUZ); if (!p || !relieve) return (pintor = null);
  const suelto = gl.createVertexArray() , datos = gl.createBuffer() ; gl.bindVertexArray(suelto); gl.bindBuffer(gl.ARRAY_BUFFER, datos);
  for (const [n, t, en] of [["a", 4, 0], ["b", 4, 16], ["c", 4, 32]]         ) { const q = gl.getAttribLocation(relieve, n); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, t, gl.FLOAT, false, 48, en); }
  gl.useProgram(relieve); const ru = Object.fromEntries(["tam", "base", "hojas"].map((n) => [n, gl.getUniformLocation(relieve, n)])); gl.uniform1i(ru.base, 2); gl.uniform1i(ru.hojas, 3);
  const lleno = gl.createVertexArray() ; gl.bindVertexArray(lleno); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["g", "cal", "tam", "franja", "pantalla", "mundo", "L", "sol", "cielo", "vela", "fuego", "tinte", "ancho", "focos", "cuantos"].map((n) => [n, gl.getUniformLocation(p, n)]));
  const t = gl.createTexture() ; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cal); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform1i(u.g, 0); gl.uniform1i(u.cal, 1); gl.uniform3f(u.fuego, 1.5, 0.86, 0.42);
  lienzo.addEventListener("webglcontextlost", () => { pintor = null; });
  return (pintor = { gl, lienzo, u, luz: p, relieve, ru, lleno, suelto, datos, marco: gl.createFramebuffer() , fondo: gl.createRenderbuffer() , hojas: null, figuras: new Map() });
}
export function sube(p        , m      ) {
  const { gl } = p, n = m.w * m.h, d = new Uint8Array(n * 4), z = 255 / ALTO;
  for (let i = 0; i < n; i++) { let x = m.nx[i], y = m.ny[i]; const l = Math.hypot(x, y); if (l > 0.98) { x *= 0.98 / l; y *= 0.98 / l; } d[i * 4] = 127.5 + x * 127; d[i * 4 + 1] = 127.5 + y * 127; d[i * 4 + 2] = Math.max(0, Math.min(255, (m.z[i] + BASE) * z + 0.5)); d[i * 4 + 3] = m.letra[i]; }
  gl.activeTexture(gl.TEXTURE2); m.base ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.base); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); quieto(gl, gl.NEAREST);
  m.nx = m.ny = m.z = new Float32Array(0); m.letra = new Uint8Array(0);
  gl.activeTexture(gl.TEXTURE0); m.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); quieto(gl, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}
function quieto(gl                        , f        ) { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
function sube1(gl                        , imagen                  ) { const t = gl.createTexture() ; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imagen); quieto(gl, gl.LINEAR); return t; }
export function suelta(p                           , m      ) { if (p) { p.gl.deleteTexture(m.tex); p.gl.deleteTexture(m.base); } m.tex = m.base = null; }

/** Pone sobre lo tallado las ramas y las figuras, cada una del tamaño que lleva. */
export function planta(p        , m      , atlas                  , tallos           , piezas         , figuras          ) {
  const { gl } = p, v           = [], A = Muro.MAS, H = m.H + A * 2; p.hojas ??= sube1(gl, atlas);
  const cuatro = (q            , b          , k        , oro = 0) => { for (const i of [0, 1, 2, 2, 1, 3]) v.push(q[i][0], q[i][1], q[i][2], q[i][3], ...b, k, q[i][4] ?? 0, q[i][5] ?? 0, oro); };
  cuatro([[0, 0, 0, 0], [m.W, 0, 1, 0], [0, H, 0, 1], [m.W, H, 1, 1]], [0, 0, 0, 0], 0);
  for (const t of tallos) for (let i = 1; i < t.length; i++) { const lado = (c       , s        ) => { const r = c.r + 0.6; return [c.x + c.nx * r * s, c.y + A + c.ny * r * s, 0, s * 1.04]; }, a = t[i - 1], b = t[i]; for (const [c, s] of [[a, -1], [a, 1], [b, -1], [b, -1], [a, 1], [b, 1]]         ) v.push(...lado(c, s), c.nx, -c.ny, c.r, 0, 1, 0, 0, 0); }
  for (const { n, x, y, u, giro, espejo, base, crece } of piezas) {
    if (crece <= 0.02) continue; const [ax, ay, aw, ah, ox, oy] = PIEZAS[n], k = (u * crece) / 84, c = Math.cos(giro), s = Math.sin(giro), f = espejo ? -1 : 1;
    cuatro([[3, 3], [aw - 3, 3], [3, ah - 3], [aw - 3, ah - 3]].map(([i, j]) => { const X = (i - ox) * k, Y = (j - oy) * k * f; return [x + X * c - Y * s, y + A + X * s + Y * c, (ax + i) / ATLAS[0], (ay + j) / ATLAS[1], (i - ox) / 84, (j - oy) / 84]; }), [c, -s, 0.9 * 0.42 * u * crece, f * (1 + base)], 2, n[0] === "f" ? (n[1] === "a" ? 0.6 : 0.24) : 0);
  }
  const sueltas = v.length / 12;
  for (const { imagen, x, y, w, crece } of figuras) { const h = (w * imagen.naturalHeight) / 3 / imagen.naturalWidth; const q = 0.008, dx = w * (0.5 - q); cuatro([[x - dx, y - h * (1 - q) + A, q, q], [x + dx, y - h * (1 - q) + A, 1 - q, q], [x - dx, y - h * q + A, q, 1 - q], [x + dx, y - h * q + A, 1 - q, 1 - q]], [1, 0, 0.082 * Math.max(w, h), crece], 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, p.marco); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, p.fondo); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, m.w, m.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, p.fondo);
  gl.viewport(0, 0, m.w, m.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(p.relieve); gl.uniform2f(p.ru.tam, m.W, H); gl.bindVertexArray(p.suelto); gl.bindBuffer(gl.ARRAY_BUFFER, p.datos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, m.base); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.hojas); gl.drawArrays(gl.TRIANGLES, 0, sueltas);
  figuras.forEach(({ imagen, crece }, i) => { if (crece <= 0.01) return; let t = p.figuras.get(imagen); if (!t) { t = sube1(gl, imagen); p.figuras.set(imagen, t); } gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLES, sueltas + i * 6, 6); });
  gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.generateMipmap(gl.TEXTURE_2D);
}
export function alumbra(p        , m      , mundo        , sube        , luz     , vela      , k        , tinte                          , focos             = []) {
  const { gl, lienzo, u } = p, w = Math.round(m.W * k), h = Math.round(m.H * k); if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  gl.useProgram(p.luz); gl.bindVertexArray(p.lleno); gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex);
  const c = Math.cos(luz.el); gl.uniform2f(u.tam, m.W, m.H + Muro.MAS * 2); gl.uniform2f(u.franja, Muro.MAS, m.H); gl.uniform3f(u.pantalla, m.W / 2, Muro.MAS - sube + innerHeight / 2, innerHeight); gl.uniform1f(u.mundo, mundo - Muro.MAS); gl.uniform3f(u.L, c * Math.cos(luz.az), c * Math.sin(luz.az), Math.sin(luz.el)); gl.uniform3f(u.sol, ...luz.sol); gl.uniform3f(u.cielo, ...luz.cielo); gl.uniform3f(u.tinte, ...tinte); gl.uniform1f(u.ancho, vela.ancho); gl.uniform3f(u.vela, vela.x, vela.y + Muro.MAS, vela.k); gl.uniform1i(u.cuantos, focos.length); if (focos.length) gl.uniform4fv(u.focos, focos.flatMap(([x, y, k, r]) => [x, y + Muro.MAS, k, r])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  return lienzo;
}
