/** Azahar: el día de la boda pasa sobre una pared de cal con azahares tallados. */

import { clamp, couple, isWide, lerp, part, picture, put, seen, waiting, wrap } from "./comun.js";

import { alumbra, cirio, Muro, pinta, sube,          } from "./muro.js";

const TITULO = '"Marcellus", Georgia, serif', TEXTO = '"Alegreya Sans", system-ui, sans-serif', TINTA = "#46382d", SUAVE = "#65523f", CREMA = "#f3e6d2";
const PIEZAS = ["azahar-grande", "azahar-esquina", "azahar-corona-a", "azahar-corona-b", "azahar-clave", "cal"];

const g = Math.PI / 180;

/* La hora de la pared: 0 al abrir, y una más por cada pantalla recorrida. */
const HORAS                             = [
  { t: 0, az: 158 * g, el: 21 * g, sol: [1.24, 1.08, 0.86], cielo: [0.46, 0.445, 0.45] },
  { t: 0.9, az: 142 * g, el: 25 * g, sol: [1.26, 1.13, 0.94], cielo: [0.48, 0.465, 0.465] },
  { t: 1.45, az: 95 * g, el: 34 * g, sol: [1.24, 1.16, 1.02], cielo: [0.5, 0.487, 0.48] },
  { t: 2, az: 48 * g, el: 26 * g, sol: [1.28, 1.1, 0.86], cielo: [0.465, 0.45, 0.45] },
  { t: 3, az: 20 * g, el: 17 * g, sol: [1.4, 0.93, 0.55], cielo: [0.42, 0.41, 0.44] },
  { t: 3.14, az: 17 * g, el: 14 * g, sol: [0.85, 0.5, 0.3], cielo: [0.4, 0.42, 0.52] },
  { t: 3.35, az: 150 * g, el: 28 * g, sol: [0.05, 0.075, 0.13], cielo: [0.15, 0.185, 0.28] },
  { t: 4, az: 150 * g, el: 28 * g, sol: [0.05, 0.075, 0.13], cielo: [0.14, 0.175, 0.27] },
];
function hora(t        )      {
  let i = 0; while (i < HORAS.length - 2 && HORAS[i + 1].t < t) i++;
  const a = HORAS[i], b = HORAS[i + 1], k = part(t, a.t, b.t), m = (x                   , y                   ) => x.map((v, j) => lerp(v, y[j], k))                            ;
  // Entre el sol y la luna no se gira la luz: una se apaga y la otra se prende.
  const salta = b.az - a.az > 1.5; return { az: salta ? (k < 0.75 ? a.az : b.az) : lerp(a.az, b.az, k), el: salta ? (k < 0.75 ? a.el : b.el) : lerp(a.el, b.el, k), sol: salta ? (k < 0.75 ? m(a.sol, [0, 0, 0]).map((v, j) => lerp(a.sol[j], 0, k / 0.75))                             : b.sol.map((v) => v * (k - 0.75) * 4)                            ) : m(a.sol, b.sol), cielo: m(a.cielo, b.cielo) };
}

/* Todas las pantallas comparten la misma hora, así la pared no se corta entre una y otra. */

const hojas = new Map              ();
let t = 0, abre = 0, vela = 0, quiere = 0, cuadro = 0, antes = 0, quieta = false, lenta = 0;
export let calidad = 1;
function meta() {
  let suma = 0; for (const { seccion, orden } of hojas.values()) { const { top, height } = seccion.getBoundingClientRect(), alto = innerHeight, viaje = Math.max(1, height - alto); const p = orden === 0 ? clamp(-top / (viaje + alto * 0.25)) : quieta ? clamp((alto * 0.55 - top) / (alto * 0.55)) : clamp((alto * 0.75 - top) / (alto * 0.75 + viaje)); suma = Math.max(suma, p > 0 || orden === 0 ? orden + p : 0); } return suma;
}
function paso(ahora        ) {
  const dt = Math.min(250, ahora - antes); antes = ahora; if (dt > 45) lenta++; else if (lenta) lenta -= 0.25; if (lenta > 14 && calidad > 0.55) { calidad *= 0.8; lenta = 0; }
  const fin = meta(), k = 1 - Math.exp(-dt / 150); t = quieta ? fin : Math.abs(fin - t) < 0.0008 ? fin : t + (fin - t) * k; abre = quieta ? 1 : Math.min(1, abre + dt / 3400); vela = Math.abs(quiere - vela) < 0.004 ? quiere : vela + (quiere - vela) * (1 - Math.exp(-dt / 520));
  pintaTodo(ahora / 1000); cuadro = !quieta && (t !== fin || abre < 1 || vela !== quiere || (vela > 0 && t > 3)) ? requestAnimationFrame(paso) : 0;
}
function pintaTodo(seg        ) {
  const luz = hora(t), k = part(abre, 0.08, 1); if (k < 1) { luz.el = lerp(84 * g, luz.el, k); luz.az = lerp(luz.az - 60 * g, luz.az, k); const s = lerp(0.62, 1, k); luz.sol = luz.sol.map((v) => v * s)              ; }
  for (const h of hojas.values()) { const { top, bottom } = h.seccion.getBoundingClientRect(); if (top < innerHeight * 1.05 && bottom > -20) h.dibuja(luz, vela, seg); }
}
export function despierta() { if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(paso); } }
if (typeof addEventListener === "function") addEventListener("scroll", despierta, { passive: true });
export const reinicia = () => { t = 0; abre = 0; vela = quiere = 0; };

