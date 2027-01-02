/**
 * Cenit: el cielo da una vuelta completa mientras se baja por la invitación. Se
 * entra la noche anterior, amanece, llega la hora de cada cosa y termina la
 * noche de la boda, con el cielo girando alrededor de dos puntos a la vez.
 */

import { Cielo, esNoche, horaLegible, VISTA,                        } from "./cielo.js";
import { dias, fase, luna } from "./astro.js";
import { clamp, couple, isWide, lerp, part, seen, TAU } from "./comun.js";
import { horaDe, secciones,                    } from "./datos.js";
import { trazos,                   } from "./figuras.js";
import { ancho, pieza, pone, svg, TEXTO, TITULO,                     } from "./hoja.js";

const CLARA = "#f6ebd6", OSCURA = "#22303b", ORO = "#e8c48c", COBRE = "#96573a";
let mundo               = null;
export const reinicia = () => { mundo?.fin(); mundo = null; respuesta = null; };
let respuesta                         = null;

/** La hora del cielo en cada sección. Las de la ceremonia y la recepción son las de verdad. */
function horas(b      )                     {
  const hr = horaLegible(b.start, horaDe(b.reception.hour)), hc = b.ceremony ? horaLegible(b.start, horaDe(b.ceremony.hour)) : hr, dia = Math.min(9.4, (b.ceremony ? hc : hr) - 1.2), noche = Math.max(hr + 1.1, 19.6);
  return { cover: -5.46, message: -3.2, story: -0.5, figures: 2.6, gallery: Math.min(7.3, dia - 0.9), date: dia, ceremony: hc, reception: hr, dress: noche, gifts: noche + 0.9, note: noche + 1.8, rsvp: noche + 2.6 };
}
/** El mundo es uno solo: la primera sección que llega lo crea y las demás se anotan. */
function cielo(x   , id    , v                                            ) {
  const raiz = x.stage.closest             ("main") ; if (!mundo || mundo.raiz !== raiz || !mundo.lienzo.isConnected) { mundo?.fin(); mundo = new Cielo(raiz, x.facts.start, x.still); if (x.still) mundo.apertura(1); if (respuesta) mundo.junta(respuesta.si, true); for (const s of secciones(x.facts)) mundo.registra(raiz.querySelector(`[data-scene="${s}"]`) , () => ({ ...VISTA, ...BASE(x, s), hora: horas(x.facts)[s] })); }
  const hora = horas(x.facts)[id], parte = mundo.registra(x.stage.parentElement , (p) => { const b = { ...VISTA, ...BASE(x, id), hora }; return { ...b, ...v(b, p) }; }), noche = esNoche(x.facts.start, hora);
  return { noche, tinta: noche ? CLARA : OSCURA, acento: noche ? ORO : COBRE, hora, calma: (...c         ) => { parte.calmas = c; mundo?.pide(); } };
}
/** Hacia dónde se mira en cada sección, antes de que sus dibujos lleguen. */
function BASE({ W, H, full }   , id    )                 {
  const e = W > full ? Math.min(W * 0.34, full * 0.62) : Math.min(W * 0.345, full * 0.3);
  return ({
    cover: { horizonte: 0.71, escala: e, rastro: 4.6 }, message: { horizonte: 1.22, escala: e * 1.75, rastro: 3.4, lineas: 0.7 }, story: { horizonte: 1.06, centro: 0.42, escala: e * 1.9, rastro: 2.2, lineas: 0.5 }, figures: { horizonte: 0.95, centro: 0.1, escala: e * 1.5, rastro: 0.5, lineas: 0.2 },
    gallery: { horizonte: 0.93, centro: 0.5, escala: e * 1.5, rastro: 4, lineas: 0.55 }, date: { horizonte: H < 660 ? 0.5 : 0.56, centro: 1, escala: e * 2.9, rastro: 8, lineas: 1 }, ceremony: { horizonte: 0.76, escala: e * 1.3, rastro: 5, lineas: 0.75 }, reception: { horizonte: 0.76, centro: 0.06, escala: e * 1.3, rastro: 4.2, lineas: 0.85 },
    dress: { horizonte: 1.04, centro: -0.3, escala: e * 1.8, rastro: 3, lineas: 0.5 }, gifts: { horizonte: 0.94, centro: -0.2, escala: e * 1.6, rastro: 1.6, lineas: 0.42 }, note: { horizonte: 1.08, centro: 0.2, escala: e * 1.8, rastro: 3.4, lineas: 0.6 }, rsvp: { horizonte: 0.69, escala: e, rastro: 6, argollas: 1 },
  }                              )[id];
}
/** Hasta dónde puede bajar un texto: en celular, por encima del botón de la canción. */
const piso = ({ W, H }   ) => (W < 600 ? Math.min(H * 0.94, H - 66) : H * 0.94);
const calma = (x        , y        , w        , h        , fuerza = 0.82)        => ({ x, y, w, h, fuerza });
const deTexto = (caja                          , p        , m = 8, fuerza = 0.82) => calma(caja.x - m, p.y - m, caja.w + m * 2, p.h + m * 2, fuerza);
/** Botón de la página: línea fina, o lleno si es el principal. */
function boton(x   , e                    , tinta        , lleno = false) { x.style(e, { display: "grid", placeItems: "center", border: `1.25px solid ${tinta}`, borderRadius: "999px", font: `500 16.5px/1.1 ${TEXTO}`, color: lleno ? (tinta === CLARA ? "#14283a" : "#fbf3e4") : tinta, background: lleno ? tinta : "transparent", textDecoration: "none", padding: "0 18px", whiteSpace: "nowrap" }); }

