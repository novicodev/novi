/**
 * Azahar, dos ramas: una por cada uno baja por la pared, rodea lo que han vivido
 * juntos y, cuando el invitado confirma, las dos se cruzan y florecen.
 */

import { clamp, couple, isWide, lerp, part, picture, put, seen, waiting } from "./comun.js";
import { muestra,                    } from "./datos.js";
import { alumbra, Muro, pinta, planta, sube, suelta,                       } from "./muro.js";
import { crecen, cruce, fecha, historia, nicho, plan,           } from "./ramas.js";

const TITULO = '"Marcellus", Georgia, serif', TEXTO = '"Alegreya Sans", system-ui, sans-serif', TINTA = "#46382d", SUAVE = "#65523f", CREMA = "#f3e6d2";
const FIJAS = ["ramas", "cal"];

const g = Math.PI / 180;

/* La hora de la pared, de la mañana de la portada a la noche de la confirmación. */
const HORAS                             = [
  { t: 0, az: 158 * g, el: 21 * g, sol: [1.24, 1.08, 0.86], cielo: [0.46, 0.445, 0.45] },
  { t: 0.9, az: 142 * g, el: 25 * g, sol: [1.26, 1.13, 0.94], cielo: [0.48, 0.465, 0.465] },
  { t: 1.45, az: 95 * g, el: 34 * g, sol: [1.24, 1.16, 1.02], cielo: [0.5, 0.487, 0.48] },
  { t: 2, az: 48 * g, el: 26 * g, sol: [1.28, 1.1, 0.86], cielo: [0.465, 0.45, 0.45] },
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

const EMPIEZA                         = { cover: 0, figures: 0.3, date: 1.0, ceremony: 2, rsvp: 3 };
/* Todas las partes comparten la hora y lo que han bajado las ramas, así la pared no se corta entre una y otra. */

const hojas = new Map              ();
let t = 0, abre = 0, baja = 0, junta = 0, florece = 0, dijo = "", cuadro = 0, antes = 0, quieta = false, lenta = 0;
export let calidad = 1;
/** La hora y hasta dónde deben haber bajado las ramas, según lo recorrido. */
function meta() {
  let h = 0, b = 1.04; const alto = innerHeight;
  for (const { seccion, orden, hora: de, sigue } of hojas.values()) {
    const { top, height } = seccion.getBoundingClientRect(), viaje = Math.max(1, height - alto), p = orden === 0 ? clamp(-top / (viaje + alto * 0.25)) : quieta ? clamp((alto * 0.55 - top) / (alto * 0.55)) : clamp((alto * 0.75 - top) / (alto * 0.75 + viaje));
    if (p > 0 || orden === 0) h = Math.max(h, lerp(de, sigue, p)); if (orden && top < alto) b = Math.max(b, quieta ? orden + (sigue === 4 ? 0.92 : 1.04) : top > 0 ? orden + 0.04 + 0.62 * (1 - top / alto) : orden + 0.66 + (sigue === 4 ? 0.26 * clamp((-top / viaje) * 1.7) : 0.38 * clamp(-top / viaje)));
  }
  return { h, b: dijo === "si" ? Math.max(b, orden0() + 0.92) : b };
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
/** El orden de la última parte, la confirmación. */
const orden0 = () => Math.max(0, ...hojas.keys());
function pintaTodo() {
  for (const [e, f] of vigila) if (e.isConnected) f(); else vigila.delete(e);
  const luz = hora(t), k = part(abre, 0.08, 1); if (k < 1) { luz.el = lerp(84 * g, luz.el, k); luz.az = lerp(luz.az - 60 * g, luz.az, k); const s = lerp(0.62, 1, k); luz.sol = luz.sol.map((v) => v * s)              ; }
  for (const h of hojas.values()) { const { top, bottom } = h.seccion.getBoundingClientRect(); if (top < innerHeight * 1.05 && bottom > -20) h.dibuja(luz, 0.13 * (orden0() ? part(baja, orden0() + 0.6, orden0() + 0.9) : 0) + 0.87 * part(florece, 0.05, 0.9)); }
}
export function despierta() { if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(paso); } }
if (typeof addEventListener === "function") addEventListener("scroll", despierta, { passive: true });
export const reinicia = () => { t = abre = baja = junta = florece = 0; dijo = ""; hojas.clear(); };

const versal = (s        ) => s.toLocaleUpperCase("es");

/** Talla un renglón centrado en `x`, con el pie en `y`. */
function graba(m      , { texto, x, y, cuerpo, aire = 0.04 }       , hondo = 1) {
  const c = document.createElement("canvas").getContext("2d") ; c.font = `400 ${cuerpo}px ${TITULO}`; c.letterSpacing = `${cuerpo * aire}px`; const w = c.measureText(texto).width - cuerpo * aire;
  m.talla({ x: x - w / 2 - 8, y: y - cuerpo * 1.15, w: w + 18, h: cuerpo * 1.5 }, (o) => { o.font = c.font; o.letterSpacing = c.letterSpacing; o.fillText(texto, x - w / 2, y); }, (d) => -Math.max(0, Math.min(d, cuerpo * 0.07 + 1)) * 1.15 * hondo, true);
}
const ancho = (texto        , aire = 0.04) => { const c = document.createElement("canvas").getContext("2d") ; c.font = `400 100px ${TITULO}`; c.letterSpacing = `${100 * aire}px`; return c.measureText(texto).width / 100; };

/** Lo común: talla la pared, le pone las ramas y la vuelve a alumbrar cuando algo cambia. */
function hoja(x   , id    , arma                   , figuras                             , tinte                           = [0.72, 0.55, 0.4]) {
  quieta = x.still; const partes = muestra(x.facts), orden = partes.indexOf(id), o = x.canvas(), seccion = x.stage.parentElement               , escala = Math.min(2, devicePixelRatio || 1, Math.max(1, 1300 / x.W)), p       = plan(x), Q = { x: p.cruce.x, y: p.cruce.y - orden * p.L }, llega = isWide(x) ? 400 : 270; let m              = null, visto = "";
  o.fillStyle = "#d9d0c1"; o.fillRect(0, 0, x.W, x.full);
  const h       = { seccion, orden, hora: EMPIEZA[id], sigue: EMPIEZA[partes[orden + 1]] ?? 4, dibuja(luz, v) {
    const q = m && pinta(picture("cal")), atlas = picture("ramas"); if (!q || !m || !atlas) return; const figs = figuras?.(baja - orden) ?? [], sello = [Math.min(baja, orden + 1.4).toFixed(4), junta.toFixed(3), florece.toFixed(3), figs.map((f) => f.crece.toFixed(3))].join();
    if (sello !== visto) { visto = sello; const { tallos, piezas } = crecen(p, orden, x.full, baja, part(junta, 0, 1), florece); planta(q, m, atlas, tallos, piezas, figs); }
    o.drawImage(alumbra(q, m, orden * p.L, seccion.firstElementChild .getBoundingClientRect().top, luz, { x: Q.x, y: Q.y, k: v * 0.95, ancho: llega }, escala * calidad, tinte), 0, 0, x.W, x.full);
  } };
  const rehace = (q                            ) => { if (m) suelta(q, m); m = new Muro(x.W, x.full, escala); arma(m); sube(q, m); visto = ""; };
  const lista = () => { if (!o.canvas.isConnected) { waiting.delete(lista); return; } if (FIJAS.some((n) => !picture(n)) || x.facts.figures.some((f) => !picture(`figura-${f.id}`))) return; waiting.delete(lista); const q = pinta(picture("cal")); if (!q) { x.stage.closest(".invitation")?.setAttribute("data-sin-luz", ""); return; } rehace(q); hojas.set(orden, h); despierta(); };
  waiting.add(lista); queueMicrotask(lista);
  return { rehace: () => { const q = pinta(picture("cal")); if (!q || !m) return; rehace(q); despierta(); } };
}
const poner = (x   , k        , caja                                                , size        , look                                                                                                  = {}) => put(x.style, x.text(k), caja, { size, min: look.min ?? 15, family: look.titulo ? TITULO : TEXTO, weight: look.titulo ? 400 : 500, leading: look.leading ?? 1.35, color: look.color ?? TINTA, align: look.align ?? "center" });
const boton = (x   , el                    , caja                                                , llena = false, color = TINTA) => el && x.style(el, { position: "absolute", left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.w}px`, height: `${caja.h}px`, display: "grid", placeItems: "center", font: `500 17.5px/1 ${TEXTO}`, letterSpacing: ".02em", color: llena ? "#3b3026" : color, background: llena ? "#f0dfc2" : "transparent", border: `1px solid ${color}`, borderRadius: "999px", zIndex: "3", pointerEvents: "auto", padding: "0" });

/* Dónde van los nombres. */
function portada(x   ) {
  const { W, H } = x, ancha = isWide(x), [uno, dos] = couple(x.facts.name), cx = W / 2, cabe = ancha ? Math.min(W * 0.5, 700) : W * 0.69;
  const parte = (n        ) => { const p = versal(n).split(" "); if (p.length < 2 || ancho(versal(n)) * 40 < cabe) return [versal(n)]; let mejor = [versal(n)], v = 1e9; for (let i = 1; i < p.length; i++) { const l = [p.slice(0, i).join(" "), p.slice(i).join(" ")], a = Math.max(...l.map((q) => ancho(q))); if (a < v) { v = a; mejor = l; } } return mejor; };
  const A = parte(uno), B = dos ? parte(dos) : [], mayor = Math.max(...[...A, ...B].map((l) => ancho(l))), n = A.length + B.length, cuerpo = Math.min(cabe / mayor, H * (n > 2 ? 0.085 : 0.115), ancha ? 118 : 92), paso = cuerpo * 1.16, y = cuerpo * 0.34, alto = n * paso + (dos ? cuerpo * 0.78 : 0), arriba = H * (ancha ? 0.42 : 0.43) - alto / 2;
  return { ancha, dos, cx, A, B, cuerpo, paso, y, alto, arriba, fin: arriba + alto + cuerpo * 0.12 + 34 };
}

const cover = { screens: 1.9, mount(x   )            {
  const { W } = x, { ancha, dos, cx, A, B, cuerpo, paso, y, alto, arriba } = portada(x);
  const h1 = x.stage.querySelector("h1"); x.style(h1, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" });
  hoja(x, "cover", (m) => {
    let b = arriba + cuerpo * 0.86; for (const l of A) { graba(m, { texto: l, x: cx, y: b, cuerpo }); b += paso; }
    if (dos) { const yy = b - paso + cuerpo * 0.62; graba(m, { texto: "Y", x: cx, y: yy + y * 0.36, cuerpo: y * 1.25 }); for (const s of [-1, 1]) m.talla({ x: cx + (s < 0 ? -cuerpo * 1.25 : cuerpo * 0.42) - 4, y: yy - 6, w: cuerpo * 0.83 + 8, h: 12 }, (o) => o.fillRect(cx + (s < 0 ? -cuerpo * 1.25 : cuerpo * 0.42), yy - 1, cuerpo * 0.83, 2.2), (d) => -Math.max(0, d) * 1.2, true); b += cuerpo * 0.78; for (const l of B) { graba(m, { texto: l, x: cx, y: b, cuerpo }); b += paso; } }
  });
  poner(x, "kicker", { x: W * 0.1, y: arriba - 44, w: W * 0.8, h: 30 }, ancha ? 24 : 20, { color: SUAVE }); poner(x, "when", { x: W * 0.1, y: arriba + alto + cuerpo * 0.12, w: W * 0.8, h: 30 }, ancha ? 22 : 18.5);
  return { advance(p) { seen(x.style, x.text("kicker"), part(p, 0.1, 0.5)); seen(x.style, x.text("when"), part(p, 0.3, 0.7)); } };
}, opening: 3000 };

const figures = { screens: 1.9, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), sitios = historia(x, x.facts.figures.length), sale = (b        , i        ) => part(b, sitios[i].pie / x.full - 0.24, sitios[i].pie / x.full + 0.02);
  hoja(x, "figures", () => {}, (b) => sitios.flatMap(({ x: fx, pie, t }, i) => { const imagen = picture(`figura-${x.facts.figures[i].id}`); if (!imagen) return []; const a = imagen.naturalHeight / 3, w = t * Math.min(1, imagen.naturalWidth / a) * (a < imagen.naturalWidth ? 1.06 : 1); return [{ imagen, x: fx, y: pie, w, crece: sale(b, i) }]; }));
  poner(x, "title", { x: W * 0.1, y: H * (ancha ? 0.055 : 0.04), w: W * 0.8, h: 40 }, ancha ? 30 : 25, { titulo: true, color: SUAVE });
  sitios.forEach(({ lado, texto, pie, t }, i) => { const el = x.text(`figure${i}`), alto = poner(x, `figure${i}`, { x: texto.x, y: 0, w: texto.w, h: texto.h * 0.86 }, ancha ? 25 : 20.5, { titulo: true, leading: 1.28, align: lado < 0 ? "left" : "right" }); x.style(el, { top: `${pie - t * 0.5 - alto / 2}px` }); });
  return { advance() { vigila.set(x.stage, () => sitios.forEach((_, i) => seen(x.style, x.text(`figure${i}`), part(sale(baja - 1, i), 0.35, 1)))); } };
} };

const date = { screens: 2.1, mount(x   )            {
  const { W } = x, { ancha, r, cy, mes, cuenta: y } = fecha(x), cx = W / 2, dia = String(x.facts.day), cuerpo = Math.min(r * 1.12, (r * 1.2) / ancho(dia, 0));
  hoja(x, "date", (m) => graba(m, { texto: dia, x: cx, y: cy + cuerpo * 0.44, cuerpo, aire: 0 }, 1.25));
  poner(x, "weekday", { x: cx - r * 0.7, y: cy - cuerpo * 0.3 - (ancha ? 52 : 46), w: r * 1.4, h: 36 }, ancha ? 30 : 25, { titulo: true, color: SUAVE }); poner(x, "month", { x: W * 0.14, y: mes, w: W * 0.72, h: 40 }, ancha ? 34 : 27, { titulo: true, color: SUAVE, min: 14 });
  const caja = Math.min(W * 0.69, 460), cuenta = document.createElement("div"), numeros                = [];
  cuenta.style.cssText = `position:absolute;left:${(W - caja) / 2}px;top:${y}px;width:${caja}px;display:grid;grid-template-columns:repeat(4,1fr);color:${TINTA};text-align:center;z-index:2`;
  for (const nombre of ["días", "horas", "minutos", "segundos"]) { const d = document.createElement("div"), a = document.createElement("div"), b = document.createElement("div"); a.style.cssText = `font:400 ${ancha ? 38 : 30}px/1.1 ${TITULO}`; b.style.cssText = `font:500 ${ancha ? 16 : 15}px/1.4 ${TEXTO}`; a.textContent = "–"; b.textContent = nombre; d.append(a, b); cuenta.append(d); numeros.push(a); }
  x.add(cuenta, true);
  return { tick({ days, hours, minutes, seconds }) { [days, hours, minutes, seconds].forEach((v, i) => { numeros[i].textContent = String(v); }); } };
} };

const ceremony = { screens: 2.1, mount(x   )            {
  const { ancha, w, r, cx, top, pie, cy } = nicho(x), hora = versal(x.text("hour")?.textContent ?? "").replace(/\u00a0/g, " "), num = hora.split(" ")[0], cuerpo = Math.min(w * 0.31, (w * 0.62) / ancho(num, 0.02));
  const arco = (o                          , e        ) => { o.beginPath(); o.moveTo(cx - r - e, pie + e); o.lineTo(cx - r - e, cy); o.arc(cx, cy, r + e, Math.PI, 0); o.lineTo(cx + r + e, pie + e); o.closePath(); };
  hoja(x, "ceremony", (m) => {
    // Un nicho: moldura hacia afuera y el fondo hundido.
    m.talla({ x: cx - r - 40, y: top - 40, w: w + 80, h: pie - top + 80 }, (o) => { arco(o, 0); o.fill(); }, (d) => d > 0 ? -Math.min(15, 15 * part(d, 0, 9)) : d > -20 ? 6.5 * Math.sqrt(Math.max(0, 1 - ((d + 10) / 9) ** 2)) : 0);
    graba(m, { texto: num, x: cx, y: cy + cuerpo * 0.95, cuerpo, aire: 0.02 }, 1.1);
  });
  poner(x, "title", { x: cx - r * 0.8, y: cy - cuerpo * 0.4, w: w * 0.8, h: 40 }, ancha ? 28 : 25, { titulo: true, color: SUAVE });
  const hour = x.text("hour"); if (hour) { const s = hour.textContent ?? ""; hour.setAttribute("aria-label", s); hour.textContent = s.replace(/^[\d:]+\s*/, ""); }
  let y = cy + cuerpo * 1.1 + 10; y += poner(x, "hour", { x: cx - r * 0.8, y, w: w * 0.8, h: 26 }, 18, { color: SUAVE }) + 14; y += poner(x, "place", { x: cx - r * 0.84, y, w: w * 0.84, h: 64 }, 26, { titulo: true, leading: 1.15 }) + 6; y += poner(x, "address", { x: cx - r * 0.84, y, w: w * 0.84, h: 70 }, 17.5, { leading: 1.3 }) + 18; boton(x, x.text("map"), { x: cx - 78, y, w: 156, h: 48 });
  return {};
} };

const rsvp = { screens: 2.3, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), cx = W / 2, an = Math.min(W * 0.72, 380), Q = cruce(x); let nombre = "";
  const lugarNombre = Math.min(H * 0.34, Q.y - H * 0.24);
  const pared = hoja(x, "rsvp", (m) => { if (nombre) { const l = versal(nombre), c = Math.min(ancha ? 84 : 62, (Math.min(W * 0.76, 620)) / ancho(l)); graba(m, { texto: l, x: cx, y: lugarNombre + c * 0.36, cuerpo: c }, 1.15); } }, undefined, [1.75, 1.18, 0.52]);
  const c = { color: CREMA }; let y = H * 0.115; y += poner(x, "title", { x: W * 0.06, y, w: W * 0.88, h: 46 }, ancha ? 40 : 33, { titulo: true, ...c, leading: 1.15 }) + 8; y += poner(x, "deadline", { x: W * 0.1, y, w: W * 0.8, h: 28 }, 18, c) + H * 0.028;
  const campo = x.text("field"), alto = Math.min(50, H * 0.068), estado = poner(x, "status", { x: W * 0.1, y, w: W * 0.8, h: 26 }, 17, c); y += estado + 6;
  x.style(campo, { position: "absolute", left: `${cx - an / 2}px`, top: `${y}px`, width: `${an}px`, height: `${alto}px`, font: `500 18px ${TEXTO}`, color: CREMA, background: "rgba(16,20,34,.35)", border: `1px solid ${CREMA}`, borderRadius: "999px", textAlign: "center", zIndex: "3", pointerEvents: "auto" }); y += alto + 10; boton(x, x.text("yes"), { x: cx - an / 2, y, w: an, h: alto }, true, CREMA); y += alto + 10; boton(x, x.text("no"), { x: cx - an / 2, y, w: an, h: alto }, false, CREMA);
  poner(x, "thanks", { x: W * 0.08, y: lugarNombre - (ancha ? 128 : 112), w: W * 0.84, h: 50 }, ancha ? 34 : 28, { titulo: true, ...c }); poner(x, "see", { x: W * 0.08, y: lugarNombre + (ancha ? 62 : 48), w: W * 0.84, h: 34 }, ancha ? 24 : 21, { titulo: true, ...c });
  const antes = ["title", "deadline", "status", "field", "yes", "no"], luego = ["thanks", "see"]; let p = 0;
  const ve = () => { const v = part(p, 0.22, 0.38); for (const k of antes) seen(x.style, x.text(k), dijo ? 0 : v); for (const k of luego) seen(x.style, x.text(k), dijo && !(k === "see" && dijo === "no") ? v : 0); };
  ve(); return { advance(q) { p = q; ve(); }, reply({ name, coming }) { dijo = coming ? "si" : "no"; nombre = coming ? name : ""; ve(); pared.rehace(); despierta(); } };
} };

export const azahar                   = { cover, figures, date, ceremony, rsvp };