const versal = (s        ) => s.toLocaleUpperCase("es");

/** Talla un renglón centrado en `x`, con el pie en `y`. */
function graba(m      , { texto, x, y, cuerpo, aire = 0.04 }       , hondo = 1) {
  const c = document.createElement("canvas").getContext("2d") ; c.font = `400 ${cuerpo}px ${TITULO}`; c.letterSpacing = `${cuerpo * aire}px`; const w = c.measureText(texto).width - cuerpo * aire;
  m.talla({ x: x - w / 2 - 8, y: y - cuerpo * 1.15, w: w + 18, h: cuerpo * 1.5 }, (o) => { o.font = c.font; o.letterSpacing = c.letterSpacing; o.fillText(texto, x - w / 2, y); }, (d) => -Math.max(0, Math.min(d, cuerpo * 0.07 + 1)) * 1.15 * hondo, true);
}
const ancho = (texto        , aire = 0.04) => { const c = document.createElement("canvas").getContext("2d") ; c.font = `400 100px ${TITULO}`; c.letterSpacing = `${100 * aire}px`; return c.measureText(texto).width / 100; };

/** Lo común: arma la pared, espera las piezas y la vuelve a alumbrar cuando cambia la hora. */
function hoja(x   , orden        , arma                                                                , encima                                                                   , foco                                 , tinte                           = [0.72, 0.55, 0.4]) {
  quieta = x.still; const o = x.canvas(), seccion = x.stage.parentElement               , escala = Math.min(2, devicePixelRatio || 1, Math.max(1, 1300 / x.W)); let m              = null;
  o.fillStyle = "#d9d0c1"; o.fillRect(0, 0, x.W, x.full);
  const h       = { seccion, orden, dibuja(luz, v, seg) {
    const p = m && pinta(picture("cal")); if (!p || !m) return; const f = foco?.() ?? { x: 0, y: 0 }, temblor = 1 + 0.05 * Math.sin(seg * 9.1) * Math.sin(seg * 3.7) + 0.03 * Math.sin(seg * 17.3);
    o.drawImage(alumbra(p, m, orden * (x.full - 1), seccion.firstElementChild .getBoundingClientRect().top, luz, { ...f, k: foco ? v * (quieta ? 1 : temblor) : 0 }, escala * calidad, tinte), 0, 0, x.W, x.full); encima?.(o, v, seg);
  } };
  const rehace = (p                            ) => { m = new Muro(x.W, x.full, escala); arma(m, picture); if (orden) cruza(x, orden - 1, m, 1); if (orden < 3) cruza(x, orden, m, x.full); sube(p, m); };
  const lista = () => { if (PIEZAS.some((n) => !picture(n))) return; waiting.delete(lista); const p = pinta(picture("cal")); if (!p) { x.stage.closest(".invitation")?.setAttribute("data-sin-luz", ""); return; } rehace(p); hojas.set(orden, h); despierta(); };
  waiting.add(lista); lista();
  return { rehace: () => { const p = pinta(picture("cal")); if (!p || !picture("azahar-grande")) return; rehace(p); despierta(); } };
}
const poner = (x   , k        , caja                                                , size        , look                                                                                                  = {}) => put(x.style, x.text(k), caja, { size, min: look.min ?? 15, family: look.titulo ? TITULO : TEXTO, weight: look.titulo ? 400 : 500, leading: look.leading ?? 1.35, color: look.color ?? TINTA, align: look.align ?? "center" });
const boton = (x   , el                    , caja                                                , llena = false, color = TINTA) => el && x.style(el, { position: "absolute", left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.w}px`, height: `${caja.h}px`, display: "grid", placeItems: "center", font: `500 17.5px/1 ${TEXTO}`, letterSpacing: ".02em", color: llena ? "#3b3026" : color, background: llena ? "#f0dfc2" : "transparent", border: `1px solid ${color}`, borderRadius: "999px", zIndex: "3", pointerEvents: "auto", padding: "0" });

/* Dónde va cada cosa. Lo saben también las partes vecinas: lo que está en la unión de dos se talla en las dos, cada una su pedazo. */
function portada(x   ) {
  const { W, H } = x, ancha = isWide(x), [uno, dos] = couple(x.facts.name), cx = W / 2, cabe = ancha ? Math.min(W * 0.56, 760) : W * 0.8;
  const parte = (n        ) => { const p = versal(n).split(" "); if (p.length < 2 || ancho(versal(n)) * 40 < cabe) return [versal(n)]; let mejor = [versal(n)], v = 1e9; for (let i = 1; i < p.length; i++) { const l = [p.slice(0, i).join(" "), p.slice(i).join(" ")], a = Math.max(...l.map((q) => ancho(q))); if (a < v) { v = a; mejor = l; } } return mejor; };
  const A = parte(uno), B = dos ? parte(dos) : [], mayor = Math.max(...[...A, ...B].map((l) => ancho(l))), n = A.length + B.length, cuerpo = Math.min(cabe / mayor, H * (n > 2 ? 0.085 : 0.115), ancha ? 118 : 92), paso = cuerpo * 1.16, y = cuerpo * 0.34, alto = n * paso + (dos ? cuerpo * 0.78 : 0), arriba = H * (ancha ? 0.42 : 0.43) - alto / 2;
  return { ancha, dos, cx, A, B, cuerpo, paso, y, alto, arriba, fin: arriba + alto + cuerpo * 0.12 + 34 };
}
function fecha(x   ) { const { W, H } = x, ancha = isWide(x), w = Math.min(ancha ? 300 : W * 0.452, H * 0.31), u = w / 5.2, cy = Math.max(w + 14, H * 0.4, 84 + u * 5.5); return { ancha, w, u, cy, cuentaY: Math.min(H - 84, cy + w + H * 0.02 + 40 + H * 0.03) }; }
function nicho(x   ) { const { W, H } = x, ancha = isWide(x), w = Math.min(ancha ? 430 : W * 0.82, 460), r = w / 2, cabe = H * 0.94 - r - w * 0.34 - 178, top = Math.max(H * 0.1, Math.min(H * (ancha ? 0.17 : 0.19), cabe)), pie = Math.min(H * 0.94, top + w * 1.75); return { ancha, w, r, cx: W / 2, top, pie, cy: top + r }; }
function vano(x   ) { const { W, H } = x, vw = Math.min(W * 0.36, H * 0.19, 170), pie = Math.min(H * 0.965, H - 14), top = pie - vw * 1.62; return { vw, vr: vw / 2, pie, top, vy: top + vw * 0.62 }; }
/** Lo que cruza la unión `k`, con la unión en `y`. */
function cruza(x   , k        , m      , y        ) {
  const { W, H, full } = x, ancha = isWide(x), rama = picture("azahar-esquina");
  if (k === 0) { const libre = full - portada(x).fin, p = ancha ? Math.min(640, W * 0.42) : Math.max(W * 0.85, Math.min(W * 1.23, libre / 0.49)); m.pon(picture("azahar-grande"), ancha ? -p * 0.09 : -W * 0.06, y + Math.max(-p * 0.55, -libre - p * 0.06), p); if (ancha) { const q = p * 0.82; m.pon(rama, W - q * 0.86, y - q * 0.52, q); } }
  if (k === 1) { const e = ancha ? 430 : Math.min(W * 0.62, H * 0.32), de = Math.max(-e * 0.5, fecha(x).cuentaY + 70 - full); m.pon(rama, W - e * 0.76, y + de, e); m.pon(rama, -e * 0.24, y + de, e, true); }
  if (k === 2) { const { w, r, cx, pie } = nicho(x), q = w * 0.76, e = ancha ? 430 : Math.min(W * 0.6, H * 0.3); m.pon(rama, cx - r - q * 0.3, y - full + Math.max(pie - q * 0.42, full - q * 0.62), q, true); m.pon(rama, W - e * 0.78, y - e * 0.5, e); if (ancha) m.pon(rama, -e * 0.22, y - e * 0.42, e, true); }
}

const cover = { screens: 1.9, mount(x   )            {
  const { W } = x, { ancha, dos, cx, A, B, cuerpo, paso, y, alto, arriba } = portada(x);
  const h1 = x.stage.querySelector("h1"); x.style(h1, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" });
  hoja(x, 0, (m, lee) => {
    const e = ancha ? Math.min(560, W * 0.4) : Math.min(W * 0.84, 520); m.pon(lee("azahar-esquina"), W - e * 0.88, Math.min(-e * 0.2, arriba - 58 - e * 0.79), e);
    let b = arriba + cuerpo * 0.86; for (const l of A) { graba(m, { texto: l, x: cx, y: b, cuerpo }); b += paso; }
    if (dos) { const yy = b - paso + cuerpo * 0.62; graba(m, { texto: "Y", x: cx, y: yy + y * 0.36, cuerpo: y * 1.25 }); for (const s of [-1, 1]) m.talla({ x: cx + (s < 0 ? -cuerpo * 1.25 : cuerpo * 0.42) - 4, y: yy - 6, w: cuerpo * 0.83 + 8, h: 12 }, (o) => o.fillRect(cx + (s < 0 ? -cuerpo * 1.25 : cuerpo * 0.42), yy - 1, cuerpo * 0.83, 2.2), (d) => -Math.max(0, d) * 1.2, true); b += cuerpo * 0.78; for (const l of B) { graba(m, { texto: l, x: cx, y: b, cuerpo }); b += paso; } }
  });
  poner(x, "kicker", { x: W * 0.1, y: arriba - 44, w: W * 0.8, h: 30 }, ancha ? 24 : 20, { color: SUAVE }); poner(x, "when", { x: W * 0.1, y: arriba + alto + cuerpo * 0.12, w: W * 0.8, h: 30 }, ancha ? 22 : 18.5);
  return { advance(p) { seen(x.style, x.text("kicker"), part(p, 0.1, 0.5)); seen(x.style, x.text("when"), part(p, 0.3, 0.7)); } };
}, opening: 3000 };

const date = { screens: 2.3, mount(x   )            {
  const { W, H } = x, { ancha, w, u, cy, cuentaY } = fecha(x), pw = u * 6.4, cx = W / 2, dia = String(x.facts.day), cuerpo = Math.min(w * 1.02, (w * 1.15) / ancho(dia, 0));
  hoja(x, 1, (m, lee) => { m.pon(lee("azahar-corona-a"), cx - u * 5.7, cy - u * 5.7, pw); m.pon(lee("azahar-corona-b"), cx + u * 5.7 - pw, cy - u * 5.7, pw, true); graba(m, { texto: dia, x: cx, y: cy + cuerpo * 0.42, cuerpo, aire: 0 }, 1.25); });
  const r = w * 1.2; poner(x, "weekday", { x: cx - r / 2, y: cy - cuerpo * 0.3 - 44, w: r, h: 34 }, ancha ? 28 : 23, { titulo: true, color: SUAVE }); poner(x, "month", { x: W * 0.08, y: cy + w + H * 0.02, w: W * 0.84, h: 40 }, ancha ? 32 : 27, { titulo: true, color: SUAVE, min: 14 });
  const caja = Math.min(W * 0.86, 480), y = cuentaY, cuenta = document.createElement("div"), numeros                = [];
  cuenta.style.cssText = `position:absolute;left:${(W - caja) / 2}px;top:${y}px;width:${caja}px;display:grid;grid-template-columns:repeat(4,1fr);color:${TINTA};text-align:center;z-index:2`;
  for (const nombre of ["días", "horas", "minutos", "segundos"]) { const d = document.createElement("div"), a = document.createElement("div"), b = document.createElement("div"); a.style.cssText = `font:400 ${ancha ? 38 : 31}px/1.1 ${TITULO}`; b.style.cssText = `font:500 16px/1.4 ${TEXTO}`; a.textContent = "–"; b.textContent = nombre; d.append(a, b); cuenta.append(d); numeros.push(a); }
  x.add(cuenta, true);
  return { tick({ days, hours, minutes, seconds }) { [days, hours, minutes, seconds].forEach((v, i) => { numeros[i].textContent = String(v); }); } };
} };

const ceremony = { screens: 2.1, mount(x   )            {
  const { ancha, w, r, cx, top, pie, cy } = nicho(x), hora = versal(x.text("hour")?.textContent ?? "").replace(/\u00a0/g, " "), num = hora.split(" ")[0], cuerpo = Math.min(w * 0.31, (w * 0.62) / ancho(num, 0.02));
  const arco = (o                          , e        ) => { o.beginPath(); o.moveTo(cx - r - e, pie + e); o.lineTo(cx - r - e, cy); o.arc(cx, cy, r + e, Math.PI, 0); o.lineTo(cx + r + e, pie + e); o.closePath(); };
  hoja(x, 2, (m, lee) => {
    // Un nicho: moldura hacia afuera y el fondo hundido.
    m.talla({ x: cx - r - 40, y: top - 40, w: w + 80, h: pie - top + 80 }, (o) => { arco(o, 0); o.fill(); }, (d) => d > 0 ? -Math.min(15, 15 * part(d, 0, 9)) : d > -20 ? 6.5 * Math.sqrt(Math.max(0, 1 - ((d + 10) / 9) ** 2)) : 0);
    const k = w * 1.2; m.pon(lee("azahar-clave"), cx - k / 2, top - k * 0.235, k);
    graba(m, { texto: num, x: cx, y: cy + cuerpo * 0.95, cuerpo, aire: 0.02 }, 1.1);
  }, undefined, () => { const { vy, vw } = vano(x); return { x: cx, y: x.full - 1 + vy - vw * 0.16 }; });
  poner(x, "title", { x: cx - r * 0.8, y: cy - cuerpo * 0.4, w: w * 0.8, h: 40 }, ancha ? 28 : 25, { titulo: true, color: SUAVE });
  const hour = x.text("hour"); if (hour) { const s = hour.textContent ?? ""; hour.setAttribute("aria-label", s); hour.textContent = s.replace(/^[\d:]+\s*/, ""); }
  let y = cy + cuerpo * 1.1 + 10; y += poner(x, "hour", { x: cx - r * 0.8, y, w: w * 0.8, h: 26 }, 18, { color: SUAVE }) + 14; y += poner(x, "place", { x: cx - r * 0.84, y, w: w * 0.84, h: 64 }, 26, { titulo: true, leading: 1.15 }) + 6; y += poner(x, "address", { x: cx - r * 0.84, y, w: w * 0.84, h: 70 }, 17.5, { leading: 1.3 }) + 18; boton(x, x.text("map"), { x: cx - 78, y, w: 156, h: 48 });
  return {};
} };

const rsvp = { screens: 2.3, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), cx = W / 2, an = Math.min(W * 0.8, 380), { vw, vr, pie, top, vy } = vano(x), vg = vw * 0.125; let nombre = "";
  const arco = (o                          ) => { o.beginPath(); o.moveTo(cx - vr, pie); o.lineTo(cx - vr, top + vr); o.arc(cx, top + vr, vr, Math.PI, 0); o.lineTo(cx + vr, pie); o.closePath(); o.fill(); };
  const lugarNombre = H * (ancha ? 0.36 : 0.34);
  const pared = hoja(x, 3, (m, lee) => {
    m.talla({ x: cx - vr - 24, y: top - 24, w: vw + 48, h: pie - top + 48 }, arco, (d) => d > 0 ? -Math.min(22, 22 * part(d, 0, 8)) : d > -13 ? 5 * Math.sqrt(Math.max(0, 1 - ((d + 6.5) / 6) ** 2)) : 0);
    cirio(m, cx, vy, vg, pie - 7, -18);
    const k = ancha ? 430 : W * 0.68; m.pon(lee("azahar-esquina"), cx + vr - k * 0.08, pie - k * 0.62, k); m.pon(lee("azahar-esquina"), cx - vr - k * 0.92, pie - k * 0.62, k, true);
    if (nombre) { const l = versal(nombre), c = Math.min(ancha ? 84 : 66, (Math.min(W * 0.84, 620)) / ancho(l)); graba(m, { texto: l, x: cx, y: lugarNombre + c * 0.36, cuerpo: c }, 1.15); }
  }, (o, v, seg) => {
    const flama = clamp(v * 1.2); if (flama < 0.02) return; const s = x.still ? 0 : Math.sin(seg * 7.3) * 0.5 + Math.sin(seg * 12.7) * 0.3, h = vw * 0.36 * flama * (1 + s * 0.05), bx = cx + s * 0.8, by = vy + 2;
    o.save(); o.globalCompositeOperation = "screen"; const halo = o.createRadialGradient(cx, by - h * 0.5, 2, cx, by - h * 0.5, vw * 1.5); halo.addColorStop(0, `rgba(255,190,96,${0.42 * flama})`); halo.addColorStop(0.35, `rgba(255,150,60,${0.13 * flama})`); halo.addColorStop(1, "rgba(255,140,50,0)"); o.fillStyle = halo; o.fillRect(cx - vw * 1.5, by - h - vw * 1.5, vw * 3, vw * 3); o.restore();
    o.strokeStyle = "#3a2a1c"; o.lineWidth = 1.6; o.beginPath(); o.moveTo(cx, vy + 6); o.lineTo(cx + 0.5, vy - 5); o.stroke();
    const lengua = (e        , color                         ) => { const a = h * e, w = vw * 0.085 * Math.sqrt(e) * flama; o.fillStyle = color; o.beginPath(); o.moveTo(cx, by); o.bezierCurveTo(cx - w * 1.5, by - a * 0.18, cx - w * 0.9, by - a * 0.62, bx, by - a); o.bezierCurveTo(cx + w * 0.9, by - a * 0.62, cx + w * 1.5, by - a * 0.18, cx, by); o.fill(); };
    const f = o.createLinearGradient(0, by, 0, by - h); f.addColorStop(0, "rgba(120,140,220,.55)"); f.addColorStop(0.2, "rgba(255,176,72,.95)"); f.addColorStop(0.7, "#ffe2a0"); f.addColorStop(1, "rgba(255,214,130,.85)"); o.save(); o.shadowColor = "#ffb14d"; o.shadowBlur = 14; lengua(1, f); o.restore(); lengua(0.62, "rgba(255,250,228,.95)");
  }, () => ({ x: cx, y: vy - vw * 0.16 }), [1.75, 1.18, 0.52]);
  const c = { color: CREMA }; let y = H * 0.115; y += poner(x, "title", { x: W * 0.06, y, w: W * 0.88, h: 46 }, ancha ? 40 : 33, { titulo: true, ...c, leading: 1.15 }) + 8; y += poner(x, "deadline", { x: W * 0.1, y, w: W * 0.8, h: 28 }, 18, c) + H * 0.028;
  const campo = x.text("field"), alto = Math.min(50, H * 0.068), estado = poner(x, "status", { x: W * 0.1, y, w: W * 0.8, h: 26 }, 17, c); y += estado + 6;
  x.style(campo, { position: "absolute", left: `${cx - an / 2}px`, top: `${y}px`, width: `${an}px`, height: `${alto}px`, font: `500 18px ${TEXTO}`, color: CREMA, background: "rgba(16,20,34,.35)", border: `1px solid ${CREMA}`, borderRadius: "999px", textAlign: "center", zIndex: "3", pointerEvents: "auto" }); y += alto + 10; boton(x, x.text("yes"), { x: cx - an / 2, y, w: an, h: alto }, true, CREMA); y += alto + 10; boton(x, x.text("no"), { x: cx - an / 2, y, w: an, h: alto }, false, CREMA);
  poner(x, "thanks", { x: W * 0.08, y: lugarNombre - (ancha ? 128 : 112), w: W * 0.84, h: 50 }, ancha ? 34 : 28, { titulo: true, ...c }); poner(x, "see", { x: W * 0.08, y: lugarNombre + (ancha ? 62 : 48), w: W * 0.84, h: 34 }, ancha ? 24 : 21, { titulo: true, ...c });
  const antes = ["title", "deadline", "status", "field", "yes", "no"], luego = ["thanks", "see"]; let p = 0, dijo = "";
  const ve = () => { const v = part(p, 0.22, 0.38); for (const k of antes) seen(x.style, x.text(k), dijo ? 0 : v); for (const k of luego) seen(x.style, x.text(k), dijo && !(k === "see" && dijo === "no") ? v : 0); };
  ve(); return { advance(q) { p = q; ve(); }, reply({ name, coming }) { dijo = coming ? "si" : "no"; nombre = coming ? name : ""; quiere = coming ? 1 : 0.45; ve(); pared.rehace(); if (quieta) { vela = quiere; } despierta(); } };
} };

export const azahar                   = { cover, date, ceremony, rsvp };
