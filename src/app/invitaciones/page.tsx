import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFrame, WhatsAppLink } from "@/components/landing/SiteChrome";
import site from "@/components/landing/site.module.css";
import { availablePortfolioDemos, designCode, getPortfolioFamily, type PortfolioFamily } from "@/lib/portfolio/catalog";
import { artCrop } from "@/lib/portfolio/artCrop";
import { catalogEventCategories, catalogHref, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories, type CatalogEventType } from "@/lib/portfolio/catalogFilters";
import { madeToOrderDesigns } from "@/lib/portfolio/madeToOrder";
import { BASE_INVITATION, COLLECTION_BASE_PRICES } from "@/lib/commercial/pricing";
import { catalogCollections, catalogLine, catalogLines, motionPreview, type CatalogLine } from "@/lib/portfolio/collections";
import { formatAddonPrice } from "@/lib/commercial/addons";
import { configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { CatalogFilters } from "./CatalogFilters";
import { MotionPreview } from "./MotionPreview";
import styles from "./catalog.module.css";

const basePrice = formatAddonPrice(BASE_INVITATION.price);
const linePrice = (line: CatalogLine) => formatAddonPrice(line === "clasicas" ? BASE_INVITATION.price : COLLECTION_BASE_PRICES[line]);
const designsCount = (count: number) => `${count} ${count === 1 ? "diseño" : "diseños"}`;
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
function MotionDesign({ family, eventType, first }: DesignProps & { first: boolean }) {
  return (
    <article className={styles.motionDesign}>
      <a href={family.demoRoute} className={styles.screen}><MotionPreview {...motionPreview(family)} alt={family.alt} first={first} /></a>
      <h4>{family.name} <span>{designCode(family)}</span></h4>
      <p>{family.description}</p>
      <Actions family={family} eventType={eventType} />
    </article>
  );
}

function designsOf(eventType: CatalogEventType) {
  const designs = filterCatalogFamilies(availablePortfolioDemos, eventType), madeToOrder = madeToOrderDesigns.filter((design) => design.catalogEventType === eventType);
  return { designs, madeToOrder, total: designs.length + madeToOrder.length };
}

/** The celebration asked for or, coming from the signature of an invitation, the one of that invitation. */
function requestedEvent({ evento, utm_content: design }: ConfigurationQuery) {
  return parseCatalogEventType(evento) ?? (typeof design === "string" ? parseCatalogEventType(getPortfolioFamily(design)?.catalogEventType) : undefined);
}

export default async function PortfolioPage({ searchParams }: { searchParams?: Promise<ConfigurationQuery> } = {}) {
  const query = searchParams ? await searchParams : {};
  const categories = visibleCatalogCategories([...availablePortfolioDemos, ...madeToOrderDesigns]);
  const event = catalogEventCategories.find(({ id }) => id === (requestedEvent(query) ?? categories[0].id))!;
  const { designs, madeToOrder } = designsOf(event.id);

  // The second filter only helps where the celebration has more than one line.
  const available = catalogLines.filter(({ id }) => designs.some((family) => catalogLine(family) === id));
  const lines = available.length > 1 ? available : [];
  const line = lines.find(({ id }) => id === query.linea);
  const shown = designs.filter((family) => !line || catalogLine(family) === line.id);
  // What is made to order starts at the price of the classics, so it goes with them.
  const toOrder = !line || line.id === "clasicas" ? madeToOrder : [];
  const collections = catalogCollections.map(({ description, ...collection }) => ({ ...collection, description: (description as Partial<Record<CatalogEventType, string>>)[event.id], designs: shown.filter((family) => family.collection === collection.id) })).filter((collection) => collection.designs.length > 0);
  const classics = shown.filter((family) => !family.collection);
  const namesClassics = classics.length > 0 && designs.length > classics.length;

  return (
    <SiteFrame current="designs" closing={<>¿No encuentras la tuya? <em>Cuéntanos qué imaginas.</em></>}>
      <div className={`${site.container} ${styles.intro}`}>
        <h1>Elige <em>la tuya.</em></h1>
        <p>Le ponemos tus colores, tus fotos y tus textos.</p>
        <p role="status" className="sr-only">{event.label}{line && `, ${line.label}`}: {designsCount(shown.length + toOrder.length)}</p>
      </div>
      <CatalogFilters
        events={categories.map(({ id, label }) => ({ href: catalogHref(id), label, detail: String(designsOf(id).total), current: id === event.id }))}
        lines={lines.length === 0 ? [] : [
          { href: catalogHref(event.id), label: "Todas", current: !line },
          ...lines.map(({ id, label }) => ({ href: catalogHref(event.id, id), label, detail: `desde ${linePrice(id)}`, current: id === line?.id })),
        ]}
      />

      <section className={styles.results} aria-labelledby="celebracion">
        <h2 id="celebracion" className="sr-only">{event.label}</h2>
        {shown.length + toOrder.length === 0 && <p className={`${site.container} ${styles.empty}`}>Todavía no hay diseños disponibles para esta celebración. Puedes elegir otra arriba.</p>}
        {collections.map((collection) => (
          <section key={collection.id} className={styles.collection} data-alone={line ? "" : undefined} aria-labelledby={collection.id}>
            <div className={`${site.container} ${styles.collectionInner}`}>
              <div className={styles.collectionIntro}>
                <h3 id={collection.id}>{collection.lead} <em>{collection.accent}</em></h3>
                {collection.description && <p className={styles.collectionMoves}>{collection.description}</p>}
                <p>Desde <strong>{linePrice(collection.id)}</strong> COP.</p>
              </div>
              <div className={styles.collectionDesigns} data-single={collection.designs.length === 1 || undefined}>
                {collection.designs.map((family, index) => <MotionDesign key={family.slug} family={family} eventType={event.id} first={index === 0} />)}
              </div>
            </div>
          </section>
        ))}
        {classics.length + toOrder.length > 0 && <div className={`${site.container} ${styles.classics}`}>
          {namesClassics && <div className={styles.classicsIntro}>
            <h3>Diseños <em>clásicos</em></h3>
            <p>Desde <strong>{basePrice}</strong> COP.</p>
          </div>}
          {classics.length > 0 && <div className={styles.grid}>
            {classics.map((family, index) => <Design key={family.slug} family={family} eventType={event.id} first={index === 0 && collections.length === 0} Title={namesClassics ? "h4" : "h3"} />)}
          </div>}
          {toOrder.map((design) => (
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
        </div>}
      </section>
    </SiteFrame>
  );
}
