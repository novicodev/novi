import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFrame, WhatsAppLink } from "@/components/landing/SiteChrome";
import site from "@/components/landing/site.module.css";
import { availablePortfolioDemos, designCode, type PortfolioFamily } from "@/lib/portfolio/catalog";
import { artCrop } from "@/lib/portfolio/artCrop";
import { catalogEventCategories, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories, type CatalogEventType } from "@/lib/portfolio/catalogFilters";
import { madeToOrderDesigns } from "@/lib/portfolio/madeToOrder";
import { BASE_INVITATION, COLLECTION_BASE_PRICES } from "@/lib/commercial/pricing";
import { catalogCollections, motionPreview } from "@/lib/portfolio/collections";
import { formatAddonPrice } from "@/lib/commercial/addons";
import { configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { MotionPreview } from "./MotionPreview";
import styles from "./catalog.module.css";

const basePrice = formatAddonPrice(BASE_INVITATION.price);
const title = "Diseños de invitación — Novi";
const description = "Explora demos de invitaciones digitales Novi y elige un diseño para tu evento.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, locale: "es_CO", type: "website", images: ["/brand/og.png"] },
};

type DesignProps = { family: PortfolioFamily; eventType: CatalogEventType };

function Actions({ family, eventType }: DesignProps) {
  const requestEvent = family.requestEventTypes.includes(eventType) ? eventType : undefined;
  return (
    <div className={styles.actions}>
      <a href={family.demoRoute} className={site.textLink}>Ver demo<span className="sr-only">: {family.name}</span></a>
      {family.requestEnabled !== false && <Link href={`/invitaciones/${family.slug}/configurar?${configurationParams(family.primaryVariant, [], requestEvent)}`} className={site.textLink}>Pedir<span className="sr-only">: {family.name}</span></Link>}
    </div>
  );
}

function Design({ family, eventType, first, Title }: DesignProps & { first: boolean; Title: "h3" | "h4" }) {
  return (
    <article className={styles.design}>
      <a href={family.demoRoute} className={styles.arch}>
        <Image src={family.thumbnail} alt={family.alt} fill sizes="(max-width: 760px) 50vw, 342px" preload={first} style={artCrop(family.thumbnail)} />
      </a>
      <Title>{designCode(family)}</Title>
      <p>{family.name}</p>
      <Actions family={family} eventType={eventType} />
    </article>
  );
}

/** A design of a collection: its whole cover, moving, with its name first. */
function MotionDesign({ family, eventType }: DesignProps) {
  return (
    <article className={styles.motionDesign}>
      <a href={family.demoRoute} className={styles.screen}><MotionPreview {...motionPreview(family)} alt={family.alt} /></a>
      <h4>{family.name} <span>{designCode(family)}</span></h4>
      <p>{family.description}</p>
      <Actions family={family} eventType={eventType} />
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
  })).map(({ designs, ...group }) => ({
    ...group,
    collections: catalogCollections.map(({ description, ...collection }) => ({ ...collection, description: (description as Partial<Record<CatalogEventType, string>>)[group.id], designs: designs.filter((family) => family.collection === collection.id) })).filter((collection) => collection.designs.length > 0),
    classics: designs.filter((family) => !family.collection),
    total: designs.length + group.madeToOrder.length,
  }));
  const count = groups.reduce((sum, { total }) => sum + total, 0);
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

      <div className={styles.groups}>
        {groups.length === 0 && <p className={site.container}>Todavía no hay diseños disponibles para esta celebración. Puedes explorar todos los diseños.</p>}
        {groups.map(({ id, label, collections, classics, madeToOrder }) => (
          <section key={id} aria-labelledby={`evento-${id}`}>
            <h2 id={`evento-${id}`} className={selected ? "sr-only" : site.container}>{label}</h2>
            {collections.map((collection) => (
              <section key={collection.id} className={styles.collection} aria-labelledby={`${collection.id}-${id}`}>
                <div className={`${site.container} ${styles.collectionInner}`}>
                  <div className={styles.collectionIntro}>
                    <h3 id={`${collection.id}-${id}`}>{collection.lead} <em>{collection.accent}</em></h3>
                    {collection.description && <p>{collection.description}</p>}
                    <p>Desde <strong>{formatAddonPrice(COLLECTION_BASE_PRICES[collection.id])}</strong> COP.</p>
                  </div>
                  <div className={styles.collectionDesigns} data-single={collection.designs.length === 1 || undefined}>
                    {collection.designs.map((family) => <MotionDesign key={family.slug} family={family} eventType={id} />)}
                  </div>
                </div>
              </section>
            ))}
            {(classics.length > 0 || madeToOrder.length > 0) && <div className={site.container}>
              {collections.length > 0 && classics.length > 0 && <div className={styles.classicsIntro}>
                <h3>Diseños <em>clásicos</em></h3>
                <p>Desde <strong>{basePrice}</strong> COP.</p>
              </div>}
              {classics.length > 0 && <div className={styles.grid}>
                {classics.map((family, index) => <Design key={family.slug} family={family} eventType={id} first={index === 0 && collections.length === 0} Title={collections.length ? "h4" : "h3"} />)}
              </div>}
              {madeToOrder.map((design) => (
                <article key={design.number} className={`${styles.wide} ${collections.length > 0 && classics.length === 0 ? styles.afterCollection : ""}`.trim()}>
                  <div className={styles.wideArch}><div className={styles.arch}><Image src={design.thumbnail} alt={design.alt} fill sizes="(max-width: 760px) 60vw, 342px" style={artCrop(design.thumbnail)} /></div></div>
                  <div className={styles.wideCopy}>
                    <h3>{designCode(design)}</h3>
                    <p>{design.description}</p>
                    <p>Desde <strong>{basePrice}</strong> COP.</p>
                    <WhatsAppLink className={site.button} message={design.whatsappMessage}>Pedir la mía por WhatsApp</WhatsAppLink>
                  </div>
                </article>
              ))}
            </div>}
          </section>
        ))}
      </div>
    </SiteFrame>
  );
}
