/**
 * El piso de Veranera. Cada sección es un cuarto con su propio piso: el dibujo
 * completo se pinta una vez en una plancha (motivos, cenefas y letras), se corta
 * en baldosas y cada baldosa gira hasta quedar en su sitio. Una sola es un
 * pedazo de dibujo; con las de al lado, aparece.
 */
import { clamp, part, picture, TAU, waiting } from "./comun.js";


export const CREMA = "#ecdfc9", HUESO = "#f4ebdb", PETROLEO = "#2c5362", NOCHE = "#1f3e4b", TERRA = "#b5614a", ROSA = "#dba893", OCRE = "#cf9e50", LADRILLO = "#964632", TINTA = "#26404b", MEZCLA = "#8d7d6b";


/** Un motivo dibuja una baldosa de 1 por 1. El centro del dibujo de cuatro queda en su esquina (0, 0). */


const cuarto = (g   , r        , color        , x = 0, y = 0) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, 0, TAU); g.fill(); };
const poli = (g   , color        , ...P          ) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.closePath(); g.fill(); };
/** Un pétalo de la esquina (x, y) hacia el ángulo a. */
const petalo = (g   , color        , x        , y        , a        , largo        , ancho        , punta = 0.5) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(largo * 0.25, -ancho, largo * (1 - punta * 0.3), -ancho * 0.72, largo, 0); g.bezierCurveTo(largo * (1 - punta * 0.3), ancho * 0.72, largo * 0.25, ancho, 0, 0); g.fill(); g.restore(); };
const fondo = (g   , c        ) => { g.fillStyle = c; g.fillRect(0, 0, 1, 1); };

/** Hojas en diagonal: cuatro hacen una flor, y las flores se tocan. */
export const hojas         = (g, p) => { fondo(g, p.fondo); g.fillStyle = p.a; g.beginPath(); g.moveTo(0, 0); g.arc(1, 0, 1, Math.PI, Math.PI / 2, true); g.arc(0, 1, 1, 0, -Math.PI / 2, true); g.fill(); g.strokeStyle = p.fondo; g.lineWidth = 0.026; g.beginPath(); g.moveTo(0.2, 0.2); g.lineTo(0.8, 0.8); g.stroke(); cuarto(g, 0.17, p.b); cuarto(g, 0.17, p.b, 1, 1); cuarto(g, 0.085, p.fondo); cuarto(g, 0.085, p.fondo, 1, 1); cuarto(g, 0.075, p.c, 1, 0); cuarto(g, 0.075, p.c, 0, 1); };
/** Aros: cuatro hacen un medallón. */
export const aros         = (g, p) => { fondo(g, p.fondo); cuarto(g, 0.96, p.a); cuarto(g, 0.8, p.fondo); for (let i = 0; i < 5; i++) petalo(g, p.b, 0, 0, (i * Math.PI) / 8, 0.74, 0.1, 0.7); cuarto(g, 0.27, p.fondo); cuarto(g, 0.19, p.a); petalo(g, p.c, 1, 1, (-3 * Math.PI) / 4, 0.36, 0.1); petalo(g, p.c, 1, 1, Math.PI, 0.3, 0.07); petalo(g, p.c, 1, 1, -Math.PI / 2, 0.3, 0.07); };
/** Estrella de ocho puntas con rombos. */
export const estrella         = (g, p) => { fondo(g, p.fondo); poli(g, p.a, 0, 0, 0.62, 0, 0.36, 0.15, 0.5, 0.5, 0.15, 0.36, 0, 0.62); poli(g, p.c, 0, 0, 0.3, 0, 0.21, 0.21, 0, 0.3); cuarto(g, 0.09, p.fondo); poli(g, p.b, 1, 1, 0.56, 1, 0.68, 0.68, 1, 0.56); poli(g, p.fondo, 1, 1, 0.78, 1, 0.84, 0.84, 1, 0.78); g.strokeStyle = p.b; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.78, 0); g.lineTo(0.56, 0.44); g.moveTo(0, 0.78); g.lineTo(0.44, 0.56); g.stroke(); };

