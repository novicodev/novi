import Link from "next/link";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { catalogEventCategories } from "@/lib/portfolio/catalogFilters";
import { madeToOrderDesigns } from "@/lib/portfolio/madeToOrder";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { COMMERCIAL_ADDONS, formatAddonPrice } from "@/lib/commercial/addons";
import { EventCarousel, type EventSlide } from "./EventCarousel";
import { SiteFrame } from "./SiteChrome";
import site from "./site.module.css";
import styles from "./commercialLanding.module.css";

const basePrice = formatAddonPrice(BASE_INVITATION.price);
const included = [
  "Información de tu evento", "Fecha y cuenta regresiva", "Ubicación de la celebración",
  "Código de vestimenta", "Foto principal y textos", "Confirmación por WhatsApp", "Enlace listo para compartir",
];
const faqs = [
  ["¿Cómo funciona el proceso?", "Elige un diseño, selecciona los extras que quieras y envía tu solicitud. Revisamos contigo el alcance, el precio y el pago o anticipo. Una vez confirmado y activado el pedido, recibes acceso para completar la información de tu evento. Con esos datos preparamos tu invitación."],
  ["¿Puedo ver la invitación antes de elegir?", "Sí. Cada diseño disponible tiene una demo completa que puedes abrir y recorrer. Las demos usan datos de ejemplo y pueden mostrar extras opcionales; revisa lo que incluye la base y elige los que quieras al configurar."],
  ["¿Puedo hacer cambios?", "Personalizamos los colores, datos, fotos y textos del diseño elegido para tu celebración. El alcance de otros ajustes, las rondas de revisión y los cambios posteriores a la entrega están por confirmar con Novi antes de realizar el pedido."],
  ["¿Qué incluye el precio base?", `Desde ${basePrice} COP tienes tu invitación con los datos del evento, fecha, cuenta regresiva, ubicación, código de vestimenta, foto principal, textos, confirmación por WhatsApp y enlace para compartir. Música, galería, sobre animado y gestión de invitados son extras opcionales.`],
  ["¿Cómo funciona la confirmación de asistencia?", "En la invitación base, tus invitados confirman directamente por WhatsApp. Si agregas gestión de invitados, las confirmaciones y los cupos se gestionan desde Novi en lugar del RSVP básico por WhatsApp."],
  ["¿Cuánto tarda en estar lista?", "El plazo de entrega está por confirmar para cada pedido. Incluye la fecha de tu evento en la solicitud para acordar con Novi la disponibilidad y el tiempo de preparación antes de continuar."],
  ["¿Cómo recibo mi invitación?", "Recibes un enlace a tu invitación digital lista para compartir. Puedes enviarlo a tus invitados por WhatsApp o por el canal que prefieras."],
];

/** One design per event first, so every event is seen early; then the rest, up to five. */
function eventSlides(): EventSlide[] {
  const designs = [...availablePortfolioDemos, ...madeToOrderDesigns];
  const firsts = catalogEventCategories.flatMap(({ id }) => designs.find((design) => design.catalogEventType === id) ?? []);
  return [...firsts, ...designs.filter((design) => !firsts.includes(design))].slice(0, 5).map((design) => {
    const event = catalogEventCategories.find(({ id }) => id === design.catalogEventType)!;
    return { image: design.thumbnail, alt: design.alt, event: event.short, linkLabel: event.linkLabel, href: `/invitaciones?evento=${event.id}` };
  });
}

export function CommercialLanding() {
  return (
    <SiteFrame closing={<>¿Ya sabes cuál? <em>Escríbenos el número.</em></>}>
      <section className={styles.hero} aria-labelledby="landing-title">
        <div className={styles.copy}>
          <h1 id="landing-title">Tu celebración{" "}<br />empieza con{" "}<br /><em>la invitación.</em></h1>
          <p>Invitaciones digitales con tus fotos y tus datos, listas para enviar por WhatsApp.</p>
        </div>
        <EventCarousel slides={eventSlides()} />
        <div className={styles.start}>
          <Link href="/invitaciones" className={site.button}>Ver todos los diseños</Link>
          <p>Desde <strong>{basePrice}</strong> COP</p>
        </div>
      </section>

      <section id="precios" className={`${site.container} ${styles.columns} ${styles.prices}`} aria-label="Precios">
        <div>
          <h2 id="includes-title">Todo lo esencial, incluido</h2>
          <p className={styles.price}>{basePrice} <span>COP</span></p>
          <ul>{included.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div>
          <h2 id="extras-title">Hazla más tuya</h2>
          <p className={styles.note}>Agrega solo lo que quieras. Precios en COP.</p>
          <ul>{COMMERCIAL_ADDONS.map((addon) => <li key={addon.id} className={styles.extra}>
            <div><h3>{addon.name}</h3><p>{addon.shortDescription}</p></div>
            <span>+{formatAddonPrice(addon.price)}</span>
          </li>)}</ul>
        </div>
      </section>

      <section id="preguntas" className={`${site.container} ${styles.columns} ${styles.faq}`} aria-labelledby="faq-title">
        <h2 id="faq-title">Preguntas frecuentes</h2>
        <div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </section>
    </SiteFrame>
  );
}
