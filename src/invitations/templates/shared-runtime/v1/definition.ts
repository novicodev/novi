import { InvitationConfigV1DraftSchema, InvitationConfigV1PublishedSchema } from "@/invitations/runtime/invitationConfigV1";
import { renderInvitationConfigV1 } from "@/invitations/runtime/renderInvitationConfigV1";
import { defineTemplate } from "../../defineTemplate";

/** Historical adapter: brief-driven, no commercial production recipe. */
export const sharedRuntimeV1 = defineTemplate({
  release: { implementationKey: "shared-runtime", version: 1 },
  label: "Runtime compartido · v1",
  documentSchema: { draft: InvitationConfigV1DraftSchema, published: InvitationConfigV1PublishedSchema },
  project: renderInvitationConfigV1,
  load: () => import("./Invitation"),
  theme: {
    className: "shared-runtime-theme",
    colors: { background: "#fbf8f1", surface: "#fffdfb", text: "#2d2730", muted: "#5f5960", primary: "#6b3f58", accent: "#8b5e34" },
    typography: { body: "DM Sans, ui-sans-serif, sans-serif", display: "Playfair Display, ui-serif, serif", script: "Parisienne, cursive" },
  },
  production: null,
  legacyDocuments: true,
});
