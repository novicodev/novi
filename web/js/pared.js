/** La pared de todas las partes: una sola hora, unas solas ramas y quién la vuelve a pintar cuando algo cambia. */

import { clamp, isWide, lerp, part, picture, put, seen, waiting } from "./comun.js";
import { secciones,                    } from "./datos.js";
import { alumbra, Muro, pinta, planta, sube, suelta,                       } from "./muro.js";
import { TEXTO, TINTA, TITULO,             } from "./orden.js";
import { crecen, plan,           } from "./ramas.js";

const FIJAS = ["ramas", "cal"];

const g = Math.PI / 180;

/* La hora de la pared, de la mañana de la portada a la noche de la confirmación. */
const HORAS                             = [
  { t: 0, az: 158 * g, el: 21 * g, sol: [1.24, 1.08, 0.86], cielo: [0.46, 0.445, 0.45] },
  { t: 0.9, az: 142 * g, el: 25 * g, sol: [1.26, 1.13, 0.94], cielo: [0.48, 0.465, 0.465] },
  { t: 1.45, az: 95 * g, el: 34 * g, sol: [1.24, 1.16, 1.02], cielo: [0.5, 0.487, 0.48] },
  { t: 2, az: 48 * g, el: 26 * g, sol: [1.28, 1.1, 0.86], cielo: [0.465, 0.45, 0.45] },
  { t: 2.28, az: 37 * g, el: 22 * g, sol: [1.12, 0.88, 0.62], cielo: [0.42, 0.405, 0.43] },
  { t: 2.44, az: 33 * g, el: 20 * g, sol: [0.96, 0.7, 0.47], cielo: [0.385, 0.375, 0.425] },
  { t: 2.62, az: 29 * g, el: 19 * g, sol: [1.24, 0.88, 0.57], cielo: [0.415, 0.4, 0.43] },
  { t: 3, az: 20 * g, el: 17 * g, sol: [1.4, 0.93, 0.55], cielo: [0.42, 0.41, 0.44] },
  { t: 3.14, az: 17 * g, el: 14 * g, sol: [0.85, 0.5, 0.3], cielo: [0.4, 0.42, 0.52] },
  { t: 3.35, az: 150 * g, el: 28 * g, sol: [0.10, 0.14, 0.225], cielo: [0.145, 0.18, 0.27] },
  { t: 4, az: 150 * g, el: 28 * g, sol: [0.10, 0.14, 0.225], cielo: [0.135, 0.17, 0.26] },
];
function hora(t        )      {
  let i = 0; while (i < HORAS.length - 2 && HORAS[i + 1].t < t) i++;
  const a = HORAS[i], b = HORAS[i + 1], k = part(t, a.t, b.t), m = (x                   , y                   ) => x.map((v, j) => lerp(v, y[j], k))                            ;
  // Entre el sol y la luna no se gira la luz: una se apaga y la otra se prende.
  const salta = b.az - a.az > 1.5; return { az: salta ? (k < 0.75 ? a.az : b.az) : lerp(a.az, b.az, k), el: salta ? (k < 0.75 ? a.el : b.el) : lerp(a.el, b.el, k), sol: salta ? (k < 0.75 ? m(a.sol, [0, 0, 0]).map((v, j) => lerp(a.sol[j], 0, k / 0.75))                             : b.sol.map((v) => v * (k - 0.75) * 4)                            ) : m(a.sol, b.sol), cielo: m(a.cielo, b.cielo) };
}

const EMPIEZA                         = { cover: 0, message: 0.22, story: 0.4, figures: 0.58, gallery: 0.82, date: 1.05, ceremony: 1.85, reception: 2.3, dress: 2.52, gifts: 2.68, note: 2.84, rsvp: 3 };
/* Todas las partes comparten la hora y lo que han bajado las ramas, así la pared no se corta entre una y otra. */
                                                                                                                                                                                                                               
