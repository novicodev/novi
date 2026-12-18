import type { ComponentType } from "react";
import { GuestProvider } from "@/invitations/kit/guest/GuestProvider";
import { authoredTemplateFor, getTemplateDefinition } from "../templates/registry";
import { ThemeProvider } from "./ThemeProvider";
import {
  isSharedRuntimeDocument,
  type InvitationData,
  type RuntimeInvitationData,
} from "./types";

export async function InvitationRuntime({ data }: { data: RuntimeInvitationData }) {
  const definition = getTemplateDefinition(data.release);
  if (!definition) return null;
  // An authored release renders only its own projected document.
  if (!definition.legacyDocuments && authoredTemplateFor(data) !== definition) return null;

  const implementationModule = await definition.load();
  const Implementation = implementationModule.default as ComponentType<{ data: RuntimeInvitationData }>;
  if (!definition.legacyDocuments || isSharedRuntimeDocument(data)) return <Implementation data={data} />;

  // Legacy InvitationData keeps its release theme and guest context.
  const legacy = data as InvitationData;
  return (
    <ThemeProvider theme={definition.theme} overrides={legacy.theme}>
      <GuestProvider guest={legacy.guest}>
        <Implementation data={legacy} />
      </GuestProvider>
    </ThemeProvider>
  );
}