/* ——— Constelaciones ——— */
let serie = 0;
/** Dibuja una figura con estrellas: se encienden y una línea las une. Devuelve cómo mostrarla de 0 a 1. */
function constela(s               , id              , { x, y, t }                                     , linea = ORO, astro = "#fff6e0") {
  const u = `cn${(serie += 1)}`, g = pieza(s, "g", { transform: `translate(${x} ${y})` }), def = pieza(g, "defs", {}), rg = pieza(def, "radialGradient", { id: u }); for (const [o, a] of [[0, 1], [0.16, 0.85], [0.3, 0.28], [1, 0]]) pieza(rg, "stop", { offset: o, "stop-color": astro, "stop-opacity": a });
  const e = t / 100, T = trazos(id).map((q) => q.map(([a, b]) => [a * e, b * e])), lineas                                      = [], estrellas                              = []; let n = 0; const total = T.reduce((a, q) => a + q.length, 0), vistos = new Set        ();
  for (const q of T) { let largo = 0; q.forEach(([a, b], i) => { if (i) largo += Math.hypot(a - q[i - 1][0], b - q[i - 1][1]); }); if (q.length > 1) { const l = pieza(g, "polyline", { points: q.map((p) => p.map((v) => v.toFixed(1)).join()).join(" "), fill: "none", stroke: linea, "stroke-width": 1.15, "stroke-opacity": 0.72, "stroke-linejoin": "round", "stroke-dasharray": `${largo} ${largo + 2}` }); lineas.push([l, largo, n / total]); }
    for (const [a, b] of q) { const k = `${Math.round(a)},${Math.round(b)}`; n++; if (vistos.has(k)) continue; vistos.add(k); const r = ((n * 7) % 5 === 0 ? 7.2 : (n * 3) % 4 === 0 ? 5.2 : 3.8) * clamp(t / 150, 0.8, 1.5); estrellas.push([pieza(g, "circle", { cx: a.toFixed(1), cy: b.toFixed(1), r, fill: `url(#${u})` }), n / total]); } }
  return (k        ) => { for (const [c, d] of estrellas) c.style.opacity = part(k, d * 0.5, d * 0.5 + 0.16).toFixed(3); for (const [l, largo, d] of lineas) { const v = part(k, 0.18 + d * 0.45, 0.55 + d * 0.45); l.style.strokeDashoffset = (largo * (1 - v)).toFixed(1); l.style.visibility = v < 0.01 ? "hidden" : ""; } };
}

/* ——— Secciones ——— */
const cover = { screens: 1.75, opening: 3400, mount(x   )            {
  const { W, H, full } = x, ancha = W > 600, [uno, dos] = couple(x.facts.name), h1 = x.stage.querySelector("h1") , c = cielo(x, "cover", () => ({})), cabe = ancha ? Math.min(W * 0.62, 900) : W * 0.82;
  const parte = (n        ) => { const p = n.split(" "); if (p.length < 2 || ancho(n, 64) < cabe) return [n]; let m = [n], v = 1e9; for (let i = 1; i < p.length; i++) { const l = [p.slice(0, i).join(" "), p.slice(i).join(" ")], a = Math.max(...l.map((q) => ancho(q, 64))); if (a < v) { v = a; m = l; } } return m; };
  const A = parte(uno), B = dos ? parte(dos) : [], L = [...A, ...B], saludo = x.text("guest"), techo = full * 0.71 - full * 0.075, arriba = saludo ? 0.1 : 0.085, t = Math.min(ancha ? 150 : 124, ...L.map((l) => (cabe / ancho(l, 100)) * 100), (techo - H * arriba - 92) / (L.length * 0.92 + (dos ? 0.5 : 0)));
  const alto = L.length * t * 0.92 + (dos ? t * 0.5 : 0), bloque = 34 + alto + 44, y0 = Math.max(H * arriba, (techo - bloque) * 0.5), caja = { x: W * 0.06, w: W * 0.88 };
  x.style(h1, { position: "absolute", left: "0", top: `${y0 + 34}px`, width: "100%", margin: "0", color: CLARA, textAlign: "center", font: `400 ${t.toFixed(1)}px/.92 ${TITULO}`, zIndex: "2", letterSpacing: "-.012em" }); const limpio = h1.textContent ?? "";
  // Cada nombre en su renglón y la «y» entre los dos, más pequeña.
  const fila = (s        , y = false) => { const e = document.createElement("span"); e.textContent = s; e.style.cssText = `display:block;white-space:nowrap${y ? `;font:italic 400 ${(t * 0.46).toFixed(1)}px/${(t * 0.5).toFixed(1)}px ${TITULO};color:${ORO}` : ""}`; return e; };
  h1.setAttribute("aria-label", limpio.replace(/\s+/g, " ")); const capa = x.add(document.createElement("div"), true); capa.style.cssText = h1.style.cssText; capa.append(...A.map((l) => fila(l)), ...(dos ? [fila("y", true)] : []), ...B.map((l) => fila(l))); x.style(h1, { opacity: "0", height: "1px", overflow: "hidden" });
  const arr = pone(x, { ...caja, y: y0 - 6, h: 30 }, [{ k: "kicker", t: ancha ? 24 : 21, f: TITULO, italica: true, color: ORO }], { align: "center" }), aba = pone(x, { ...caja, y: y0 + 34 + alto + t * 0.1, h: 34 }, [{ k: "when", t: ancha ? 19 : 17 }], { align: "center" }), sal = pone(x, { ...caja, y: full * 0.71 + (H - full * 0.71) * 0.42, h: 60 }, [{ k: "guest", t: ancha ? 26 : 23, f: TITULO, italica: true, l: 1.2 }], { align: "center" });
  const wn = Math.max(...L.map((l) => ancho(l, t))); c.calma(...(sal.h ? [calma(W * 0.5 - 130, sal.y - 4, 260, sal.h + 8, 0.9)] : []), calma((W - wn) / 2 - 4, y0 + 30, wn + 8, alto, 0.78), calma(W * 0.5 - 130, aba.y - 2, 260, 28, 0.7), calma(W * 0.5 - 70, y0 - 8, 140, 30, 0.7));
  return { advance(p) { mundo?.apertura(part(p, 0.05, 1)); arr.avanza(p, 0.12, 0.45); x.style(capa, { opacity: part(p, 0.2, 0.62).toFixed(3) }); aba.avanza(p, 0.45, 0.8); sal.avanza(p, 0.6, 0.95); } };
} };