const hojas = new Map              ();
let t = 0, abre = 0, junta = 0, florece = 0, ultima = 1, cuadro = 0, antes = 0, quieta = false, lenta = 0;
export let calidad = 1;
/** Hasta qué parte han bajado las ramas, y lo que respondió el invitado. */
export let baja = 0, dijo = "";
export const responde = (como             ) => { dijo = como; despierta(); };
/** La hora y hasta dónde deben haber bajado las ramas, según lo recorrido. */
function meta() {
  let h = 0, b = 1.04; const alto = innerHeight;
  for (const { seccion, orden, hora: de, sigue } of hojas.values()) {
    const { top, height } = seccion.getBoundingClientRect(), viaje = Math.max(1, height - alto), p = orden === 0 ? clamp(-top / (viaje + alto * 0.25)) : quieta ? clamp((alto * 0.55 - top) / (alto * 0.55)) : clamp((alto * 0.75 - top) / (alto * 0.75 + viaje));
    if (p > 0 || orden === 0) h = Math.max(h, lerp(de, sigue, p)); if (orden && top < alto) b = Math.max(b, quieta ? orden + (sigue === 4 ? 0.92 : 1.04) : top > 0 ? orden + 0.04 + 0.62 * (1 - top / alto) : orden + 0.66 + (sigue === 4 ? 0.26 * clamp((-top / viaje) * 1.7) : 0.38 * clamp(-top / viaje)));
  }
  return { h, b: dijo === "si" ? Math.max(b, ultima + 0.92) : b };
}
function paso(ahora        ) {
  const dt = Math.min(250, ahora - antes); antes = ahora; if (dt > 45) lenta++; else if (lenta) lenta -= 0.25; if (lenta > 14 && calidad > 0.55) { calidad *= 0.8; lenta = 0; }
  const { h, b } = meta(), k = 1 - Math.exp(-dt / 150); t = quieta ? h : Math.abs(h - t) < 0.0008 ? h : t + (h - t) * k; abre = quieta ? 1 : Math.min(1, abre + dt / 3400);
  // Las ramas crecen hacia abajo y no se devuelven.
  const hasta = Math.max(baja, b > 1.05 ? b : 1.04 * part(abre, 0, 1)); baja = quieta ? hasta : hasta - baja < 0.0006 ? hasta : baja + (hasta - baja) * (1 - Math.exp(-dt / 240));
  if (dijo) { junta = quieta ? 1 : Math.min(dijo === "si" ? 1 : 0, junta + dt / 1500); florece = quieta ? (dijo === "si" ? 1 : 0) : Math.min(dijo === "si" ? 1 : 0, florece + (junta > 0.55 ? dt / 2600 : 0)); }
  pintaTodo(); cuadro = !quieta && (t !== h || abre < 1 || baja !== hasta || (dijo === "si" && florece < 1)) ? requestAnimationFrame(paso) : 0;
}
/** Los textos que aparecen al paso de las ramas. */
const vigila = new Map                     ();
/** Hace aparecer estos textos cuando las ramas llegan a su altura. */
export const asoma = (x   , id    , textos                                 ) => { const orden = secciones(x.facts).indexOf(id); vigila.set(x.stage, () => { for (const [e, y] of textos) seen(x.style, e                      , part(baja - orden, y / x.full - 0.26, y / x.full - 0.02)); }); };
export const alPaso = (x   , id    , f                     ) => { const orden = secciones(x.facts).indexOf(id); vigila.set(x.stage, () => f(baja - orden)); };
function pintaTodo() {
  for (const [e, f] of vigila) if (e.isConnected) f(); else vigila.delete(e);
  const luz = hora(t), k = part(abre, 0.08, 1); if (k < 1) { luz.el = lerp(84 * g, luz.el, k); luz.az = lerp(luz.az - 60 * g, luz.az, k); const s = lerp(0.62, 1, k); luz.sol = luz.sol.map((v) => v * s)              ; }
  for (const [i, h] of hojas) if (!h.seccion.isConnected || !h.seccion.querySelector("canvas")) { h.suelta(); hojas.delete(i); }
  for (const h of hojas.values()) { const { top, bottom } = h.seccion.getBoundingClientRect(); if (top < innerHeight * 1.05 && bottom > -20) h.dibuja(luz, 0.13 * (ultima ? part(baja, ultima + 0.6, ultima + 0.9) : 0) + 0.87 * part(florece, 0.05, 0.9)); }
}
export function despierta() { if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(paso); } }
if (typeof addEventListener === "function") addEventListener("scroll", despierta, { passive: true });
export const reinicia = () => { t = abre = baja = junta = florece = 0; dijo = ""; for (const h of hojas.values()) h.suelta(); hojas.clear(); vigila.clear(); };

export const versal = (s        ) => s.toLocaleUpperCase("es");

/** Talla un renglón centrado en `x`, con el pie en `y`. */
export function graba(m      , { texto, x, y, cuerpo, aire = 0.04 }       , hondo = 1) {
  const c = document.createElement("canvas").getContext("2d") ; c.font = `400 ${cuerpo}px ${TITULO}`; c.letterSpacing = `${cuerpo * aire}px`; const w = c.measureText(texto).width - cuerpo * aire;
  m.talla({ x: x - w / 2 - 8, y: y - cuerpo * 1.15, w: w + 18, h: cuerpo * 1.5 }, (o) => { o.font = c.font; o.letterSpacing = c.letterSpacing; o.fillText(texto, x - w / 2, y); }, (d) => -Math.max(0, Math.min(d, cuerpo * 0.07 + 1)) * 1.15 * hondo, true);
}
export const ancho = (texto        , aire = 0.04) => { const c = document.createElement("canvas").getContext("2d") ; c.font = `400 100px ${TITULO}`; c.letterSpacing = `${100 * aire}px`; return c.measureText(texto).width / 100; };

