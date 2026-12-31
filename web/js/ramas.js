/**
 * Dos ramas, una por cada uno: azahar a la izquierda y jazmín a la derecha. Nacen
 * lejos, bajan por toda la invitación acercándose y solo se tocan al confirmar.
 * Aquí se decide por dónde pasan y qué les sale; la pared las talla.
 */

import { isWide, part } from "./comun.js";
import { secciones,                    } from "./datos.js";

import { aviso, fiesta, fotos, mensaje, regalo, ropa } from "./orden.js";


/** Lo que sale de una rama: dónde nace a lo largo de ella y cuánto tarda en crecer. */





/** Dónde va cada cosa en las partes que las ramas tienen que rodear. */
export function fecha(x      ) { const { W, H } = x, ancha = isWide(x), r = ancha ? Math.min(190, H * 0.26) : Math.min(W * 0.385, H * 0.235), cy = ancha ? H * 0.38 : Math.max(H * 0.36, r + 44); return { ancha, r, cy, mes: cy + r + (ancha ? 34 : H * 0.05), cuenta: Math.min(H - 82, cy + r + (ancha ? 96 : H * 0.05 + 58)) }; }
export function nicho(x      ) { const { W, H } = x, ancha = isWide(x), w = Math.min(ancha ? 410 : W * 0.72, 420), r = w / 2, cabe = H * 0.93 - r - w * 0.34 - 178, top = Math.max(H * 0.085, Math.min(H * 0.17, cabe)), pie = Math.min(H * 0.94, top + w * 1.95); return { ancha, w, r, cx: W / 2, top, pie, cy: top + r }; }
export function historia(x      , cuantas        ) {
  const { W, H } = x, ancha = isWide(x), arriba = H * (ancha ? 0.13 : 0.115), fila = (H * 0.985 - arriba) / Math.max(1, cuantas), t = Math.min(ancha ? 210 : W * 0.43, fila * 0.8, 230), d = ancha ? Math.min(W * 0.15, 190) : W * 0.215;
  return Array.from({ length: cuantas }, (_, i) => { const lado = i % 2 ? 1 : -1; return { lado, t, x: W / 2 + lado * d, pie: arriba + fila * (i + 0.5) + t * 0.46, texto: { x: ancha ? (lado < 0 ? W / 2 - d + t * 0.72 : W / 2 + d - t * 0.72 - 300) : lado < 0 ? W * 0.535 : W * 0.125, w: ancha ? 300 : W * 0.34, y: arriba + fila * i, h: fila } }; });
}
export function cruce(x      ) { const { W, H } = x; return { x: W / 2, y: H * (isWide(x) ? 0.76 : 0.745) }; }

/** Pasa una curva suave por los puntos y la deja en pasos iguales. */
function curva(p     , paso = 5) {
  const o      = [], q = [p[0], ...p, p.at(-1) ];
  for (let i = 1; i < q.length - 2; i++) { const [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3)); for (let j = 0; j < n; j++) { const t = j / n, f = (k       ) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); } }
  o.push(p.at(-1) ); const r                                             = [{ x: o[0][0], y: o[0][1], s: 0 }]; let s = 0, falta = paso;
  for (let i = 1; i < o.length; i++) { let [ax, ay] = o[i - 1]; const [bx, by] = o[i]; let l = Math.hypot(bx - ax, by - ay); while (l >= falta) { const t = falta / l; ax += (bx - ax) * t; ay += (by - ay) * t; l -= falta; s += paso; falta = paso; r.push({ x: ax, y: ay, s }); } falta -= l; }
  return r.map((v, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { ...v, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l }; });
}

