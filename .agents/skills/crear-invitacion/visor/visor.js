/** Draws the prototype with the same page, data and engine that the Novi template will use. */
import { mapLinks, readFacts, sceneOrder } from "/prototipo/facts.ts";
import { sceneCopy } from "/prototipo/copy.ts";
import { samples } from "/prototipo/samples.ts";
import { scenes } from "/prototipo/scenes.ts";
import { mountScenes, REPLY_EVENT } from "/prototipo/stage.ts";

const query = new URLSearchParams(location.search), box = document.getElementById("pagina"), form = document.querySelector("#datos form");
const make = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value != null) { if (key.startsWith("on")) node[key] = value; else node.setAttribute(key, value); }
  node.append(...children.filter(Boolean));
  return node;
};
let data = structuredClone(samples[query.get("caso")] ?? samples.normal), unmount = null;
if (query.get("nombre")) data.content.hero.protagonist = query.get("nombre");
if (!data.assets.length && query.get("caso") !== "minimo") {
  const photo = await fetch("/prototipo/assets/foto.webp", { method: "HEAD" });
  if (photo.ok) data.assets = [{ role: "hero", src: "/prototipo/assets/foto.webp", alt: "Quinceañera ficticia" }];
}

function rsvp(root, facts) {
  if (facts.rsvp !== "whatsapp") return [facts.rsvp && make("p", { "data-t": "novi" }, "Aquí va la confirmación de Novi")];
  const status = make("p", { "data-t": "status", role: "status" }, "Escribe tu nombre"), field = make("input", { "data-t": "field", type: "text", maxlength: 40, placeholder: "Tu nombre", "aria-label": "Tu nombre", value: facts.guest });
  const answer = (coming) => (event) => {
    event.preventDefault();
    const name = field.value.trim();
    status.textContent = !name ? "Primero escribe tu nombre" : coming ? "¡Te espero! Aquí se abre WhatsApp" : "Gracias por avisarme. Aquí se abre WhatsApp";
    if (name) root.dispatchEvent(new CustomEvent(REPLY_EVENT, { detail: { name, coming } })); else field.focus();
  };
  return [status, field, make("a", { "data-t": "yes", href: "#", onclick: answer(true) }, "Sí, ahí estaré"), make("a", { "data-t": "no", href: "#", onclick: answer(false) }, "No podré ir")];
}
function render(keep) {
  const from = keep && scrollY;
  unmount?.();
  const facts = readFacts(data), copy = sceneCopy(facts), links = mapLinks(facts), photo = data.assets.find((asset) => asset.role === "hero"), root = make("main", { class: "invitation" });
  for (const id of sceneOrder(facts)) {
    const { title, link, footer, ...texts } = copy[id];
    root.append(make("section", { class: "scene", "data-scene": id }, make("div", { class: "stage" },
      id === "cover" && photo && make("img", { "data-photo": "", src: photo.src, alt: photo.alt, style: `object-position:${facts.focus}` }),
      id === "cover" && make("h1", {}, facts.name),
      title && make("h2", { "data-t": "title" }, title),
      ...Object.entries(texts).map(([key, text]) => text && make("p", { "data-t": key }, text)),
      id === "countdown" && make("div", { "data-t": "left" }, ...[["days", "días"], ["hours", "horas"], ["minutes", "minutos"], ["seconds", "segundos"]].map(([unit, label]) => make("span", {}, make("b", { "data-unit": unit }, "–"), label))),
      link && links[id] && make("a", { "data-t": "link", href: links[id], target: "_blank", rel: "noopener noreferrer" }, link),
      ...(id === "rsvp" ? rsvp(root, facts) : []),
      footer && make("p", { "data-t": "footer" }, footer))));
  }
  box.replaceChildren(root);
  unmount = mountScenes(root, scenes, facts);
  if (keep) scrollTo(0, from);
}

/* The panel changes the same answers as the form a client fills in. */
const { content } = data, full = samples.completo.content;
const set = (change) => (event) => { change(event.target); render(true); };
const row = (label, control) => form.append(make("label", {}, label, control));
const choose = (label, options, value, change) => row(label, make("select", { onchange: set((target) => change(target.value)) }, ...Object.entries(options).map(([key, text]) => make("option", { value: key, selected: key === value ? "" : null }, text))));
const write = (label, value, change, type = "text") => row(label, make("input", { type, value, onchange: set((target) => target.value && change(target.value)) }));
const toggle = (label, on, change) => row(label, make("input", { type: "checkbox", checked: on ? "" : null, onchange: set((target) => change(target.checked)) }));
const moment = (kind) => content.moments.find((candidate) => candidate.kind === kind);
row("Caso", make("select", { onchange: (event) => { location.search = `?caso=${event.target.value}`; } }, ...Object.keys(samples).map((key) => make("option", { value: key, selected: key === (query.get("caso") ?? "normal") ? "" : null }, key))));
write("Nombre", content.hero.protagonist, (value) => { content.hero.protagonist = value; });
write("Mensaje", content.narrative.opening?.paragraphs[0] ?? "", (value) => { content.narrative = { opening: { paragraphs: [value] } }; });
write("Hora de la fiesta", moment("reception").time, (value) => { moment("reception").time = value; }, "time");
write("Lugar", moment("reception").venue.name, (value) => { moment("reception").venue.name = value; });
choose("Regalos", { "": "Sin responder", none: "No mencionar", cash_envelopes: "Lluvia de sobres", other: "Regalos", transfer: "Transferencia", external_registry: "Mesa de regalos" }, content.details.gifts?.mode ?? "", (mode) => { content.details.gifts = mode ? { mode } : undefined; });
choose("Vestuario", { "": "Sin responder", formal: "Formal", semi_formal: "Semiformal", smart_casual: "Casual elegante", unspecified: "Libre" }, content.details.dressCode?.code ?? "", (code) => { content.details.dressCode = code ? { code } : undefined; });
write("Colores", content.details.reservedColors?.other ?? "", (other) => { content.details.reservedColors = { tokens: content.details.reservedColors?.tokens ?? [], other }; });
toggle("Sin colores", !content.details.reservedColors, (off) => { content.details.reservedColors = off ? undefined : full.details.reservedColors; });
toggle("Ceremonia", Boolean(moment("ceremony")), (on) => { content.moments = [...(on ? [full.moments[0]] : []), moment("reception")]; });
toggle("Bus", Boolean(content.transport), (on) => { content.transport = on ? full.transport : undefined; });
toggle("Indicaciones", Boolean(content.details.note), (on) => { content.details.note = on ? full.details.note : undefined; });
const photos = data.assets;
if (photos.length) toggle("Foto", true, (on) => { data.assets = on ? photos : []; });
if (query.get("panel") === "0") document.getElementById("datos").remove();
render();
