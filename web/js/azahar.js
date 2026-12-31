/**
 * Azahar, dos ramas: una por cada uno baja por la pared, rodea lo que han vivido
 * juntos y, cuando el invitado confirma, las dos se cruzan y florecen.
 */

import { couple, isWide, lerp, part, picture, seen, TAU } from "./comun.js";


import { aviso, CREMA, fiesta, fotos, mensaje, regalo, relato, ropa, SUAVE, TEXTO, TINTA, TITULO,            } from "./orden.js";
import { alPaso, ancho, boton, coloca, despierta, dijo, graba, hoja, poner, responde, versal,        } from "./pared.js";
import { cruce, fecha, historia, nicho } from "./ramas.js";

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
  poner(x, "kicker", { x: W * 0.1, y: arriba - 44, w: W * 0.8, h: 30 }, ancha ? 24 : 20, { color: SUAVE }); poner(x, "when", { x: W * 0.15, y: arriba + alto + cuerpo * 0.12, w: W * 0.7, h: 26 }, ancha ? 22 : 18.5);
  return { advance(p) { seen(x.style, x.text("kicker"), part(p, 0.1, 0.5)); seen(x.style, x.text("when"), part(p, 0.3, 0.7)); } };
}, opening: 3000 };

const figures = { screens: 1.9, mount(x   )            {
  const { W, H } = x, ancha = isWide(x), sitios = historia(x, x.facts.figures.length), sale = (b        , i        ) => part(b, sitios[i].pie / x.full - 0.24, sitios[i].pie / x.full + 0.02);
  hoja(x, "figures", () => {}, (b) => sitios.flatMap(({ x: fx, pie, t }, i) => { const imagen = picture(`figura-${x.facts.figures[i].id}`); if (!imagen) return []; const a = imagen.naturalHeight / 3, w = t * Math.min(1, imagen.naturalWidth / a) * (a < imagen.naturalWidth ? 1.06 : 1); return [{ imagen, x: fx, y: pie, w, crece: sale(b, i) }]; }), x.facts.figures.map((f) => f.id));
  poner(x, "title", { x: W * 0.1, y: H * (ancha ? 0.055 : 0.04), w: W * 0.8, h: 40 }, ancha ? 30 : 25, { titulo: true, color: SUAVE });
  sitios.forEach(({ lado, texto, pie, t }, i) => { const el = x.text(`figure${i}`), alto = poner(x, `figure${i}`, { x: texto.x, y: 0, w: texto.w, h: texto.h * 0.86 }, ancha ? 25 : W > 600 ? 29 : 20.5, { titulo: true, leading: 1.28, align: lado < 0 ? "left" : "right" }); x.style(el, { top: `${pie - t * 0.5 - alto / 2}px` }); });
  return { advance() { alPaso(x, "figures", (b) => sitios.forEach((_, i) => seen(x.style, x.text(`figure${i}`), part(sale(b, i), 0.35, 1)))); } };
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
  const pared = hoja(x, "rsvp", (m) => { if (!nombre) return;
    // Un nombre largo va en dos o tres renglones: el reparto que deje la letra más grande.
    const cabe = Math.min(W * 0.74, 620), alto = ancha ? 124 : 106, todo = versal(nombre.trim()).split(/\s+/).slice(0, 8); let mejor = { c: 0, l: [""], v: 0 };
    for (let corte = 0; corte < 1 << (todo.length - 1); corte++) { const l = [todo[0]]; todo.slice(1).forEach((p, i) => { if (corte & (1 << i)) l.push(p); else l[l.length - 1] += ` ${p}`; }); if (l.length > 3) continue; const c = Math.min(ancha ? 84 : 62, alto / (1 + (l.length - 1) * 1.16), ...l.map((q) => cabe / ancho(q))); const vale = c / (1 + (l.length - 1) * 0.3); if (vale > mejor.v + 0.1) mejor = { c, l, v: vale }; }
    const { c, l } = mejor; l.forEach((q, i) => graba(m, { texto: q, x: cx, y: lugarNombre - (l.length > 1 ? 16 : 0) + c * 0.36 + (i - (l.length - 1) / 2) * c * 1.16, cuerpo: c }, 1.15)); }, undefined, [], undefined, [1.75, 1.18, 0.52]);
  const c = { color: CREMA }; let y = H * 0.115; y += poner(x, "title", { x: W * 0.06, y, w: W * 0.88, h: 46 }, ancha ? 40 : 33, { titulo: true, ...c, leading: 1.15 }) + 8; y += poner(x, "deadline", { x: W * 0.1, y, w: W * 0.8, h: 28 }, 18, c) + H * 0.028;
  const campo = x.text("field"), alto = Math.min(50, H * 0.068), estado = poner(x, "status", { x: W * 0.1, y, w: W * 0.8, h: 26 }, 17, c); y += estado + 6;
  x.style(campo, { position: "absolute", left: `${cx - an / 2}px`, top: `${y}px`, width: `${an}px`, height: `${alto}px`, font: `500 18px ${TEXTO}`, color: CREMA, background: "rgba(16,20,34,.35)", border: `1px solid ${CREMA}`, borderRadius: "999px", textAlign: "center", zIndex: "3", pointerEvents: "auto" }); y += alto + 10; boton(x, x.text("yes"), { x: cx - an / 2, y, w: an, h: alto }, true, CREMA); y += alto + 10; boton(x, x.text("no"), { x: cx - an / 2, y, w: an, h: alto }, false, CREMA);
  poner(x, "thanks", { x: W * 0.08, y: lugarNombre - (ancha ? 128 : 112), w: W * 0.84, h: 50 }, ancha ? 34 : 28, { titulo: true, ...c }); poner(x, "see", { x: W * 0.08, y: lugarNombre + (ancha ? 62 : 48), w: W * 0.84, h: 34 }, ancha ? 24 : 21, { titulo: true, ...c });
  const antes = ["title", "deadline", "status", "field", "yes", "no"], luego = ["thanks", "see"]; let p = 0;
  const ve = () => { const v = part(p, 0.22, 0.38); for (const k of antes) seen(x.style, x.text(k), dijo ? 0 : v); for (const k of luego) seen(x.style, x.text(k), dijo && !(k === "see" && dijo === "no") ? v : 0); };
  ve(); return { advance(q) { p = q; ve(); }, reply({ name, coming }) { responde(coming ? "si" : "no"); nombre = coming ? name : ""; ve(); pared.rehace(); despierta(); } };
} };