const message = { screens: 1.7, mount(x   )            {
  const { W, H } = x, ancha = W > 600, c = cielo(x, "message", () => ({})), foto = x.stage.querySelector             ("img[data-photo]"), r = foto ? Math.min(W * 0.31, H * 0.2, 190) : 0, w = Math.min(W * 0.84, 620), caja = { x: (W - w) / 2, y: foto ? H * 0.09 + r * 2 + 34 : H * 0.13, w, h: 0 }; caja.h = piso(x) - caja.y;
  const p0 = pone(x, caja, [{ k: "message", t: ancha ? 38 : 31, f: TITULO, l: 1.24, min: 19 }, { k: "hosts", t: 17, antes: 26, l: 1.5, color: c.acento }], { align: "center", ancla: foto ? 0.2 : 0.42, color: c.tinta });
  let gira                               = null;
  if (foto) { const cy = H * 0.09 + r, s = svg(x), aros = [r + 9, r + 20, r + 35].map((q, i) => ({ q, e: pieza(s, "circle", { cx: W / 2, cy, r: q, fill: "none", stroke: ORO, "stroke-width": 1.1, "stroke-opacity": 0.85 - i * 0.22 }), l: q * TAU })), astro = pieza(s, "circle", { r: 3.4, fill: "#fff3d8" }); x.style(foto, { position: "absolute", left: `${W / 2 - r}px`, top: `${cy - r}px`, width: `${r * 2}px`, height: `${r * 2}px`, objectFit: "cover", borderRadius: "50%", zIndex: "1" });
    gira = (p) => { const k = part(p, 0.12, 0.62); seen(x.style, foto, part(p, 0.1, 0.4)); aros.forEach(({ e, l }, i) => { e.setAttribute("stroke-dasharray", `${l * (0.16 + 0.62 * k - i * 0.1)} ${l}`); e.setAttribute("transform", `rotate(${-210 + k * 150 + i * 40} ${W / 2} ${cy})`); }); const a = ((-210 + k * 150) * Math.PI) / 180 + TAU * (0.16 + 0.62 * k); astro.setAttribute("cx", String(W / 2 + Math.cos(a) * (r + 9))); astro.setAttribute("cy", String(cy + Math.sin(a) * (r + 9))); (astro              ).style.opacity = String(part(p, 0.15, 0.4)); }; }
  c.calma(deTexto(caja, p0, 10, 0.72), ...(foto ? [calma(W / 2 - r - 30, H * 0.09 - 26, r * 2 + 60, r * 2 + 52, 0.95)] : []));
  return { advance(p) { p0.avanza(p, 0.28, 0.5); gira?.(p); } };
} };

const story = { screens: 1.75, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), c = cielo(x, "story", (b, p) => ({ hora: b.hora + p * 0.8 })), w = Math.min(W * 0.84, 600), caja = { x: ancha ? W * 0.12 : W * 0.08, y: H * 0.1, w, h: H * 0.82 };
  const p0 = pone(x, caja, [{ k: "title", t: ancha ? 64 : 50, f: TITULO, l: 1 }, { k: "story", t: ancha ? 21 : 18.5, antes: 22, l: 1.58, min: 16 }], { ancla: 0.45, color: c.tinta }); c.calma(deTexto(caja, p0, 6, 0.78));
  return { advance: (p) => p0.avanza(p) };
} };

const figures = { screens: 2.1, mount(x   )            {
  const { W, H, facts } = x, ancha = isWide(x), c = cielo(x, "figures", (b, p) => ({ hora: b.hora + p * 0.7 })), n = facts.figures.length, s = svg(x), titulo = pone(x, { x: W * 0.08, y: H * 0.055, w: W * 0.84, h: 56 }, [{ k: "title", t: ancha ? 46 : 38, f: TITULO, l: 1 }], { color: c.tinta }), y0 = titulo.h ? H * 0.15 : H * 0.07, zona = H * 0.9 - y0;
  const cal          = [], F = facts.figures.map((f, i) => {
    const paso = ancha ? 0 : zona / n, t = ancha ? Math.min((W * 0.82) / n - 60, H * 0.44, 320) : Math.min(W * 0.44, paso * 0.86, W > 600 ? 330 : 220), lado = i % 2, fx = ancha ? W * 0.09 + ((W * 0.82) / n) * (i + 0.5) - t / 2 : lado ? W * 0.93 - t : W * 0.07, fy = ancha ? H * 0.2 + (i % 2) * H * 0.07 : y0 + paso * i + (paso - t) / 2, tw = ancha ? t * 1.05 : W * 0.86 - t - 18, tx = ancha ? fx - t * 0.025 : lado ? W * 0.07 : W * 0.07 + t + 18;
    const q = pone(x, { x: tx, y: ancha ? fy + t + 18 : fy, w: tw, h: ancha ? 110 : t }, [{ k: `figure${i}`, t: ancha ? 27 : W > 600 ? 34 : 24.5, f: TITULO, l: 1.2, min: 18 }], { align: ancha ? "center" : lado ? "right" : "left", ancla: ancha ? 0 : 0.5, color: c.tinta }); cal.push(calma(fx - 6, fy - 6, t + 12, t + 12, 0.95)); if (q.h) cal.push(calma(tx, q.y, tw, q.h, 0.9));
    return { ve: constela(s, f.id, { x: fx, y: fy, t }), q, a: ancha ? 0.3 + i * 0.1 : 0.26 + (i / Math.max(n, 2)) * 0.42 }; });
  c.calma(...cal);
  return { advance(p) { titulo.avanza(p, 0.2, 0.4); for (const { ve, q, a } of F) { ve(part(p, a, a + 0.3)); q.avanza(p, a + 0.1, a + 0.26); } } };
} };