/** Las luces que alcanzan esta parte, también las de la de al lado: así su luz cruza la unión. */
const cercanos = (orden        , L        , alto        ) => [orden - 1, orden, orden + 1].flatMap((i) => hojas.get(i)?.focos().map(([a, b, k, r]) => [a, b + (i - orden) * L, k, r]) ?? []).filter(([, y, k]) => k > 0.004 && y > -300 && y < alto + 300).slice(0, 12);
/** Lo común: talla la pared, le pone las ramas y la vuelve a alumbrar cuando algo cambia. */
export function hoja(x   , id    , arma                   , figuras                             , pide           = [], focos                               = () => [], tinte                           = [0.72, 0.55, 0.4]) {
  quieta = x.still; const partes = secciones(x.facts), orden = partes.indexOf(id), o = x.canvas(), seccion = x.stage.parentElement               , escala = Math.min(2, devicePixelRatio || 1, Math.max(1, 1300 / x.W)), p       = plan(x), Q = { x: p.cruce.x, y: p.cruce.y - orden * p.L }, llega = isWide(x) ? 400 : 270; let m              = null, visto = ""; ultima = partes.length - 1;
  o.fillStyle = "#d9d0c1"; o.fillRect(0, 0, x.W, x.full);
  const h       = { seccion, orden, hora: EMPIEZA[id], sigue: EMPIEZA[partes[orden + 1]] ?? 4, focos: () => focos(baja - orden), suelta() { if (m) suelta(pinta(null), m); m = null; }, dibuja(luz, v) {
    const q = m && pinta(picture("cal")), atlas = picture("ramas"); if (!q || !m || !atlas) return; const figs = figuras?.(baja - orden) ?? [], sello = [Math.min(baja, orden + 1.4).toFixed(4), junta.toFixed(3), florece.toFixed(3), figs.map((f) => f.crece.toFixed(3))].join();
    if (sello !== visto) { visto = sello; const { tallos, piezas } = crecen(p, orden, x.full, baja, part(junta, 0, 1), florece); planta(q, m, atlas, tallos, piezas, figs); }
    o.drawImage(alumbra(q, m, orden * p.L, seccion.firstElementChild .getBoundingClientRect().top, luz, { x: Q.x, y: Q.y, k: v * 0.95, ancho: llega }, escala * calidad, tinte, cercanos(orden, p.L, x.full)), 0, 0, x.W, x.full);
  } };
  const rehace = (q                            ) => { if (m) suelta(q, m); m = new Muro(x.W, x.full, escala); arma(m); sube(q, m); visto = ""; };
  const lista = () => { if (!o.canvas.isConnected) { waiting.delete(lista); return; } if (FIJAS.some((n) => !picture(n)) || pide.some((n) => !picture(`figura-${n}`))) return; waiting.delete(lista); hojas.get(orden)?.suelta(); const q = pinta(picture("cal")); if (!q) { x.stage.closest(".invitation")?.setAttribute("data-sin-luz", ""); return; } rehace(q); hojas.set(orden, h); despierta(); };
  waiting.add(lista); queueMicrotask(lista);
  return { rehace: () => { const q = pinta(picture("cal")); if (!q || !m) return; rehace(q); despierta(); } };
}
export const poner = (x   , k        , caja                                                , size        , look                                                                                                  = {}) => put(x.style, x.text(k), caja, { size, min: look.min ?? 15, family: look.titulo ? TITULO : TEXTO, weight: look.titulo ? 400 : 500, leading: look.leading ?? 1.35, color: look.color ?? TINTA, align: look.align ?? "center" });
export const boton = (x   , el                    , caja                                                , llena = false, color = TINTA) => el && x.style(el, { position: "absolute", left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.w}px`, height: `${caja.h}px`, display: "grid", placeItems: "center", font: `500 17.5px/1 ${TEXTO}`, letterSpacing: ".02em", color: llena ? "#3b3026" : color, background: llena ? "#f0dfc2" : "transparent", border: `1px solid ${color}`, borderRadius: "999px", zIndex: "3", pointerEvents: "auto", padding: "0" });
/** Pone los textos de una columna ya medida y los hace aparecer al paso de las ramas. */
export function coloca(x   , id    , filas                        , mas                                  = []) {
  const van                                  = [];
  for (const f of Object.values(filas)) { const el = x.text(f.k); if (!f.size || !el) continue; x.style(el, { position: "absolute", left: `${(x.W - f.w) / 2 - 1}px`, top: `${f.y}px`, width: `${Math.ceil(f.w) + 2}px`, maxWidth: "none", margin: "0", font: `${f.titulo ? 400 : 500} ${f.size.toFixed(2)}px/${f.leading ?? 1.35} ${f.titulo ? TITULO : TEXTO}`, color: f.color ?? TINTA, textAlign: f.align ?? "center", zIndex: "2" }); van.push([el, f.y + f.h * 0.5]); }
  asoma(x, id, [...van, ...mas]);
}