/** Una raya corta tallada, para separar dos textos. */
const raya = (m      , cx        , y        , w        ) => m.talla({ x: cx - w / 2 - 6, y: y - 7, w: w + 12, h: 14 }, (o) => o.fillRect(cx - w / 2, y - 1.1, w, 2.2), (d) => -Math.max(0, d) * 1.2, true);

const message = { screens: 1.6, mount(x   )            {
  const { cx, cy, rx, ry, filas } = mensaje(x), foto = x.stage.querySelector             ("img[data-photo]"), ovalo = (o                          , e        ) => { o.beginPath(); o.ellipse(cx, cy, rx + e, ry + e, 0, 0, 7); }, caja = { x: cx - rx - 34, y: cy - ry - 34, w: rx * 2 + 68, h: ry * 2 + 68 };
  const palabras = x.facts.name.split(/\s+/).filter((p) => !/^(los|las|la|el|de|del|familia|y|e|&|\+)$/i.test(p)), [uno, dos] = couple(x.facts.name), letras = (dos ? [uno, dos] : palabras.slice(0, 2)).map((p) => versal(p.replace(/^(los|las|la|el)\s+/i, "")[0] ?? "")), cuerpo = Math.min(ry * 0.98, ...letras.map((l) => (rx * 0.64) / ancho(l, 0)));
  hoja(x, "message", (m) => {
    // El fondo hundido, un aro y una fila de perlas.
    m.talla(caja, (o) => { ovalo(o, 0); o.fill(); }, (d) => (d > 0 ? -Math.min(foto ? 9 : 5, d * 0.9) : 0));
    m.talla(caja, (o) => { ovalo(o, 5); o.lineWidth = 9; o.stroke(); }, (d) => (d > 0 ? 6 * Math.sqrt(Math.min(1, d / 4.5)) : 0));
    const vuelta = Math.PI * (3 * (rx + ry + 32) - Math.sqrt((3 * (rx + 16) + ry + 16) * (rx + 16 + 3 * (ry + 16)))), n = Math.round(vuelta / 10.5);
    m.talla(caja, (o) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; o.beginPath(); o.arc(cx + Math.cos(a) * (rx + 16), cy + Math.sin(a) * (ry + 16), 3.7, 0, 7); o.fill(); } }, (d) => (d > 0 ? 3.6 * Math.sqrt(Math.min(1, d / 3.4)) : 0));
    if (!foto) { const p = letras.length > 1 ? rx * 0.4 : 0; letras.forEach((l, i) => graba(m, { texto: l, x: cx + (i ? p : -p), y: cy + cuerpo * 0.35, cuerpo, aire: 0 }, 1.2)); if (letras.length > 1) m.talla({ x: cx - 8, y: cy - ry * 0.5, w: 16, h: ry }, (o) => o.fillRect(cx - 1, cy - ry * 0.42, 2, ry * 0.84), (d) => -Math.max(0, d) * 1.2, true); }
    if (filas.message && filas.hosts) raya(m, cx, (filas.message.y + filas.message.h + filas.hosts.y) / 2, 54);
  });
  if (foto) x.style(foto, { position: "absolute", left: `${cx - rx}px`, top: `${cy - ry}px`, width: `${rx * 2}px`, height: `${ry * 2}px`, objectFit: "cover", borderRadius: "50%", zIndex: "1" });
  coloca(x, "message", filas, [[foto, cy]]); return {};
} };

