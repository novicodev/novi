/**
 * Una pared de cal con cosas talladas y puestas en relieve, y la luz que le pasa
 * de lado. La forma se arma una vez por pantalla (normales y alturas); después
 * solo cambia la luz.
 */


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
  w        ; h        ; nx              ; ny              ; z              ; /** Dónde hay letra tallada, que lleva una aguada de color. */ letra            ; tex                      = null; W        ; H        ; s        ;
  /** La pared sigue un poco más arriba y más abajo de lo que se ve, para que las sombras crucen de una parte a otra. */
  static MAS = 130;
  constructor(W        , H        , s        ) {
    this.W = W; this.H = H; this.s = s;
    this.w = Math.round(W * s); this.h = Math.round((H + Muro.MAS * 2) * s);
    this.nx = new Float32Array(this.w * this.h); this.ny = new Float32Array(this.w * this.h); this.z = new Float32Array(this.w * this.h); this.letra = new Uint8Array(this.w * this.h);
  }
  /** Un relieve ya modelado. `w` es su ancho en la pantalla. */
  pon(imagen                         , x        , y        , w        , espejo = false) {
    if (!imagen) return;
    const { s } = this, pw = Math.round(w * s), ph = Math.round((imagen.naturalHeight / 3) * (pw / imagen.naturalWidth)), x0 = Math.round(x * s), y0 = Math.round((y + Muro.MAS) * s);
    const lienzo = document.createElement("canvas"); lienzo.width = pw; lienzo.height = ph * 3;
    const c = lienzo.getContext("2d", { willReadFrequently: true }) ; c.imageSmoothingQuality = "high";
    // Cada tercio por separado, para que las normales de uno no se mezclen con las del otro.
    const th = imagen.naturalHeight / 3; for (let i = 0; i < 3; i++) c.drawImage(imagen, 0, i * th, imagen.naturalWidth, th, 0, i * ph, pw, ph);
    const a = c.getImageData(0, 0, pw, ph * 3).data, alto = 0.2 * 0.42 * w;
    for (let j = Math.max(0, -y0); j < ph && y0 + j < this.h; j++) for (let i = Math.max(0, -x0); i < pw && x0 + i < this.w; i++) {
      const k = (j * pw + (espejo ? pw - 1 - i : i)) * 4, e = a[k + ph * pw * 8] / 255, q = (y0 + j) * this.w + x0 + i, z = e * alto;
      if (e < 0.012 || z < this.z[q] - 2) continue;
      const m = Math.min(1, (e - 0.012) / 0.03), nx = (a[k] / 255) * 2 - 1.004, ny = (a[k + ph * pw * 4] / 255) * 2 - 1.004;
      this.nx[q] += ((espejo ? -nx : nx) - this.nx[q]) * m; this.ny[q] += (ny - this.ny[q]) * m; this.z[q] = Math.max(this.z[q], z);
    }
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

/** Un cirio: medio cilindro con el borde de arriba un poco derretido. */
export function cirio(m      , x        , y        , r        , pie        , fondo        ) {
  const { s } = m; y += Muro.MAS; pie += Muro.MAS; for (let j = Math.floor((y - 3) * s); j < pie * s; j++) for (let i = Math.floor((x - r) * s); i <= (x + r) * s; i++) {
    if (i < 0 || j < 0 || i >= m.w || j >= m.h) continue; const u = (i / s - x) / r, v = j / s, boca = y + 3 * u * u - 1.5 * Math.cos(u * 5); if (Math.abs(u) >= 1 || v < boca) continue;
    const t = j * m.w + i, alto = Math.sqrt(1 - u * u), gota = 0.12 * Math.sin(u * 9 + 1) * Math.max(0, 1 - (v - boca) / (r * (1.6 + Math.sin(u * 13) * 1.1))), labio = Math.max(0, 1 - (v - boca) / 4);
    m.nx[t] = u * 0.93 + gota; m.ny[t] = labio * 0.6; m.z[t] = fondo + alto * r * 1.5; m.letra[t] = 0;
  }
}

const VERTICE = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a*.5+.5; v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }`;
const LUZ = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D g, cal; uniform vec2 tam, franja; uniform vec3 pantalla; uniform float mundo, escala; uniform vec3 L, sol, cielo, vela; uniform vec3 fuego, tinte;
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
  if(vela.z>.001){ vec3 F = vec3(vela.x-p.x, p.y-vela.y, 46.-z); float D = length(F); vec3 f = F/D; float at = vela.z/(1.+pow(D/235.,2.)*1.5); float sv = sombra(p, z+.9, normalize(f.xy+1e-4), f.z/max(.05,length(f.xy)), min(90., D*.85), r); col += fuego*at*max(0.,dot(n,f)*.88+.12)*mix(.12,1.,sv); col += fuego*vela.z*t.a*smoothstep(.05,.6,-z)*(.10+.75*pow(max(0.,dot(n,normalize(vec3(f.xy,.45)))),2.)); }
  vec3 alb = vec3(.93,.905,.862)*(1.+mancha*.11); alb *= mix(vec3(1.), tinte, smoothstep(.05,.6,-z)*t.a); col *= alb; col = 1.-exp(-col*1.38); col += (r-.5)/255.*1.5; o = vec4(pow(col, vec3(.96)), 1.);
}`;


