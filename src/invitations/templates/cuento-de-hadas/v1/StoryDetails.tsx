import type { CSSProperties, ReactNode } from "react";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import type { XvRomanticoInvitationData } from "@/invitations/templates/xv-romantico/v1/project";
import { Butterfly, type ButterflyTone } from "./components";
import { Envelope, GiftBox, Lantern, Wardrobe } from "./detailArt";
import styles from "./Invitation.module.css";

type Details = XvRomanticoInvitationData["content"]["details"];

const COLOR_NAMES: Record<ButterflyTone, string> = { white: "Blanco", gold: "Dorado", pink: "Rosado", black: "Negro", red: "Rojo", blue: "Azul" };

/** Where each envelope lands and how far it has fallen: [left %, top %, width %, tilt]. */
const RAIN = [[4, 4, 24, -16], [39, 0, 19, 12], [70, 7, 26, 20], [21, 27, 21, 24], [55, 25, 23, -13], [1, 50, 22, 9], [80, 45, 19, -22], [29, 53, 42, -5]] as const;

function GiftArt({ mode, initial }: { mode: NonNullable<Details["gifts"]>["mode"]; initial: string }) {
  if (mode === "cash_envelopes") return <div className={styles.rain} aria-hidden="true">
    {RAIN.map(([left, top, width, tilt], index) => <span key={index} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, "--tilt": `${tilt}deg`, "--fall": `${-9 - (index % 3) * 6}rem` } as CSSProperties}><Envelope initial={initial} /></span>)}
  </div>;
  if (mode === "transfer") return <div className={styles.object} aria-hidden="true"><Envelope initial={initial} /></div>;
  if (mode === "none") return <div className={styles.object} aria-hidden="true"><Butterfly tone="gold" x={8} y={12} size={130} delay={0} /><Butterfly tone="blue" x={56} y={42} size={96} delay={1.2} /></div>;
  return <div className={styles.object} aria-hidden="true"><GiftBox /></div>;
}

function Scene({ kind, art, title, value, children }: { kind: string; art: ReactNode; title: string; value?: string; children?: ReactNode }) {
  return <article className={styles.scene} data-detail={kind}>
    {art}
    <div className={styles.sceneCopy}><h3>{title}</h3>{value && <p className={styles.sceneValue}>{value}</p>}{children}</div>
  </article>;
}

/** Each practical answer is drawn before it is read. Labels stay those of the shared runtime. */
export function StoryDetails({ details, protagonist }: { details: Details; protagonist: string }) {
  const { dressCode, reservedColors, gifts, note } = details;
  if (!dressCode && !reservedColors && !gifts && !note) return null;
  const label = (part: Details) => {
    const [{ title, body }] = renderDetails(part);
    return { title, value: body.split(" · ")[0] };
  };
  return <section className={styles.details} data-beat="details" aria-labelledby="cuento-details">
    <h2 id="cuento-details">Antes de que suenen las campanas</h2>
    {dressCode && <Scene kind="dress-code" {...label({ dressCode })} art={<Wardrobe code={dressCode.code} />}>{dressCode.notes && <p>{dressCode.notes}</p>}</Scene>}
    {reservedColors && <Scene kind="colors" title={label({ reservedColors }).title} art={null}>
      {reservedColors.tokens.length > 0 && <ul className={styles.colors}>{reservedColors.tokens.map((token, index) => <li key={token}><Butterfly tone={token} x={0} y={0} size={112} delay={index * 0.7} />{COLOR_NAMES[token]}</li>)}</ul>}
      {reservedColors.other && <p>{reservedColors.other}</p>}
    </Scene>}
    {gifts && <Scene kind="gifts" {...label({ gifts })} art={<GiftArt mode={gifts.mode} initial={protagonist.trim().charAt(0).toUpperCase()} />}>{gifts.details && <p>{gifts.details}</p>}</Scene>}
    {note && <Scene kind="note" title={label({ note }).title} art={<Lantern />}><p>{note}</p></Scene>}
  </section>;
}