let ultimo                                       = null;
export function plan(x                    )       {
  const { W, H, full, facts } = x, partes = secciones(facts), n = facts.figures.length, clave = [W, H, full, JSON.stringify(facts)].join(); if (ultimo?.clave === clave) return ultimo.plan;
  const ancha = isWide(x), L = full - 1, u = ancha ? Math.min(31, H * 0.036) : Math.min(24, W * 0.0615), m = ancha ? Math.min(W * 0.4, 500) : W / 2, X = (f        ) => W / 2 + (f - 0.5) * 2 * m;
  let semilla = 7; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const F = fecha(x), N = nicho(x), Q = cruce(x);
  /* El camino de la rama izquierda y el de la derecha en cada parte. */
  /** Por los lados: qué tan adentro va cada rama a cada altura. */
  const lados = (...f                         ) => [-1, 1].map((l) => f.map(([y, a]) => [X(0.5 + l * (0.5 - a)), H * (y + (l > 0 ? 0.018 : 0))]))              ;
  const G = partes.includes("gallery") ? fotos(x) : null, fuera = ancha && G ? Math.max(0, Math.min(W / 2 - 34, G.util / 2 + 70) - m) / (2 * m) : 0;
  const camino                         = {
    message: lados([0.08, 0.05], [0.3, 0.035], [0.52, 0.02], [0.74, 0.012], [0.93, 0.045]),
    story: lados([0.09, 0.045], [0.28, 0.02], [0.48, 0.008], [0.7, 0.02], [0.92, 0.045]),
    gallery: lados([0.09, 0.04 - fuera], [0.3, 0.025 - fuera], [0.52, 0.045 - fuera], [0.74, 0.025 - fuera], [0.93, 0.045 - fuera * 0.6]),
    reception: lados([0.05, 0.04], [0.3, 0.04], [0.52, 0.015], [0.72, 0.02], [0.93, 0.045]),
    dress: lados([0.09, 0.05], [0.3, 0.035], [0.52, 0.055], [0.74, 0.04], [0.93, 0.055]),
    gifts: lados([0.09, 0.05], [0.28, 0.05], [0.5, 0.03], [0.72, 0.008], [0.93, 0.045]),
    note: lados([0.09, 0.05], [0.28, 0.05], [0.5, 0.012], [0.74, 0.012], [0.93, 0.05]),
    cover: [[[ancha ? -10 : -8, -14], [X(ancha ? 0.055 : 0.045), H * 0.1], [X(ancha ? 0.03 : 0.012), H * 0.3], [X(ancha ? 0.045 : 0.008), H * 0.52], [X(ancha ? 0.07 : 0.05), H * 0.69], [X(0.17), H * 0.86]], [[W + 10, H * 0.2], [X(ancha ? 0.965 : 0.985), H * 0.33], [X(ancha ? 0.965 : 0.99), H * 0.52], [X(ancha ? 0.94 : 0.955), H * 0.68], [X(0.86), H * 0.83], [X(0.87), H * 0.97]]],
    figures: [[[X(0.06), H * 0.08], [X(0.035), H * 0.3], [X(0.06), H * 0.5], [X(0.05), H * 0.72], [X(0.03), H * 0.92]], [[X(0.94), H * 0.1], [X(0.97), H * 0.3], [X(0.945), H * 0.52], [X(0.965), H * 0.74], [X(0.95), H * 0.93]]],
    date: [-1, 1].map((l) => { const a = (g        , k = 1)    => [W / 2 + l * Math.sin((g * Math.PI) / 180) * F.r * k, F.cy + (l > 0 ? 8 : 0) - Math.cos((g * Math.PI) / 180) * F.r * k]; return [[X(0.5 + l * 0.43), Math.max(-20, F.cy - F.r * 1.32)], a(38, 1.1), a(66, 1.05), a(96), a(122, 1.04), [X(0.5 + l * (ancha ? 0.33 : 0.455)), F.cy + F.r * (ancha ? 1.35 : 1.16)], [X(0.5 + l * (ancha ? 0.4 : 0.49)), F.cuenta + 30]]       ; })              ,
    ceremony: [-1, 1].map((l) => [[X(0.5 + l * 0.44), H * 0.04], [W / 2 + l * (N.r + (ancha ? 60 : 24)), N.cy - N.r * 0.35], [W / 2 + l * (N.r + (ancha ? 46 : 25)), N.cy + (N.pie - N.cy) * 0.45], [W / 2 + l * (N.r + (ancha ? 60 : 22)), N.pie - 20]]       )              ,
    rsvp: [
      [[X(0.03), H * 0.12], [X(0.01), H * 0.32], [X(0.05), H * 0.52], [X(0.17), Q.y - H * 0.075], [X(0.31), Q.y + H * 0.02], [X(0.455), Q.y + H * 0.004], [X(0.57), Q.y - H * 0.05], [X(0.7), Q.y - H * 0.085], [X(0.8), Q.y - H * 0.055]],
      [[X(0.97), H * 0.12], [X(0.99), H * 0.32], [X(0.95), H * 0.53], [X(0.84), Q.y - H * 0.065], [X(0.7), Q.y + H * 0.028], [X(0.555), Q.y + H * 0.012], [X(0.44), Q.y - H * 0.04], [X(0.31), Q.y - H * 0.078], [X(0.21), Q.y - H * 0.05]],
    ],
  };
  const varas         = [], brotes          = [], pasos             = [[], []];
  /** Le pone tallo, hojas y botones a un camino. */
  const viste = (ruta     , cual       , s0        , grueso        , chica = 1, desde = 0) => {
    const c = curva(ruta), fin = c.at(-1) .s, r = 0.085 * u * grueso, onda = (s        ) => Math.sin(s / (u * 3.1) + cual * 2) * u * 0.1;
    const puntos = c.map(({ x: px, y: py, dx, dy, s }) => ({ x: px - dy * onda(s), y: py + dx * onda(s), nx: -dy, ny: dx, r: r * (1 - 0.55 * (s / fin) ** 3) * (grueso < 1 ? 1 : 0.8 + 0.2 * Math.sin(s / 70)), s: s + s0 })); varas.push({ puntos, s0 });
    const cada = u * (cual ? 0.92 : 1.28) * (chica < 1 ? 0.92 : 1); let lado = azar() > 0.5 ? 1 : -1, k = 0;
    for (let s = cada * (0.7 + desde); s < fin - u * 0.3; s += cada * (0.85 + azar() * 0.3)) {
      const i = Math.min(c.length - 1, Math.round(s / 5)), q = c[i], g = Math.atan2(q.dy, q.dx), punta = 1 - 0.35 * part(s / fin, 0.75, 1); lado = -lado; k++;
      brotes.push({ n: cual ? `hb${Math.floor(azar() * 3)}` : `ha${Math.floor(azar() * 4)}`, x: puntos[i].x, y: puntos[i].y, u: u * chica * punta * (0.84 + azar() * 0.24), giro: g + lado * (0.62 + azar() * 0.38), espejo: lado > 0, base: 0.4 + azar() * 1.6, s: s + s0, largo: u * 5 });
      if (k % (cual ? 5 : 4) === 2) { const a = g - lado * (0.75 + azar() * 0.4), d = u * 0.55; brotes.push({ n: cual ? "bb" : "ba", x: puntos[i].x + Math.cos(a) * d * 0.2, y: puntos[i].y + Math.sin(a) * d * 0.2, u: u * chica * (0.9 + azar() * 0.2), giro: a, espejo: false, base: 2 + azar(), s: s + s0, largo: u * 5, flor: cual ? "b" : "a" }); }
    }
    brotes.push({ n: cual ? "hb1" : "ha1", x: puntos.at(-1) .x, y: puntos.at(-1) .y, u: u * chica * 0.72, giro: Math.atan2(c.at(-1) .dy, c.at(-1) .dx), espejo: false, base: 0.5, s: fin + s0 - 1, largo: u * 4 }); return { c, puntos, fin };
  };
  const flor = (cual       , px        , py        , k        , s        , abierta = false, base = 5, ultima = false) => brotes.push({ n: cual ? "fb5" : "fa5", x: px, y: py, u: u * k, giro: azar() * 6.28, espejo: false, base, s, largo: u * 6, flor: cual ? "b" : "a", abierta, ultima });
  const sitio = (id    ) => partes.indexOf(id) * L;
  for (const cual of [0, 1]         ) {
    const ruta      = []; for (const id of partes) for (const [px, py] of camino[id][cual]) ruta.push([px, py + sitio(id)]);
    const { c, puntos } = viste(ruta, cual, 0, 1);
    for (let i = 0; i <= partes.length; i++) pasos[cual].push(c.find((q) => q.y >= i * L)?.s ?? c.at(-1) .s);
    const cerca = (py        , despues = 0) => { let j = 0, d = 1e9; puntos.forEach((q, i) => { const e = Math.abs(q.y - py); if (q.s >= despues && e < d) { d = e; j = i; } }); return puntos[j]; }, l = cual ? 1 : -1;
    /** Una ramita que sale del tallo hacia adentro. */
    const ramita = (id    , fy        , hasta     , chica = 0.8) => { const q = cerca(sitio(id) + fy); viste([[q.x, q.y], ...hasta.map(([a, b])    => [a, b + sitio(id)])], cual, q.s, 0.72, chica, 0.3); };
    if (cual) { ramita("cover", H * 0.75, [[X(0.78), H * 0.775], [X(0.63), H * 0.835]]); const q = cerca(sitio("cover") + H * 0.8); flor(1, q.x - u * 0.2, q.y, 1.15, q.s, true); } else { const q0 = cerca(20); viste([[q0.x, q0.y], [X(ancha ? 0.14 : 0.19), H * 0.045], [X(ancha ? 0.24 : 0.36), H * 0.095]], 0, q0.s, 0.72, 0.85, 0.3); const q = cerca(H * 0.79); flor(0, q.x + u * 0.1, q.y, 1.2, q.s, true); ramita("cover", H * 0.84, [[X(0.3), H * 0.9], [X(0.44), H * 0.9]], 0.85); }
    if (partes.includes("figures")) historia(x, n).forEach((f) => { if (f.lado !== l) return; const y = f.pie + u * 0.32, borde = f.x + l * f.t * 0.5, dentro = f.x - l * f.t * 0.56; ramita("figures", y - u * 1.6, [[borde, y - u * 0.1], [f.x, y + u * 0.25], [dentro, y - u * 0.05]], 0.66); });
    const de = (id    ) => partes.includes(id), nace = (id    , y        ) => cerca(sitio(id) + y).s;
    if (de("message")) { const M = mensaje(x), g = (a        , k        )    => [M.cx + l * Math.sin((a * Math.PI) / 180) * (M.rx + k), M.cy - Math.cos((a * Math.PI) / 180) * (M.ry + k)]; ramita("message", M.cy + M.ry * 0.2, [g(112, 26), g(136, 25), g(158, 24), g(169, 24)], 0.82); const q = g(174, 27); flor(cual, q[0] + l * u * 0.5, q[1] + sitio("message"), 1.15, nace("message", M.cy + M.ry * 0.2) + W * 0.35, true); }
    if (de("dress")) { const { fig } = ropa(x), y = fig.y - fig.h * 0.965, gancho = fig.x + l * fig.w * 0.262; ramita("dress", Math.max(8, y - u * 0.5), [[gancho + l * fig.w * 0.2, y - u * 0.05], [gancho, y + u * 0.1], [fig.x + l * u * 1.5, y - u * 0.35]], 0.72); }
    if (de("gifts")) { const { fig } = regalo(x), y = fig.y + u * 1.15; ramita("gifts", fig.y - fig.h * 0.35, [[fig.x + l * (fig.w * 0.5 + u * 0.7), fig.y - fig.h * 0.02], [fig.x + l * fig.w * 0.36, y], [fig.x + l * u * 1.7, y + u * 0.3]], 0.85); flor(cual, fig.x + l * u * 0.75, y + u * (cual ? 0.1 : 0.45) + sitio("gifts"), 1.2, nace("gifts", fig.y - fig.h * 0.35) + W * 0.42, true); }
    if (de("note")) { const { placa: q } = aviso(x), y = q.y - u * 0.35; ramita("note", y - u * 2.4, [[q.x + (cual ? q.w - u : u), y - u * 0.25], [q.x + q.w / 2 + l * u * 2.6, y + u * 0.1]], 0.78); ramita("note", q.y + q.h - u * 1.5, [[q.x + (cual ? q.w - u * 0.6 : u * 0.6), q.y + q.h + u * 0.7], [q.x + q.w / 2 + l * u * 3.4, q.y + q.h + u * 0.85]], 0.78); }
    if (de("reception")) { const F2 = fiesta(x), q = cual ? F2.puntas.at(-1)  : F2.puntas[0]; flor(cual, cerca(sitio("reception") + q.y).x, q.y + sitio("reception"), 1.2, nace("reception", q.y), true); ramita("reception", H * 0.8, [[X(0.5 + l * 0.36), H * 0.93], [X(0.5 + l * 0.22), H * 0.965]], 0.8); }
    if (de("story")) { ramita("story", H * 0.02, [[X(0.5 + l * 0.33), H * 0.052], [X(0.5 + l * 0.17), H * 0.04]], 0.78); flor(cual, cerca(sitio("story") + H * (cual ? 0.62 : 0.4)).x, sitio("story") + H * (cual ? 0.62 : 0.4), 1.1, nace("story", H * (cual ? 0.62 : 0.4)), true); }
    if (G && !ancha) { const a = G.marcos[0], b = G.marcos.at(-1) ; if (cual) ramita("gallery", a.y + a.h * 0.86, [[X(0.86), a.y + a.h + 6], [X(0.7), a.y + a.h + 16]], 0.72); else ramita("gallery", b.y + b.h * 0.92, [[X(0.13), b.y + b.h + 14], [X(0.3), b.y + b.h + 20]], 0.72); }
    if (de("ceremony")) { const g = (a        , k        )    => [N.cx + l * Math.sin(a) * (N.r + k), N.cy - Math.cos(a) * (N.r + k)]; ramita("ceremony", N.cy - N.r * 0.45, [g(0.8, 20), g(0.45, 18), g(0.16, 17)], 0.8); const q = g(0.55, 18); flor(cual, q[0], q[1] + sitio("ceremony"), 1.1, cerca(sitio("ceremony") + N.cy - N.r * 0.45).s + N.r * 0.6, true); }
    { const g = (a        , k        )    => [W / 2 + l * Math.sin((a * Math.PI) / 180) * F.r * k, F.cy + (l > 0 ? 8 : 0) - Math.cos((a * Math.PI) / 180) * F.r * k]; ramita("date", g(124, 1)[1], [g(140, 1), g(154, 1), g(167, 1.02)], 0.82); }
    if (ancha) for (const [id, a, b] of [["message", 0.3, 0.66], ["story", 0.36, 0.7], ["reception", 0.42, 0.7], ["dress", 0.42, 0.68], ["gifts", 0.24, 0.66], ["note", 0.3, 0.62]]                               ) if (de(id)) { const y = H * (cual ? a : b); ramita(id, y - H * 0.06, [[X(0.5 + l * 0.57), y], [X(0.5 + l * 0.7), y - H * 0.03]], 0.95); }
    if (ancha) { ramita("date", F.cy - F.r * 0.9, [[X(0.5 + l * 0.52), F.cy - F.r * 0.55], [X(0.5 + l * 0.68), F.cy - F.r * 0.7]], 0.9); ramita("cover", H * 0.5, [[X(0.5 + l * 0.56), H * 0.6], [X(0.5 + l * 0.62), H * 0.76]], 0.95); if (partes.includes("ceremony")) ramita("ceremony", N.cy + 60, [[N.cx + l * (N.r + 150), N.cy + 110], [N.cx + l * (N.r + 260), N.cy + 70]], 0.95); }
    ramita("rsvp", Q.y - H * 0.07, [[X(0.5 + l * 0.27), Q.y + H * 0.055], [X(0.5 + l * 0.2), Q.y + H * 0.13]], 0.85);
    // Las flores del final: nacen donde las dos se cruzan.
    const y = sitio("rsvp") + Q.y, fin = pasos[cual].at(-1) ;
    for (const [dx, dy, k] of cual ? [[1.6, -0.3, 1.7], [-4.0, -2.7, 1.1], [5.0, 0.9, 1.1]] : [[-1.35, 0.35, 1.85], [3.9, -3.1, 1.05], [-5.0, 0.6, 1.15]]) flor(cual, Q.x + dx * u, y + dy * u, k, fin, false, 6 + k * 3, true);
  }
  ultimo = { clave, plan: { L, varas, brotes, pasos, cruce: { x: Q.x, y: sitio("rsvp") + Q.y }, u } }; return ultimo.plan;
}

