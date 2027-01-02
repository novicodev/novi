/** Acomodar textos: filas que caen una debajo de otra, bajan de tamaño si no caben y, si ni así, se leen bajando. */

import { clamp, measure, part, wrap } from "./comun.js";


export const TITULO = '"Libre Caslon Condensed", Georgia, serif', TEXTO = '"Albert Sans", system-ui, sans-serif';



/** Pone las filas que existan dentro de la caja. `ancla`: 0 arriba, 0.5 al centro, 1 abajo. */
export function pone(x   , caja                                                , filas        , { align = "left", ancla = 0, color = "#f4e9d4" }                                                                          = {})         {
  const hay = filas.map((f) => ({ f, e: x.text(f.k) })).filter((q)                                   => Boolean(q.e && (q.e.textContent?.trim() || q.f.boton))), mide = (k        ) => {
    let y = 0; const r = hay.map(({ f, e }, i) => { const fam = f.f ?? TEXTO, peso = fam === TITULO ? 400 : 500, t = Math.max(f.min ?? 15, f.t * k), w = f.w ?? caja.w; if (i) y += (f.antes ?? 10) * Math.max(k, 0.55); let tt = t, h = f.alto ?? 0;
      if (!f.boton) { const txt = e.textContent ?? "", fuente = (q        ) => `${f.italica ? "italic " : ""}${peso} ${q}px ${fam}`; for (;;) { const m = wrap(txt, fuente(tt), w); h = m.lines * tt * (f.l ?? 1.35); if (m.widest <= w || tt <= 13) break; tt = Math.max(13, tt * 0.95); } }
      const o = { y, h, w, t: tt }; y += h; return o; }); return { alto: y, r }; };
  let k = 1, m = mide(1); while (m.alto > caja.h && k > 0.5) { k -= 0.04; m = mide(k); }
  const sobra = Math.max(0, m.alto - caja.h), y0 = caja.y + Math.max(0, (caja.h - m.alto) * ancla), res                  = {};
  hay.forEach(({ f, e }, i) => { const { y, h, w, t } = m.r[i], fam = f.f ?? TEXTO, izq = align === "left" ? caja.x : align === "right" ? caja.x + caja.w - w : caja.x + (caja.w - w) / 2; res[f.k] = { y: y0 + y, h, w, t };
    if (f.boton) { x.style(e, { position: "absolute", left: `${izq}px`, top: `${y0 + y}px`, width: `${w}px`, height: `${h}px`, zIndex: "3" }); return; }
    x.style(e, { position: "absolute", left: `${izq}px`, top: `${y0 + y}px`, width: `${Math.ceil(w) + 1}px`, maxWidth: "none", margin: "0", font: `${f.italica ? "italic " : ""}${fam === TITULO ? 400 : 500} ${t.toFixed(1)}px/${f.l ?? 1.35} ${fam}`, color: f.color ?? color, textAlign: align, zIndex: "2" }); });
  return { y: y0, h: Math.min(m.alto, caja.h), alto: m.alto, filas: res, avanza(p, a = 0.3, b = 0.52) {
    const sube = sobra * part(p, b + 0.04, 0.94); hay.forEach(({ e }, i) => { const q = m.r[i], d = (q.y / Math.max(m.alto, 1)) * 0.07, ve = part(p, a + d, b + d); const arriba = sobra ? clamp((q.y + q.h - sube) / 40) : 1, ab = sobra ? clamp((caja.h + 24 - (q.y - sube)) / 60) : 1; x.style(e, { opacity: (ve * (q.h > caja.h * 0.6 ? 1 : Math.min(arriba, ab))).toFixed(3), visibility: ve < 0.01 ? "hidden" : "visible", transform: `translateY(${((1 - ve) * 14 - sube).toFixed(1)}px)` }); }); } };
}
export const ancho = (texto        , t        , italica = false) => measure(texto, `${italica ? "italic " : ""}400 ${t}px ${TITULO}`);
/** Dibujo en SVG, detrás o delante de los textos. */
export function svg(x   , delante = false) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("width", String(x.W)); s.setAttribute("height", String(x.full)); s.style.cssText = "position:absolute;left:0;top:0;overflow:visible;pointer-events:none;z-index:1"; return x.add(s, delante); }
export function pieza(padre         , tipo        , a                                 ) { const e = document.createElementNS("http://www.w3.org/2000/svg", tipo); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); padre.append(e); return e              ; }
