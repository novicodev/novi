/**
 * Dónde va cada cosa en las partes nuevas. Lo usan la pared, los textos y las
 * ramas, para que las ramas rodeen justo lo que hay. Los textos se miden aquí.
 */

import { isWide, wrap } from "./comun.js";
import { textos,                    } from "./datos.js";

export const TITULO = '"Marcellus", Georgia, serif', TEXTO = '"Alegreya Sans", system-ui, sans-serif', TINTA = "#46382d", SUAVE = "#5d4b39", CREMA = "#f3e6d2";

/** Un renglón de la columna: un texto (`size`) o un hueco para algo tallado (`alto`). `antes` es el aire que lleva encima. */




/** Pone una columna de arriba abajo y baja la letra de toda ella hasta que quepa. */
function columna(x   , id    , filas        , arriba        , abajo        , sube = 0.44)          {
  const dice = textos(x.facts)[id], van = filas.filter((f) => f.alto || dice[f.k]), tableta = !isWide(x) && x.W > 600 ? 1.32 : 1; let k = 1, r           = [];
  for (;; k -= 0.035) {
    let y = 0; r = van.map((f, i) => {
      const w = f.w ?? x.W * 0.74, antes = i ? (f.antes ?? 0) * Math.max(k, 0.82) : 0; if (f.alto) { const h = f.alto * (f.k === "#colores" ? Math.max(0.85, k) : Math.max(0.58, k ** 1.5)); y += antes; const p = { ...f, w, size: 0, y, h }; y += h; return p; }
      let size = Math.max(f.min ?? 16, f.size  * k * tableta), h = 0; const letra = f.titulo ? TITULO : TEXTO, peso = f.titulo ? 400 : 500, leading = f.leading ?? 1.35;
      for (;;) { const m = wrap(dice[f.k], `${peso} ${size}px ${letra}`, w); h = m.lines * size * leading; if (m.widest <= w || size <= 13) break; size *= 0.96; }
      y += antes; const p = { ...f, w, size, y, h }; y += h; return p;
    });
    if (y <= abajo - arriba || k < 0.6) { const libre = Math.max(0, abajo - arriba - y), de = arriba + libre * sube; return { k, arriba: de, abajo: de + y, filas: Object.fromEntries(r.map((p) => [p.k, { ...p, y: p.y + de }])) }; }
  }
}
const memoria = new Map                 (); let deQuien = "";
/** Cada cuenta se hace una vez por tamaño y por boda. */
function guarda   (x   , k        , haz         )    { const q = [x.W, x.H, x.full, JSON.stringify(x.facts)].join(); if (q !== deQuien) { memoria.clear(); deQuien = q; } if (!memoria.has(k)) memoria.set(k, haz()); return memoria.get(k)     ; }

/** El medallón con las iniciales, o la foto en su óvalo, y debajo el mensaje. */
export const mensaje = (x   ) => guarda(x, "message", () => {
  const { W, H, facts } = x, ancha = isWide(x), ry = facts.photo ? Math.min(H * 0.21, W * 0.4) : Math.min(H * 0.145, W * 0.29), w = ancha ? Math.min(660, W * 0.5) : W * 0.68;
  const c = columna(x, "message", [{ k: "#medalla", alto: ry * 2 + 28 }, { k: "message", antes: ancha ? 66 : 60, size: ancha ? 33 : 27, min: 17, titulo: true, leading: 1.36, w }, { k: "hosts", antes: 26, size: ancha ? 21 : 19.5, min: 17, color: SUAVE, leading: 1.42, w }], H * 0.07, H - 74);
  const m = c.filas["#medalla"], alto = m.h / 2 - 14; return { ...c, cx: W / 2, cy: m.y + m.h / 2, ry: alto, rx: alto * 0.8 };
});
export const relato = (x   ) => guarda(x, "story", () => {
  const { W, H } = x, ancha = isWide(x), w = ancha ? Math.min(620, W * 0.5) : W * 0.68;
  return { w, ...columna(x, "story", [{ k: "title", size: ancha ? 42 : 34, titulo: true, w }, { k: "story", antes: 26, size: ancha ? 30 : 26, min: 18, leading: 1.46, w, align: "left" }], H * 0.075, H - 74) };
});