const story = { screens: 1.6, mount(x   )            {
  const { filas, w } = relato(x), f = filas.story, el = x.text("story"), texto = el?.textContent ?? "", inicial = versal(texto.match(/^[\p{L}]/u)?.[0] ?? ""), alto = f.size * (f.leading ?? 1.4), cuerpo = (alto * 2 + f.size * 0.64) / 0.7, aw = inicial ? ancho(inicial, 0) * cuerpo : 0;
  hoja(x, "story", (m) => { if (inicial) graba(m, { texto: inicial, x: (x.W - w) / 2 + aw / 2, y: f.y + alto * 2.5 + f.size * 0.3, cuerpo, aire: 0 }, 1.25); });
  coloca(x, "story", filas);
  // La inicial va tallada: el renglón le deja el sitio y la letra sigue ahí para quien lee con la voz.
  if (el && inicial) { const hueco = document.createElement("span"); hueco.textContent = texto[0]; hueco.style.cssText = `float:left;width:${aw + f.size * 0.34}px;height:${alto * 2.9}px;color:transparent;user-select:none`; el.replaceChildren(hueco, texto.slice(1)); }
  return {};
} };

const gallery = { screens: 1.8, mount(x   )            {
  const { W } = x, { marcos, titulo } = fotos(x), ancha = isWide(x), lista = x.stage.querySelector             ("[data-gallery]"), botones = [...x.stage.querySelectorAll             ("[data-gallery] button")];
  const forma = (o                          , { x: a, y, w, h, arco }       , e        ) => { o.beginPath(); if (arco) { o.moveTo(a - e, y + h + e); o.lineTo(a - e, y + w / 2); o.arc(a + w / 2, y + w / 2, w / 2 + e, Math.PI, 0); o.lineTo(a + w + e, y + h + e); } else o.rect(a - e, y - e, w + e * 2, h + e * 2); o.closePath(); };
  hoja(x, "gallery", (m) => { for (const q of marcos) { const caja = { x: q.x - 24, y: q.y - 24, w: q.w + 48, h: q.h + 48 }; m.talla(caja, (o) => { forma(o, q, 0); o.fill(); }, (d) => (d > 0 ? -Math.min(8, d * 1.1) : d > -13 ? 6 * Math.sqrt(Math.max(0, 1 - ((d + 6.5) / 6.5) ** 2)) : d > -17 ? 1.6 : 0)); } });
  poner(x, "title", { x: W * 0.1, y: titulo, w: W * 0.8, h: 60 }, ancha ? 46 : 37, { titulo: true });
  if (lista) x.style(lista, { position: "static", display: "block", margin: "0", padding: "0", listStyle: "none" });
  botones.forEach((b, i) => { const q = marcos[i]; if (!q) { x.style(b, { display: "none" }); return; } x.style(b, { position: "absolute", left: `${q.x}px`, top: `${q.y}px`, width: `${q.w}px`, height: `${q.h}px`, padding: "0", border: "0", background: "none", overflow: "hidden", borderRadius: q.arco ? `${q.w / 2}px ${q.w / 2}px 0 0` : "0", boxShadow: "none", zIndex: "1", cursor: "pointer", pointerEvents: "auto" }); });
  // Cada foto se aclara y se acomoda en su marco cuando las ramas pasan a su lado.
  alPaso(x, "gallery", (b) => { seen(x.style, x.text("title"), part(b, -0.05, 0.15)); botones.forEach((e, i) => { const q = marcos[i]; if (!q) return; const y = (q.y + q.h * 0.5) / x.full + (i % 2 ? 0.05 : 0), k = part(b, y - 0.3, y + 0.04); seen(x.style, e, k); const f = e.querySelector("img"); x.style(f, { transform: `scale(${lerp(1.16, 1, k).toFixed(4)})` }); }); });
  return {};
} };

