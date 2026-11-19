/** U2 review data only. No grants, publication document, client facts or RSVP service. */
export const cinematicFixture = {
  name: "Alma",
  startsAt: "2027-10-16T19:00:00-05:00",
  date: { day: "16", month: "octubre", year: "2027", weekday: "Sábado" },
  introduction: "Hay momentos que se sueñan despacio. Y otros que se viven para siempre. Hoy comienza un nuevo capítulo; me encantará compartirlo contigo.",
  hosts: "Con el cariño de mi familia",
  moments: [
    { title: "La ceremonia", time: "17:00", venue: "Capilla del Jardín", description: "Un instante para agradecer y comenzar.", address: "Espacio de muestra · ubicación por confirmar" },
    { title: "La celebración", time: "19:00", venue: "Casa de las Flores", description: "Una noche para encontrarnos y celebrar.", address: "Espacio de muestra · ubicación por confirmar" },
  ],
  dress: "Elegante",
  dressNote: "Una noche especial merece tu estilo. El rosa está reservado para la protagonista.",
  gifts: "Tu presencia es el mejor regalo",
  giftNote: "Si deseas tener un detalle, la lluvia de sobres será bienvenida.",
  gallery: [
    { src: "/experiments/xv-cinematic-v1/iris.webp", alt: "Fotografía de muestra: iris rosado sobre papel claro", caption: "La delicadeza de comenzar", width: 1600, height: 2000 },
    { src: "/experiments/xv-cinematic-v1/portrait.webp", alt: "Retrato editorial de una modelo; no representa una clienta de Novi", caption: "Una mirada al mañana", width: 1200, height: 1800 },
    { src: "/experiments/xv-cinematic-v1/botanical.webp", alt: "Fotografía botánica de muestra", caption: "Lo que está por florecer", width: 1000, height: 1500 },
  ],
};
export type CinematicStudy = typeof cinematicFixture;