const gallery = { screens: (f      ) => 1.7 + 0.04 * f.gallery.length, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), c = cielo(x, "gallery", (b, p) => ({ hora: b.hora - 0.35 + p * 0.35 })), lista = x.stage.querySelector             ("[data-gallery]"), B = [...x.stage.querySelectorAll             ("[data-gallery] button")], n = B.length;
  const titulo = pone(x, { x: W * 0.08, y: H * 0.05, w: W * 0.84, h: 60 }, [{ k: "title", t: ancha ? 60 : 50, f: TITULO, l: 1 }], { color: c.tinta }), zona = { x: W * 0.05, y: H * 0.05 + (ancha ? 78 : 68), w: W * 0.9, h: 0 }; zona.h = piso(x) - zona.y;
  // Fotos redondas de varios tamaños: se reparten y se empujan hasta que ninguna toca a otra.
  const peso = [1, 0.62, 0.78, 0.5, 0.68, 0.46, 0.6, 0.5].slice(0, n), area = peso.reduce((a, q) => a + q * q, 0), o = peso.map((q, i) => ({ r: q, x: zona.x + zona.w * (ancha ? (i + 0.5) / n : [0.42, 0.78, 0.3, 0.8, 0.62, 0.2, 0.84, 0.45][i]), y: zona.y + zona.h * (ancha ? [0.5, 0.35, 0.62, 0.4, 0.6, 0.35, 0.6, 0.45][i] : n < 2 ? 0.42 : 0.14 + (0.76 * i) / (n - 1)) }));
  let escala = Math.min(Math.sqrt((zona.w * zona.h * 0.5) / (Math.PI * area)), zona.w * 0.46, zona.h * 0.44); const aire = 15;
  for (let intento = 0; intento < 14; intento++) { const q = o.map((a) => ({ ...a, r: a.r * escala })); let choca = 0; for (let k = 0; k < 260; k++) { choca = 0; for (let i = 0; i < n; i++) { for (let j = i + 1; j < n; j++) { const a = q[i], b = q[j], dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1, d = Math.hypot(dx, dy), f = a.r + b.r + aire - d; if (f > 0) { choca = Math.max(choca, f); a.x -= (dx / d) * f * 0.5; a.y -= (dy / d) * f * 0.5; b.x += (dx / d) * f * 0.5; b.y += (dy / d) * f * 0.5; } } const a = q[i]; a.x = clamp(a.x, zona.x + a.r + 6, zona.x + zona.w - a.r - 6); a.y = clamp(a.y, zona.y + a.r + 6, zona.y + zona.h - a.r - 6); } } if (choca < 1.5) { q.forEach((a, i) => Object.assign(o[i], a)); break; } escala *= 0.94; if (intento === 13) q.forEach((a, i) => Object.assign(o[i], a, { r: a.r * 0.94 })); }
  const s = svg(x), aros = o.map(({ x: a, y, r }, i) => { const q = r + 7, e = pieza(s, "circle", { cx: a, cy: y, r: q, fill: "none", stroke: c.acento, "stroke-width": 1.2 }), g = pieza(s, "circle", { r: 3.6, fill: c.acento }); return (k        ) => { const giro = -150 + i * 53 + k * 230, l = q * TAU, v = 0.1 + 0.78 * k, f = (giro * Math.PI) / 180 + TAU * v; e.setAttribute("stroke-dasharray", `${l * v} ${l}`); e.setAttribute("transform", `rotate(${giro} ${a} ${y})`); e.style.opacity = g.style.opacity = part(k, 0, 0.2).toFixed(2); g.setAttribute("cx", String(a + Math.cos(f) * q)); g.setAttribute("cy", String(y + Math.sin(f) * q)); }; });
  if (lista) x.style(lista, { position: "static", display: "block", margin: "0", padding: "0", listStyle: "none" });
  B.forEach((b, i) => { const { x: a, y, r } = o[i]; x.style(b, { position: "absolute", left: `${a - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px`, padding: "0", border: "0", background: "none", borderRadius: "50%", overflow: "hidden", zIndex: "2", cursor: "pointer" }); x.style(b.querySelector("img"), { width: "100%", height: "100%", objectFit: "cover", display: "block" }); });
  c.calma(calma(W * 0.06, H * 0.05, ancho("Nosotros", 50) + 10, 60, 0.8), ...o.slice(0, 7).map(({ x: a, y, r }) => calma(a - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, 0.9)));
  return { advance(p) { titulo.avanza(p, 0.2, 0.4); B.forEach((b, i) => { const a = 0.2 + (i / n) * 0.3, k = part(p, a, a + 0.3); x.style(b, { opacity: part(k, 0, 0.5).toFixed(3), visibility: k < 0.01 ? "hidden" : "visible", transform: `scale(${lerp(0.72, 1, k).toFixed(4)})` }); aros[i](k); }); } };
} };

