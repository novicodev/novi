import type { PublishedInvitationData } from "../../src/invitations/runtime/types";

export function buildCatalinaRuntimeData(
  slug = "catalina-xv",
): PublishedInvitationData {
  return {
    release: { implementationKey: "catalina-xv", version: 1 },
    event: {
      slug,
      name: "XV años de Catalina Valencia Gutierrez",
      type: "xv",
      startsAt: "2026-10-03T19:00:00-05:00",
      timeZone: "America/Bogota",
      venue: {
        name: "La Gran Mansión Centro de Eventos",
        address: "Vía El Placer – Santa Elena, La Gran Mansion Centro de Eventos\nEl Cerrito, Valle del Cauca",
        directionsUrl: "https://maps.app.goo.gl/9iTSachUDapF7PwX8",
        mapEmbedUrl:
          "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d11971.458734019578!2d-76.2930661697745!3d3.687064612141188!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e39f9c883122fd1%3A0x7bcae18e29abb2fd!2sLa%20Mansion%2C%20El%20Cerrito%2C%20Valle%20del%20Cauca!5e0!3m2!1ses!2sco!4v1788403662557!5m2!1ses!2sco",
      },
    },
    content: {
      hero: {
        eyebrow: "Un cuento de hadas comienza",
        kicker: "Inspirada en la princesa Aurora",
        title: "XV",
        protagonist: "Catalina Valencia Gutierrez",
        venueLabel: "La Gran Mansión · Santa Elena",
      },
      invitation: {
        hostLabel: "Con el amor de mis padres",
        hosts: "Desiy Gutierrez & Eduardo Valencia",
        invitationLine: "te invitan a celebrar los quince años de",
        heading: "Quince años marcan el comienzo de un sueño.",
        paragraphs: [
          "Quince años marcan el comienzo de una nueva etapa, un sueño que se hace realidad y una noche que quedará guardada para siempre en mi corazón. Con inmensa alegría quiero compartir contigo este momento tan especial, rodeada del amor de mi familia, de mis amigos y de quienes han acompañado cada paso de mi camino.",
          "Hoy, con ilusión y gratitud, te invito a ser parte de esta celebración que he soñado con tanto cariño. Tu presencia hará que esta noche sea aún más inolvidable.",
        ],
        signature: "Catalina Valencia Gutierrez",
      },
      details: [
        {
          id: "dress-code",
          title: "Código de vestimenta",
          body: "Hombres: Formal — saco y corbata\nDamas: Traje de gala",
        },
        {
          id: "reserved-colors",
          title: "Colores reservados",
          body: "Champagne, dorado y toda la gama de rosados",
          colors: ["#e5c39a", "#c9a84c", "#d9a4b0", "#b87f8d", "#f7c6d0"],
        },
        {
          id: "gifts",
          title: "Mesa de regalos",
          body: "Lluvia de sobres\nTu presencia es el mejor regalo; si deseas obsequiar, será con mucho cariño.",
        },
      ],
      footer: {
        hashtag: "#Mis15Catalina05",
        message: "Con amor, Desiy & Eduardo",
      },
    },
    assets: [],
    capabilities: [
      "countdown",
      "guest-personalization",
      "music",
      "rsvp-whatsapp",
      "venue-map",
    ],
    rsvp: {
      channel: "whatsapp",
      phone: "573154383873",
      message: "Confirmo mi asistencia a los XV años de Catalina Valencia Gutierrez. ¡Gracias por la invitación!",
      deadline: "2026-09-15T23:59:59-05:00",
    },
    music: {
      src: "/runtime/catalina-xv/v1/once-upon-a-dream.mp3",
      title: "Once Upon a Dream",
      artist: "Canción de la noche",
    },
  };
}