const reception = { screens: 1.9, mount(x   )            {
  const { W } = x, d = fiesta(x), { filas, cable, focos, foco, puntas } = d, cx = W / 2, s = versal(x.text("hour")?.textContent ?? "").replace(/\u00a0/g, " "), num = s.split(" ")[0], cuerpo = Math.min(filas["#hora"].h * 0.96, (W * 0.6) / ancho(num, 0.02)), alto = foco * 2.6, prende = (b        , i        ) => part(b, 0.36 + i * 0.045, 0.46 + i * 0.045);
  hoja(x, "reception", (m) => {
    m.talla({ x: -10, y: Math.max(-60, filas["#luces"].y - 20), w: W + 20, h: filas["#luces"].h + 40 }, (o) => { o.lineWidth = 3.4; o.lineJoin = "round"; o.beginPath(); cable.forEach((p, i) => (i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y))); o.stroke(); }, (e) => (e > 0 ? 3 * Math.sqrt(Math.min(1, e / 1.7)) : 0));
    for (const c of puntas.slice(1, -1)) m.talla({ x: c.x - 14, y: c.y - 14, w: 28, h: 28 }, (o) => { o.beginPath(); o.arc(c.x, c.y, 6.5, 0, 7); o.fill(); }, (e) => (e > 0 ? 6 * Math.sqrt(Math.min(1, e / 6)) : 0));
    graba(m, { texto: num, x: cx, y: filas["#hora"].y + cuerpo * 0.82, cuerpo, aire: 0.02 }, 1.2);
  }, (b) => { const imagen = picture("figura-bombillo"); return imagen ? focos.map((f) => ({ imagen, x: f.x, y: f.y + alto, w: (alto * 76) / 130, crece: part(b, 0, 0.12) })) : []; }, ["bombillo"], (b) => focos.map((f, i) => [f.x, f.y + alto * 0.63, prende(b, focos.length < 9 ? i : i * 0.6), foco * 0.9]));
  const hour = x.text("hour"); if (hour) { const q = hour.textContent ?? ""; hour.setAttribute("aria-label", q); hour.textContent = q.replace(/^[\d:]+\s*/, ""); }
  const mapa = x.text("map"); if (mapa) boton(x, mapa, { x: cx - 82, y: filas["#map"].y, w: 164, h: 50 }); coloca(x, "reception", filas, [[mapa, filas["#map"].y]]); return {};
} };

