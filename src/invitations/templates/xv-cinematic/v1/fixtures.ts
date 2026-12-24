/** U2 review data only. No grants, publication document, client facts or RSVP service. */
export type StudyCover = { src: string; alt: string; width: number; height: number };
const cover: StudyCover = {
  src: "/experiments/xv-cinematic-v1/portrait.webp",
  alt: "Retrato editorial de una modelo; no representa una clienta de Novi",
  width: 1200, height: 1800,
};
export const cinematicFixture = {
  name: "Alma",
  startsAt: "2027-10-16T19:00:00-05:00",
  timeZone: "America/Bogota",
  cover,
  introduction: "Hay momentos que se sueñan despacio. Y otros que se viven para siempre. Hoy comienza un nuevo capítulo; me encantará compartirlo contigo.",
  hosts: "Con el cariño de mi familia",
  moments: [
    { title: "La ceremonia", startsAt: "2027-10-16T17:00:00-05:00", venue: "Capilla del Jardín", description: "Un instante para agradecer y comenzar.", address: "Espacio de muestra · ubicación por confirmar" },
    { title: "La celebración", startsAt: "2027-10-16T19:00:00-05:00", venue: "Casa de las Flores", description: "Una noche para encontrarnos y celebrar.", address: "Espacio de muestra · ubicación por confirmar" },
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
export type CinematicStudy = Omit<typeof cinematicFixture, "cover"> & { cover?: StudyCover | null };
