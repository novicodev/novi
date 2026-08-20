import type { InvitationConfig } from "@/lib/validation/invitation";
import { Hero } from "./sections/Hero";
import { EventInfo } from "./sections/EventInfo";
import { Countdown } from "./sections/Countdown";
import { Gallery } from "./sections/Gallery";
import { Location } from "./sections/Location";
import { RSVP } from "./sections/RSVP";
import { Footer } from "./sections/Footer";

type Props = {
  config: InvitationConfig;
  preview?: boolean;
};

/**
 * Pure RSC renderer — no queries, no supabase import.
 * Receives config as prop and composes 4 Server + 3 Client islands.
 * Parent (public page or editor preview) is responsible for fetching.
 */
export function InvitationRenderer({ config, preview }: Props) {
  const style = {
    // CSS vars for theme-aware sections if needed
    "--invitation-primary": config.theme.primaryColor ?? "#111827",
    "--invitation-secondary": config.theme.secondaryColor ?? "#6b7280",
    "--invitation-font": config.theme.fontFamily ?? "var(--font-geist-sans)",
  } as React.CSSProperties;

  return (
    <div style={style} className="bg-background text-foreground">
      <Hero hero={config.hero} event={config.event} theme={config.theme} />
      <Countdown countdown={config.countdown} eventDate={config.event.date} />
      <EventInfo event={config.event} />
      <Gallery gallery={config.gallery} />
      <Location location={config.location} />
      <RSVP rsvp={config.rsvp} preview={preview} />
      <Footer event={config.event} />
    </div>
  );
}
