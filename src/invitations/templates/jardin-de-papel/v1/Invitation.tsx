/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */
import { Suspense } from "react";
import { PhotoGallery } from "@/invitations/kit/gallery/PhotoGallery";
import { InvitationMusic } from "@/invitations/kit/music/InvitationMusic";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { mapLinks, readFacts, sceneOrder, type XvData } from "@/invitations/kit/scenes/facts";
import { WhatsAppReply } from "@/invitations/kit/scenes/WhatsAppReply";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { DRAWN, order, reply, sceneCopy } from "./copy";
import styles from "./Invitation.module.css";
import { LiveScenes } from "./LiveScenes";
import { MusicArt } from "./MusicArt";
import { restOf } from "./paper/stops";

const UNITS = [["days", "días"], ["hours", "horas"], ["minutes", "minutos"], ["seconds", "segundos"]] as const;

/** The readable invitation, complete without JavaScript. `LiveScenes` then brings its scenes to life. */
export default function Invitation({ data }: { data: XvData }) {
  const facts = readFacts(data), copy = sceneCopy(facts), links = mapLinks(facts);
  const photo = data.assets.find((asset) => asset.role === "hero");
  return <main className={styles.invitation} data-release="jardin-de-papel@1">
    {sceneOrder(facts, order).map((id) => {
      const { title, link, footer, ...texts } = copy[id], spoken = (key: string) => (DRAWN[id]?.includes(key) ? "" : undefined);
      return <section key={id} className={styles.scene} data-scene={id} data-rest={restOf(id)} aria-labelledby={title ? `jardin-de-papel-${id}` : undefined}>
        <div className={styles.stage}>
          {id === "cover" && photo && <img data-photo="" src={photo.src} alt={photo.alt} style={{ objectPosition: facts.focus }} fetchPriority="high" />}
          {id === "cover" && <h1 data-t="name">{facts.name}</h1>}
          {title && <h2 data-t="title" data-spoken={spoken("title")} id={`jardin-de-papel-${id}`}>{title}</h2>}
          {Object.entries(texts).map(([key, text]) => text && <p key={key} data-t={key} data-spoken={spoken(key)}>{text}</p>)}
          {id === "gallery" && <PhotoGallery photos={facts.gallery} />}
          {id === "countdown" && <div data-t="left" data-spoken={spoken("left")}>{UNITS.map(([unit, label]) => <span key={unit}><b data-unit={unit} suppressHydrationWarning>–</b>{label}</span>)}</div>}
          {link && links[id] && <a data-t="link" href={links[id]} target="_blank" rel="noopener noreferrer">{link}</a>}
          {id === "rsvp" && facts.whatsapp && <WhatsAppReply {...facts.whatsapp} eventName={facts.eventName} guest={facts.guest} copy={reply} />}
          {id === "rsvp" && facts.rsvp === "novi" && <div data-t="novi">
            <noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript>
            <Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={facts.slug} className={styles.noviRsvp} scene={facts.noviScene} /></Suspense>
          </div>}
          {footer && <p data-t="footer">{footer}</p>}
        </div>
        {id === "rsvp" && <NoviSignature data={data} design="jardin-de-papel" foot />}
      </section>;
    })}
    {facts.music && <InvitationMusic song={facts.music}><MusicArt /></InvitationMusic>}
    <LiveScenes facts={facts} portrait={Boolean(photo)} />
  </main>;
}
