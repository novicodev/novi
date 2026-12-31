/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */
import { Suspense, type ReactNode } from "react";
import { Countdown } from "@/invitations/kit/countdown/Countdown";
import { PhotoGallery } from "@/invitations/kit/gallery/PhotoGallery";
import { InvitationMusic } from "@/invitations/kit/music/InvitationMusic";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { WhatsAppReply, type ReplyCopy } from "@/invitations/kit/scenes/WhatsAppReply";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { Embroidery } from "./Embroidery";
import { readFacts, sceneCopy, sceneOrder, type HiloAzulData, type SceneId } from "./facts";
import { MusicArt } from "./MusicArt";
import styles from "./Invitation.module.css";

const reply: ReplyCopy = {
  ask: "Escribe tu nombre y lo bordo aquí", missing: "Primero escribe tu nombre", yes: "Sí, ahí estaré", no: "No podré ir",
  coming: "¡Te espero! Envía el mensaje en WhatsApp", declined: "Gracias por avisarme. Envía el mensaje en WhatsApp",
};

/**
 * The readable invitation, complete without JavaScript. `Embroidery` then sews
 * it: `data-t` ties each text to its place in the scene, and `data-spoken` marks
 * what the scene draws, so it stays only for assistive technology.
 */
export default function Invitation({ data }: { data: HiloAzulData }) {
  const facts = readFacts(data), copy = sceneCopy(facts);
  const photo = data.assets.find((asset) => asset.role === "hero");
  const links: Partial<Record<SceneId, string>> = { ceremony: facts.ceremony?.map, map: facts.reception.map, transport: facts.transport?.map };
  const texts = (id: SceneId, title: ReactNode = copy[id].title) => <>
    {title && <h2 data-t="title" id={`hilo-${id}`}>{title}</h2>}
    {Object.entries(copy[id]).map(([key, text]) => key !== "title" && key !== "link" && text && <p key={key} data-t={key}>{text}</p>)}
    {copy[id].link && links[id] && <a data-t="link" href={links[id]} target="_blank" rel="noopener noreferrer">{copy[id].link}</a>}
  </>;
  const content: Partial<Record<SceneId, ReactNode>> = {
    cover: <>
      {photo && <img data-photo data-spoken src={photo.src} alt={photo.alt} style={{ objectPosition: facts.focus }} fetchPriority="high" />}
      <h1 data-spoken>{facts.name}</h1>
      {texts("cover")}
    </>,
    countdown: <>{texts("countdown")}<div data-spoken><Countdown target={facts.start} variant="classic" className={styles.countdown} /></div></>,
    date: <>{texts("date")}<p data-spoken><time dateTime={facts.start}>{copy.cover.date}</time></p></>,
    gallery: <>{texts("gallery")}<PhotoGallery photos={facts.gallery} /></>,
    rsvp: <>
      <h2 data-spoken id="hilo-rsvp">{facts.rsvp ? "¿Vienes?" : "Te espero"}</h2>
      {copy.rsvp.deadline && <p data-t="deadline">{copy.rsvp.deadline}</p>}
      {facts.whatsapp && <WhatsAppReply {...facts.whatsapp} eventName={facts.eventName} guest={facts.guest} copy={reply} show={2900} typing />}
      {facts.rsvp === "novi" && <div data-t="novi">
        <noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript>
        <Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={facts.slug} className={styles.noviRsvp} scene={facts.noviScene} /></Suspense>
      </div>}
      {copy.rsvp.footer && <p data-t="footer">{copy.rsvp.footer}</p>}
    </>,
  };
  return <main className={styles.invitation} data-release="hilo-azul@1">
    {sceneOrder(facts).map((id) => <section key={id} className={styles.scene} data-scene={id} aria-labelledby={copy[id].title || id === "rsvp" ? `hilo-${id}` : undefined}>
      <div className={styles.stage}>{content[id] ?? texts(id)}</div>
      {id === "rsvp" && <NoviSignature data={data} design="hilo-azul" foot />}
    </section>)}
    {facts.music && <InvitationMusic song={facts.music}><MusicArt /></InvitationMusic>}
    <Embroidery facts={facts} />
  </main>;
}