/** La luna de esa noche, con su fase y sus manchas. */
function disco(r        , f        ) {
  const e = document.createElement("canvas"), d = Math.round(r * 2 * Math.min(3, devicePixelRatio || 1)), g = e.getContext("2d") , im = (e.width = e.height = d, g.createImageData(d, d)), a = f * TAU, lx = Math.sin(a), lz = -Math.cos(a), M = [[-0.28, -0.3, 0.3], [0.16, -0.34, 0.2], [0.34, -0.12, 0.2], [0.5, 0.06, 0.15], [-0.45, 0.06, 0.34], [-0.2, 0.28, 0.2], [0.6, -0.34, 0.1]], az = (x        , y        ) => { const v = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return v - Math.floor(v); };
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) { const x = ((i + 0.5) / d) * 2 - 1, y = ((j + 0.5) / d) * 2 - 1, q = x * x + y * y; if (q > 1) continue; const z = Math.sqrt(1 - q), luz = clamp((x * lx + z * lz) * 6 + 0.02), n = (az(Math.floor(i / 2), Math.floor(j / 2)) - 0.5) * 0.03; let m = 0; for (const [mx, my, mr] of M) m = Math.max(m, 1 - part(Math.hypot(x - mx, (y - my) * 1.1) + Math.sin(x * 19 + y * 13) * 0.025 + Math.sin(y * 31 - x * 7) * 0.018, mr * 0.55, mr * 1.05)); const v = (0.985 - m * 0.16 + n) * lerp(0.82, 1, z), o = (j * d + i) * 4, k = lerp(0.3, 1, luz); im.data[o] = 255 * v * lerp(0.47, 1, k); im.data[o + 1] = 249 * v * lerp(0.56, 1, k); im.data[o + 2] = 236 * v * lerp(0.66, 1, k); im.data[o + 3] = 255 * clamp((1 - Math.sqrt(q)) * d * 0.5) * lerp(0.2, 1, luz); }
  g.putImageData(im, 0, 0); e.style.cssText = `position:absolute;width:${r * 2}px;height:${r * 2}px;z-index:2`; return e;
}
const date = { screens: 2.2, mount(x   )            {
  const { W, H, full, facts } = x, ancha = W > 600, hz = full * BASE(x, "date").horizonte , e0 = BASE(x, "date").escala , R = Math.min(W * 0.415, H * 0.27, 250), c = cielo(x, "date", (b, p) => ({ hora: b.hora - 0.5 + p * 0.9, escala: e0 * lerp(1, 0.9, p), rastro: lerp(5, 9, p) })), cx = W / 2, dia = String(facts.day), t = Math.min(R * (H < 660 ? 0.9 : 1), (R * 1.3) / ancho(dia, 1));
  const f = fase(dias(facts.start, 21)), lr = clamp(H * 0.036, 22, 32), L = x.add(disco(lr, f < 0.5 && f > 0.035 ? Math.max(f, 0.11) : f > 0.5 && f < 0.965 ? Math.min(f, 0.89) : f), true); x.style(L, {}); L.style.left = `${cx - lr}px`; L.style.top = `${H * 0.05}px`; L.style.boxShadow = "0 0 0 6px #17303f, 0 0 0 7px rgba(150,87,58,.55)"; L.style.borderRadius = "50%"; L.style.background = "#17303f"; const nota = document.createElement("p"); nota.dataset.t = "luna"; nota.textContent = luna(f); x.add(nota, true); nota.removeAttribute("aria-hidden");
  const arr = pone(x, { x: W * 0.08, y: H * 0.05 + lr * 2 + 15, w: W * 0.84, h: 24 }, [{ k: "luna", t: ancha ? 17.5 : 16 }], { align: "center", color: c.tinta });
  // El número se apoya en el horizonte y el agua lo repite.
  const num = x.text("day") , pinta = (e             ) => Object.assign(e.style, { position: "absolute", left: "0", width: "100%", margin: "0", textAlign: "center", font: `400 ${t.toFixed(1)}px/1 ${TITULO}`, color: c.tinta, zIndex: "2", letterSpacing: "-.02em" }); x.style(num, {}); pinta(num); const regla = document.createElement("canvas").getContext("2d") ; regla.font = `400 ${t}px ${TITULO}`; const m = regla.measureText(dia), sube = t / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; num.style.top = `${hz - sube}px`; const eco = document.createElement("p"); eco.textContent = dia; x.add(eco, true); pinta(eco); Object.assign(eco.style, { top: `${hz - t + sube - 2}px`, transform: "scaleY(-1)", opacity: "0", filter: "blur(1.1px)", webkitMaskImage: "linear-gradient(transparent 46%,#000 82%)", maskImage: "linear-gradient(transparent 46%,#000 82%)" });
  const sem = pone(x, { x: cx - R * 0.8, y: hz - m.actualBoundingBoxAscent - (ancha ? 42 : 36), w: R * 1.6, h: 34 }, [{ k: "weekday", t: ancha ? 30 : 25, f: TITULO, italica: true, l: 1.1, color: c.acento }], { align: "center" });
  const s = svg(x), arco = pieza(s, "path", { d: `M${cx - R} ${hz} A${R} ${R} 0 0 1 ${cx + R} ${hz}`, fill: "none", stroke: c.acento, "stroke-width": 1.6, "stroke-linecap": "round" }), bajo = pieza(s, "path", { d: `M${cx - R} ${hz + 1} A${R} ${R} 0 0 0 ${cx + R} ${hz + 1}`, fill: "none", stroke: c.acento, "stroke-width": 1.4, "stroke-opacity": 0.34 }), largo = Math.PI * R, astro = pieza(s, "circle", { r: 5, fill: c.acento }), par = pieza(s, "circle", { r: 4.4, fill: c.acento, "fill-opacity": 0.35 });
  const ya = x.stage.querySelector             ('[data-t="left"]'), y1 = hz + (H < 660 ? 50 : Math.max(R * 0.34, 62)); const mes = pone(x, { x: W * 0.08, y: y1, w: W * 0.84, h: 44 }, [{ k: "month", t: ancha ? 34 : 29, f: TITULO, l: 1.15 }], { align: "center", color: c.tinta }); void ya;
  const ca = Math.min(W * 0.84, 470), cu = x.add(document.createElement("div"), true), N                = []; cu.style.cssText = `position:absolute;left:${(W - ca) / 2}px;top:${Math.min(y1 + (H < 660 ? 46 : 62), piso(x) - 66)}px;width:${ca}px;display:grid;grid-template-columns:repeat(4,1fr);text-align:center;color:${c.tinta};z-index:2`;
  for (const n of ["días", "horas", "minutos", "segundos"]) { const d = document.createElement("div"), a = document.createElement("div"), b = document.createElement("div"); a.style.cssText = `font:400 ${ancha ? 46 : 38}px/1.05 ${TITULO};font-variant-numeric:tabular-nums`; b.style.cssText = `font:500 15px/1.4 ${TEXTO}`; a.textContent = "–"; b.textContent = n; d.append(a, b); cu.append(d); N.push(a); }
  const v = arr.h ? [calma(W * 0.5 - 150, H * 0.04, 300, lr * 2 + 40, 0.85)] : []; c.calma(calma(cx - R * 0.78, hz - R * 0.8, R * 1.56, R * 0.9, 0.97), ...v);
  let seg = 0, q = 0; const marca = () => { const k = seg / 60, a = Math.PI * (1 - k), X = cx + Math.cos(a) * R, Y = Math.sin(a) * R, o = part(q, 0.3, 0.55); arco.setAttribute("stroke-dasharray", `${largo * k} ${largo + 9}`); bajo.setAttribute("stroke-dasharray", `${largo * k} ${largo + 9}`); astro.setAttribute("cx", String(X)); astro.setAttribute("cy", String(hz - Y)); par.setAttribute("cx", String(X)); par.setAttribute("cy", String(hz + Y)); for (const e of [arco, bajo, astro, par]) e.style.opacity = o.toFixed(2); };
  return { advance(p) { q = p; arr.avanza(p, 0.16, 0.34); L.style.opacity = part(p, 0.12, 0.32).toFixed(3); sem.avanza(p, 0.3, 0.46); const k = part(p, 0.26, 0.5); num.style.opacity = k.toFixed(3); num.style.transform = `translateY(${((1 - k) * t * 0.3).toFixed(1)}px)`; num.style.clipPath = `inset(0 0 ${((1 - k) * 30 + 2).toFixed(1)}% 0)`; eco.style.opacity = (k * 0.24).toFixed(3); mes.avanza(p, 0.38, 0.54); cu.style.opacity = part(p, 0.44, 0.6).toFixed(3); marca(); }, tick({ days, hours, minutes, seconds }) { [days, hours, minutes, seconds].forEach((n, i) => { N[i].textContent = String(n); }); seg = x.still ? 44 : 60 - seconds; marca(); } };
} };

