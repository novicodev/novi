/**
 * Lo que una boda puede decir. Son las respuestas del formulario de bodas, ya
 * leídas: lo que no se respondió llega vacío o en null, nunca con un relleno.
 */


export const FIGURA = { perro: "Perro", gato: "Gato", cafe: "Café", playa: "Playa", montanas: "Montañas", guitarra: "Guitarra", bicicleta: "Bicicleta", maleta: "Maleta", libro: "Libros", cine: "Cine", avion: "Avión", balon: "Fútbol", cocina: "Cocina", camara: "Fotografía", moto: "Moto", musica: "Música" }         ;













                                                                                      


export const ORDEN = ["cover", "message", "story", "figures", "gallery", "date", "ceremony", "reception", "dress", "gifts", "note", "rsvp"]         ;


export const secciones = (b      )       => ORDEN.filter((id) => ({ cover: true, message: b.message || b.hosts || b.photo, story: b.story, figures: b.figures.length, date: true, ceremony: b.ceremony, reception: true, gallery: b.gallery.length, dress: b.dress || b.colors, gifts: b.gifts, note: b.note || b.children, rsvp: true })[id]);

/** Un nombre en cada renglón. */
export const titulo = (name        ) => name.replace(/\s+(y|e|&|\+)\s+/i, "\n$1 ");
const VESTUARIO = { formal: "Formal", semi_formal: "Semiformal", smart_casual: "Casual elegante", unspecified: "" };
const lista = (names          ) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${/^h?i(?!e)/i.test(names.at(-1) ) ? "e" : "y"} ${names.at(-1)}`;
const mayuscula = (text        ) => text.charAt(0).toUpperCase() + text.slice(1);

/** «1:00 a. m.» no se parte entre dos renglones. */
const junta = (t        ) => t.replace(/(\d) ([ap])\. ?m\./g, "$1\u00a0$2.\u00a0m.");

/** Lo que dice cada hoja. Un texto vacío no se muestra. */
export function textos(b      )                                     {
  const lugar = (p              ) => ({ hour: p?.hour ?? "", place: p?.name ?? "", address: p?.address ?? "", map: p?.map ? "Cómo llegar" : "" });
  const sobres = b.gifts?.mode === "cash_envelopes", registro = b.gifts?.mode === "external_registry" || b.gifts?.mode === "novi_registry";
  return {
    cover: { guest: b.guest, kicker: "Nos casamos", when: `${b.weekday} ${b.day} de ${b.month} de ${b.year}` },
    message: { message: b.message, hosts: b.hosts && `Invitan\n${b.hosts.replaceAll(" y ", "\u00a0y\u00a0")}` },
    story: { title: "Nuestra historia", story: b.story },
    figures: { title: b.story ? "" : "Nuestra historia", ...Object.fromEntries(b.figures.map(({ text }, i) => [`figure${i}`, text])) },
    date: { weekday: b.weekday, day: String(b.day), month: `${b.month} de ${b.year}` },
    ceremony: { title: b.ceremony?.type === "civil" ? "Ceremonia civil" : "Ceremonia", ...lugar(b.ceremony) },
    reception: { title: "Recepción", ...lugar(b.reception) },
    gallery: { title: "Nosotros" },
    dress: {
      title: "Vestuario", code: b.dress ? VESTUARIO[b.dress.code] : "", note: b.dress?.note ?? "",
      colors: b.colors ? "Estos colores están reservados" : "", written: b.colors?.written ?? "",
      ...Object.fromEntries((b.colors?.known ?? []).map(({ name }, i) => [`color${i}`, mayuscula(name)])),
    },
    gifts: {
      title: sobres ? "Lluvia de sobres" : registro ? "Lista de regalos" : "Regalos",
      details: b.gifts?.details || (sobres ? "Si quieres darnos un regalo, puede ser en un sobre." : registro ? "Si quieres darnos un regalo, esta es nuestra lista." : ""),
      link: registro && b.gifts?.url ? "Ver la lista" : "",
    },
    note: { title: "Para tener en cuenta", children: b.children === "welcome" ? "Los niños también están invitados." : b.children === "adults_only" ? "Esta vez celebramos sin niños. Gracias por entenderlo." : "", note: junta(b.note) },
    rsvp: { title: "¿Nos acompañas?", deadline: b.deadline && `Confírmanos antes del ${b.deadline}`, status: "Escribe tu nombre", field: "", yes: "Sí, ahí estaré", no: "No podré ir", thanks: "Te esperamos", see: `el ${b.day} de ${b.month}` },
  };
}
export const resumenColores = (b      ) => b.colors ? lista(b.colors.known.map(({ name }) => name)) : "";

/** "4:30 p. m." → 16.5 */
export const horaDe = (texto        ) => { const m = texto.match(/(\d{1,2}):(\d{2})/); if (!m) return 17; const h = Number(m[1]) % 12 + (/p/i.test(texto) ? 12 : 0); return h + Number(m[2]) / 60; };
