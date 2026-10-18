import { MusicPlayer } from "@/invitations/legacy/templates/editorial-calida-v1/components/MusicPlayer";
import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  musicUrl?: InvitationConfig["musicUrl"];
};

/**
 * Editorial music section (spec: template-editorial-calida — "Music").
 * Thin wrapper: delegates behavior to the shared MusicPlayer and injects the
 * editorial design (brand/accent-gold vars). Renders no visual node when
 * musicUrl is unset (MusicPlayer early-returns null) — renderOrder stays
 * intact and no DOM node is added to the invitation.
 */
export function Music({ musicUrl }: Props) {
  return (
    <MusicPlayer
      musicUrl={musicUrl ?? null}
      variant="editorial"
      className="bg-[var(--brand)] font-sans text-xl text-white ring-1 ring-[var(--accent-gold)]/60 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
    />
  );
}