/* eslint-disable @next/next/no-img-element -- resolved signed or opaque public media */
import type { ReactNode } from "react";
import { z } from "zod";
import { componentVariantSchemas } from "../variants";

const focalPointSchema = z.enum(["center", "top", "bottom"]);
export type HeroPortrait = { src: string; alt: string; focalPoint: z.infer<typeof focalPointSchema> };
export type HeroContent = {
  protagonist: string;
  eyebrow?: string;
  kicker: string;
  dateLabel: string;
  /** "Querida familia Pérez", only in the personal link of a guest. */
  guest?: string;
  continuation: { href: `#${string}`; label: string };
};
/** Only template code supplies these scoped classes and decorative elements. */
export type HeroClasses = {
  root: string;
  copy: string;
  kicker: string;
  longName: string;
  date: string;
  guest?: string;
  continuation: string;
  eyebrow?: string;
  splitPortrait?: string;
  portrait?: string;
};
type CommonProps = { content: HeroContent; headingId: string; classes: HeroClasses; decoration?: ReactNode };
export type HeroProps = CommonProps & (
  | { variant: "centered-artwork"; portrait?: never }
  | { variant: "split-portrait"; portrait: HeroPortrait }
);

/** Repeated opening structure; visual language and responsive CSS belong to the release. */
export function Hero(props: HeroProps) {
  const { content, headingId, classes, decoration } = props;
  const variant = componentVariantSchemas.hero.parse(props.variant);
  if (variant === "split-portrait" && !props.portrait) throw new Error("split-portrait requires a portrait");
  if (variant === "centered-artwork" && props.portrait) throw new Error("centered-artwork does not render a portrait");
  const portrait = props.portrait;
  const focalPoint = portrait ? focalPointSchema.parse(portrait.focalPoint) : undefined;
  return <section className={variant === "split-portrait" ? `${classes.root} ${classes.splitPortrait ?? ""}` : classes.root} aria-labelledby={headingId} data-beat="hero">
    {decoration}
    {portrait && <div className={classes.portrait}><img src={portrait.src} alt={portrait.alt} width={820} height={1000} style={{ objectPosition: focalPoint }} fetchPriority="high" /></div>}
    <div className={classes.copy}>
      {content.eyebrow && <p className={classes.eyebrow}>{content.eyebrow}</p>}
      <p className={classes.kicker}>{content.kicker}</p>
      <h1 id={headingId} className={content.protagonist.length > 14 ? classes.longName : undefined}>{content.protagonist}</h1>
      <p className={classes.date}>{content.dateLabel}</p>
      {content.guest && <p className={classes.guest}>{content.guest}</p>}
      <a className={classes.continuation} href={content.continuation.href}>{content.continuation.label} <span aria-hidden="true">↓</span></a>
    </div>
  </section>;
}
