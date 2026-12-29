/** La página de prueba, con el mismo motor de escenas que usa Novi. */
import { MUESTRA, secciones, textos, titulo } from "./datos.js";
import { azahar, reinicia } from "./azahar.js";
import { hortensia, borra } from "./hortensia.js";
import { casos } from "./muestras.js";
import { mountScenes } from "./stage.js";

const byId = (id) => document.getElementById(id), box = byId("pagina"), pick = byId("caso"), field = byId("nombres"), LINKS = new Set(["map", "yes", "no"]);
const DISENOS = { azahar: { escenas: azahar, limpia: reinicia, letras: ['400 40px "Marcellus"', '500 16px "Alegreya Sans"'] }, hortensia: { escenas: hortensia, limpia: borra, letras: ['italic 400 40px "Sorts Mill Goudy"', '400 16px "Sorts Mill Goudy"'] } };
let cual = location.hash.slice(1) in DISENOS ? location.hash.slice(1) : "azahar", facts = casos.normal, undo = null, order = 0;
const make = (tag, props = {}, ...children) => { const node = document.createElement(tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); node.append(...children); return node; };
function piece(id, key, text) {
  if (key === "field") return make("input", { "data-t": key, type: "text", maxlength: "40", autocomplete: "name", placeholder: "Tu nombre", "aria-label": "Tu nombre" });
  if (LINKS.has(key)) { const url = key === "map" ? facts[id].map : ""; return make("a", { "data-t": key, href: url || "#", ...(url ? { target: "_blank", rel: "noreferrer" } : {}) }, text); }
  return make(key === "title" ? "h2" : "p", { "data-t": key, ...(key === "status" ? { role: "status" } : {}) }, text);
}
function show(top) {
  const from = top ? 0 : scrollY, turn = (order += 1), words = textos(facts), diseno = DISENOS[cual];
  undo?.(); undo = null; diseno.limpia(); for (const b of document.querySelectorAll(".cual button")) b.setAttribute("aria-pressed", String(b.dataset.cual === cual));
  const root = make("main", { class: `invitation ${cual}` }, ...secciones(facts).filter((id) => MUESTRA.includes(id)).map((id) => make("section", { class: "scene", "data-scene": id }, make("div", { class: "stage" },
    ...(id === "cover" ? [make("h1", {}, titulo(facts.name))] : []), ...Object.entries(words[id]).filter(([key, text]) => text || key === "field").map(([key, text]) => piece(id, key, text))))));
  box.replaceChildren(root);
  // En Novi esto abre WhatsApp; aquí solo se ve lo que pasa en la hoja.
  root.addEventListener("click", (event) => {
    const link = event.target.closest?.("a"), key = link?.dataset.t; if (key !== "yes" && key !== "no") return; event.preventDefault();
    const input = root.querySelector('[data-t="field"]'), status = root.querySelector('[data-t="status"]'), name = input.value.trim(); if (!name) { status.textContent = "Falta tu nombre"; input.focus(); return; }
    if (key === "no") root.querySelector('[data-t="thanks"]').textContent = "Gracias por avisarnos"; input.blur(); root.dispatchEvent(new CustomEvent("invitation:reply", { detail: { name, coming: key === "yes" } }));
  });
  const letters = Promise.all(diseno.letras.map((font) => document.fonts?.load?.(font, "Áñy1")));
  Promise.race([letters.catch(() => {}), new Promise((done) => setTimeout(done, 3000))]).then(() => { if (turn === order) undo = mountScenes(root, diseno.escenas, facts); });
  scrollTo(0, from);
}
for (const b of document.querySelectorAll(".cual button")) b.addEventListener("click", () => { if (b.dataset.cual !== cual) { cual = b.dataset.cual; show(true); } });
document.querySelector("#barra form").addEventListener("submit", (event) => event.preventDefault());
pick.addEventListener("change", () => { facts = casos[pick.value]; field.value = facts.name; show(true); });
field.addEventListener("change", () => { facts = { ...facts, name: field.value.trim() || casos.normal.name }; show(false); });
field.value = facts.name;
show(true);
