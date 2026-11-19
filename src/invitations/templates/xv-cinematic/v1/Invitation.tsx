"use client";
/* eslint-disable @next/next/no-img-element -- this study uses local preoptimized WebP photographs */

import { useState } from "react";
import type { CinematicStudy } from "./fixtures";
import { Bloom } from "./Bloom";
import { Countdown } from "./Countdown";
import { Gallery } from "./Gallery";
import { useCinematicMotion } from "./useCinematicMotion";
import styles from "./Invitation.module.css";
import { studyDateLabels } from "./studyDateLabels";

export default function Invitation({ data }: { data: CinematicStudy }) {
  const [staticView, setStaticView] = useState(false);
  const root = useCinematicMotion(staticView, data.gallery.length);
  const portrait = data.cover?.src ? data.cover : null;
  const date = studyDateLabels(data.startsAt, data.timeZone);

  return <main ref={root} className={styles.invitation} data-study="xv-cinematic-u2" data-long-name={data.name.length > 15 || undefined}>
    <a className={styles.skip} href="#rsvp">Ir a RSVP</a>
    <div className={styles.studyBar}>
      <span>Novi Cinematic · Demostración · datos ficticios</span>
      <button type="button" aria-pressed={staticView} onClick={() => setStaticView(!staticView)}>{staticView ? "Activar movimiento" : "Pausar movimiento"}</button>
    </div>
    <header className={styles.navigation}>
      <a href="#opening" className={styles.monogram} aria-label="Volver al inicio">{data.name.charAt(0)}<span> / XV</span></a>
      <nav aria-label="Secciones de la invitación"><a href="#celebration">La celebración</a>{data.gallery.length > 0 && <a href="#gallery">Recuerdos</a>}<a href="#rsvp">RSVP ↗</a></nav>
    </header>

    <section id="opening" data-passage="opening" className={styles.opening} aria-labelledby="cinematic-name">
      <div className={styles.openingStage}>
        <div className={styles.openingFrame}>
          {portrait ? <img src={portrait.src} alt={portrait.alt} width={portrait.width} height={portrait.height} fetchPriority="high" decoding="async" /> : <Bloom className={styles.coverBloom} />}
        </div>
        <div className={styles.light} aria-hidden="true" />
        <div className={styles.openingRules} aria-hidden="true"><span>Una historia que comienza</span><span>Edición XV / {date.year}</span></div>
        <Bloom className={styles.heroBloom} />
        <div className={styles.openingTitle}>
          <p className={styles.eyebrow}>Mis quince años</p>
          <h1 id="cinematic-name">{data.name}<span aria-hidden="true">.</span></h1>
          <p className={styles.openingCaption}>Un capítulo que florece.</p>
        </div>
        <a href="#presentation" className={styles.openingLink}>Comienza la historia <span aria-hidden="true">↓</span></a>
        <span className={styles.sideNote} aria-hidden="true">El arte de comenzar</span>
        <div className={styles.openingEnd} aria-hidden="true"><span>XV</span><em>Lo más bonito<br />está por venir.</em></div>
      </div>
    </section>

    <section id="presentation" className={styles.presentation} aria-labelledby="presentation-title">
      <div className={styles.chapterLabel}><span>01</span>El comienzo</div>
      <div className={styles.presentationLayout}>
        <div className={styles.presentationCopy}>
          <h2 id="presentation-title">Hay momentos<br />que merecen<br /><em>florecer.</em></h2>
          <p>{data.introduction}</p><p className={styles.hosts}>{data.hosts}</p>
        </div>
        <figure className={styles.portraitAside}>
          {portrait ? <img src={portrait.src} alt={portrait.alt} width={portrait.width} height={portrait.height} loading="lazy" decoding="async" /> : <Bloom className={styles.portraitFallback} />}
          <figcaption>Una nueva etapa. La misma esencia.</figcaption>
          <span aria-hidden="true">XV</span>
        </figure>
      </div>
    </section>

    <section id="date" data-passage="date" className={styles.dateScene} aria-labelledby="date-title">
      <div className={styles.dateStage}>
        <div className={styles.dateWindow} aria-hidden="true"><img src="/experiments/xv-cinematic-v1/iris.webp" alt="" width="1600" height="2000" loading="lazy" decoding="async" /></div>
        <div className={styles.dateWords}>
          <p className={styles.eyebrow}>02 / Un día para recordar</p>
          <h2 id="date-title"><span>{date.day}</span><em className={date.month.length > 8 ? styles.longMonth : undefined}>{date.month}</em></h2>
          <p className={styles.dateYear}>{date.weekday} · {date.year}</p>
          <p><time dateTime={data.startsAt}>{date.full} · {date.time} · {date.zone}</time></p>
        </div>
        <Bloom className={styles.dateBloom} />
      </div>
    </section>
    <section className={styles.anticipation} aria-label="Cuenta regresiva"><p className={styles.eyebrow}>La ilusión también se cuenta</p><Countdown target={data.startsAt} /></section>

    <section id="celebration" data-passage="celebration" className={styles.celebration} aria-labelledby="celebration-title">
      <div className={styles.chapterLabel}><span>03</span>El encuentro</div>
      <div className={styles.celebrationHeading}><h2 id="celebration-title">Dos momentos.<br /><em>Una misma ilusión.</em></h2><p>Un camino para agradecer.<br />Una noche para celebrar.</p></div>
      <ol className={styles.moments}>
        {data.moments.map((moment, index) => {
          const momentDate = studyDateLabels(moment.startsAt, data.timeZone);
          return <li key={moment.title}>
            <span className={styles.momentMark} aria-hidden="true">{index === 0 ? "✧" : "✳"}</span>
            <p className={styles.eyebrow}>{moment.title}</p><time dateTime={moment.startsAt}>{momentDate.clock}<small> h</small></time><p className={styles.momentDate}>{momentDate.full}</p>
            <h3>{moment.venue}</h3><p>{moment.description}</p><p className={styles.address}>{moment.address}</p>
            <span className={styles.pending}>Mapa pendiente · muestra sin ubicación real</span>
          </li>;
        })}
      </ol>
    </section>

    <section id="details" className={styles.details} aria-labelledby="details-title">
      <div className={styles.detailArt}><Bloom className={styles.detailBloom} /><span aria-hidden="true">Con<br /><em>cariño.</em></span></div>
      <div className={styles.detailCopy}>
        <p className={styles.eyebrow}>04 / Los pequeños detalles</p><h2 id="details-title">Celebremos<br /><em>con intención.</em></h2>
        <div className={styles.detailRow}><span aria-hidden="true">01</span><div><p className={styles.eyebrow}>Vestimenta</p><h3>{data.dress}</h3><p>{data.dressNote}</p><div className={styles.swatches} aria-hidden="true"><i /><i /><i /></div></div></div>
        <div className={styles.detailRow}><span aria-hidden="true">02</span><div><p className={styles.eyebrow}>Regalos</p><h3>{data.gifts}</h3><p>{data.giftNote}</p></div></div>
      </div>
    </section>

    {data.gallery.length > 0 && <section id="gallery" data-passage="gallery" className={styles.gallery} aria-labelledby="gallery-title">
      <div className={styles.galleryStage}>
        <div className={styles.galleryHeading}><p className={styles.eyebrow}>05 / Instantes</p><h2 id="gallery-title">Lo que quiero<br /><em>recordar.</em></h2><p>Un pequeño álbum de ilusiones.</p></div>
        <Gallery images={data.gallery} />
        <p className={styles.galleryNote}>Fotografías editoriales de muestra · la modelo no representa una clienta.</p>
      </div>
    </section>}

    <section id="rsvp" className={styles.rsvp} aria-labelledby="rsvp-title">
      <Bloom className={styles.closingBloom} />
      <p className={styles.eyebrow}>06 / El mejor final es contigo</p><h2 id="rsvp-title">¿Me<br /><em>acompañas?</em></h2>
      <p>Hay un lugar para ti en esta historia.</p>
      <div className={styles.rsvpStudy}>
        <p className={styles.eyebrow}>Vista previa de RSVP · 2 cupos de muestra</p>
        <fieldset><legend>Así se verá tu respuesta</legend><label><input type="radio" name="attendance-preview" value="yes" />Sí, me encantará asistir <span aria-hidden="true">↗</span></label><label><input type="radio" name="attendance-preview" value="no" />No podré acompañarte</label></fieldset>
        <p className={styles.demoNotice}>Demostración: esta selección no se envía ni se guarda. La confirmación real estará disponible con una invitación personalizada.</p>
      </div>
      <p className={styles.signature}>{data.name}<span aria-hidden="true">.</span></p><p className={styles.eyebrow}>Mis XV · {date.numeric}</p>
    </section>
    <footer className={styles.footer}><span>Hecho con ilusión. Diseñado por Novi.</span><a href="#opening">Volver al comienzo ↑</a><p>Demostración Novi · Todos los datos del evento son ficticios. Fotografías de muestra con licencia Unsplash. Sin confirmaciones, mapas ni operaciones comerciales reales.</p></footer>
  </main>;
}