/* ——— La baldosa de cada pareja: sale de las letras de sus nombres ——— */
const suma = (s        ) => { let h = 2166136261; for (const c of s.normalize("NFD").toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const CENTRO           = [
  (g, p) => { petalo(g, p.a, 0, 0, Math.PI / 4, 0.86, 0.2); petalo(g, p.a, 0, 0, 0, 0.6, 0.13); petalo(g, p.a, 0, 0, Math.PI / 2, 0.6, 0.13); petalo(g, p.fondo, 0.16, 0.16, Math.PI / 4, 0.5, 0.045); cuarto(g, 0.17, p.c); },
  (g, p) => { for (let i = 0; i <= 4; i++) petalo(g, i % 2 ? p.a : p.b, 0, 0, (i * Math.PI) / 8, i % 2 ? 0.8 : 0.66, 0.115, 0.8); cuarto(g, 0.2, p.fondo); cuarto(g, 0.13, p.c); },
  (g, p) => { cuarto(g, 0.7, p.a); cuarto(g, 0.6, p.fondo); petalo(g, p.a, 0, 0, Math.PI / 4, 0.56, 0.15); petalo(g, p.b, 0, 0, 0, 0.52, 0.1); petalo(g, p.b, 0, 0, Math.PI / 2, 0.52, 0.1); cuarto(g, 0.14, p.c); },
  (g, p) => { poli(g, p.a, 0, 0, 0.78, 0, 0.5, 0.2, 0.58, 0.58, 0.2, 0.5, 0, 0.78); petalo(g, p.fondo, 0.1, 0.1, Math.PI / 4, 0.5, 0.07); cuarto(g, 0.2, p.c); cuarto(g, 0.1, p.fondo); },
];
const LEJOS           = [
  (g, p) => { cuarto(g, 0.34, p.b, 1, 1); cuarto(g, 0.24, p.fondo, 1, 1); cuarto(g, 0.13, p.c, 1, 1); },
  (g, p) => { petalo(g, p.b, 1, 1, (-3 * Math.PI) / 4, 0.42, 0.13); petalo(g, p.b, 1, 1, Math.PI, 0.36, 0.09); petalo(g, p.b, 1, 1, -Math.PI / 2, 0.36, 0.09); cuarto(g, 0.09, p.c, 1, 1); },
  (g, p) => { poli(g, p.b, 1, 1, 0.58, 1, 1, 0.58); poli(g, p.fondo, 1, 1, 0.74, 1, 1, 0.74); poli(g, p.c, 1, 1, 0.86, 1, 1, 0.86); },
  (g, p) => { g.strokeStyle = p.b; g.lineWidth = 0.075; for (const r of [0.2, 0.36]) { g.beginPath(); g.arc(1, 1, r, Math.PI, 1.5 * Math.PI); g.stroke(); } cuarto(g, 0.09, p.c, 1, 1); },
];
const LADOS           = [
  (g, p) => { for (const [x, y] of [[1, 0], [0, 1]]) { cuarto(g, 0.1, p.c, x, y); } },
  (g, p) => { petalo(g, p.b, 1, 0, Math.PI * 0.86, 0.2, 0.05); petalo(g, p.b, 1, 0, Math.PI * 0.64, 0.2, 0.05); petalo(g, p.b, 0, 1, -Math.PI * 0.36, 0.2, 0.05); petalo(g, p.b, 0, 1, -Math.PI * 0.14, 0.2, 0.05); },
  (g, p) => { poli(g, p.b, 1, 0, 0.88, 0, 1, 0.12); poli(g, p.b, 0, 1, 0, 0.88, 0.12, 1); },
];
const COLORES                               = [{ a: PETROLEO, b: TERRA, c: OCRE }, { a: PETROLEO, b: OCRE, c: TERRA }, { a: TERRA, b: PETROLEO, c: OCRE }, { a: PETROLEO, b: ROSA, c: TERRA }];
export function suya(nombres        )                                     { const h = suma(nombres), de =    (l     , k        ) => l[(h >>> k) % l.length]; return { paleta: { fondo: CREMA, ...de(COLORES, 3) }, motivo: (g, p) => { fondo(g, p.fondo); de(LEJOS, 9)(g, p); de(LADOS, 15)(g, p); de(CENTRO, 21)(g, p); } }; }

/* ——— La plancha ——— */
export const azar = (n        ) => { const v = Math.sin(n * 127.1 + 11.3) * 43758.5453; return v - Math.floor(v); };

/** La cuadrícula de la pantalla: un número entero de filas, para que el piso siga de una sección a la otra. */
export function malla({ W, full }                             , orden        )        { const ideal = W < 600 ? W / 8 : clamp(W / 18, 58, 84), f = Math.round(full / ideal), t = full / f; let n = Math.ceil(W / t - 0.02); if (n % 2) n++; return { t, n, f, ox: (W - n * t) / 2, fila0: orden * f }; }




export class Piso {
  m       ; g   ; plancha                   ; celdas          = []; petalos           = []; rafaga = -1; escala        ; hueco              = null; encima                          = null;
  orden        ; total        ;         salida   ;         giran = new Set        ();         p = 0;         x   ;         listo = false;         suaves         = [];         rango = [0.1, 0.5];
  constructor(x   , orden        , total        ) {
    this.x = x; this.orden = orden; this.total = total; this.m = malla(x, orden); const { t, n } = this.m; this.escala = Math.min(2, devicePixelRatio || 1);
    const e = document.createElement("canvas"); e.width = Math.round(n * t * this.escala); e.height = Math.round(x.full * this.escala); this.plancha = e; this.g = e.getContext("2d") ; this.g.scale(this.escala, this.escala); this.g.translate(-this.m.ox, 0);
    this.salida = x.canvas(); this.salida.canvas.style.zIndex = "0"; this.liso({ c0: 0, r0: 0, c1: n - 1, r1: this.m.f - 1 }, CREMA);
  }
  X(c        ) { return this.m.ox + c * this.m.t; }
  cols(a        )                   { const k = Math.max(0, Math.floor((this.m.n - a) / 2)); return [k, this.m.n - 1 - k]; }
          cada({ c0, r0, c1, r1 }      , hace                                ) { for (let r = Math.max(0, r0); r <= Math.min(this.m.f - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(this.m.n - 1, c1); c++) hace(c, r); }
  gira(q      ) { this.cada(q, (c, r) => this.giran.add(`${c},${r}`)); }
  quieta(q      ) { this.cada(q, (c, r) => this.giran.delete(`${c},${r}`)); }
  liso(q      , color        ) { const { t } = this.m; this.g.fillStyle = color; this.g.fillRect(this.X(q.c0) - 0.5, q.r0 * t - 0.5, (q.c1 - q.c0 + 1) * t + 1, (q.r1 - q.r0 + 1) * t + 1); this.quieta(q); }
  /** Llena una zona con un motivo; las baldosas de cada cuatro miran a su centro. */
  /** Donde se lee, la junta se nota menos. */
  suave(q      ) { this.suaves.push(q); }
  campo(q      , motivo        , p        ) { const { t, fila0, n } = this.m, mitad = n / 2; this.cada(q, (c, r) => { const i = (c - mitad) & 1, j = (r + fila0) & 1, rot = j ? (i ? 2 : 3) : i ? 1 : 0; this.una(c, r, motivo, p, [0, 1, 2, 3][rot]); }); void t; this.gira(q); }
  una(c        , r        , motivo        , p        , rot = 0) { const { t } = this.m, g = this.g; g.save(); g.beginPath(); g.rect(this.X(c) - 0.3, r * t - 0.3, t + 0.6, t + 0.6); g.clip(); g.translate(this.X(c) + t / 2, r * t + t / 2); g.rotate((rot * Math.PI) / 2); g.scale(t, t); g.translate(-0.5, -0.5); motivo(g, p); g.restore(); }
  /** Piso claro con rombos pequeños en los cruces. */
  cabujon(q      , color        , punto        ) { const { t } = this.m, g = this.g; this.liso(q, color); g.fillStyle = punto; for (let r = Math.max(q.r0, 1); r <= q.r1; r++) for (let c = q.c0; c <= q.c1 + 1; c++) { const X = this.X(c), Y = r * t, d = t * 0.15; g.beginPath(); g.moveTo(X, Y - d); g.lineTo(X + d, Y); g.lineTo(X, Y + d); g.lineTo(X - d, Y); g.fill(); } }
  damero(q      , a        , b        ) { const { t, fila0 } = this.m; this.cada(q, (c, r) => { this.g.fillStyle = (c + r + fila0) & 1 ? a : b; this.g.fillRect(this.X(c), r * t, t + 0.6, t + 0.6); }); this.gira(q); }
  /** Cenefa alrededor de una caja: ocupa la fila de baldosas del borde. */
  cenefa(q      , p        ) {
    const { t } = this.m, g = this.g, x = this.X(q.c0), y = q.r0 * t, w = (q.c1 - q.c0 + 1) * t, h = (q.r1 - q.r0 + 1) * t, marco = (e        , gr        , color        ) => { g.fillStyle = color; g.beginPath(); g.rect(x + e, y + e, w - e * 2, h - e * 2); g.rect(x + e + gr, y + e + gr, w - (e + gr) * 2, h - (e + gr) * 2); g.fill("evenodd"); };
    marco(0, t * 0.64, p.fondo); marco(t * 0.07, t * 0.09, p.a); marco(t * 0.52, t * 0.045, p.a);
    const lado = (X        , Y        , rot        ) => { g.save(); g.translate(X, Y); g.rotate(rot); g.fillStyle = p.b; g.beginPath(); g.arc(0, 0, t * 0.2, 0, Math.PI, true); g.fill(); g.fillStyle = p.c; g.beginPath(); g.arc(0, 0, t * 0.085, 0, Math.PI, true); g.fill(); g.restore(); };
    for (let c = 0; c < (w / t) * 2; c++) { const X = x + (c + 0.5) * (t / 2); if (X < x + t * 0.6 || X > x + w - t * 0.6) continue; lado(X, y + t * 0.45, 0); lado(X, y + h - t * 0.45, Math.PI); }
    for (let r = 0; r < (h / t) * 2; r++) { const Y = y + (r + 0.5) * (t / 2); if (Y < y + t * 0.6 || Y > y + h - t * 0.6) continue; lado(x + t * 0.45, Y, -Math.PI / 2); lado(x + w - t * 0.45, Y, Math.PI / 2); }
    for (const [X, Y] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { const a = X === x ? X + t * 0.34 : X - t * 0.34, b = Y === y ? Y + t * 0.34 : Y - t * 0.34; g.save(); g.translate(a, b); for (let i = 0; i < 4; i++) petalo(g, p.b, 0, 0, Math.PI / 4 + (i * Math.PI) / 2, t * 0.2, t * 0.06); cuarto(g, t * 0.045, p.c); g.restore(); }
    for (const z of [{ ...q, r1: q.r0 }, { ...q, r0: q.r1 }, { ...q, c1: q.c0 }, { ...q, c0: q.c1 }]) this.gira(z);
  }
  /** Una roseta grande, hecha entre muchas baldosas. */
  roseta(cx        , cy        , R        , p        , centro = 0.44) {
    const g = this.g, { t } = this.m; g.save(); g.translate(cx, cy); const disco = (r        , c        ) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.fill(); };
    disco(1, p.a); disco(0.965, p.fondo); disco(0.945, p.a); for (let i = 0; i < 48; i++) { g.fillStyle = p.fondo; g.beginPath(); g.arc(Math.cos((i * TAU) / 48) * R * 0.905, Math.sin((i * TAU) / 48) * R * 0.905, R * 0.017, 0, TAU); g.fill(); } disco(0.865, p.fondo);
    for (let i = 0; i < 24; i++) petalo(g, p.b, Math.cos(((i + 0.5) * TAU) / 24) * R * 0.45, Math.sin(((i + 0.5) * TAU) / 24) * R * 0.45, ((i + 0.5) * TAU) / 24, R * 0.4, R * 0.052, 0.8); for (let i = 0; i < 24; i++) petalo(g, p.a, Math.cos((i * TAU) / 24) * R * 0.45, Math.sin((i * TAU) / 24) * R * 0.45, (i * TAU) / 24, R * 0.36, R * 0.06, 0.6);
    disco(centro + 0.055, p.a); disco(centro + 0.03, p.c); disco(centro, p.fondo); g.restore(); const c0 = Math.floor((cx - R - this.m.ox) / t), c1 = Math.floor((cx + R - this.m.ox - 1) / t); this.gira({ c0, c1, r0: Math.floor((cy - R) / t), r1: Math.floor((cy + R - 1) / t) });
  }
  /** Letras incrustadas: las corta la junta, como en un letrero de baldosa. */
  letras(texto        , cx        , base        , cuerpo        , color        , { italica = true, gira = true }                                        = {}) {
    const g = this.g, { t } = this.m; g.font = `${italica ? "italic " : ""}500 ${cuerpo}px "Fraunces", Georgia, serif`; g.textAlign = "center"; g.textBaseline = "alphabetic"; const m = g.measureText(texto); g.fillStyle = "rgba(255,252,244,.5)"; g.fillText(texto, cx, base + 0.9); g.fillStyle = color; g.fillText(texto, cx, base); this.x.written({ x: cx - m.width / 2, y: base - m.actualBoundingBoxAscent, w: m.width, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent });
    if (gira) this.gira({ c0: Math.floor((cx - m.actualBoundingBoxLeft - this.m.ox) / t), c1: Math.floor((cx + m.actualBoundingBoxRight - this.m.ox) / t), r0: Math.floor((base - m.actualBoundingBoxAscent) / t), r1: Math.floor((base + m.actualBoundingBoxDescent) / t) });
  }
  /** Textura, juntas y borde de cada baldosa. Se llama al final, con todo dibujado. */
  cierra({ desde = [0.5, 0.45], rango = [0.1, 0.5], suelto = 1 }                                                                          = {}) {
    const { t, n, f, ox, fila0 } = this.m, { full, W } = this.x; this.rango = rango; this.celdas = []; const X0 = desde[0] * W, Y0 = desde[1] * full, lejos = Math.hypot(Math.max(X0, W - X0), Math.max(Y0, full - Y0));
    for (const s of this.giran) { const [c, r] = s.split(",").map(Number), q = azar(c * 31 + (r + fila0) * 17); if (q > suelto) continue; this.celdas.push({ c, r, k: 1 + Math.floor(azar(c * 7 + (r + fila0) * 13 + 5) * 3), d: clamp(Math.hypot(ox + (c + 0.5) * t - X0, (r + 0.5) * t - Y0) / lejos) * 0.8 + azar(c * 3 + r * 29) * 0.2, vuelta: 0 }); }
    const acaba = () => { const im = picture("cemento"); if (!im || this.listo) return; this.listo = true; const g = this.g, S = im.naturalWidth / 4; g.globalCompositeOperation = "multiply"; for (let r = 0; r < f; r++) for (let c = 0; c < n; c++) { const q = Math.floor(azar(c * 13 + (r + fila0) * 7) * 16), rot = Math.floor(azar(c + (r + fila0) * 3) * 4); g.save(); g.translate(ox + (c + 0.5) * t, (r + 0.5) * t); g.rotate((rot * Math.PI) / 2); g.drawImage(im, (q % 4) * S + 1, Math.floor(q / 4) * S + 1, S - 2, S - 2, -t / 2 - 0.3, -t / 2 - 0.3, t + 0.6, t + 0.6); g.restore(); } g.globalCompositeOperation = "source-over"; this.pinta(); };
    waiting.add(acaba); acaba(); if (this.orden) this.cruza(this.orden - 1, 1); if (this.orden < this.total - 1) this.cruza(this.orden, full); this.juntas = this.hazJuntas(); this.pinta();
  }
  /**
   * Lo que queda encima del umbral entre dos cuartos: una rama o unas brácteas.
   * Las dos secciones las dibujan en el mismo sitio, así que nada sale cortado.
   */
          cruza(k        , y        ) {
    const { W } = this.x, g = W > 600, t = clamp(this.m.t, 44, 66), cual = ([2, 3, 1, 4]         )[(k >> 1) % 4], izq = cual < 3;
    if (k % 2 === 0) { const r = g ? Math.min(W * 0.27, 420) : W * 0.5, h = r * ({ 1: 0.92, 2: 0.754, 3: 1.112, 4: 1.541 }         )[cual]; rama(this.x, cual, { ...(izq ? { left: -r * 0.05 } : { right: -r * 0.05 }), top: y - h * 0.72, w: r }); }
    for (let i = 0; i < (g ? 6 : 3); i++) { const u = azar(k * 41 + i * 7), x = k % 2 ? u * W : izq ? W * (0.58 + u * 0.4) : W * (0.02 + u * 0.4), q = y + (azar(k * 17 + i * 5) - 0.5) * t * 1.1, l = t * (0.52 + azar(k + i * 3) * 0.3), a = azar(k * 3 + i) * 70 - 35, fl = i === 1; this.petalos.push({ img: fl ? `flor${1 + (k % 3)}` : `suelta${1 + ((k * 3 + i) % 8)}`, x0: x, x1: x, y0: q, y1: q, r0: a, r1: a, s: fl ? l * 1.45 : l, a: 0, b: 1, onda: 0, fijo: true }); }
  }
  /** El umbral: una franja angosta, mitad en cada sección, como en la puerta de un cuarto. */
          umbral(g   ) {
    const { W, full } = this.x, { t, ox } = this.m, e = clamp(t * 0.25, 11, 20); for (const y of [this.orden ? 0.5 : -1, this.orden < this.total - 1 ? full : -1]) { if (y < 0) continue; const s = y < 1 ? 1 : -1; g.fillStyle = "rgba(50,34,22,.2)"; g.fillRect(0, y < 1 ? 0 : full - e - 2.5, W, e + 2.5); g.fillStyle = HUESO; g.fillRect(0, y < 1 ? 0 : full - e, W, e); g.fillStyle = PETROLEO; g.fillRect(0, y + s * e - (s > 0 ? e * 0.34 : 0), W, e * 0.34); g.fillStyle = TERRA; const d = e * 0.5; for (let x = ox + t / 4; x < W + d; x += t / 2) { g.beginPath(); g.moveTo(x - d, y); g.lineTo(x, y - d); g.lineTo(x + d, y); g.lineTo(x, y + d); g.fill(); } }
  }
          juntas                           = null;
  /** La junta y el filo que recibe la luz van aparte: no giran con la baldosa. */
          hazJuntas() { const { t } = this.m, e = document.createElement("canvas"), k = Math.round(t * this.escala); e.width = e.height = k; const g = e.getContext("2d") ; g.scale(k / t, k / t); g.fillStyle = "rgba(70,52,38,.42)"; g.fillRect(0, 0, t, 0.9); g.fillRect(0, 0, 0.9, t); g.fillStyle = "rgba(255,250,238,.34)"; g.fillRect(0.9, 0.9, t, 0.9); g.fillRect(0.9, 0.9, 0.9, t); g.fillStyle = "rgba(60,42,28,.13)"; g.fillRect(0, t - 1.1, t, 1.1); g.fillRect(t - 1.1, 0, 1.1, t); return e; }
  avanza(p        ) { this.p = p; this.pinta(); }
  /** Cada segundo, una baldosa da la vuelta. */
  vuelta(i        ) { if (!this.celdas.length || this.x.still) return; const q = this.celdas[i % this.celdas.length], t0 = performance.now(), paso = (t        ) => { q.vuelta = clamp((t - t0) / 820); this.pinta(); if (q.vuelta < 1 && this.salida.canvas.isConnected) requestAnimationFrame(paso); else q.vuelta = 0; }; requestAnimationFrame(paso); }
  pinta() {
    const { m: { t, ox }, salida: g, escala: E, plancha } = this, { W, full } = this.x, [a, b] = this.rango, dura = 0.34; if (!g.canvas.width) return; g.drawImage(plancha, -ox * E, 0, W * E, full * E, 0, 0, W, full);
    const mueve                                 = []; for (const q of this.celdas) { const v = part((this.p - a) / (b - a), q.d * (1 - dura), q.d * (1 - dura) + dura), ang = (1 - v) * q.k * 90 + part(q.vuelta, 0, 1) * 360; if (Math.abs(ang % 360) > 0.05) mueve.push([q, ang, Math.sin(clamp(v > 0 && v < 1 ? v : q.vuelta) * Math.PI)]); }
    for (const [q] of mueve) { g.fillStyle = MEZCLA; g.fillRect(ox + q.c * t, q.r * t, t, t); g.fillStyle = "rgba(50,36,26,.28)"; g.fillRect(ox + q.c * t, q.r * t, t, 2.5); g.fillRect(ox + q.c * t, q.r * t, 2.5, t); }
    mueve.sort((u, v) => u[2] - v[2]); for (const [q, ang, alza] of mueve) { const s = 1 + alza * 0.07, l = t - 1; g.save(); g.translate(ox + (q.c + 0.5) * t, (q.r + 0.5) * t); if (alza > 0.02) { g.save(); g.translate(alza * 5, alza * 7); g.rotate((ang * Math.PI) / 180); g.fillStyle = `rgba(40,26,16,${0.26 * alza})`; g.fillRect((-l * s) / 2 - 1, (-l * s) / 2 - 1, l * s + 2, l * s + 2); g.restore(); } g.rotate((ang * Math.PI) / 180); g.drawImage(plancha, q.c * t * E, q.r * t * E, t * E, t * E, (-l * s) / 2, (-l * s) / 2, l * s, l * s); g.restore(); }
    if (this.juntas) { const mov = new Set(mueve.filter(([, , z]) => z > 0.02).map(([q]) => q.r * 1000 + q.c)); for (let r = 0; r < this.m.f; r++) for (let c = 0; c < this.m.n; c++) if (!mov.has(r * 1000 + c)) { g.globalAlpha = this.suaves.some((s) => c >= s.c0 && c <= s.c1 && r >= s.r0 && r <= s.r1) ? 0.36 : 1; g.drawImage(this.juntas, ox + c * t, r * t, t, t); } g.globalAlpha = 1; }
    this.umbral(g); this.encima?.(g); this.vuelan(g);
  }
          vuelan(g   ) { for (const q of this.petalos) { const im = picture(q.img); if (!im) continue; let k = part(this.p, q.a, q.b), x = q.x0 + (q.x1 - q.x0) * k + Math.sin(k * Math.PI * 2 * q.onda) * 14, y = q.y0 + (q.y1 - q.y0) * k, r = q.r0 + (q.r1 - q.r0) * k; if (this.rafaga >= 0 && !q.fijo) { const v = part(this.rafaga, 0, 1), s = azar(q.x0 + q.y0); x += Math.sin(v * Math.PI * (1 + s)) * 90 * (s > 0.5 ? 1 : -1) + v * 60 * (s - 0.4); y -= Math.sin(v * Math.PI) * (80 + 140 * s); r += v * 300 * (s - 0.5); } g.save(); if (!q.fijo) g.globalAlpha = clamp(Math.min(this.orden ? y : 1e4, this.orden < this.total - 1 ? this.x.full - y : 1e4) / (q.s * 0.75) - 0.6); g.translate(x, y); g.rotate((r * Math.PI) / 180); g.drawImage(im, -q.s / 2, (-q.s / 2) * (im.naturalHeight / im.naturalWidth), q.s, q.s * (im.naturalHeight / im.naturalWidth)); g.restore(); } }
  /** Riega brácteas sueltas donde no estorban a los textos. */
  riega(cuantas        , zona                                                , evita                                                       , semilla        , { s = 1, vuelo = 1 }                                 = {}) {
    const t = clamp(this.m.t, 44, 66); for (let i = 0, pone = 0; i < cuantas * 14 && pone < cuantas; i++) { const u = azar(semilla * 97 + i * 3.7), v = azar(semilla * 53 + i * 9.1), x = zona.x + u * zona.w, y = zona.y + v * zona.h, l = t * (0.5 + azar(i + semilla) * 0.32) * s; if ((this.orden && y < l * 1.3) || (this.orden < this.total - 1 && y > this.x.full - l * 1.3) || evita.some((q) => x > q.x - l * 0.6 && x < q.x + q.w + l * 0.6 && y > q.y - l * 0.6 && y < q.y + q.h + l * 0.6)) continue; pone++; const flor = azar(i * 5 + semilla) > 0.8, dx = (40 + azar(i * 11) * 130) * vuelo, r = azar(i * 17 + semilla) * 70 - 35; this.petalos.push({ img: flor ? `flor${1 + (i % 3)}` : `suelta${1 + (i % 8)}`, x0: x - dx, y0: y - 60 * vuelo - azar(i) * 80 * vuelo, x1: x, y1: y, r0: r - 200 * vuelo * (azar(i * 2) - 0.3), r1: r, s: flor ? l * 1.45 : l, a: 0.04 + azar(i * 23) * 0.2, b: 0.5 + azar(i * 29) * 0.28, onda: 0.5 + azar(i * 31) }); } }
}
/** Una rama que entra por un borde. Su sombra viene pintada, así que no se voltea. */
export function rama(x   , cual               , caja                                                           ) { const e = document.createElement("img"); e.alt = ""; e.decoding = "async"; e.src = `arte/rama${cual}.webp`; e.style.cssText = `position:absolute;${caja.left !== undefined ? `left:${caja.left}px` : `right:${caja.right}px`};top:${caja.top}px;width:${caja.w}px;height:auto;pointer-events:none;z-index:1;max-width:none`; return x.add(e, true); }