/** La ceremonia y la recepción: la hora grande y, detrás, el cielo que habrá a esa hora. */
function lugar(x   , id                          )            {
  const { W, H, facts } = x, ancha = W > 600, fiesta = id === "reception", c = cielo(x, id, (b, p) => ({ hora: b.hora - 0.25 * (1 - p), luces: fiesta ? part(p, 0.3, 0.95) : 0 })), h = x.text("hour"), s = (h?.textContent ?? "").replace(/\u00a0/g, " "), num = s.split(" ")[0], resto = s.slice(num.length).trim(), w = Math.min(W * 0.84, 560), caja = { x: ancha ? W * 0.1 : W * 0.08, y: H * 0.07, w, h: H * 0.62 }; void facts;
  if (h) { h.setAttribute("aria-label", s); h.textContent = num; const m = document.createElement("span"); m.textContent = resto; m.style.cssText = `font:500 ${ancha ? 21 : 18}px/1 ${TEXTO};letter-spacing:0;margin-left:.45em;color:${c.acento}`; queueMicrotask(() => h.append(m)); }
  const t = Math.min(ancha ? 170 : 132, ((w - 74) / ancho(num, 100)) * 100, H * 0.2), p0 = pone(x, caja, [{ k: "title", t: ancha ? 34 : 29, f: TITULO, italica: true, l: 1.1, color: c.acento }, { k: "hour", t, f: TITULO, l: 0.98, antes: 2, min: 60 }, { k: "place", t: ancha ? 40 : 33, f: TITULO, l: 1.1, antes: 10, min: 22 }, { k: "address", t: 17.5, antes: 8, l: 1.45 }, { k: "map", t: 16, boton: true, alto: 50, w: 164, antes: 20 }], { color: c.tinta });
  x.style(h, { whiteSpace: "nowrap", letterSpacing: "-.025em", width: "auto" }); boton(x, x.text("map"), c.tinta); c.calma(deTexto({ x: caja.x, w: Math.min(w, W * 0.8) }, p0, 4, 0.86));
  return { advance: (p) => p0.avanza(p, 0.26, 0.48) };
}
const ceremony = { screens: 1.9, mount: (x   ) => lugar(x, "ceremony") }, reception = { screens: 2, mount: (x   ) => lugar(x, "reception") };