let pintor                           ;
/** Un solo pintor para toda la página. null si el navegador no puede. */
export function pinta(cal                         )                {
  if (pintor !== undefined) return pintor;
  if (!cal) return null;
  const lienzo = document.createElement("canvas"), gl = lienzo.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return (pintor = null);
  const p = gl.createProgram() ; for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, LUZ]]         ) { const s = gl.createShader(tipo) ; gl.shaderSource(s, texto); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return (pintor = null);
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["g", "cal", "tam", "franja", "pantalla", "mundo", "L", "sol", "cielo", "vela", "fuego", "tinte"].map((n) => [n, gl.getUniformLocation(p, n)]));
  const t = gl.createTexture() ; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cal); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.uniform1i(u.g, 0); gl.uniform1i(u.cal, 1); gl.uniform3f(u.fuego, 1.5, 0.86, 0.42);
  lienzo.addEventListener("webglcontextlost", () => { pintor = null; });
  return (pintor = { gl, lienzo, u, cal: t });
}
export function sube(p        , m      ) {
  const { gl } = p, n = m.w * m.h, d = new Uint8Array(n * 4), z = 255 / ALTO;
  for (let i = 0; i < n; i++) { let x = m.nx[i], y = m.ny[i]; const l = Math.hypot(x, y); if (l > 0.98) { x *= 0.98 / l; y *= 0.98 / l; } d[i * 4] = 127.5 + x * 127; d[i * 4 + 1] = 127.5 + y * 127; d[i * 4 + 2] = Math.max(0, Math.min(255, (m.z[i] + BASE) * z + 0.5)); d[i * 4 + 3] = m.letra[i]; }
  gl.activeTexture(gl.TEXTURE0); m.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
export function alumbra(p        , m      , mundo        , sube        , luz     , vela      , k        , tinte                          ) {
  const { gl, lienzo, u } = p, w = Math.round(m.W * k), h = Math.round(m.H * k); if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex);
  const c = Math.cos(luz.el); gl.uniform2f(u.tam, m.W, m.H + Muro.MAS * 2); gl.uniform2f(u.franja, Muro.MAS, m.H); gl.uniform3f(u.pantalla, m.W / 2, Muro.MAS - sube + innerHeight / 2, innerHeight); gl.uniform1f(u.mundo, mundo - Muro.MAS); gl.uniform3f(u.L, c * Math.cos(luz.az), c * Math.sin(luz.az), Math.sin(luz.el)); gl.uniform3f(u.sol, ...luz.sol); gl.uniform3f(u.cielo, ...luz.cielo); gl.uniform3f(u.tinte, ...tinte); gl.uniform3f(u.vela, vela.x, vela.y + Muro.MAS, vela.k); gl.drawArrays(gl.TRIANGLES, 0, 3);
  return lienzo;
}
