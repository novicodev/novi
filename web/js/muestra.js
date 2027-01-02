/** La página de prueba, con el mismo motor de escenas que usa Novi. */
import { FIGURA, secciones, textos, titulo } from "./datos.js";
import { diseno, reinicia } from "./cenit.js";
import { casos } from "./muestras.js";
import { mountScenes } from "./stage.js";

const byId = (id) => document.getElementById(id), box = byId("pagina"), pick = byId("caso"), field = byId("nombres"), LINKS = new Set(["map", "link", "yes", "no"]);
const LETRAS = ['400 40px "Libre Caslon Condensed"', 'italic 400 40px "Libre Caslon Condensed"', '500 16px "Albert Sans"'];
let facts = casos.normal, undo = null, order = 0, audio = null;
const make = (tag, props = {}, ...children) => { const node = document.createElement(tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...children); return node; };
function piece(id, key, text) {
  if (key === "field") return make("input", { "data-t": key, type: "text", maxlength: "40", autocomplete: "name", placeholder: "Tu nombre", "aria-label": "Tu nombre" });
  if (LINKS.has(key)) { const url = key === "map" ? facts[id].map : key === "link" ? facts.gifts.url : ""; return make("a", { "data-t": key, href: url || "#", ...(url ? { target: "_blank", rel: "noreferrer" } : {}) }, text); }
  return make(key === "title" ? "h2" : "p", { "data-t": key, ...(key === "status" ? { role: "status" } : {}) }, text);
}
function see(photo) {
  const close = make("button", { type: "button" }, "Cerrar"), viewer = make("dialog", { class: "visor", "aria-label": "Foto" }, make("img", { src: photo.src, alt: photo.alt }), close);
  viewer.addEventListener("click", (event) => { if (!event.target.closest("img")) viewer.close(); }); viewer.addEventListener("close", () => viewer.remove()); document.body.append(viewer); viewer.showModal();
}
function song() {
  audio?.pause(); audio = null; document.querySelector(".musica")?.remove();
  if (!facts.music) return;
  const button = make("button", { class: "musica", type: "button", "aria-pressed": "false", "aria-label": "Poner la canción" }); button.innerHTML = '<svg viewBox="0 0 50 50" aria-hidden="true"><g class="nota"><path d="M21 32.5V17.5l11-2.6v14.6"/><ellipse cx="17.9" cy="32.6" rx="3.2" ry="2.5"/><ellipse cx="28.9" cy="29.6" rx="3.2" ry="2.5"/></g><path class="raya" d="M14 13l22 24"/></svg>';
  button.addEventListener("click", () => { audio ??= Object.assign(new Audio(facts.music), { loop: true }); const on = audio.paused; if (on) void audio.play().catch(() => {}); else audio.pause(); button.setAttribute("aria-pressed", String(on)); button.setAttribute("aria-label", on ? "Pausar la canción" : "Poner la canción"); });
  document.body.append(button);
}
function show(top) {
  const from = top ? 0 : scrollY, turn = (order += 1), words = textos(facts);
  undo?.(); undo = null; reinicia();
  const root = make("main", { class: "invitation cenit" }, ...secciones(facts).map((id) => make("section", { class: "scene", "data-scene": id }, make("div", { class: "stage" },
    ...(id === "cover" ? [make("h1", {}, titulo(facts.name))] : []), ...Object.entries(words[id]).filter(([key, text]) => text || key === "field").map(([key, text]) => piece(id, key, text)),
    ...(id === "rsvp" ? [make("a", { "data-signature": "", href: "https://invitanovi.com/invitaciones", target: "_blank", rel: "noreferrer" }, "Hecha con novi")] : []),
    ...(id === "message" && facts.photo ? [make("img", { "data-photo": "", src: facts.photo, alt: "Foto de los dos" })] : []),
    ...(id === "gallery" ? [make("ul", { "data-gallery": "" }, ...facts.gallery.map((photo) => { const button = make("button", { type: "button", "aria-label": `Ampliar: ${photo.alt}` }, make("img", { src: photo.src, alt: photo.alt })); button.addEventListener("click", () => see(photo)); return make("li", {}, button); }))] : [])))));
  box.replaceChildren(root); song();
  // En Novi esto abre WhatsApp; aquí solo se ve lo que pasa en la hoja.
  root.addEventListener("click", (event) => {
    const link = event.target.closest?.("a"), key = link?.dataset.t; if (key !== "yes" && key !== "no") return; event.preventDefault();
    const input = root.querySelector('[data-t="field"]'), status = root.querySelector('[data-t="status"]'), name = input.value.trim(); if (!name) { status.textContent = "Falta tu nombre"; input.focus(); return; }
    if (key === "no") root.querySelector('[data-t="thanks"]').textContent = "Gracias por avisarnos"; input.blur(); root.dispatchEvent(new CustomEvent("invitation:reply", { detail: { name, coming: key === "yes" } }));
  });
  const letters = Promise.all(LETRAS.map((font) => document.fonts?.load?.(font, "Áñy1")));
  Promise.race([letters.catch(() => {}), new Promise((done) => setTimeout(done, 3000))]).then(() => { if (turn === order) undo = mountScenes(root, diseno, facts); });
  scrollTo(0, from);
}
// Tres renglones: la figura y la frase de la pareja. En Novi serían preguntas del formulario.
const filas = [0, 1, 2].map((i) => { const cual = make("select", { "aria-label": `Figura ${i + 1}` }, make("option", { value: "" }, "Ninguna"), ...Object.entries(FIGURA).map(([id, nombre]) => make("option", { value: id }, nombre))), frase = make("input", { maxlength: "46", placeholder: "Una frase de ustedes", "aria-label": `Frase de la figura ${i + 1}`, autocomplete: "off" }); byId("figuras").append(make("div", { class: "figura" }, cual, frase)); return { cual, frase }; });
const llena = () => { field.value = facts.name; filas.forEach(({ cual, frase }, i) => { cual.value = facts.figures[i]?.id ?? ""; frase.value = facts.figures[i]?.text ?? ""; }); };
const cambia = () => { facts = { ...facts, figures: filas.filter(({ cual }) => cual.value).map(({ cual, frase }) => ({ id: cual.value, text: frase.value.trim() })) }; show(false); };
for (const { cual, frase } of filas) { cual.addEventListener("change", cambia); frase.addEventListener("change", cambia); }
document.querySelector("#barra form").addEventListener("submit", (event) => event.preventDefault());
pick.addEventListener("change", () => { facts = casos[pick.value]; llena(); show(true); });
field.addEventListener("change", () => { facts = { ...facts, name: field.value.trim() || casos.normal.name }; show(false); });
llena();
show(true);