const dress = { screens: 1.9, mount(x   )            {
  const { W, H, facts } = x, ancha = W > 600, c = cielo(x, "dress", () => ({})), K = facts.colors?.known ?? [], t = Math.min(W * 0.43, H * (K.length > 4 && H < 660 ? 0.19 : 0.25), 250), s = svg(x), y0 = H * 0.055, hay = Boolean(facts.dress), cal          = [], figs = hay ? (["vestido", "traje"]         ).map((n, i) => { const fx = W / 2 + (i ? 8 : -t - 8), fy = y0 + (i ? t * 0.03 : 0); cal.push(calma(fx, fy, t, t, 0.95)); return constela(s, n, { x: fx, y: fy, t }); }) : [];
  const w = Math.min(W * 0.84, 560), por = K.length > 4 ? Math.ceil(K.length / 2) : K.length, renglones = K.length ? Math.ceil(K.length / por) : 0, pal = renglones * (ancha ? 92 : 84), caja = { x: (W - w) / 2, y: hay ? y0 + t + 14 : H * 0.2, w, h: 0 }; caja.h = piso(x) - caja.y - pal - (pal ? 12 : 0);
  const p0 = pone(x, caja, [{ k: "title", t: 24, f: TITULO, italica: true, l: 1.1, color: c.acento }, { k: "code", t: ancha ? 58 : 46, f: TITULO, l: 1.05, antes: 2, min: 30 }, { k: "note", t: 17.5, antes: 6, l: 1.45 }, { k: "colors", t: ancha ? 25 : 22, f: TITULO, l: 1.2, antes: hay ? 26 : 0, min: 18 }, { k: "written", t: 17.5, antes: 6, l: 1.4 }], { align: "center", ancla: pal ? 0 : 0.2, color: c.tinta });
  // Los colores, como planetas en fila.
  const py = Math.min(p0.y + p0.h + 18, piso(x) - pal), paso = Math.min(w / Math.max(por, 1), 112), r = Math.min(23, paso * 0.3), P = K.map(({ hex }, i) => { const f = Math.floor(i / por), n = Math.min(por, K.length - f * por), X = W / 2 + ((i % por) - (n - 1) / 2) * paso, Y = py + f * (ancha ? 92 : 84) + r, e = x.add(document.createElement("i"), true); e.style.cssText = `position:absolute;left:${X - r}px;top:${Y - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;z-index:2;background:radial-gradient(circle at 33% 28%,rgba(255,255,255,.55),rgba(255,255,255,0) 42%),radial-gradient(circle at 38% 34%,rgba(0,0,0,0) 48%,rgba(4,12,22,.5) 100%),${hex};box-shadow:0 0 0 1px rgba(246,235,214,.34),0 0 22px rgba(246,235,214,.13)`; const q = pone(x, { x: X - paso / 2, y: Y + r + 8, w: paso, h: 24 }, [{ k: `color${i}`, t: 15.5, l: 1.25, min: 14 }], { align: "center", color: c.tinta }); return { e, q }; });
  if (K.length > 1) for (let f = 0; f < renglones; f++) { const n = Math.min(por, K.length - f * por), Y = py + f * (ancha ? 92 : 84) + r; const l = pieza(s, "line", { x1: W / 2 - ((n - 1) / 2) * paso - r * 2.2, x2: W / 2 + ((n - 1) / 2) * paso + r * 2.2, y1: Y, y2: Y, stroke: ORO, "stroke-width": 1, "stroke-opacity": 0.45 }); void l; }
  c.calma(...cal, calma(caja.x + 6, p0.y - 4, w - 12, p0.h + pal + 20, 0.85));
  return { advance(p) { figs.forEach((f, i) => f(part(p, 0.2 + i * 0.07, 0.62 + i * 0.07))); p0.avanza(p, 0.34, 0.54); P.forEach(({ e, q }, i) => { const a = 0.48 + i * 0.03; e.style.opacity = part(p, a, a + 0.14).toFixed(3); e.style.transform = `translateX(${((1 - part(p, a, a + 0.2)) * 26).toFixed(1)}px)`; q.avanza(p, a + 0.02, a + 0.16); }); } };
} };

const gifts = { screens: 1.8, mount(x   )            {
  const { W, H, full, facts } = x, ancha = W > 600, c = cielo(x, "gifts", () => ({})), sobre = facts.gifts?.mode === "cash_envelopes" || facts.gifts?.mode === "transfer", t = Math.min(W * 0.5, H * 0.3, 280), s = svg(x), fx = (W - t) / 2, fy = H * 0.12, ve = constela(s, sobre ? "sobre" : "caja", { x: fx, y: fy, t }), w = Math.min(W * 0.84, 560), caja = { x: (W - w) / 2, y: fy + t + (sobre ? -t * 0.06 : 18), w, h: 0 }; caja.h = piso(x) - caja.y;
  const p0 = pone(x, caja, [{ k: "title", t: ancha ? 58 : 47, f: TITULO, l: 1.05, min: 32 }, { k: "details", t: 18, antes: 12, l: 1.5 }, { k: "link", t: 16, boton: true, alto: 50, w: 168, antes: 20 }], { align: "center", color: c.tinta }); boton(x, x.text("link"), c.tinta);
  // Estrellas fugaces: todas salen del mismo lado, como en una lluvia de verdad.
  const u = `fg${(serie += 1)}`, d = pieza(s, "defs", {}), lg = pieza(d, "linearGradient", { id: u }); for (const [o, a] of [[0, 0], [0.75, 0.55], [1, 1]]) pieza(lg, "stop", { offset: o, "stop-color": "#fff3da", "stop-opacity": a });
  const F = [[0.02, 0.05, 0.9, 0], [0.5, -0.02, 0.7, 0.12], [-0.12, 0.3, 0.8, 0.22], [0.66, 0.16, 0.55, 0.3], [0.1, 0.52, 0.6, 0.4], [0.72, 0.5, 0.5, 0.5], [0.3, 0.02, 0.5, 0.56], [-0.1, 0.72, 0.7, 0.62]].map(([a, b, k, d0], i) => { const X = a * W, Y = b * full, l = Math.min(W, 620) * k * 0.62, g = pieza(s, "g", { transform: `translate(${X} ${Y}) rotate(${33 + i * 1.6})` }), r = pieza(g, "rect", { x: 0, y: -0.9, width: l, height: 1.8, rx: 0.9, fill: `url(#${u})` }), e = pieza(g, "circle", { cx: l, cy: 0, r: 2.1, fill: "#fff6e2" }); void r; void e; return { g, X, Y, l, d0 }; });
  c.calma(calma(fx, fy + t * 0.18, t, t * 0.7, 0.95), deTexto(caja, p0, 6, 0.85));
  return { advance(p) { ve(part(p, 0.22, 0.6)); p0.avanza(p, 0.34, 0.54); F.forEach(({ g, X, Y, l, d0 }, i) => { const k = clamp((p - 0.16 - d0 * 0.9) / 0.26), a = ((33 + i * 1.6) * Math.PI) / 180, m = lerp(-0.5, 0.75, k) * l; g.setAttribute("transform", `translate(${(X + Math.cos(a) * m).toFixed(1)} ${(Y + Math.sin(a) * m).toFixed(1)}) rotate(${33 + i * 1.6})`); g.style.opacity = x.still ? (i % 3 ? "0" : ".6") : (Math.sin(k * Math.PI) * 0.85).toFixed(3); }); } };
} };

