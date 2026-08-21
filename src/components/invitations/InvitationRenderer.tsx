/* eslint-disable react-hooks/static-components -- factory pattern */
import type { InvitationConfig } from "@/lib/validation/invitation";
import { getRenderer as getRendererFactory } from "@/invitations/renderer/InvitationRenderer";

type Props = {
  config: InvitationConfig;
  preview?: boolean;
  /** Optional template override — defaults to basic-event-v1 for backward compat */
  templateId?: string | null;
};

/**
 * Compat re-export — delegates to factory.
 * Existing imports (editor preview, page before PR3) keep working.
 * New code should import from "@/invitations/renderer/InvitationRenderer" directly.
 */
export function InvitationRenderer({ config, preview, templateId }: Props) {
  const Renderer = getRendererFactory(templateId ?? "basic-event-v1");
  if (!Renderer) return null;
  return <Renderer config={config} preview={preview} />;
}

// Compat re-export
export { getRendererFactory as getRenderer };
