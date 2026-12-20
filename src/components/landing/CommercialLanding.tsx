import { PrivacyPreferences } from "@/lib/analytics/AdvertisingConsent";
import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { COMMERCIAL_ADDONS, formatAddonPrice } from "@/lib/commercial/addons";
import { buildContactWhatsAppUrl } from "@/lib/commercial/requestHandoff";
import { designCode } from "@/lib/portfolio/catalog";
import styles from "./commercialLanding.module.css";

const basePrice = formatAddonPrice(BASE_INVITATION.price);
const featured = availablePortfolioDemos.slice(0, 3);
const showcase = featured[0];
const whatsappUrl = buildContactWhatsAppUrl(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
const steps = [
  ["Elige", "Encuentra tu diseño entre las demos del catálogo."],
  ["Personaliza", "Elige extras y envía la solicitud. Tras confirmar el pedido, completa tus datos, fotos y textos."],
  ["Comparte", "Recibe el enlace listo para compartir con tus invitados."],
];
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

/** Product-led landing. Live preview uses the existing public demo, loaded lazily. */
export function CommercialLanding() {
  return (
    <div className={`landing ${styles.home}`}>
      <a className={styles.skip} href="#contenido">Saltar al contenido</a>
      <header className={styles.header}>
        <Link href="/" aria-label="Novi, inicio"><Wordmark /></Link>
        <nav aria-label="Navegación principal" className={styles.nav}>
          <Link href="/invitaciones">Diseños</Link><a href="#como-funciona">Cómo funciona</a><a href="#preguntas">FAQ</a>{whatsappUrl && <a href={whatsappUrl} className={styles.navContact} target="_blank" rel="noopener noreferrer">WhatsApp<span className="sr-only"> (abre en otra pestaña)</span></a>}
        </nav>
      </header>
      <main id="contenido">
        <section className={`${styles.container} ${styles.hero}`} aria-labelledby="landing-title">
          <div className={styles.heroCopy}>
            <h1 id="landing-title">Invitaciones digitales<br /><em>que se sienten tuyas.</em></h1>
            <p className={styles.intro}>Elige un diseño, personalízalo con los detalles de tu celebración y compártelo con tus invitados.</p>
            <p className={styles.price}>Desde {basePrice} <span>COP</span></p>
            <div className={styles.actions}>
              <Link href="/invitaciones" className={styles.button}>Ver diseños <span aria-hidden="true">↗</span></Link>
              {showcase && <a href={showcase.demoRoute} className={styles.textLink}>Ver una invitación ↗</a>}
            </div>
          </div>
          {showcase && <div className={styles.heroStage}>
            {featured.slice(1).map((design, index) => <div key={design.slug} className={index === 0 ? styles.backLeft : styles.backRight} aria-hidden="true">
              <Image src={design.thumbnail} alt="" fill sizes="180px" className={styles.cover} />
            </div>)}
            <a href={showcase.demoRoute} className={styles.heroDevice} aria-label={`Ver invitación ${showcase.name}`}>
              <div className={styles.browserBar}><span aria-hidden="true">↗</span> Tu invitación, en un enlace</div>
              <div className={styles.heroScreen}><Image src={showcase.thumbnail} alt={showcase.alt} fill sizes="(max-width: 760px) 240px, 280px" preload className={styles.cover} /></div>
              <div className={styles.deviceAction}>Abrir invitación <span aria-hidden="true">↗</span></div>
            </a>
            <p className={styles.stageCaption}>Diseños reales. Tu historia en cada detalle.</p>
          </div>}
        </section>

        <section className={styles.catalogSurface} aria-labelledby="designs-title">
          <div className={styles.container}>
            <div className={styles.sectionHeading}><h2 id="designs-title">Así puede empezar{" "}<br />tu celebración.</h2><p>Encuentra el diseño que va contigo.</p></div>
            <div className={styles.designs} tabIndex={0} role="region" aria-label="Diseños destacados; desliza para explorar">
              {featured.map((design) => <article key={design.slug}>
                <a href={design.demoRoute} className={styles.designImage} aria-label={`Ver diseño ${design.name}`}><Image src={design.thumbnail} alt={design.alt} fill sizes="(max-width: 760px) 260px, 400px" className={styles.cover} /></a>
                <div className={styles.designCaption}><h3><span className={styles.designNumber}>{designCode(design)}</span> {design.name}</h3><Link href={design.familyRoute} className={styles.textLink}>Ver diseño<span className="sr-only">: {design.name}</span> ↗</Link></div>
              </article>)}
            </div>
            <div className={styles.catalogFoot}><p>Abre las demos y explora antes de elegir.</p><Link href="/invitaciones" className={styles.textLink}>Ver todos los diseños ↗</Link></div>
          </div>
        </section>

        <section id="como-funciona" className={`${styles.container} ${styles.process}`} aria-labelledby="steps-title">
          <h2 id="steps-title">De elegir a compartir.</h2>
          <ol className={styles.steps}>{steps.map(([title, body], index) => <li key={title}><span className={styles.number} aria-hidden="true">0{index + 1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
        </section>

        <section className={styles.includesSurface} aria-labelledby="includes-title"><div className={`${styles.container} ${styles.includes}`}>
          <div><h2 id="includes-title">Todo lo esencial{" "}<br />incluido.</h2><p className={styles.price}>Desde {basePrice} <span>COP</span></p><p>Tu diseño, los detalles de tu evento{" "}<br />y un enlace listo para compartir.</p></div>
          <ul>{included.map((item) => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul>
        </div></section>

        <section className={styles.extrasSurface} aria-labelledby="extras-title"><div className={`${styles.container} ${styles.extrasLayout}`}>
          <div><h2 id="extras-title">Hazla más tuya.</h2><p>Empieza con lo esencial.{" "}<br />Agrega solo lo que quieras.</p></div>
          <div className={styles.extras}>{COMMERCIAL_ADDONS.map((addon) => <article key={addon.id}><div><h3>{addon.name}</h3><p>{addon.shortDescription}</p></div><span className={styles.extraPrice}>+{formatAddonPrice(addon.price)} <small>COP</small></span></article>)}
            <p className={styles.note}>Elige los extras al configurar. Confirmamos el alcance y el total al revisar tu solicitud.</p>
          </div>
        </div></section>

        {showcase && <section className={styles.dark} aria-labelledby="product-title"><div className={`${styles.container} ${styles.product}`}>
          <div className={styles.productCopy}><p className={styles.kicker}>Una página para tu celebración</p><h2 id="product-title">Así la reciben{" "}<br />tus invitados.</h2><p>Abren el enlace en su navegador. Recorren tu invitación, consultan los detalles y encuentran cómo confirmar.</p><p className={styles.tryIt}>Pruébala aquí: toca «Abrir invitación» y desliza dentro de la pantalla.</p><a href={showcase.demoRoute} className={styles.button}>Ver invitación completa ↗</a><p className={styles.note}>Demo con datos de ejemplo. Puede mostrar extras opcionales.</p></div>
          <div className={styles.liveDevice}><div className={styles.browserBar}><span aria-hidden="true">↗</span> invitanovi.com <span>Demo</span></div>
            <iframe src={showcase.demoRoute} title={`Demo interactiva de ${showcase.name}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" />
            <a href={showcase.demoRoute} className={styles.deviceAction}>Abrir en pantalla completa ↗</a>
          </div>
        </div></section>}

        <section className={`${styles.container} ${styles.rsvpSection}`} aria-labelledby="rsvp-title"><h2 id="rsvp-title">¿Quieres saber{" "}<br />quién viene?</h2><div className={styles.rsvp}>
          <article><span className={styles.optionLabel}>Incluido</span><h3>Confirmación por WhatsApp</h3><p>Recibe la respuesta directamente de tu invitado por WhatsApp.</p></article>
          <article><span className={styles.optionLabel}>Opcional</span><h3>Gestión de invitados</h3><p>Controla invitados, cupos y confirmaciones desde Novi.</p><p className={styles.note}>Sustituye la confirmación básica por WhatsApp.</p></article>
        </div></section>

        <section id="preguntas" className={styles.faqSurface} aria-labelledby="faq-title"><div className={`${styles.container} ${styles.faq}`}><h2 id="faq-title">Preguntas{" "}<br />frecuentes.</h2><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></div></section>
        <section className={`${styles.dark} ${styles.closing}`} aria-labelledby="closing-title"><div className={styles.container}><h2 id="closing-title">Encuentra el diseño<br /><em>que se sienta tuyo.</em></h2><div className={styles.closingActions}><Link href="/invitaciones" className={styles.button}>Ver diseños ↗</Link>{whatsappUrl && <a href={whatsappUrl} className={styles.textLink} target="_blank" rel="noopener noreferrer">¿Dudas? Escríbenos por WhatsApp ↗<span className="sr-only"> (abre en otra pestaña)</span></a>}</div></div></section>
      </main>
      <footer className={`${styles.container} ${styles.footer}`}><Wordmark /><p>Invitaciones digitales · Colombia</p><span>La marca permanece, los eventos cambian.</span><Link href="/privacidad" className={styles.textLink}>Privacidad</Link><PrivacyPreferences /></footer>
    </div>
  );
}
