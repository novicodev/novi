/** Parejas, lugares y fotos inventados. */

import { HERE } from "./comun.js";

const MAPA = "https://www.google.com/maps/search/?api=1&query=Medell%C3%ADn", foto = (name        , alt        ) => ({ src: `${HERE}muestra/${name}.webp`, alt });
const FOTOS = [foto("anillos", "Dos argollas junto a una rama de olivo"), foto("puesto", "Un puesto de la mesa con una rama de olivo"), foto("sobre", "Un sobre verde cerrado con lacre"), foto("velas", "Tres velas encendidas en candeleros dorados")];
const normal       = {
  name: "Elena y Tomás", weekday: "Sábado", day: 13, month: "noviembre", year: "2027", start: "2027-11-13T16:30:00-05:00",
  message: "Queremos celebrarlo con la gente que nos ha visto crecer, y tú eres parte de esa gente.", hosts: "Marta y Juan, Rosa y Pedro",
  story: "Nos conocimos en una parada de bus, un día que llovió toda la tarde. Tomás tenía paraguas y Elena no. Seis años después seguimos compartiendo el mismo paraguas, y ya casi no sirve.",
  figures: [{ id: "playa", text: "Palomino, donde nos conocimos" }, { id: "cafe", text: "El café de las seis, todos los días" }, { id: "perro", text: "Luna, que llegó antes que los muebles" }],
  ceremony: { type: "religious", name: "Capilla del Prado", address: "Calle de muestra 9, Medellín", map: MAPA, hour: "4:30\u00a0p.\u00a0m." },
  reception: { name: "Casa Alhelí", address: "Carrera de muestra 18, Medellín", map: MAPA, hour: "6:30\u00a0p.\u00a0m." },
  dress: { code: "formal", note: "Vestido largo y corbata" }, colors: { known: [{ name: "blanco", hex: "#fbfcfd" }, { name: "oliva", hex: "#7f8a45" }, { name: "dorado", hex: "#dfa23a" }], written: "" },
  gifts: { mode: "cash_envelopes", details: "", url: "" }, children: "adults_only", note: "Hay parqueadero en la entrada de la casa.",
  photo: "", gallery: FOTOS, music: `${HERE}muestra/vals.mp3`, phone: "", deadline: "23 de octubre", guest: "",
};
export const casos                       = {
  normal,
  foto: { ...normal, guest: "Querida tía Mónica", name: "Sara y Daniel", figures: [{ id: "montanas", text: "El primer viaje, y el frío que hizo" }, { id: "guitarra", text: "La canción que Daniel sí se sabe" }, { id: "bicicleta", text: "Los domingos de ciclovía" }], story: normal.story.replace("Tomás", "Daniel").replace("Elena", "Sara"), photo: `${HERE}muestra/anillos.webp`, gallery: [...FOTOS, ...FOTOS, FOTOS[0], FOTOS[1]], ceremony: { ...normal.ceremony , type: "civil", name: "Jardín Las Acacias" }, gifts: { mode: "external_registry", details: "", url: MAPA }, children: "welcome", colors: null },
  largo: {
    ...normal, guest: "Querida familia Echavarría de la Espriella", figures: [{ id: "gato", text: "Panela, la que de verdad manda en la casa" }, { id: "maleta", text: "Once mudanzas y siempre la misma maleta vieja" }, { id: "bicicleta", text: "La vuelta al embalse que nunca hemos terminado" }], name: "María Fernanda y Juan Sebastián", weekday: "Miércoles", day: 29, month: "septiembre", start: "2027-09-29T16:30:00-05:00",
    message: "Queremos celebrarlo con la gente que nos ha visto crecer, y tú eres parte de esa gente. Vamos a comer rico, a brindar sin afán y a bailar hasta que se apaguen las velas. Trae zapatos cómodos y muchas ganas de abrazar.",
    hosts: "María Cristina Restrepo y Juan Guillermo Betancur, Luz Marina Echavarría y Pedro Antonio Londoño",
    story: "Nos conocimos en una parada de bus, un día que llovió toda la tarde. Juan Sebastián tenía paraguas y María Fernanda no. Hablamos de música, de perros y de lo mal que manejan los buses cuando llueve. Se nos pasó la ruta dos veces y a la tercera decidimos caminar. Seis años después seguimos compartiendo el mismo paraguas, aunque ya casi no sirve, y una perra que se llama Panela. La propuesta fue en esa misma parada, claro, y claro que llovió. Ahora queremos que ustedes estén en el siguiente capítulo.",
    reception: { ...normal.reception, name: "Hacienda Los Almendros de la Montaña", address: "Kilómetro 14 de la vía de muestra, vereda El Mirador, entrada por el portón verde, Rionegro" },
    dress: { code: "smart_casual", note: "La finca tiene pasto y piedra: mejor tacón ancho o zapato plano, y una chaqueta para la noche." },
    colors: { known: [{ name: "blanco", hex: "#fbfcfd" }, { name: "dorado", hex: "#dfa23a" }, { name: "rosa", hex: "#f4759b" }, { name: "negro", hex: "#262833" }, { name: "rojo", hex: "#d3203b" }, { name: "azul", hex: "#2b78b8" }, { name: "vinotinto", hex: "#6f1029" }], written: "" },
    gifts: { mode: "cash_envelopes", details: "Habrá un cofre para los sobres a la entrada del salón, junto al libro de firmas. Si prefieren otra forma, escríbannos y con gusto les contamos.", url: "" },
    note: "La invitación es para dos personas. Habrá buses desde el parque principal a las 3:00 p. m. y regreso a la 1:00 a. m. Si alguien tiene una alergia o come distinto, cuéntennos antes del 10 de septiembre para avisar en la cocina.",
  },
  corto: { ...normal, name: "Luz & Leo", day: 7, month: "mayo", weekday: "Viernes", start: "2027-05-07T18:30:00-05:00", message: "", hosts: "", story: "", figures: [], ceremony: null, dress: null, colors: null, gifts: null, children: null, note: "", gallery: [], music: "", deadline: "" },
  junto: { ...normal, name: "Los Rivera Montoya", figures: [{ id: "gato", text: "Don Gato, el tercero de la familia" }, { id: "montanas", text: "El Cocuy, 2024" }], colors: { known: [], written: "Tonos tierra y estampados de flores grandes" }, gifts: { mode: "other", details: "Nos vamos a vivir lejos: si quieren regalarnos algo, que quepa en una maleta.", url: "" }, gallery: FOTOS.slice(0, 1) },
};
