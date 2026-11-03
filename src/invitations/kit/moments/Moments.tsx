import type { ReactNode } from "react";
import styles from "./Moments.module.css";

export type InvitationMoment = {
  id: string;
  dateTime: string;
  timeLabel: string;
  title: string;
  description?: string;
  venue: { name: string; address?: string; map?: { href: string } };
  icon?: ReactNode;
};

/** Semantic sequence; the composing release supplies inherited typography and color tokens. */
export function Moments({ moments, variant = "timeline" }: {
  moments: InvitationMoment[];
  variant?: "timeline";
}) {
  return <ol className={styles.timeline} data-variant={variant}>
    {[...moments].sort((a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime)).map((moment) => (
      <li key={moment.id} className={styles.moment} data-reveal>
        <span className={styles.marker} aria-hidden="true">{moment.icon ?? "·"}</span>
        <div>
          <time className={styles.time} dateTime={moment.dateTime}>{moment.timeLabel}</time>
          <h3>{moment.title}</h3>
          {moment.description && <p>{moment.description}</p>}
          <p className={styles.venue}>{moment.venue.name}</p>
          {moment.venue.address && <p>{moment.venue.address}</p>}
          {moment.venue.map?.href && <a className={styles.link} href={moment.venue.map.href} target="_blank" rel="noopener noreferrer" aria-label={`Cómo llegar a ${moment.venue.name}`}>Cómo llegar <span aria-hidden="true">↗</span></a>}
        </div>
      </li>
    ))}
  </ol>;
}