const dress = { screens: 1.8, mount(x   )            {
  const { W, facts } = x, { filas, fig, w, porFila, filasColor } = ropa(x), conocidos = facts.colors?.known ?? [], zona = filas["#colores"], puntos                                                           = [];
  if (zona) { const alto = zona.h / filasColor, r = Math.min(24, alto * 0.27); conocidos.forEach((_, i) => { const f = Math.floor(i / porFila), n = Math.min(porFila, conocidos.length - f * porFila), paso = Math.min(w / porFila, 108); puntos.push({ x: W / 2 + ((i % porFila) - (n - 1) / 2) * paso, y: zona.y + alto * f + r + 8, r, paso }); }); }
  hoja(x, "dress", (m) => { for (const { x: a, y, r } of puntos) m.talla({ x: a - r - 12, y: y - r - 12, w: r * 2 + 24, h: r * 2 + 24 }, (o) => { o.beginPath(); o.arc(a, y, r, 0, 7); o.fill(); }, (d) => (d > 0 ? -Math.min(4, d) : d > -7 ? 3.6 * Math.sqrt(Math.max(0, 1 - ((d + 3.5) / 3.5) ** 2)) : 0)); }, (b) => { const imagen = picture("figura-vestuario"); return imagen ? [{ imagen, x: fig.x, y: fig.y, w: fig.w, crece: part(b, 0.12, 0.42) }] : []; }, ["vestuario"]);
  const mas                                  = [];
  // Los colores son esmalte puesto en la pared: se ven tal como son, sin la luz de la tarde.
  puntos.forEach(({ x: a, y, r, paso }, i) => { const e = document.createElement("i"), { hex } = conocidos[i]; e.style.cssText = `position:absolute;left:${a - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:radial-gradient(circle at 34% 30%,rgba(255,255,255,.42),transparent 46%),${hex};box-shadow:inset 0 2px 5px rgba(40,25,10,.45),inset 0 0 0 1px rgba(60,40,20,.28);z-index:1`; x.add(e, true); mas.push([e, y]); const n = x.text(`color${i}`), alto = poner(x, `color${i}`, { x: a - paso / 2 + 2, y: y + r + 9, w: paso - 4, h: 22 }, 16, { min: 13.5 }); mas.push([n, y + alto]); });
  coloca(x, "dress", filas, mas); return {};
} };

const gifts = { screens: 1.6, mount(x   )            {
  const { filas, fig, n } = regalo(x);
  hoja(x, "gifts", () => {}, (b) => { const imagen = picture(`figura-${n}`); return imagen ? [{ imagen, x: fig.x, y: fig.y, w: fig.w, crece: part(b, 0.12, 0.45) }] : []; }, [n]);
  const link = x.text("link"); if (link) boton(x, link, { x: x.W / 2 - 82, y: filas["#link"].y, w: 164, h: 50 }); coloca(x, "gifts", filas, [[link, filas["#link"].y]]); return {};
} };

const note = { screens: 1.6, mount(x   )            {
  const { filas, fig, n, placa: q } = aviso(x), esquina = 20;
  // Una placa con las esquinas recogidas hacia adentro.
  const borde = (o                          , e        ) => { const [a, b, c, d] = [q.x - e, q.y - e, q.x + q.w + e, q.y + q.h + e], r = esquina - e * 0.4; o.beginPath(); o.moveTo(a + r, b); o.lineTo(c - r, b); o.arc(c, b, r, Math.PI, Math.PI / 2, true); o.lineTo(c, d - r); o.arc(c, d, r, -Math.PI / 2, Math.PI, true); o.lineTo(a + r, d); o.arc(a, d, r, 0, -Math.PI / 2, true); o.lineTo(a, b + r); o.arc(a, b, r, Math.PI / 2, 0, true); o.closePath(); };
  hoja(x, "note", (m) => { const caja = { x: q.x - 20, y: q.y - 20, w: q.w + 40, h: q.h + 40 }; m.talla(caja, (o) => { borde(o, 0); o.fill(); }, (d) => (d > 0 ? 7 * Math.sqrt(Math.min(1, d / 6)) - (d > 11 ? Math.min(4, (d - 11) * 0.9) : 0) : 0)); const t = filas.title; if (t && (filas.children || filas.note)) raya(m, x.W / 2, t.y + t.h + 9 , 46); }, (b) => { const imagen = fig && picture(`figura-${n}`); return imagen && fig ? [{ imagen, x: fig.x, y: fig.y, w: fig.w, crece: part(b, 0.1, 0.4) }] : []; }, n ? [n] : []);
  coloca(x, "note", filas); return {};
} };

export const azahar                   = { cover, message, story, figures, gallery, date, ceremony, reception, dress, gifts, note, rsvp };
