/* eslint-disable react-hooks/static-components -- factory pattern: getRenderer returns component type */
import type { InvitationConfig } from "@/lib/validation/invitation";
import { templateRegistry, type TemplateId } from "@/templates/registry";
import { Reveal } from "@/invitations/shared/components/Reveal";

// Basic sections — import directly to avoid cycle with compat wrapper
import { Hero as BasicHero } from "@/components/invitations/sections/Hero";
import { EventInfo as BasicEventInfo } from "@/components/invitations/sections/EventInfo";
import { Countdown as BasicCountdown } from "@/components/invitations/sections/Countdown";
import { Gallery as BasicGallery } from "@/components/invitations/sections/Gallery";
import { Location as BasicLocation } from "@/components/invitations/sections/Location";
import { RSVP as BasicRSVP } from "@/components/invitations/sections/RSVP";
import { Footer as BasicFooter } from "@/components/invitations/sections/Footer";

// Editorial sections (own composition, not shared)
import { Hero as EditorialHero } from "@/templates/editorial-calida-v1/sections/Hero";
import { Intro as EditorialIntro } from "@/templates/editorial-calida-v1/sections/Intro";
import { Reserve as EditorialReserve } from "@/templates/editorial-calida-v1/sections/Reserve";
import { Location as EditorialLocation } from "@/templates/editorial-calida-v1/sections/Location";
import { RSVP as EditorialRSVP } from "@/templates/editorial-calida-v1/sections/RSVP";
import { PhotoShare as EditorialPhotoShare } from "@/templates/editorial-calida-v1/sections/PhotoShare";
import { Footer as EditorialFooter } from "@/templates/editorial-calida-v1/sections/Footer";

type RendererProps = {
  config: InvitationConfig;
  preview?: boolean;
};

/**
 * Editorial Cálida — RSC composition (Hero is client island, rest RSC + client islands inside).
 * Follows renderOrder: hero,intro,reserve,location,rsvp,photoShare,footer
 * Scoped via .template-editorial-calida + global Reveal observer.
 */
function EditorialCalidaRenderer({ config }: RendererProps) {
  return (
    <div className="template-editorial-calida">
      <Reveal />
      <div id="invitation-content">
        <EditorialHero hero={config.hero} event={config.event} />
        <EditorialIntro intro={config.intro} />
        <EditorialReserve event={config.event} countdown={config.countdown} />
        <EditorialLocation location={config.location} />
        <EditorialRSVP rsvp={config.rsvp} />
        <EditorialPhotoShare
          photoShare={config.photoShare}
          gallery={config.gallery}
          eventName={config.event.name}
        />
        <EditorialFooter event={config.event} hero={config.hero} />
      </div>
    </div>
  );
}

function BasicEventRenderer({ config, preview }: RendererProps) {
  const style = {
    "--invitation-primary": config.theme.primaryColor ?? "#111827",
    "--invitation-secondary": config.theme.secondaryColor ?? "#6b7280",
    "--invitation-font": config.theme.fontFamily ?? "var(--font-geist-sans)",
  } as React.CSSProperties;

  return (
    <div style={style} className="bg-background text-foreground">
      <BasicHero hero={config.hero} event={config.event} theme={config.theme} />
      <BasicCountdown countdown={config.countdown} eventDate={config.event.date} />
      <BasicEventInfo event={config.event} />
      <BasicGallery gallery={config.gallery} />
      <BasicLocation location={config.location} />
      <BasicRSVP rsvp={config.rsvp} preview={preview} />
      <BasicFooter event={config.event} />
    </div>
  );
}

/**
 * Factory — resolves templateId via registry to a renderer component.
 * Returns null for unknown/null so caller can do notFound() (null-safe).
 * RSC-friendly: no hooks, pure dispatch.
 */
export function getRenderer(
  templateId: string | null | undefined
): React.FC<RendererProps> | null {
  if (!templateId) return null;
  if (!(templateId in templateRegistry)) return null;

  const id = templateId as TemplateId;

  switch (id) {
    case "editorial-calida-v1":
      return EditorialCalidaRenderer;
    case "basic-event-v1":
      return BasicEventRenderer;
    default:
      return null;
  }
}

/**
 * Convenience wrapper — defaults to basic when no templateId.
 */
export function InvitationRenderer({
  config,
  preview,
  templateId,
}: RendererProps & { templateId?: string | null }) {
  const Renderer = getRenderer(templateId ?? "basic-event-v1");
  if (!Renderer) return null;
  return <Renderer config={config} preview={preview} />;
}
