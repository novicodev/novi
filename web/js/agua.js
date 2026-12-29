/**
 * Acuarela que se pinta sola. Cada pieza trae tres mapas, uno debajo del otro: el
 * color, el momento en que llega el agua a cada punto y el lápiz. Se dibuja sobre
 * blanco, para ponerla en el papel multiplicando.
 */
import { borde } from "./muro.js";

const VERTICE = "attribute vec2 a; varying vec2 v; void main(){ v = a*.5+.5; v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }";
const AGUA = `precision highp float; varying vec2 v; uniform sampler2D t; uniform float p, lapiz, alto;
vec3 mapa(float i){ return texture2D(t, vec2(v.x, (i + clamp(v.y, .5/alto, 1.-.5/alto))/3.)).rgb; }
void main(){
  vec3 c = mapa(0.); float l = mapa(1.).r, x = p*1.16-.02-l, a = smoothstep(0., .13, x), filo = exp(-pow((x-.05)/.035, 2.))*step(p, .999);
  vec3 tinta = -log(max(c, vec3(.004))); float d = a*(1.+.55*filo) ; float g = 1.-(1.-mapa(2.).r)*lapiz*(1.-.55*a);
  gl_FragColor = vec4(exp(-tinta*d)*g, 1.);
}`;

let pintor                           ;
export function agua()                {
  if (pintor !== undefined) return pintor;
  const lienzo = document.createElement("canvas"), gl = lienzo.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!gl) return (pintor = null);
  const p = gl.createProgram() ; for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, AGUA]]         ) { const s = gl.createShader(tipo) ; gl.shaderSource(s, texto); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return (pintor = null);
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  lienzo.addEventListener("webglcontextlost", () => { pintor = null; });
  return (pintor = { gl, lienzo, u: Object.fromEntries(["p", "lapiz", "alto"].map((n) => [n, gl.getUniformLocation(p, n)])) });
}
function textura(gl                       , sube            ) {
  const tex = gl.createTexture() ; gl.bindTexture(gl.TEXTURE_2D, tex); sube();
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return tex;
}
const hechas = new Map                         ();
export function pieza(imagen                         )               {
  const p = agua(); if (!p || !imagen) return null; let q = hechas.get(imagen);
  if (!q) { const { gl } = p; q = { tex: textura(gl, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imagen)), w: imagen.naturalWidth, h: imagen.naturalHeight / 3 }; hechas.set(imagen, q); } return q;
}
/** Un texto pintado a pincel: más tinta en el borde y en los charcos. `caja` va en píxeles de la página. */
export function letra(texto        , fuente        , cuerpo        , color                          , escala        , semilla = 1)                                                                           {
  const p = agua(); if (!p) return null; const o = document.createElement("canvas"), c = o.getContext("2d", { willReadFrequently: true }) ; c.font = `${fuente.replace("%", String(cuerpo))}`;
  const m = c.measureText(texto), aire = cuerpo * 0.28, ancho = m.width + aire * 2, alto = cuerpo * 1.75, pie = cuerpo * 1.2, w = Math.ceil(ancho * escala), h = Math.ceil(alto * escala); o.width = w; o.height = h; c.scale(escala, escala); c.font = fuente.replace("%", String(cuerpo)); c.fillText(texto, aire, pie);
  const a = c.getImageData(0, 0, w, h).data, d = borde(a, w, h);
  // Charcos: puntos al azar, ampliados con suavidad.
  const r = document.createElement("canvas"), k = r.getContext("2d") , nw = Math.max(4, Math.round(ancho / 15)), nh = Math.max(4, Math.round(alto / 15)); r.width = nw; r.height = nh; const q = k.createImageData(nw, nh); let s = semilla * 7919; for (let i = 0; i < q.data.length; i += 4) { s = (s * 16807) % 2147483647; q.data[i] = q.data[i + 1] = q.data[i + 2] = s % 256; q.data[i + 3] = 255; } k.putImageData(q, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = "high"; c.drawImage(r, 0, 0, w, h); const n = c.getImageData(0, 0, w, h).data, t = new Uint8Array(w * h * 9).fill(255), N = w * h, ab = color.map((v) => -Math.log(v / 255));
  for (let i = 0; i < N; i++) { const A = a[i * 4 + 3] / 255, z = n[i * 4] / 255 - 0.5, D = Math.max(0, d[i]) / escala; if (A > 0) { const f = A * (0.86 + 0.75 * z + 0.42 * Math.exp(-D / 1.1)); for (let j = 0; j < 3; j++) t[i * 3 + j] = 255 * Math.exp(-ab[j] * Math.max(0.3 * A, f)); } const l = Math.max(0, Math.min(1, ((i % w) / w) * 0.8 + 0.1 + z * 0.28)) * 255; t[(N + i) * 3] = t[(N + i) * 3 + 1] = t[(N + i) * 3 + 2] = l; }
  const { gl } = p; return { tex: textura(gl, () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, w, h * 3, 0, gl.RGB, gl.UNSIGNED_BYTE, t); }), w, h, ancho, alto, x: aire, pie };
}
/** Pone la pieza en el papel. `p` es cuánta agua ha llegado y `lapiz` cuánto se ve el dibujo. */
export function moja(c                          , q              , x        , y        , w        , p        , { lapiz = 0, espejo = false, escala = 1.5, fuerza = 1, encima }                                                                                                                         = {}) {
  const g = agua(); if (!g || !q || (p <= 0 && lapiz <= 0)) return; const { gl, lienzo, u } = g, h = (w * q.h) / q.w, W = Math.min(q.w, Math.round(w * escala)), H = Math.round((W * q.h) / q.w);
  if (lienzo.width < W || lienzo.height < H) { lienzo.width = Math.max(W, lienzo.width); lienzo.height = Math.max(H, lienzo.height); }
  gl.viewport(0, 0, W, H); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform1f(u.p, p); gl.uniform1f(u.lapiz, lapiz); gl.uniform1f(u.alto, q.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  let de                    = lienzo, sy = lienzo.height - H; if (encima) { de = document.createElement("canvas"); de.width = W; de.height = H; const o = de.getContext("2d") ; o.fillStyle = "#fff"; o.fillRect(0, 0, W, H); o.drawImage(lienzo, 2, sy + 2, W - 4, H - 4, 2, 2, W - 4, H - 4); o.scale(W / w, W / w); o.translate(-x, -y); encima(o); sy = 0; }
  c.save(); c.globalCompositeOperation = "multiply"; c.globalAlpha = fuerza; if (espejo) { c.translate(x + w, y); c.scale(-1, 1); } else c.translate(x, y); const b = (2 * w) / W; c.drawImage(de, 2, sy + 2, W - 4, H - 4, b, b, w - b * 2, h - b * 2); c.restore();
}
