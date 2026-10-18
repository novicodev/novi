import type { TemplateCompose } from "@/invitations/legacy/templates/registry";
import { themeVars, EDITORIAL_THEME_VARS } from "@/invitations/legacy/templates/themeVars";
import { Reveal } from "@/invitations/kit/motion/Reveal";
import { FontLinks } from "@/invitations/legacy/templates/editorial-calida-v1/components/FontLinks";
import type { SectionId } from "./config";
import { defaultTheme } from "./theme";
import { Hero as EditorialHero } from "./sections/Hero";
import { Intro as EditorialIntro } from "./sections/Intro";
import { Reserve as EditorialReserve } from "./sections/Reserve";
import { Location as EditorialLocation } from "./sections/Location";
import { RSVP as EditorialRSVP } from "./sections/RSVP";
import { PhotoShare as EditorialPhotoShare } from "./sections/PhotoShare";
import { Music as EditorialMusic } from "./sections/Music";
import { Footer as EditorialFooter } from "./sections/Footer";

/**
 * editorial-calida-v1 composition — exact JSX previously inlined in the
 * renderer. Imported ONLY by invitations/renderer (ADR-0002 rule 2).
 *
 * wrap() injects themeVars(config.theme ?? defaultTheme) onto the wrapper root:
 * stored editorial tokens apply at runtime (wrapper-injected vars, not
 * stylesheet — ADR-0002 rule 3). Fonts resolve through the next/font-provided
 * --font-serif on <html>; this wrapper never redefines it (font-cycle rule).
 */
export const editorialCalidaV1Compose: TemplateCompose<SectionId> = {
  adapters: {
    hero: ({ config }) => (
      <EditorialHero hero={config.hero} event={config.event} />
    ),
    intro: ({ config, identityName }) => (
      <EditorialIntro intro={config.intro} identityName={identityName} />
    ),
    reserve: ({ config }) => (
      <EditorialReserve event={config.event} countdown={config.countdown} />
    ),
    location: ({ config }) => (
      <EditorialLocation location={config.location} />
    ),
    rsvp: ({ config, identityName }) => (
      <EditorialRSVP rsvp={config.rsvp} identityName={identityName} slug={config.event.slug} />
    ),
    photoShare: ({ config }) => (
      <EditorialPhotoShare
        photoShare={config.photoShare}
        gallery={config.gallery}
        eventName={config.event.name}
      />
    ),
    music: ({ config }) => <EditorialMusic musicUrl={config.musicUrl} />,
    footer: ({ config }) => (
      <EditorialFooter event={config.event} hero={config.hero} />
    ),
  },
  wrap(children, config) {
    return (
      <div
        className="template-editorial-calida"
        style={themeVars(
          config.theme ?? defaultTheme,
          defaultTheme,
          EDITORIAL_THEME_VARS
        )}
      >
        <Reveal />
        <FontLinks theme={config.theme} defaults={defaultTheme} />
        <div id="invitation-content">{children}</div>
      </div>
    );
  },
};