const CUADROS = [0, 1, 2, 3, 4, 5];
/**
 * Lo que se ve en la parte `orden` cuando las ramas han bajado hasta `baja` partes.
 * `junta` lleva las puntas a cruzarse y `florece` abre los botones, desde el cruce hacia afuera.
 */
export function crecen(p      , orden        , alto        , baja        , junta        , florece        , holgura = 150)                                         {
  const y0 = orden * p.L, dentro = (y        ) => y > y0 - holgura && y < y0 + alto + holgura, i = Math.min(p.pasos[0].length - 2, Math.floor(baja)), tope = p.pasos[0].length - 2;
  const frente = [0, 1].map((c) => { const a = p.pasos[c], ultima = p.varas.filter((v) => v.s0 === 0)[c].puntos.at(-1) .s, cruza = cruzaEn(p, c); const s = baja >= tope ? a[tope] + (cruza - a[tope]) * Math.min(1, (baja - tope) / 0.9) : a[i] + (a[i + 1] - a[i]) * (baja - i); return s + (ultima + p.u * 5 - s) * (baja >= tope + 0.9 ? junta : 0); });
  const tallos            = [], piezas          = []; let vara = -1;
  for (const v of p.varas) { if (v.s0 === 0) vara++; const lim = frente[lado(p, v)]; let t          = []; for (const q of v.puntos) { if (q.s < lim && dentro(q.y)) t.push({ x: q.x, y: q.y - y0, nx: q.nx, ny: q.ny, r: q.r * Math.min(1, 0.25 + (lim - q.s) / (p.u * 4)) }); else if (t.length) { tallos.push(t); t = []; } } if (t.length > 1) tallos.push(t); }
  for (const b of p.brotes) {
    if (!dentro(b.y)) continue; const c = b.n[1] === "b" ? 1 : 0, final = b.ultima, d = Math.hypot(b.x - p.cruce.x, b.y - p.cruce.y), abre = part(florece * 1.9 - Math.min(0.9, d / (p.u * 26)), 0, 1);
    const antes = b.s < cruzaEn(p, c) ? p.u * 5 * part(baja, tope + 0.5, tope + 0.9) : 0, nace = final ? part(abre, 0, 0.35) : part((frente[c] + antes - b.s) / b.largo, 0, 1); if (nace <= 0.02 || (!final && b.s > frente[c])) continue; const q = { ...b, y: b.y - y0, crece: nace };
    if (b.flor && !final && !b.abierta) { if (abre > 0.05) { const k = CUADROS[Math.min(5, Math.floor(abre * 5.99))]; Object.assign(q, { n: `f${b.flor}${k}`, crece: 0.55 + 0.45 * abre, base: 4, x: b.x + Math.cos(b.giro) * p.u * 0.5, y: q.y + Math.sin(b.giro) * p.u * 0.5 }); } }
    else if (b.flor) q.n = `f${b.flor}${b.abierta ? Math.min(5, Math.floor(nace * 5.99)) : Math.min(5, Math.floor(abre * 5.99))}`;
    piezas.push(q);
  }
  return { tallos, piezas };
}
const lados = new WeakMap              ();
function lado(p      , v      ) { if (!lados.has(v)) { let c = -1; for (const q of p.varas) { if (q.s0 === 0) c++; lados.set(q, c); } } return lados.get(v) ; }
const cruces = new WeakMap                ();
/** Hasta dónde llega cada rama sin tocar a la otra. */
function cruzaEn(p      , c        ) { let r = cruces.get(p); if (!r) { r = [0, 1].map((k) => { const q = p.varas.filter((v) => v.s0 === 0)[k].puntos; return (q.find((a) => a.y > p.cruce.y - p.u * 6 && (k ? a.x < p.cruce.x + p.u * 1.5 : a.x > p.cruce.x - p.u * 1.5)) ?? q.at(-1) ).s; }); cruces.set(p, r); } return r[c]; }
