import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFrame, WhatsAppLink } from "@/components/landing/SiteChrome";
import site from "@/components/landing/site.module.css";
import { availablePortfolioDemos, designCode, type PortfolioFamily } from "@/lib/portfolio/catalog";
import { artCrop } from "@/lib/portfolio/artCrop";
import { catalogEventCategories, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories, type CatalogEventType } from "@/lib/portfolio/catalogFilters";
import { madeToOrderDesigns } from "@/lib/portfolio/madeToOrder";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { formatAddonPrice } from "@/lib/commercial/addons";
import { configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";
import styles from "./catalog.module.css";

const basePrice = formatAddonPrice(BASE_INVITATION.price);
const title = "Diseños de invitación — Novi";
const description = "Explora demos de invitaciones digitales Novi y elige un diseño para tu evento.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, locale: "es_CO", type: "website", images: ["/brand/og.png"] },
};

function Design({ family, eventType, first }: { family: PortfolioFamily; eventType: CatalogEventType; first: boolean }) {
  const requestEvent = family.requestEventTypes.includes(eventType) ? eventType : undefined;
  return (
    <article className={styles.design}>
      <a href={family.demoRoute} className={styles.arch}>
        <Image src={family.thumbnail} alt={family.alt} fill sizes="(max-width: 760px) 50vw, 342px" preload={first} style={artCrop(family.thumbnail)} />
      </a>
      <h3>{designCode(family)}</h3>
      <p>{family.name}</p>
      <div className={styles.actions}>
        <a href={family.demoRoute} className={site.textLink}>Ver demo<span className="sr-only">: {family.name}</span></a>
        {family.requestEnabled !== false && <Link href={`/invitaciones/${family.slug}/configurar?${configurationParams(family.primaryVariant, [], requestEvent)}`} className={site.textLink}>Pedir<span className="sr-only">: {family.name}</span></Link>}
      </div>
    </article>
  );
}

export default async function PortfolioPage({ searchParams }: { searchParams?: Promise<ConfigurationQuery> } = {}) {
  const query = searchParams ? await searchParams : {};
  const selected = parseCatalogEventType(query.evento);
  const categories = visibleCatalogCategories([...availablePortfolioDemos, ...madeToOrderDesigns]);
  const groups = categories.filter(({ id }) => !selected || id === selected).map((category) => ({
    ...category,
    designs: filterCatalogFamilies(availablePortfolioDemos, category.id),
    madeToOrder: madeToOrderDesigns.filter((design) => design.catalogEventType === category.id),
  }));
  const count = groups.reduce((total, { designs, madeToOrder }) => total + designs.length + madeToOrder.length, 0);
  const selectedLabel = catalogEventCategories.find(({ id }) => id === selected)?.label ?? "Todos";

  return (
    <SiteFrame current="designs" closing={<>¿No encuentras la tuya? <em>Cuéntanos qué imaginas.</em></>}>
      <div className={`${site.container} ${styles.intro}`}>
        <h1>Elige <em>la tuya.</em></h1>
        <p>Cambiamos los colores, los datos, las fotos y los textos por los de tu celebración. Desde <strong>{basePrice}</strong> COP.</p>
        <nav aria-label="Filtrar por celebración" className={styles.tabs}>
          {[{ id: undefined, label: "Todos" }, ...categories].map(({ id, label }) => (
            <Link key={id ?? "all"} href={id ? `/invitaciones?evento=${id}` : "/invitaciones"} aria-current={selected === id ? "page" : undefined} scroll={false}>{label}</Link>
          ))}
        </nav>
        <p role="status" className="sr-only">{selectedLabel}: {count} {count === 1 ? "diseño" : "diseños"}</p>
      </div>

      <div className={`${site.container} ${styles.groups}`}>
        {groups.length === 0 && <p>Todavía no hay diseños disponibles para esta celebración. Puedes explorar todos los diseños.</p>}
        {groups.map(({ id, label, designs, madeToOrder }) => (
          <section key={id} aria-labelledby={`evento-${id}`}>
            <h2 id={`evento-${id}`} className={selected ? "sr-only" : undefined}>{label}</h2>
            {designs.length > 0 && <div className={styles.grid}>
              {designs.map((family, index) => <Design key={family.slug} family={family} eventType={id} first={index === 0} />)}
            </div>}
            {madeToOrder.map((design) => (
              <article key={design.number} className={styles.wide}>
                <div className={styles.wideArch}><div className={styles.arch}><Image src={design.thumbnail} alt={design.alt} fill sizes="(max-width: 760px) 60vw, 342px" style={artCrop(design.thumbnail)} /></div></div>
                <div className={styles.wideCopy}>
                  <h3>{designCode(design)}</h3>
                  <p>{design.description}</p>
                  <p>Desde <strong>{basePrice}</strong> COP.</p>
                  <WhatsAppLink className={site.button} message={design.whatsappMessage}>Pedir la mía por WhatsApp</WhatsAppLink>
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>
    </SiteFrame>
  );
}
