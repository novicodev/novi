/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */
import { Suspense } from "react";
import { PhotoGallery } from "@/invitations/kit/gallery/PhotoGallery";
import { InvitationMusic } from "@/invitations/kit/music/InvitationMusic";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { readWeddingFacts, weddingLinks, weddingOrder, type WeddingData } from "@/invitations/kit/scenes/wedding";
import { WhatsAppReply } from "@/invitations/kit/scenes/WhatsAppReply";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { DRAWN, ENDING, endingCopy, order, reply, sceneCopy } from "./copy";
import styles from "./Invitation.module.css";
import { LiveScenes } from "./LiveScenes";
import { MusicArt } from "./MusicArt";
import { restOf } from "./rest";

const UNITS = [["days", "días"], ["hours", "horas"], ["minutes", "minutos"], ["seconds", "segundos"]] as const;

/** The readable invitation, complete without JavaScript. `LiveScenes` then turns its sections into sheets of paper. */
export default function Invitation({ data }: { data: WeddingData }) {
  const facts = readWeddingFacts(data), copy = sceneCopy(facts), links = weddingLinks(facts);
  const closing = Object.entries(endingCopy(facts)).map(([key, text]) => <p key={key} data-t={key} data-ending="" aria-hidden="true">{text}</p>);
  const photo = data.assets.find((asset) => asset.role === "hero");
  return <main className={styles.invitation} data-release="olivo@1">
    {weddingOrder(facts, order).map((id) => {
      const { title, link, ...texts } = copy[id], spoken = (key: string) => (DRAWN[id]?.includes(key) ? "" : undefined);
      // `data-rest`: how far down each sheet has said everything, before the next one covers it.
      return <section key={id} className={styles.scene} data-scene={id} data-rest={restOf(id, facts)} aria-labelledby={title ? `olivo-${id}` : undefined}>
        <div className={styles.stage}>
          {id === "cover" && <h1 data-spoken={spoken("name")}>{facts.name}</h1>}
          {id === "message" && photo && <img data-photo="" src={photo.src} alt={photo.alt} fetchPriority="high" />}
          {title && <h2 data-t="title" id={`olivo-${id}`}>{title}</h2>}
          {Object.entries(texts).map(([key, text]) => text && <p key={key} data-t={key} data-spoken={spoken(key)}>{text}</p>)}
          {id === "date" && facts.countdown && <div data-t="left" data-spoken={spoken("left")}>{UNITS.map(([unit, label]) => <span key={unit}><b data-unit={unit} suppressHydrationWarning>–</b>{label}</span>)}</div>}
          {id === "gallery" && <PhotoGallery photos={facts.gallery} />}
          {link && links[id] && <a data-t="link" href={links[id]} target="_blank" rel="noopener noreferrer">{link}</a>}
          {id === "rsvp" && facts.whatsapp && <>
            <WhatsAppReply {...facts.whatsapp} eventName={facts.eventName} guest={facts.guest} copy={reply} show={2700} ending={ENDING} />
            {closing}
          </>}
          {id === "rsvp" && facts.rsvp === "novi" && <div data-t="novi">
            <noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript>
            <Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={facts.slug} className={styles.noviRsvp} scene={facts.noviScene} /></Suspense>
          </div>}
          {id === "rsvp" && facts.noviScene && <>{closing}<button type="button" data-t="again" data-ending="">{ENDING.again}</button></>}
        </div>
        {id === "rsvp" && <NoviSignature data={data} design="olivo" foot />}
      </section>;
    })}
    {facts.music && <InvitationMusic song={facts.music}><MusicArt /></InvitationMusic>}
    <LiveScenes facts={facts} />
  </main>;
}
