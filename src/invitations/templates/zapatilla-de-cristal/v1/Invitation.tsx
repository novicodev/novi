/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */
import { Suspense } from "react";
import { PhotoGallery } from "@/invitations/kit/gallery/PhotoGallery";
import { InvitationMusic } from "@/invitations/kit/music/InvitationMusic";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { mapLinks, readFacts, sceneOrder, type XvData } from "@/invitations/kit/scenes/facts";
import { WhatsAppReply } from "@/invitations/kit/scenes/WhatsAppReply";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { order, reply, sceneCopy } from "./copy";
import styles from "./Invitation.module.css";
import { LiveScenes } from "./LiveScenes";

const UNITS = [["days", "días"], ["hours", "horas"], ["minutes", "minutos"], ["seconds", "segundos"]] as const;

/** The readable invitation, complete without JavaScript. `LiveScenes` then brings its scenes to life. */
export default function Invitation({ data }: { data: XvData }) {
  const facts = readFacts(data), copy = sceneCopy(facts), links = mapLinks(facts);
  const photo = data.assets.find((asset) => asset.role === "hero");
  return <main className={styles.invitation} data-release="zapatilla-de-cristal@1">
    {sceneOrder(facts, order).map((id) => {
      const { title, link, footer, ...texts } = copy[id];
      return <section key={id} className={styles.scene} data-scene={id} aria-labelledby={title ? `zapatilla-de-cristal-${id}` : undefined}>
        <div className={styles.stage}>
          {id === "cover" && photo && <img data-photo="" src={photo.src} alt={photo.alt} style={{ objectPosition: facts.focus }} fetchPriority="high" />}
          {id === "cover" && <h1>{facts.name}</h1>}
          {title && <h2 data-t="title" id={`zapatilla-de-cristal-${id}`}>{title}</h2>}
          {Object.entries(texts).map(([key, text]) => text && <p key={key} data-t={key}>{text}</p>)}
          {id === "gallery" && <PhotoGallery photos={facts.gallery} />}
          {id === "countdown" && <div data-t="left">{UNITS.map(([unit, label]) => <span key={unit}><b data-unit={unit} suppressHydrationWarning>–</b>{label}</span>)}</div>}
          {link && links[id] && <a data-t="link" href={links[id]} target="_blank" rel="noopener noreferrer">{link}</a>}
          {id === "rsvp" && facts.whatsapp && <WhatsAppReply {...facts.whatsapp} eventName={facts.eventName} guest={facts.guest} copy={reply} show={2600} />}
          {id === "rsvp" && facts.rsvp === "novi" && <div data-t="novi">
            <noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript>
            <Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={facts.slug} className={styles.noviRsvp} scene={facts.noviScene} /></Suspense>
          </div>}
          {footer && <p data-t="footer">{footer}</p>}
        </div>
        {id === "rsvp" && <NoviSignature data={data} design="zapatilla-de-cristal" foot />}
      </section>;
    })}
    {facts.music && <InvitationMusic song={facts.music}><span className={styles.musicArt} /></InvitationMusic>}
    <LiveScenes facts={facts} />
  </main>;
}