const note = { screens: 1.65, mount(x   )            {
  const { W, H, facts } = x, ancha = isWide(x), c = cielo(x, "note", () => ({})), id                      = facts.children === "welcome" ? "cometa" : facts.children ? "copas" : null, t = id ? Math.min(W * 0.4, H * 0.25, 230) : 0, s = svg(x), ve = id ? constela(s, id, { x: ancha ? W * 0.5 - t / 2 : W * 0.08, y: H * 0.08, t }) : null, w = Math.min(W * 0.84, 600), caja = { x: ancha ? (W - w) / 2 : W * 0.08, y: H * 0.08 + (t ? t + 24 : H * 0.1), w, h: 0 }; caja.h = piso(x) - caja.y;
  const p0 = pone(x, caja, [{ k: "title", t: ancha ? 54 : 44, f: TITULO, l: 1.05, min: 30 }, { k: "children", t: ancha ? 25 : 23, f: TITULO, antes: 16, l: 1.3, min: 18 }, { k: "note", t: 18, antes: 14, l: 1.52, min: 15.5 }], { align: ancha ? "center" : "left", color: c.tinta }); c.calma(...(id ? [calma(ancha ? W * 0.5 - t / 2 : W * 0.08, H * 0.08, t, t, 0.95)] : []), deTexto(caja, p0, 6, 0.85));
  return { advance(p) { ve?.(part(p, 0.2, 0.62)); p0.avanza(p, 0.3, 0.5); } };
} };

const rsvp = { screens: 2.1, mount(x   )            {
  const { W, H, full } = x, ancha = W > 600, c = cielo(x, "rsvp", (b, p) => ({ hora: b.hora + p * 0.6, luces: 0.75 })), an = Math.min(W * 0.8, 380), hz = full * 0.69, r = Math.min(W * 0.25, hz * 0.36, 210), alto = Math.min(52, H * 0.07), caja = { x: (W - Math.min(W * 0.88, 640)) / 2, y: H * 0.07, w: Math.min(W * 0.88, 640), h: hz - H * 0.07 - 20 };
  const filas = [{ k: "title", t: ancha ? 66 : 52, f: TITULO, l: 1.02, min: 30 }, { k: "deadline", t: 17.5, antes: 8 }, { k: "status", t: 16.5, antes: H * 0.03, color: c.acento }, { k: "field", t: 18, boton: true, alto, w: an, antes: 8 }, { k: "yes", t: 17, boton: true, alto, w: an, antes: 11 }, { k: "no", t: 17, boton: true, alto, w: an, antes: 9 }], p0 = pone(x, caja, filas, { align: "center", ancla: 0.35, color: c.tinta });
  const campo = x.text("field"); x.style(campo, { font: `500 18px ${TEXTO}`, color: CLARA, background: "rgba(8,20,32,.42)", border: `1.25px solid rgba(246,235,214,.7)`, borderRadius: "999px", textAlign: "center", pointerEvents: "auto" }); boton(x, x.text("yes"), CLARA, true); boton(x, x.text("no"), CLARA);
  const fin = document.createElement("p"); fin.dataset.t = "invitado"; x.add(fin, true); let p1                = null, si                 = null, p = 0, k = 0, marco = 0;
  const s = svg(x), g = pieza(s, "g", {}), luz = pieza(g, "circle", { r: 26, fill: "url(#lucero)" }), rayo = pieza(g, "path", { d: "M0-19 1.5-1.5 19 0 1.5 1.5 0 19-1.5 1.5-19 0-1.5-1.5z", fill: "#fff7e6" }), rg = pieza(pieza(s, "defs", {}), "radialGradient", { id: "lucero" }); for (const [o, a] of [[0, 0.9], [0.2, 0.34], [1, 0]]) pieza(rg, "stop", { offset: o, "stop-color": "#ffe9bf", "stop-opacity": a }); void luz; void rayo; g.style.opacity = "0";
  const pon = (nombre        ) => { const t = ["thanks", "invitado", "see"].map((q) => x.text(q)); fin.textContent = si ? nombre : ""; void t; const lt = Math.min(hz - r * 1.25, hz * 0.72); p1 = pone(x, { ...caja, y: H * 0.13, h: lt - H * 0.13 }, [{ k: "thanks", t: ancha ? 30 : 27, f: TITULO, italica: true, l: 1.15, color: ORO }, { k: "invitado", t: ancha ? 92 : 66, f: TITULO, l: 1.02, antes: 4, min: 28 }, { k: "see", t: 18.5, antes: 10 }], { align: "center", ancla: 0.3, color: c.tinta }); g.setAttribute("transform", `translate(${W / 2} ${Math.max(30, p1.y - 34)})`); };
  const ve = () => { const v = part(k, 0, 0.3), dentro = part(p, 0.3, 0.5); for (const { k: q } of filas) { const e = x.text(q); seen(x.style, e, dentro * (1 - v)); if (e) e.style.pointerEvents = si === null ? "" : "none"; } for (const [i, q] of ["thanks", "invitado", "see"].entries()) { const e = x.text(q); if (p1 && !(q === "see" && !si)) seen(x.style, e, part(k, 0.35 + i * 0.12, 0.62 + i * 0.12) * part(p, 0.15, 0.4), (1 - part(k, 0.35 + i * 0.12, 0.7 + i * 0.1)) * 12); else seen(x.style, e, 0); } g.style.opacity = (si ? part(k, 0.3, 0.7) * part(p, 0.15, 0.4) : 0).toFixed(3);
    c.calma(calma(W / 2 - 70, H - 42, 140, 36, 0.95), ...(p1 ? [deTexto(caja, p1, 2, 0.8 * part(k, 0.2, 0.6))] : []), ...(k < 0.5 ? [deTexto(caja, p0, 4, 0.9 * (1 - part(k, 0, 0.4)))] : [])); };
  x.style(x.signature ?? x.stage.querySelector("[data-signature]"), { color: c.tinta, opacity: ".86" }); ve();
  return { advance(q) { p = q; ve(); }, reply({ name, coming, settled }) { si = coming; respuesta = { si: coming }; pon(name); mundo?.junta(coming, Boolean(settled)); cancelAnimationFrame(marco); const t0 = performance.now(), paso = (t        ) => { k = settled || x.still ? 1 : clamp((t - t0) / 2600); ve(); if (k < 1) marco = requestAnimationFrame(paso); }; paso(t0); } };
} };

export const diseno                   = { cover, message, story, figures, gallery, date, ceremony, reception, dress, gifts, note, rsvp };
