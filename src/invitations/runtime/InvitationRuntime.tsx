import type { ComponentType } from "react";
import { GuestProvider } from "@/invitations/kit/guest/GuestProvider";
import { getRuntimeImplementation } from "./registry";
import { ThemeProvider } from "./ThemeProvider";
import {
  isSharedRuntimeDocument,
  isLuzDocument, isRosaDocument, isXvRomanticoDocument,
  type InvitationData,
  type RuntimeInvitationData,
  type SharedRuntimeInvitationData,
} from "./types";

export async function InvitationRuntime({ data }: { data: RuntimeInvitationData }) {
  const entry = getRuntimeImplementation(data.release);
  if (!entry || (entry.release.implementationKey === "rosa-ceremonial" && !isRosaDocument(data))) return null;

  if (entry.release.implementationKey === "xv-romantico" && !isXvRomanticoDocument(data)) return null;
  if (entry.release.implementationKey === "luz-de-gracia" && !isLuzDocument(data)) return null;
  const implementationModule = await entry.load();
  if (isXvRomanticoDocument(data)) {
    const Implementation = implementationModule.default as ComponentType<{ data: import("../templates/xv-romantico/v1/project").XvRomanticoInvitationData }>;
    return <Implementation data={data} />;
  }
  if (isRosaDocument(data)) {
    const RosaImplementation = implementationModule.default as ComponentType<{ data: import("../templates/rosa-ceremonial/v1/project").RosaInvitationData }>;
    return <RosaImplementation data={data} />;
  }
  if (isLuzDocument(data)) {
    const LuzImplementation = implementationModule.default as ComponentType<{ data: import("../templates/luz-de-gracia/v1/project").LuzInvitationData }>;
    return <LuzImplementation data={data} />;
  }
  if (isSharedRuntimeDocument(data)) {
    const SharedImplementation = implementationModule.default as ComponentType<{
      data: SharedRuntimeInvitationData;
    }>;
    return <SharedImplementation data={data} />;
  }

  const LegacyImplementation = implementationModule.default as ComponentType<{
    data: InvitationData;
  }>;

  return (
    <ThemeProvider theme={entry.theme} overrides={data.theme}>
      <GuestProvider guest={data.guest}>
        <LegacyImplementation data={data} />
      </GuestProvider>
    </ThemeProvider>
  );
}