/** Las fotos en sus marcos, de una a ocho. */
export const fotos = (x   ) => guarda(x, "gallery", () => {
  const { W, H, facts } = x, ancha = isWide(x), n = Math.min(8, facts.gallery.length), porFila = (ancha ? [[1], [2], [3], [4], [3, 2], [3, 3], [4, 3], [4, 4]] : [[1], [1, 1], [1, 2], [2, 2], [2, 1, 2], [2, 2, 2], [2, 3, 2], [3, 2, 3]])[n - 1];
  const arriba = H * (ancha ? 0.17 : 0.135), alto = H * 0.95 - arriba, sep = ancha ? 58 : n < 4 ? 34 : 26, util = ancha ? Math.min(W * 0.78, 1060) : W * 0.8, peso = porFila.map((k) => (!ancha && n === 3 ? (k === 1 ? 1.5 : 1) : 1)), suma = peso.reduce((a, b) => a + b, 0), marcos          = []; let y = arriba;
  const altos = porFila.map((k, i) => { const h = Math.min(((alto - sep * (porFila.length - 1)) * peso[i]) / suma, ((util - sep * (k - 1)) / k) * 1.25, ancha ? 500 : 460); return h; }), sobra = alto - altos.reduce((a, b) => a + b, 0) - sep * (porFila.length - 1); y += Math.max(0, sobra) * 0.4;
  porFila.forEach((k, i) => { const h = altos[i], w = h * 0.8, dos = !ancha && n === 2; for (let j = 0; j < k; j++) marcos.push({ x: dos ? W * (i ? 0.89 : 0.11) - (i ? w : 0) : W / 2 + (j - (k - 1) / 2) * (w + sep) - w / 2, y: y + (ancha && k > 1 ? (j % 2 ? 14 : -10) : 0), w, h, arco: (i + j) % 2 === 0 }); y += h + sep; });
  return { marcos, util, titulo: H * (ancha ? 0.05 : 0.045) };
});
/** Las luces colgadas de rama a rama, y debajo la hora y el lugar. */
export const fiesta = (x   ) => guarda(x, "reception", () => {
  const { W, H } = x, ancha = isWide(x), num = ancha ? 150 : Math.min(118, W * 0.29), w = ancha ? 560 : W * 0.74;
  const c = columna(x, "reception", [{ k: "#luces", alto: H * (ancha ? 0.25 : 0.27) }, { k: "title", antes: 0, size: ancha ? 34 : 29, titulo: true, color: SUAVE, w }, { k: "#hora", antes: 6, alto: num }, { k: "hour", antes: 0, size: 19, color: SUAVE, w }, { k: "place", antes: 18, size: ancha ? 38 : 31, titulo: true, leading: 1.18, w }, { k: "address", antes: 8, size: 19, w, leading: 1.35 }, { k: "#map", antes: 22, alto: 50 }], H * 0.03, H * 0.95, 0.3);
  const y = c.filas["#luces"].y, L = c.filas["#luces"].h, clavos = ancha ? [0.02, 0.35, 0.65, 0.98] : [0.045, 0.52, 0.955], m = ancha ? Math.min(W * 0.4, 500) : W / 2, X = (f        ) => W / 2 + (f - 0.5) * 2 * m;
  const puntas = clavos.map((f, i) => ({ x: X(f), y: y + L * (i === 0 || i === clavos.length - 1 ? 0.13 : 0.02) })), focos                                  = [], cada = ancha ? 4 : 4;
  const cable = puntas.slice(1).flatMap((b, i) => { const a = puntas[i], cae = L * 0.36, p = (t        ) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + cae * 4 * t * (1 - t) }); for (let j = 0; j < cada; j++) focos.push(p((j + 0.5) / cada)); return Array.from({ length: 25 }, (_, j) => p(j / 24)); });
  return { ...c, cable, focos, foco: ancha ? 17 : 14, puntas };
});
export const ropa = (x   ) => guarda(x, "dress", () => {
  const { W, H, facts } = x, ancha = isWide(x), w = ancha ? 560 : W * 0.7, colores = facts.colors?.known.length ?? 0, porFila = ancha ? 7 : colores === 4 ? 4 : colores > 6 ? 4 : 3, filas = Math.ceil(colores / porFila), cadaFila = ancha ? 92 : 84, code = Boolean(textos(facts).dress.code);
  const c = columna(x, "dress", [{ k: "#figura", alto: Math.min(H * (ancha ? 0.4 : 0.42) * (facts.colors ? 1 : 1.12), W * (facts.colors ? 0.86 : 0.95)) }, { k: "title", antes: 24, size: code ? (ancha ? 25 : 22) : ancha ? 42 : 35, titulo: true, color: code ? SUAVE : TINTA, w }, { k: "code", antes: 0, size: ancha ? 46 : 38, titulo: true, leading: 1.2, w }, { k: "note", antes: 4, size: ancha ? 21 : 20, w }, { k: "colors", antes: 24, size: ancha ? 20 : 18.5, color: SUAVE, w }, ...(colores ? [{ k: "#colores", antes: 10, alto: filas * cadaFila }] : []), { k: "written", antes: 4, size: 21, titulo: true, w }], H * 0.035, H * 0.955);
  const f = c.filas["#figura"]; return { ...c, w, porFila, filasColor: filas, fig: { x: W / 2, y: f.y + f.h, h: f.h, w: (f.h * 527) / 560 } };
});
export const PROPORCION                         = { sobre: 440 / 305, caja: 377 / 400, copas: 430 / 420, cometa: 307 / 430 };
export const regalo = (x   ) => guarda(x, "gifts", () => {
  const { W, H, facts } = x, ancha = isWide(x), w = ancha ? 560 : W * 0.69, n = facts.gifts?.mode === "cash_envelopes" || facts.gifts?.mode === "transfer" ? "sobre" : "caja", fw = Math.min(W * (n === "sobre" ? 0.72 : 0.54), H * (n === "sobre" ? 0.5 : 0.38), 340);
  const c = columna(x, "gifts", [{ k: "#figura", alto: fw / PROPORCION[n] }, { k: "title", antes: ancha ? 98 : 88, size: ancha ? 44 : 36, titulo: true, leading: 1.18, w }, { k: "details", antes: 14, size: ancha ? 25 : 23, min: 18, leading: 1.42, w }, { k: "#link", antes: 26, alto: facts.gifts?.url && n === "caja" ? 50 : 0.001 }], H * 0.07, H * 0.93);
  const f = c.filas["#figura"]; return { ...c, n, fig: { x: W / 2, y: f.y + f.h, h: f.h, w: f.h * PROPORCION[n] } };
});
export const aviso = (x   ) => guarda(x, "note", () => {
  const { W, H, facts } = x, ancha = isWide(x), w = ancha ? 500 : W * 0.63, n = facts.children === "welcome" ? "cometa" : facts.children ? "copas" : "", fh = Math.min(H * 0.27, W * 0.52, 250);
  const c = columna(x, "note", [...(n ? [{ k: "#figura", alto: fh }] : []), { k: "title", antes: 74, size: ancha ? 34 : 29, titulo: true, leading: 1.2, w }, { k: "children", antes: 18, size: ancha ? 24 : 22, min: 18, leading: 1.4, w }, { k: "note", antes: 16, size: ancha ? 22 : 20.5, min: 17, leading: 1.45, w }], H * (n ? 0.055 : 0.12), H * 0.9);
  const f = c.filas["#figura"], arriba = c.filas.title.y - 36; return { ...c, n, placa: { x: W / 2 - w / 2 - W * (ancha ? 0 : 0.055) - (ancha ? 44 : 0), y: arriba, w: w + (ancha ? 88 : W * 0.11), h: c.abajo - arriba + 38 }, fig: f && { x: W / 2, y: f.y + f.h, h: f.h, w: f.h * PROPORCION[n] } };
});
