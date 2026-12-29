/** Hortensia: cada nombre trae su color y, donde se juntan, el agua los mezcla. */

import { agua, letra, moja, pieza } from "./agua.js";
import { couple, isWide, part, picture, put, seen, waiting } from "./comun.js";


const LETRA = '"Sorts Mill Goudy", Georgia, serif', CURSIVA = `italic 400 %px ${LETRA}`, TINTA = "#2f3a58", SUAVE = "#55618a";
const AZUL                           = [72, 98, 160], ROSA                           = [168, 80, 116], LILA                           = [122, 92, 160];

const nombres = ["papel", "hortensia-portada", "hortensia-mancha", "hortensia-rincon", "hortensia-una"];
export const borra = () => {};
const ancho = (texto        ) => { const c = document.createElement("canvas").getContext("2d") ; c.font = CURSIVA.replace("%", "100"); return c.measureText(texto).width / 100; };

/*
 * Las partes son una sola hoja larga. Lo que está en la unión de dos se pinta en las
 * dos, cada una su pedazo, con el mismo avance: el de la parte de arriba.
 */

const partes = new Map               ();
const viva = (i        ) => { const q = partes.get(i); return q?.lienzo.isConnected ? q : null; };
const PUNTAS = 0.297, UNION = 0.467; // del ramo de la portada: cuánto sube y dónde lo cruza la unión, según su ancho
function ramo(x   ) { const { W, full } = x, libre = full - portada(x).fin; let w = isWide(x) ? Math.min(W * 0.84, 1300) : W * 1.785; w = Math.max(Math.min(w, libre / PUNTAS), w * 0.7); return { w, y: -w * UNION + Math.max(0, w * PUNTAS - libre) }; }
/** Lo que cruza la unión `k`, con la unión en `y`. */
function cruza(x   , k        , c        , y        , p        , escala        ) {
  const { W, full } = x, ancha = isWide(x), rincon = pieza(picture("hortensia-rincon")), charco = (cx        , w        , q        ) => moja(c, pieza(picture("hortensia-mancha")), cx - w / 2, y - w * 0.46, w, q, { escala: 0.6, fuerza: 0.17 });
  if (k === 0) { const r = ramo(x); moja(c, pieza(picture("hortensia-portada")), W / 2 - r.w * 0.48, y + r.y, r.w, part(p, 0.2, 1), { lapiz: part(p, 0, 0.2) * 0.75, escala }); }
  if (k === 1) { const w = ancha ? 580 : Math.min(W * 0.94, x.H * 0.6), de = Math.max(-w * 0.4, fecha(x).cuentaY + 60 - full - w * 0.1), v = { lapiz: part(p, 0.1, 0.4) * 0.7, escala }; charco(W * (ancha ? 0.5 : 0.42), ancha ? W * 0.6 : W * 1.25, part(p, 0.3, 0.9)); moja(c, rincon, W - w * 0.7, y + de, w, part(p, 0.35, 0.96), v); if (ancha) moja(c, rincon, -w * 0.3, y + de + w * 0.1, w * 0.9, part(p, 0.4, 0.98), { ...v, espejo: true }); }
  if (k === 2) { const { r, q, cx } = arcada(x), v = { lapiz: part(p, 0.05, 0.35) * 0.7, escala }; charco(cx, ancha ? W * 0.6 : W * 1.2, part(p, 0.2, 0.9)); moja(c, rincon, cx - r - q * 0.4, y - q * 0.44, q, part(p, 0.3, 0.92), v); moja(c, rincon, cx + r - q * 0.46, y - q * 0.33, q * 0.86, part(p, 0.4, 0.98), { ...v, espejo: true }); }
}
/** El papel y lo que se pinta encima. Vuelve a pintar solo cuando algo cambia. */
function pliego(x   , orden        , dibuja                                                ) {
  const c = x.canvas(), escala = Math.min(2, devicePixelRatio || 1); let p = -1, papel                       = null;
  c.fillStyle = "#fbf9f4"; c.fillRect(0, 0, x.W, x.full);
  const largo = x.full - 1, yo        = { seccion: x.stage.parentElement , lienzo: c.canvas, pinta: () => pinta(), p: 0 }; partes.set(orden, yo);
  const pinta = () => { const hoja = picture("papel"); if (!hoja || nombres.some((n) => !picture(n))) return; if (!agua()) { x.stage.closest(".invitation")?.setAttribute("data-sin-luz", ""); return; } if (!papel) { papel = c.createPattern(hoja, "repeat"); papel?.setTransform(new DOMMatrix().translate(0, -((orden * largo) % hoja.naturalHeight))); } c.save(); c.globalCompositeOperation = "source-over"; c.fillStyle = papel ?? "#fbf9f4"; c.fillRect(0, 0, x.W, x.full); c.restore(); if (orden) cruza(x, orden - 1, c, 1, viva(orden - 1)?.p ?? 1, escala); if (orden < ULTIMA) cruza(x, orden, c, x.full, Math.max(0, p), escala); dibuja(c, Math.max(0, p), escala); };
  waiting.add(pinta); return (q        ) => { const cambia = p !== q; p = yo.p = q; pinta(); const abajo = cambia && viva(orden + 1); if (abajo && abajo.seccion.getBoundingClientRect().top < innerHeight) abajo.pinta(); };
}
const poner = (x   , k        , caja                                                , size        , look                                                                        = {}) => put(x.style, x.text(k), caja, { size, min: look.min ?? 15, family: LETRA, weight: 400, italic: look.cursiva, leading: look.leading ?? 1.35, color: look.color ?? TINTA, align: "center" });
const boton = (x   , el                    , caja                                                , llena = false) => el && x.style(el, { position: "absolute", left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.w}px`, height: `${caja.h}px`, display: "grid", placeItems: "center", font: `400 18px/1 ${LETRA}`, color: llena ? "#fff" : TINTA, background: llena ? "#4a5f9b" : "rgba(251,249,244,.72)", border: `1px solid ${llena ? "#4a5f9b" : "#7481a8"}`, borderRadius: "999px", zIndex: "3", pointerEvents: "auto", padding: "0" });

/** Dónde va cada cosa. Lo saben también las partes vecinas, para pintar su pedazo de la unión. */
const ULTIMA = 3;
function portada(x   ) {
  const { W, H } = x, ancha = isWide(x), [uno, dos] = couple(x.facts.name), cabe = ancha ? Math.min(W * 0.5, 720) : W * 0.84, cx = W / 2;
  const parte = (n        ) => { const p = n.split(" "); if (p.length < 2 || ancho(n) * 46 < cabe) return [n]; let mejor = [n], v = 1e9; for (let i = 1; i < p.length; i++) { const l = [p.slice(0, i).join(" "), p.slice(i).join(" ")], a = Math.max(...l.map(ancho)); if (a < v) { v = a; mejor = l; } } return mejor; };
  const A = parte(uno), B = dos ? parte(dos) : [], n = A.length + B.length, cuerpo = Math.min(cabe / (Math.max(...[...A, ...B].map(ancho)) + (dos && n < 3 ? 0.35 : 0)), H * (n > 2 ? 0.1 : 0.15), ancha ? 150 : 112), paso = cuerpo * (n > 2 ? 0.98 : 1.04), alto = n * paso + (dos ? cuerpo * (n > 2 ? 0.72 : 0.12) : 0), arriba = H * (ancha ? 0.1 : 0.115) + 34;
  return { ancha, dos, cx, A, B, n, cuerpo, paso, alto, arriba, fin: arriba + alto + cuerpo * 0.34 + 34 };
}
function fecha(x   ) { const { W, H } = x, ancha = isWide(x), w = Math.min(W * (ancha ? 0.5 : 1.04), H * (H < 640 ? 0.54 : 0.6), 620), cae = H * 0.075, cy = Math.max(w * 0.48 + cae, H * (ancha ? 0.42 : 0.4)); return { w, cy, cuentaY: Math.min(H - 84, cy + w * 0.46 + 70) }; }
function arcada(x   ) { const { W, H, full } = x, ancha = isWide(x), w = Math.min(ancha ? 430 : W * 0.8, 440), q = ancha ? 440 : Math.min(W * 0.78, H * 0.46); return { w, r: w / 2, cx: W / 2, top: H * 0.07, q, pie: full - q * 0.2 }; }

const cover = { screens: 1.4, opening: 5200, mount(x   )            {
  const { W } = x, { ancha, dos, cx, A, B, n, cuerpo, paso, alto, arriba } = portada(x);
  x.style(x.stage.querySelector("h1"), { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" });
                                                                              let R             = null;
  const escribe = (e        ) => {
    const o      = []; let y = arriba + cuerpo * 0.8, i = 0; const lado = dos && n < 3 ? cuerpo * 0.22 : 0;
    const pon = (s        , c                          , cc        , px        , py        ) => { const t = letra(s, CURSIVA, cc, c, e, ++i * 3 + s.length); if (t) o.push({ t, x: px - t.ancho / 2, y: py - t.pie, de: 0.1 + o.length * 0.12 }); };
    for (const s of A) { pon(s, dos ? AZUL : LILA, cuerpo, cx - lado, y); y += paso; }
    if (dos) { if (n > 2) { pon("y", LILA, cuerpo * 0.62, cx, y - cuerpo * 0.3); y += cuerpo * 0.7; } else { y += cuerpo * 0.12; pon("y", LILA, cuerpo * 0.7, cx + lado - (ancho(dos) * cuerpo) / 2 - cuerpo * 0.24, y); } for (const s of B) { pon(s, ROSA, cuerpo, cx + lado + (n < 3 ? cuerpo * 0.1 : 0), y); y += paso; } }
    return o;
  };
  const pinta = pliego(x, 0, (c, p, e) => {
    R ??= escribe(e);
    for (const { t, x: rx, y: ry, de } of R) if (t) moja(c, t, rx, ry, t.ancho, part(p, de, de + 0.45), { escala: e });
  });
  poner(x, "kicker", { x: W * 0.1, y: arriba - 40, w: W * 0.8, h: 30 }, ancha ? 24 : 21, { color: SUAVE }); poner(x, "when", { x: W * 0.06, y: arriba + alto + cuerpo * (n > 2 ? 0.3 : 0.34), w: W * 0.88, h: 30 }, ancha ? 23 : 20);
  return { advance(p) { pinta(p); seen(x.style, x.text("kicker"), part(p, 0.05, 0.3)); seen(x.style, x.text("when"), part(p, 0.5, 0.75)); } };
} };

const date = { screens: 1.9, mount(x   )            {
  const { W } = x, ancha = isWide(x), { w, cy, cuentaY } = fecha(x), cx = W / 2, dia = String(x.facts.day), cuerpo = Math.min(w * 0.44, (w * 0.5) / ancho(dia));
  const pinta = pliego(x, 1, (c, p, e) => {
    moja(c, pieza(picture("hortensia-mancha")), cx - w / 2, cy - w / 2, w, part(p, 0, 0.6), { escala: e, encima: (o) => { o.font = CURSIVA.replace("%", String(cuerpo)); o.textAlign = "center"; o.lineJoin = "round"; o.lineWidth = 2.4; o.strokeStyle = `rgba(52,50,112,${0.42 * part(p, 0.1, 0.4)})`; o.strokeText(dia, cx, cy + cuerpo * 0.27); o.fillStyle = "#fff"; o.fillText(dia, cx, cy + cuerpo * 0.27); } });
  });
  poner(x, "weekday", { x: W * 0.2, y: cy - w * 0.5 - 2, w: W * 0.6, h: 40 }, ancha ? 32 : 28, { cursiva: true }); poner(x, "month", { x: W * 0.08, y: cy + w * 0.44, w: W * 0.84, h: 44 }, ancha ? 34 : 30, { cursiva: true });
  const caja = Math.min(W * 0.88, 480), cuenta = document.createElement("div"), numeros                = [];
  cuenta.style.cssText = `position:absolute;left:${(W - caja) / 2}px;top:${cuentaY}px;width:${caja}px;display:grid;grid-template-columns:repeat(4,1fr);color:${TINTA};text-align:center;z-index:2`;
  for (const nombre of ["días", "horas", "minutos", "segundos"]) { const d = document.createElement("div"), a = document.createElement("div"), b = document.createElement("div"); a.style.cssText = `font:400 ${ancha ? 38 : 32}px/1.1 ${LETRA}`; b.style.cssText = `font:400 16px/1.4 ${LETRA}`; a.textContent = "–"; b.textContent = nombre; d.append(a, b); cuenta.append(d); numeros.push(a); }
  x.add(cuenta, true);
  return { advance: pinta, tick({ days, hours, minutes, seconds }) { [days, hours, minutes, seconds].forEach((v, i) => { numeros[i].textContent = String(v); }); } };
} };

const ceremony = { screens: 1.9, mount(x   )            {
  const ancha = isWide(x), { w, r, cx, top, pie } = arcada(x), cy = top + r, ancho2 = Math.min(w * 2.6, (pie - top - 20 + w * 0.5) / 0.93);
  const arco = (c        , e        , s        ) => { const t = (a        ) => Math.sin(a * 5.1 + s) * 1.3 + Math.sin(a * 11.7 + s * 2) * 0.6; c.beginPath(); c.moveTo(cx - r - e + t(0), pie + 6 + s * 3); for (let i = 1; i <= 12; i++) c.lineTo(cx - r - e + t(i / 6), pie + (cy - pie) * (i / 12)); for (let i = 1; i <= 40; i++) { const a = Math.PI * (1 + i / 40); c.lineTo(cx + Math.cos(a) * (r + e + t(i / 7)), cy + Math.sin(a) * (r + e + t(i / 7 + 2))); } for (let i = 1; i <= 12; i++) c.lineTo(cx + r + e + t(i / 6 + 9), cy + (pie + 6 - cy) * (i / 12)); };
  const pinta = pliego(x, 2, (c, p, e) => {
    c.save(); arco(c, 0, 1); c.closePath(); c.clip(); moja(c, pieza(picture("hortensia-mancha")), cx - ancho2 / 2, top - w * 0.5, ancho2, part(p, 0.02, 0.6), { escala: e, fuerza: 0.3 }); c.restore();
    c.save(); c.globalAlpha = part(p, 0, 0.16) * 0.62; c.strokeStyle = "#4b5270"; c.lineWidth = 1.1; arco(c, 0, 1); c.stroke(); arco(c, 10, 4); c.stroke(); c.lineWidth = 0.7; arco(c, 1.5, 7); c.stroke(); c.restore();
  });
  let y = top + Math.min(w * 0.42, (pie - top) * 0.2); y += poner(x, "title", { x: cx - r * 0.8, y, w: w * 0.8, h: 40 }, ancha ? 27 : 25, { color: SUAVE }) + 2; y += poner(x, "hour", { x: cx - r * 0.86, y, w: w * 0.86, h: 80 }, w * 0.17, { cursiva: true, leading: 1.2 }) + 10; y += poner(x, "place", { x: cx - r * 0.84, y, w: w * 0.84, h: 68 }, 27, { cursiva: true, leading: 1.15 }) + 4; y += poner(x, "address", { x: cx - r * 0.84, y, w: w * 0.84, h: 70 }, 17.5, { leading: 1.3 }) + 18; boton(x, x.text("map"), { x: cx - 78, y, w: 156, h: 48 });
  return { advance: pinta };
} };

const rsvp = { screens: 1.9, mount(x   )            {
  const { W, H, full } = x, ancha = isWide(x), cx = W / 2, an = Math.min(W * 0.8, 380); let p = 0, dijo = "", color = 0, cuadro = 0, antes = 0, T                           = null, nombre = "";
  const fh = Math.min(H * 0.5, 460), fw = (fh * 640) / 700, fy = Math.min(full - fh * 0.9, H - fh * 0.88), cuelga = Math.max(H * 0.05, arcada(x).q * 0.25 + 12), nombreY = Math.max(H * 0.3, cuelga + 56 + Math.min(84, W * 0.2));
  const pinta = pliego(x, 3, (c, q, e) => {
    if (nombre && !T) { const s = Math.min(ancha ? 110 : 84, (W * 0.82) / ancho(nombre)); T = letra(nombre, CURSIVA, s, LILA, e, 5); }
    moja(c, pieza(picture("hortensia-una")), cx - fw / 2, fy, fw, color, { lapiz: part(q, 0.04, 0.45) * 0.95, escala: e }); if (T) moja(c, T, cx - T.ancho / 2, nombreY - T.pie, T.ancho, part(color, 0, 0.55), { escala: e });
  });
  let y = cuelga; y += poner(x, "title", { x: W * 0.06, y, w: W * 0.88, h: 50 }, ancha ? 42 : 37, { cursiva: true, leading: 1.15 }) + 4; y += poner(x, "deadline", { x: W * 0.1, y, w: W * 0.8, h: 28 }, 18) + H * 0.014; y += poner(x, "status", { x: W * 0.1, y, w: W * 0.8, h: 26 }, 17, { color: SUAVE }) + 4;
  const alto = Math.min(48, H * 0.066); x.style(x.text("field"), { position: "absolute", left: `${cx - an / 2}px`, top: `${y}px`, width: `${an}px`, height: `${alto}px`, font: `400 18px ${LETRA}`, color: TINTA, background: "rgba(255,255,255,.75)", border: "1px solid #7481a8", borderRadius: "999px", textAlign: "center", zIndex: "3", pointerEvents: "auto" }); y += alto + 8; boton(x, x.text("yes"), { x: cx - an / 2, y, w: an, h: alto }, true); y += alto + 8; boton(x, x.text("no"), { x: cx - an / 2, y, w: an, h: alto });
  poner(x, "thanks", { x: W * 0.08, y: cuelga + 4, w: W * 0.84, h: 44 }, ancha ? 32 : 28); poner(x, "see", { x: W * 0.08, y: nombreY + (ancha ? 40 : 30), w: W * 0.84, h: 36 }, ancha ? 26 : 23);
  const previo = ["title", "deadline", "status", "field", "yes", "no"]; const ve = () => { const v = part(p, 0.08, 0.32); for (const k of previo) seen(x.style, x.text(k), dijo ? 0 : v); seen(x.style, x.text("thanks"), dijo ? 1 : 0); seen(x.style, x.text("see"), dijo === "si" ? part(color, 0.3, 0.6) : 0); };
  const corre = (t        ) => { const fin = dijo === "si" ? 1 : 0.24; color = Math.min(fin, color + Math.min(120, t - antes) / 4200); antes = t; pinta(p); ve(); cuadro = color < fin ? requestAnimationFrame(corre) : 0; };
  ve(); return { advance(q) { p = q; if (!cuadro) pinta(q); ve(); }, reply({ name, coming }) { dijo = coming ? "si" : "no"; nombre = coming ? name : ""; T = null; if (x.still) { color = coming ? 1 : 0.24; pinta(p); ve(); } else { cancelAnimationFrame(cuadro); antes = performance.now(); cuadro = requestAnimationFrame(corre); } } };
} };

export const hortensia                   = { cover, date, ceremony, rsvp };
